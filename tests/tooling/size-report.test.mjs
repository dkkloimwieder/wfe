import assert from 'node:assert/strict'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import test from 'node:test'
import { gzipSync } from 'node:zlib'
import { compareSizes, measurePackage } from '../../scripts/report-sizes.mjs'
import growth from './fixtures/size-growth.json' with { type: 'json' }

test('gzip growth must exceed the byte and percentage limits', () => {
  assert.deepEqual(compareSizes(growth.before, growth.after), [
    {
      entry: 'regression',
      previous: 10000,
      current: 11001,
      increase: 1001,
      percent: 10.01,
    },
  ])
})

async function buildFixture(t, manifest, files) {
  const directory = await mkdtemp(join(tmpdir(), 'wfe-size-report-'))
  t.after(() => rm(directory, { recursive: true, force: true }))
  for (const [file, source] of Object.entries(files)) {
    const path = join(directory, file)
    await mkdir(dirname(path), { recursive: true })
    await writeFile(path, source)
  }
  return { directory, manifest: { name: '@wfe/example', ...manifest } }
}

test('a bundle keeps every public export and drops unused dependency exports', async (t) => {
  const fixture = await buildFixture(
    t,
    {
      exports: {
        '.': './dist/index.js',
        './icons': './dist/icons.js',
      },
    },
    {
      'dist/index.js':
        "export { icon as default } from './icons.js'; export const load = () => import('./lazy.js');",
      'dist/icons.js':
        'export const icon = "check"; export const unused = "short";',
      'dist/lazy.js': 'export const details = "short";',
    },
  )
  const before = (await measurePackage(fixture)).entries
  const main = '@wfe/example [default]'
  const icons = '@wfe/example/icons [default]'
  const large = 'long icon path '.repeat(1_000)

  await writeFile(
    join(fixture.directory, 'dist/icons.js'),
    `
    export const icon = "check";
    export const unused = "${large}";
  `,
  )
  const after = (await measurePackage(fixture)).entries
  assert.deepEqual(after[main], before[main])
  assert.ok(after[icons].raw > before[icons].raw + 10_000)
  assert.ok(after[icons].minified > before[icons].minified + 10_000)
  assert.ok(after[icons].gzip > before[icons].gzip)

  await writeFile(
    join(fixture.directory, 'dist/lazy.js'),
    `export const details = "${large}";`,
  )
  const withLargerLazyChunk = (await measurePackage(fixture)).entries
  assert.ok(withLargerLazyChunk[main].minified > after[main].minified + 10_000)
})

test('conditions select their built targets and leave peer imports external', async (t) => {
  const client = `
    export { signal } from 'solid-js';
    export { render } from '@solidjs/web';
    export { createSignal } from '@solidjs/signals';
    export { unrelated } from '@scope/peer/subpath';
    export { variant } from 'dependency';
  `
  const declaration = "export type { Options } from './options.js'\n"
  const options = 'export interface Options { value: string }\n'
  const fixture = await buildFixture(
    t,
    {
      exports: {
        '.': {
          types: './dist/index.d.ts',
          'wfe-source': './src/missing.ts',
          solid: './dist/index.jsx',
          node: './dist/server.js',
          default: './dist/index.js',
        },
      },
      peerDependencies: { '@scope/peer': '*' },
    },
    {
      'dist/index.d.ts': declaration,
      'dist/options.d.ts': options,
      'dist/index.jsx': `${client} export const View = () => <span />;`,
      'dist/server.js': `${client} export { readFile } from 'node:fs';`,
      'dist/index.js': client,
      'node_modules/dependency/package.json': JSON.stringify({
        name: 'dependency',
        exports: {
          solid: './solid.js',
          node: './server.js',
          default: './client.js',
        },
      }),
      'node_modules/dependency/solid.js': 'export const variant = "solid";',
      'node_modules/dependency/server.js': 'export const variant = "server";',
      'node_modules/dependency/client.js': 'export const variant = "client";',
    },
  )
  const before = (await measurePackage(fixture)).entries
  const prefix = '@wfe/example'
  assert.deepEqual(Object.keys(before), [
    `${prefix} [types]`,
    `${prefix} [solid]`,
    `${prefix} [node]`,
    `${prefix} [default]`,
  ])
  assert.equal(
    before[`${prefix} [types]`].raw,
    declaration.length + options.length,
  )
  await writeFile(
    join(fixture.directory, 'node_modules/dependency/server.js'),
    `export const variant = "${'server code '.repeat(100)}";`,
  )
  const after = (await measurePackage(fixture)).entries
  assert.ok(
    after[`${prefix} [node]`].minified >
      before[`${prefix} [node]`].minified + 1_000,
  )
  for (const condition of ['types', 'solid', 'default']) {
    const entry = `${prefix} [${condition}]`
    assert.deepEqual(after[entry], before[entry])
  }
})

test('CSS bundles count shared assets once and JSON keeps its own byte totals', async (t) => {
  const json = '{ "label": "Café" }\n'
  const data = Buffer.from([1, 2, 3, 4])
  const fixture = await buildFixture(
    t,
    {
      exports: {
        './styles.css': './dist/styles.css',
        './manifest.json': './manifest.json',
      },
      files: ['dist', 'manifest.json'],
    },
    {
      'dist/styles.css':
        "@import 'https://example.test/remote.css'; @import './nested/theme.css?v=1';",
      'dist/nested/theme.css':
        '.icon { background-image: url("./icon.bin") } .alt { mask-image: url("./icon.bin") }',
      'dist/nested/icon.bin': data,
      'manifest.json': json,
    },
  )
  const before = (await measurePackage(fixture)).entries
  const minified = JSON.stringify(JSON.parse(json))
  assert.deepEqual(before['@wfe/example/manifest.json [default]'], {
    raw: Buffer.byteLength(json),
    minified: Buffer.byteLength(minified),
    gzip: gzipSync(minified).length,
  })
  await writeFile(
    join(fixture.directory, 'dist/nested/icon.bin'),
    Buffer.alloc(100),
  )
  const after = (await measurePackage(fixture)).entries
  const style = '@wfe/example/styles.css [default]'
  assert.equal(after[style].raw - before[style].raw, 100 - data.length)
  assert.equal(
    after[style].minified - before[style].minified,
    100 - data.length,
  )
})
