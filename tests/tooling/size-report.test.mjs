import assert from 'node:assert/strict'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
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

test('built entries count their own files and list a shared chunk once', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'wfe-size-report-'))
  try {
    await mkdir(join(directory, 'dist'))
    const files = {
      'index.js': "export { shared } from './shared.js'\n",
      'other.js': "export function load() { return import('./shared.js') }\n",
      'shared.js': "export const shared = 'Shared package code'\n",
    }
    for (const [file, source] of Object.entries(files)) {
      await writeFile(join(directory, 'dist', file), source)
    }
    const { entries, shared } = await measurePackage({
      directory,
      manifest: {
        name: '@wfe/example',
        exports: {
          '.': { 'wfe-source': './src/index.ts', default: './dist/index.js' },
          './other': './dist/other.js',
        },
      },
    })
    assert.equal(shared.length, 1)
    assert.equal(shared[0].file, '@wfe/example/dist/shared.js')
    assert.equal(shared[0].entryCount, 2)
    for (const [entry, source] of [
      ['@wfe/example [default]', files['index.js']],
      ['@wfe/example/other [default]', files['other.js']],
    ]) {
      const size = entries[entry]
      assert.equal(size.raw, source.length + files['shared.js'].length)
      assert.equal(size.own.raw, source.length)
      assert.equal(size.minified, size.own.minified + shared[0].minified)
      assert.equal(size.gzip, size.own.gzip + shared[0].gzip)
    }
  } finally {
    await rm(directory, { recursive: true, force: true })
  }
})
