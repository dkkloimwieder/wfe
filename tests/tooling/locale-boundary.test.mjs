import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import { test } from 'node:test'

test('only the shared locale reader accesses navigator language', async () => {
  const packages = new URL('../../packages/', import.meta.url)
  const offenders = []
  for (const directory of await readdir(packages, { withFileTypes: true })) {
    if (!directory.isDirectory()) continue
    const src = new URL(`${directory.name}/src/`, packages)
    for (const path of await readdir(src, { recursive: true })) {
      if (!/\.[cm]?[jt]sx?$/.test(path)) continue
      if (directory.name === 'components' && path === 'internal/locale.ts')
        continue
      const source = await readFile(new URL(path, src), 'utf8')
      if (
        /\bnavigator\s*(?:\??\.\s*(?:language|languages|userLanguage)\b|\??\.?\s*\[\s*['"](?:language|languages|userLanguage)['"]\s*\])/.test(
          source,
        )
      )
        offenders.push(`${directory.name}/src/${path}`)
    }
  }
  assert.deepEqual(offenders, [])
})
