import { access, readFile, writeFile } from 'node:fs/promises'
import { builtinModules, createRequire } from 'node:module'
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

const requireFromVite = createRequire(import.meta.resolve('vite'))
const { rolldown } = requireFromVite('rolldown')
const { bundleAsync: bundleCss, transform: transformCss } =
  requireFromVite('lightningcss')
const baselinePath = new URL('../tests/size-baseline.json', import.meta.url)
const zero = { raw: 0, minified: 0, gzip: 0 }
const declaration = /\.d\.[cm]?ts$/
const localImport = /^\.\.?\//
const externalUrl = /^(?:[a-z][a-z\d+.-]*:|\/|#)/i
const virtualEntry = 'wfe-size-report-entry'
const virtualEntryId = `\0${virtualEntry}`
const targetBatchSize = 4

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

function declarationImports(path, source) {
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
  return [...specifiers].map((specifier) =>
    specifier.replace(/\.([cm]?)js$/, '.d.$1ts'),
  )
}

function minifyCode(path, source) {
  const { code, errors } = minifySync(path, source)
  if (errors.length) {
    throw new Error(
      `${path}: ${errors.map(({ message }) => message).join('\n')}`,
    )
  }
  return code
}

function measureBytes(raw, minified = raw) {
  return {
    raw: Buffer.byteLength(raw),
    minified: Buffer.byteLength(minified),
    gzip: gzipSync(minified).length,
  }
}

function addSize(total, size) {
  for (const key of Object.keys(zero)) total[key] += size[key]
}

async function measureDeclarations(path, files, readBuiltFile) {
  const total = { ...zero }
  const seen = new Set()
  async function visit(file) {
    if (seen.has(file)) return
    seen.add(file)
    if (!files.has(file)) {
      files.set(
        file,
        readBuiltFile(file, 'utf8').then((source) => ({
          imports: declarationImports(file, source),
          size: measureBytes(source, minifyCode(file, source)),
        })),
      )
    }
    const { imports, size } = await files.get(file)
    addSize(total, size)
    for (const specifier of imports) {
      await visit(resolve(dirname(file), specifier))
    }
  }
  await visit(path)
  return total
}

async function measureStyles(path, readBuiltFile) {
  const result = await bundleCss({
    filename: path,
    analyzeDependencies: { preserveImports: true },
    resolver: {
      read: (file) => readBuiltFile(file, 'utf8'),
      resolve: (specifier, importer) =>
        externalUrl.test(specifier)
          ? { external: specifier }
          : resolve(dirname(importer), specifier.split(/[?#]/, 1)[0]),
    },
  })
  let css = result.code.toString('utf8')
  const assets = new Set()
  for (const dependency of result.dependencies) {
    if (dependency.type !== 'url') continue
    let { url } = dependency
    if (!externalUrl.test(url)) {
      const pathname = url.split(/[?#]/, 1)[0]
      const asset = resolve(dirname(dependency.loc.filePath), pathname)
      assets.add(asset)
      url =
        relative(dirname(path), asset).replaceAll('\\', '/') +
        url.slice(pathname.length)
    }
    css = css.replaceAll(
      `url("${dependency.placeholder}")`,
      () => `url(${JSON.stringify(url)})`,
    )
  }
  const minified = transformCss({
    filename: path,
    code: Buffer.from(css),
    minify: true,
  })
  const warnings = [...result.warnings, ...minified.warnings]
  if (warnings.length) {
    throw new Error(warnings.map(({ message }) => message).join('\n'))
  }
  const total = measureBytes(css, minified.code)
  for (const asset of assets) {
    addSize(total, measureBytes(await readBuiltFile(asset)))
  }
  return total
}

async function measureBundle(path, directory, condition, external) {
  const conditions = condition.split(' > ')
  const solid = conditions.includes('solid')
  const bundle = await rolldown({
    cwd: directory,
    input: virtualEntry,
    platform: conditions.includes('node') ? 'node' : 'browser',
    resolve: { conditionNames: [...conditions, 'production'] },
    transform: {
      jsx: 'preserve',
      define: { 'process.env.NODE_ENV': '"production"' },
    },
    external,
    onLog(level, log, handler) {
      handler(log.code === 'UNRESOLVED_IMPORT' ? 'error' : level, log)
    },
    plugins: [
      {
        name: virtualEntry,
        resolveId: {
          filter: { id: /^wfe-size-report-entry$/ },
          handler: () => virtualEntryId,
        },
        load: {
          filter: { id: /^\0wfe-size-report-entry$/ },
          handler: () =>
            `import * as entry from ${JSON.stringify(path)}; export { entry };`,
        },
      },
    ],
  })
  try {
    const { output } = await bundle.generate({ format: 'esm' })
    const total = { ...zero }
    for (const chunk of output) {
      if (chunk.type === 'asset') {
        addSize(total, measureBytes(chunk.source))
      } else {
        const filename = solid ? `${chunk.fileName}.jsx` : chunk.fileName
        addSize(
          total,
          measureBytes(chunk.code, minifyCode(filename, chunk.code)),
        )
      }
    }
    return total
  } finally {
    await bundle.close()
  }
}

export async function measurePackage({ directory, manifest }) {
  const declarations = new Map()
  const peers = new Set([
    'solid-js',
    '@solidjs/web',
    '@solidjs/signals',
    ...Object.keys(manifest.peerDependencies ?? {}),
  ])
  const external = [
    /^node:/,
    /^@solid-primitives\//,
    ...builtinModules,
    ...[...peers].map((peer) => {
      const escaped = peer.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      return new RegExp(`^${escaped}(?:/|$)`)
    }),
  ]

  function builtFile(path) {
    const file = relative(directory, path).replaceAll('\\', '/')
    const publishedJson =
      /^[^/]+\.json$/.test(file) && manifest.files?.includes(file)
    if (!file.startsWith('dist/') && !publishedJson) {
      throw new Error(`${file} is outside the built package`)
    }
    return file
  }

  function readBuiltFile(path, encoding) {
    builtFile(path)
    return readFile(path, encoding)
  }

  async function measureTarget({ entry, condition, file }) {
    const path = resolve(directory, file)
    try {
      builtFile(path)
      if (declaration.test(path)) {
        return await measureDeclarations(path, declarations, readBuiltFile)
      }
      if (path.endsWith('.css')) {
        return await measureStyles(path, readBuiltFile)
      }
      if (path.endsWith('.json')) {
        const bytes = await readBuiltFile(path)
        return measureBytes(bytes, JSON.stringify(JSON.parse(bytes)))
      }
      await access(path)
      return await measureBundle(path, directory, condition, external)
    } catch (cause) {
      throw new Error(
        `Cannot measure ${entry} (${file}). Run pnpm build first.`,
        { cause },
      )
    }
  }

  const targets = []
  for (const [subpath, target] of Object.entries(manifest.exports).sort()) {
    const name = manifest.name + (subpath === '.' ? '' : subpath.slice(1))
    for (const [condition, file] of builtTargets(target)) {
      targets.push({ entry: `${name} [${condition}]`, condition, file })
    }
  }
  const entries = {}
  for (let index = 0; index < targets.length; index += targetBatchSize) {
    const batch = targets.slice(index, index + targetBatchSize)
    const sizes = await Promise.all(batch.map(measureTarget))
    for (const [offset, { entry }] of batch.entries()) {
      entries[entry] = sizes[offset]
    }
  }
  return { entries }
}

function printReport(entries) {
  console.log(
    '| Export and condition | Raw bytes | Minified bytes | Gzip bytes |',
  )
  console.log('| --- | ---: | ---: | ---: |')
  for (const [entry, { raw, minified, gzip }] of Object.entries(entries)) {
    console.log(`| \`${entry}\` | ${raw} | ${minified} | ${gzip} |`)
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
  for (const pkg of packages) {
    const report = await measurePackage(pkg)
    Object.assign(entries, report.entries)
  }
  printReport(entries)

  if (args[0] === '--update') {
    await writeFile(
      baselinePath,
      JSON.stringify({ version: 1, entries }, null, 2) + '\n',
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
