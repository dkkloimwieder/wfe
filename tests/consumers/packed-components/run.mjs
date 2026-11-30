import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import {
  cp,
  mkdir,
  mkdtemp,
  realpath,
  readFile,
  rm,
  symlink,
  writeFile,
} from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import solid from '@solidjs/vite-plugin'
import { JSDOM, VirtualConsole } from 'jsdom'
import { build, normalizePath } from 'vite'
import { packages } from '../packages.mjs'

const components = packages.find(({ name }) => name === 'components')
const app = await mkdtemp(
  join(await realpath(tmpdir()), 'wfe-packed-consumer-'),
)
const packageDir = join(app, 'node_modules/@wfe/components')
const diagnosticText = {
  input: 'The control has no accessible name.',
  dialog: 'Content has no accessible name.',
  mixed:
    'Pass ${controlled} for controlled state or ${initial} for local state.',
  part: 'A required part is missing.',
}
const unnamedInput = `[wfe] Input: ${diagnosticText.input} Add a label, aria-label, or aria-labelledby.`
const expectedWarnings = [
  unnamedInput,
  unnamedInput,
  `[wfe] Dialog: ${diagnosticText.dialog} Add Dialog.Title inside Content, or set Content's aria-label or aria-labelledby.`,
  '[wfe] Textarea: Both value and defaultValue are set. Pass value for controlled state or defaultValue for local state.',
].sort()

async function installComponents() {
  const archive = join(app, 'components.tgz')
  execFileSync(
    'pnpm',
    ['pack', '--ignore-scripts', '--json', '--out', archive],
    {
      cwd: components.directory,
    },
  )
  await mkdir(packageDir, { recursive: true })
  execFileSync('tar', [
    '-xzf',
    archive,
    '--strip-components=1',
    '-C',
    packageDir,
  ])
  const skill = await readFile(join(packageDir, 'skills/wfe/SKILL.md'), 'utf8')
  assert.match(skill, /^name: wfe$/m)
  // Use the workspace's installed dependencies so the consumer can run offline.
  for (const name of [
    ...Object.keys(components.manifest.dependencies),
    ...Object.keys(components.manifest.peerDependencies),
  ]) {
    const target = join(app, 'node_modules', name)
    await mkdir(dirname(target), { recursive: true })
    await symlink(
      await realpath(join(components.directory, 'node_modules', name)),
      target,
      'junction',
    )
  }
}

function runNode(args) {
  const { status, error, stdout, stderr } = spawnSync(process.execPath, args, {
    cwd: app,
    encoding: 'utf8',
  })
  if (error) throw error
  assert.equal(status, 0, stderr)
  assert.equal(stderr, '', 'The installed package must be silent on the server')
  return stdout
}

async function buildClient(dev, entry = 'client.tsx') {
  const result = await build({
    root: app,
    configFile: false,
    mode: dev ? 'development' : 'production',
    plugins: [solid({ dev, ssr: true, performanceTracks: false })],
    build: {
      write: false,
      minify: false,
      lib: {
        entry: join(app, entry),
        formats: ['iife'],
        name: 'PackedConsumer',
      },
    },
  })
  const output = (Array.isArray(result) ? result : [result]).flatMap(
    ({ output }) => output,
  )
  const [chunk] = output
  assert.equal(output.length, 1)
  assert.equal(chunk.type, 'chunk')
  assert.ok(Object.keys(chunk.modules).every((id) => !id.includes('/skills/')))
  assert.ok(
    Object.hasOwn(
      chunk.modules,
      normalizePath(join(packageDir, 'dist/components/NativeFields.jsx')),
    ),
  )
  return chunk.code
}

async function checkClient(code, markup, expected, count = 5) {
  const console = new VirtualConsole()
  const warnings = []
  const errors = []
  console.on('warn', (message) => warnings.push(message))
  console.on('error', (message) => errors.push(message))
  console.on('jsdomError', (error) => errors.push(error))
  const { window } = new JSDOM(markup, {
    runScripts: 'dangerously',
    pretendToBeVisual: true,
    virtualConsole: console,
    url: 'https://consumer.test/',
  })
  try {
    window.addEventListener('error', (event) =>
      errors.push(event.error ?? event.message),
    )
    const { document } = window
    const controls = () => [
      ...document.querySelectorAll('input, textarea, button, [role="dialog"]'),
    ]
    const serverControls = controls()
    try {
      window.eval(code)
    } catch (error) {
      throw new Error([error.stack ?? String(error), ...warnings].join('\n'), {
        cause: error,
      })
    }
    const clientControls = controls()
    assert.equal(
      clientControls.length,
      count,
      'The consumer must mount or hydrate',
    )
    for (const [index, control] of serverControls.entries())
      assert.equal(
        clientControls[index],
        control,
        'Hydration must reuse each server control',
      )
    const settle = () =>
      new Promise((resolve) => {
        window.requestAnimationFrame(() =>
          window.requestAnimationFrame(resolve),
        )
      })
    await settle()
    assert.deepEqual(warnings.sort(), expected)
    const notes = document.querySelector('textarea')
    document.querySelector('button').click()
    await settle()
    assert.equal(notes.value, 'Updated')
    assert.deepEqual(
      warnings.sort(),
      expected,
      'A value update must not repeat warnings',
    )
    assert.deepEqual(errors, [])
    assert.deepEqual(
      Array.from(window.readNodeHydrationDiagnostics?.() ?? []),
      [],
    )
  } finally {
    window.close()
  }
}

try {
  await installComponents()
  await writeFile(
    join(app, 'package.json'),
    JSON.stringify({
      private: true,
      type: 'module',
      dependencies: {
        '@wfe/components': components.manifest.version,
        ...components.manifest.peerDependencies,
      },
    }),
  )
  for (const name of [
    'app.tsx',
    'client.tsx',
    'server.tsx',
    'node-entry.mjs',
  ]) {
    await cp(new URL(name, import.meta.url), join(app, name))
  }
  runNode([
    '--input-type=module',
    '--eval',
    `
    import assert from 'node:assert/strict'
    import manifest from '@wfe/components/manifest.json' with { type: 'json' }
    assert.equal(manifest.version, 1)
    assert.ok(manifest.families.some(({ name }) => name === 'Input'))
  `,
  ])
  console.log(
    'Installed package resolves the JSON manifest with an import attribute.',
  )

  for (const conditions of [[], ['--conditions=development']]) {
    runNode([
      ...conditions,
      '--input-type=module',
      '--eval',
      `
      import assert from 'node:assert/strict'
      import { DEV } from 'solid-js'
      import { createComponent, isServer, renderToString } from '@solidjs/web'
      import { Dialog, Input, Textarea } from '@wfe/components'
      assert.ok(import.meta.resolve('@wfe/components').endsWith('/dist/server/index.js'))
      assert.equal(Boolean(DEV), ${conditions.length !== 0})
      assert.equal(isServer, true)
      const html = renderToString(() => [
        createComponent(Input, { id: 'unnamed' }),
        createComponent(Textarea, { value: 'Current', defaultValue: 'Initial' }),
        createComponent(Dialog, {
          open: true,
          get children() {
            return createComponent(Dialog.Content, { children: 'Dialog without a title' })
          },
        }),
      ])
      assert.match(html, /id="unnamed"/)
      assert.match(html, /Dialog without a title/)
    `,
    ])
  }
  console.log(
    'Default and development Node server rendering emitted no warnings.',
  )

  await build({
    root: app,
    configFile: false,
    mode: 'development',
    plugins: [solid({ dev: true, ssr: true, performanceTracks: false })],
    ssr: { noExternal: ['@wfe/components'] },
    build: {
      ssr: join(app, 'server.tsx'),
      outDir: 'server',
      rolldownOptions: { output: { entryFileNames: 'consumer.mjs' } },
    },
  })
  const markup = runNode([
    '--conditions=development',
    join(app, 'server/consumer.mjs'),
  ])
  assert.match(markup, /<input[^>]*\s_hk=[^>]*id="unnamed"/)

  const development = await buildClient(true)
  await checkClient(development, '<div id="app"></div>', expectedWarnings)
  await checkClient(development, markup, expectedWarnings)
  console.log(
    'Development mount and hydration emit each warning once per instance.',
  )

  const production = await buildClient(false)
  for (const message of Object.values(diagnosticText)) {
    assert.ok(
      development.includes(message),
      `Development must include ${message}`,
    )
    assert.ok(!production.includes(message), `Production must omit ${message}`)
  }
  assert.doesNotMatch(
    production,
    /\[wfe\]|\b(?:inspectComposition|warnMixedControlProps)\b/,
    'Production must omit the diagnostic helpers and their calls',
  )
  await checkClient(production, '<div id="app"></div>', [])
  console.log(
    'Production keeps the controls, with no diagnostics in the consumer bundle or at runtime.',
  )

  const nodeMarkup = runNode([join(app, 'node-entry.mjs')])
  assert.match(nodeMarkup, /<input[^>]*\s_hk=[^>]*id="node-input"/)
  const nodeClient = await buildClient(true, 'node-entry.mjs')
  await checkClient(nodeClient, nodeMarkup, [], 3)
  console.log(
    'The client adopted and updated markup from the packed Node entry.',
  )
} finally {
  await rm(app, { recursive: true, force: true })
}
