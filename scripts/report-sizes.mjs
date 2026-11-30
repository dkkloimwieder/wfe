import { readFile, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { dirname, relative, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { gzipSync } from 'node:zlib'
import { minifySync } from 'vite'
import { packages } from '../tests/consumers/packages.mjs'
import {
  isStringLiteral,
  parseSource,
  staticImportSource,
  walkSource,
} from './lib/source-syntax.mjs'

const { transform: transformCss } = createRequire(import.meta.resolve('vite'))(
  'lightningcss',
)
const baselinePath = new URL('../tests/size-baseline.json', import.meta.url)
const zero = { raw: 0, minified: 0, gzip: 0 }
const declaration = /\.d\.[cm]?ts$/
const localImport = /^\.\.?\//

export function compareSizes(before, after) {
  return Object.entries(after).flatMap(([entry, size]) => {
    if (!Object.hasOwn(before, entry)) return []
    const previous = before[entry].gzip
    const increase = size.gzip - previous
    return increase > 1000 && increase * 10 > previous
      ? [
          {
            entry,
            previous,
            current: size.gzip,
            increase,
            percent: (increase / previous) * 100,
          },
        ]
      : []
  })
}

function* builtTargets(target, conditions = []) {
  if (typeof target === 'string') {
    yield [conditions.join(' > ') || 'default', target]
  } else if (target) {
    for (const [condition, value] of Object.entries(target)) {
      if (condition !== 'wfe-source') {
        yield* builtTargets(value, [...conditions, condition])
      }
    }
  }
}

function moduleImports(path, source) {
  const specifiers = new Set()
  walkSource(parseSource(path, source), (node) => {
    const imported =
      node.type === 'ImportExpression' || node.type === 'TSImportType'
        ? node.source
        : staticImportSource(node)
    if (isStringLiteral(imported) && localImport.test(imported.value)) {
      specifiers.add(imported.value)
    }
  })
  return [...specifiers].map((specifier) => {
    if (!declaration.test(path)) return specifier
    return specifier.replace(/\.([cm]?)js$/, '.d.$1ts')
  })
}

function measureFile(path, bytes) {
  let minified = bytes
  let imports = []
  if (path.endsWith('.css')) {
    const record = (specifier) => {
      if (!/^(?:[a-z][a-z\d+.-]*:|\/|#)/i.test(specifier)) {
        imports.push(specifier.split(/[?#]/, 1)[0])
      }
    }
    const result = transformCss({
      filename: path,
      code: bytes,
      minify: true,
      visitor: {
        Rule: {
          import: ({ value }) => {
            record(value.url)
          },
        },
        Url: ({ url }) => {
          record(url)
        },
      },
    })
    if (result.warnings.length) {
      throw new Error(
        `${path}: ${result.warnings.map(({ message }) => message).join('\n')}`,
      )
    }
    minified = result.code
  } else if (path.endsWith('.json')) {
    minified = Buffer.from(JSON.stringify(JSON.parse(bytes)))
  } else if (/\.(?:[cm]?js|jsx)$/.test(path) || declaration.test(path)) {
    const source = bytes.toString('utf8')
    imports = moduleImports(path, source)
    const result = minifySync(path, source)
    if (result.errors.length) {
      throw new Error(
        `${path}: ${result.errors.map(({ message }) => message).join('\n')}`,
      )
    }
    minified = Buffer.from(result.code)
  }
  return {
    imports,
    size: {
      raw: bytes.length,
      minified: minified.length,
      gzip: gzipSync(minified).length,
    },
  }
}

function addSize(total, size) {
  for (const key of Object.keys(zero)) total[key] += size[key]
}

export async function measurePackage({ directory, manifest }) {
  const files = new Map()
  const entries = {}
  const pathsByEntry = new Map()
  const jsonAssets = new Set(
    Object.entries(manifest.exports)
      .filter(
        ([subpath, target]) =>
          subpath.endsWith('.json') &&
          typeof target === 'string' &&
          /^\.\/[^/]+\.json$/.test(target) &&
          manifest.files?.includes(target.slice(2)),
      )
      .map(([, target]) => target.slice(2)),
  )

  async function visit(path, entry, seen) {
    if (seen.has(path)) return
    seen.add(path)
    const file = relative(directory, path).replaceAll('\\', '/')
    if (!file.startsWith('dist/') && !jsonAssets.has(file)) {
      throw new Error(`${entry} references ${file} outside the built package`)
    }
    if (!files.has(path)) {
      const bytes = await readFile(path).catch((cause) => {
        throw new Error(
          `Cannot read ${file} for ${entry}. Run pnpm build first.`,
          { cause },
        )
      })
      files.set(path, { ...measureFile(file, bytes), file, entries: new Set() })
    }
    const measured = files.get(path)
    measured.entries.add(entry)
    for (const specifier of measured.imports) {
      await visit(resolve(dirname(path), specifier), entry, seen)
    }
  }

  for (const [subpath, target] of Object.entries(manifest.exports).sort()) {
    const name = manifest.name + (subpath === '.' ? '' : subpath.slice(1))
    for (const [condition, file] of builtTargets(target)) {
      const entry = `${name} [${condition}]`
      const seen = new Set()
      await visit(resolve(directory, file), entry, seen)
      pathsByEntry.set(entry, seen)
    }
  }

  for (const [entry, paths] of pathsByEntry) {
    const total = { ...zero }
    const own = { ...zero }
    let sharedCount = 0
    for (const path of paths) {
      const file = files.get(path)
      addSize(total, file.size)
      if (file.entries.size === 1) addSize(own, file.size)
      else sharedCount++
    }
    entries[entry] = { ...total, own, sharedCount }
  }
  const shared = [...files.values()]
    .filter(({ entries }) => entries.size > 1)
    .map(({ file, size, entries }) => ({
      file: `${manifest.name}/${file}`,
      ...size,
      entryCount: entries.size,
    }))
    .sort((a, b) => a.file.localeCompare(b.file, 'en'))
  return { entries, shared }
}

function printReport(entries, shared) {
  console.log(
    '| Export and condition | Raw bytes | Minified bytes | Gzip bytes | Own raw / minified / gzip bytes | Shared chunks |',
  )
  console.log('| --- | ---: | ---: | ---: | ---: | ---: |')
  for (const [
    entry,
    { raw, minified, gzip, own, sharedCount },
  ] of Object.entries(entries)) {
    console.log(
      `| \`${entry}\` | ${raw} | ${minified} | ${gzip} | ${own.raw} / ${own.minified} / ${own.gzip} | ${sharedCount} |`,
    )
  }
  console.log('\nShared chunks\n')
  console.log(
    '| File | Raw bytes | Minified bytes | Gzip bytes | Export targets |',
  )
  console.log('| --- | ---: | ---: | ---: | ---: |')
  for (const { file, raw, minified, gzip, entryCount } of shared) {
    console.log(
      `| \`${file}\` | ${raw} | ${minified} | ${gzip} | ${entryCount} |`,
    )
  }
}

async function main(args) {
  if (
    args.length > 1 ||
    (args.length && !['--check', '--update'].includes(args[0]))
  ) {
    throw new Error('Usage: node scripts/report-sizes.mjs [--check | --update]')
  }
  const entries = {}
  const shared = []
  for (const pkg of packages) {
    const report = await measurePackage(pkg)
    Object.assign(entries, report.entries)
    shared.push(...report.shared)
  }
  printReport(entries, shared)

  if (args[0] === '--update') {
    const totals = Object.fromEntries(
      Object.entries(entries).map(([entry, { raw, minified, gzip }]) => [
        entry,
        { raw, minified, gzip },
      ]),
    )
    await writeFile(
      baselinePath,
      JSON.stringify({ version: 1, entries: totals }, null, 2) + '\n',
    )
    console.log(`\nUpdated ${fileURLToPath(baselinePath)}`)
  } else if (args[0] === '--check') {
    const baseline = JSON.parse(await readFile(baselinePath, 'utf8'))
    if (baseline.version !== 1)
      throw new Error('Unsupported size baseline version')
    for (const entry of Object.keys(entries)) {
      if (!Object.hasOwn(baseline.entries, entry)) {
        console.log(
          `No baseline for ${entry}. Use --update to record new entries.`,
        )
      }
    }
    const growth = compareSizes(baseline.entries, entries)
    for (const { entry, previous, current, increase, percent } of growth) {
      console.error(
        `${entry} grew by ${increase} gzip bytes (+${percent.toFixed(2)}%, ${previous} → ${current} bytes)`,
      )
    }
    if (growth.length) process.exitCode = 1
  }
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  await main(process.argv.slice(2))
}
