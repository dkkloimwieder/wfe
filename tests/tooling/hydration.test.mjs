import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import solid from '@solidjs/vite-plugin'
import { JSDOM, VirtualConsole } from 'jsdom'
import { build } from 'vite'

const root = fileURLToPath(new URL('../../', import.meta.url))
const entry = fileURLToPath(
  new URL('../consumers/packed-components/node-entry.mjs', import.meta.url),
)

test('hydration adopts server controls and their actions work', async () => {
  const server = spawnSync(process.execPath, [entry], { encoding: 'utf8' })
  assert.ifError(server.error)
  assert.equal(server.status, 0, server.stderr)
  assert.equal(server.stderr, '')
  assert.match(server.stdout, /<input[^>]*id="node-input"/)

  const bundle = await build({
    root,
    configFile: false,
    mode: 'development',
    logLevel: 'error',
    plugins: [solid({ dev: true, ssr: true, performanceTracks: false })],
    resolve: {
      alias: [
        { find: /^@wfe\/components$/, replacement: '@wfe/components/fields' },
      ],
    },
    build: {
      write: false,
      minify: false,
      lib: { entry, formats: ['iife'], name: 'HydrationSmoke' },
    },
  })
  const [client] = (Array.isArray(bundle) ? bundle : [bundle]).flatMap(
    ({ output }) => output,
  )
  assert.equal(client.type, 'chunk')
  assert.deepEqual(client.imports, [])
  const console = new VirtualConsole()
  const diagnostics = []
  for (const event of ['warn', 'error', 'jsdomError']) {
    console.on(event, (message) => diagnostics.push(message))
  }
  const { window } = new JSDOM(server.stdout, {
    runScripts: 'dangerously',
    pretendToBeVisual: true,
    virtualConsole: console,
    url: 'https://consumer.test/',
  })
  try {
    const controls = () => [
      ...window.document.querySelectorAll('input, textarea, button'),
    ]
    const nodes = controls()
    assert.equal(nodes.length, 3)
    window.eval(client.code)
    assert.equal(controls().length, nodes.length)
    controls().forEach((control, index) => assert.equal(control, nodes[index]))
    const [, notes, button] = nodes
    assert.equal(notes.value, 'Current')
    button.click()
    await new Promise((resolve) =>
      window.requestAnimationFrame(() => window.requestAnimationFrame(resolve)),
    )
    assert.equal(notes.value, 'Updated')
    assert.deepEqual(diagnostics, [])
    assert.deepEqual(Array.from(window.readNodeHydrationDiagnostics()), [])
  } finally {
    window.close()
  }
})
