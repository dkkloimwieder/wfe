import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtemp, mkdir, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import {
  componentDeliveryModes,
  verifyVendorNotices,
} from '../scripts/lib/vendor-notices.mjs'

const packageRoot = fileURLToPath(
  new URL('../packages/components/', import.meta.url),
)
const source = resolve(packageRoot, 'src')

test('built and locally packed components deliver every notice in every output mode', async () => {
  // The normal check gate builds first. Never invoke a second build from this test.
  await verifyVendorNotices(
    source,
    componentDeliveryModes.map((mode) => resolve(packageRoot, 'dist', mode)),
  )
  const directory = await mkdtemp(resolve(tmpdir(), 'wfe-notice-pack-'))
  try {
    const archive = resolve(directory, 'components.tgz')
    execFileSync(
      'pnpm',
      [
        '--config.ignore-scripts=true',
        'pack',
        '--out',
        archive,
        '--pack-gzip-level',
        '0',
      ],
      { cwd: packageRoot, stdio: 'pipe' },
    )
    const extracted = resolve(directory, 'unpacked')
    await mkdir(extracted)
    execFileSync('tar', ['-xzf', archive, '-C', extracted], { stdio: 'pipe' })
    const manifest = JSON.parse(
      await readFile(resolve(extracted, 'package/package.json'), 'utf8'),
    )
    assert.equal(manifest.name, '@wfe/components')
    await verifyVendorNotices(
      source,
      componentDeliveryModes.map((mode) =>
        resolve(extracted, 'package/dist', mode),
      ),
    )
  } finally {
    await rm(directory, { recursive: true, force: true })
  }
})
