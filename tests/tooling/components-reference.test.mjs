import assert from 'node:assert/strict'
import { readFile, stat } from 'node:fs/promises'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { buildReference } from '../../scripts/generate-components-reference.mjs'
import {
  parseSource,
  staticImportSource,
} from '../../scripts/lib/source-syntax.mjs'
import { packages } from '../consumers/packages.mjs'

const manifest = JSON.parse(
  await readFile(
    new URL('../../packages/components/manifest.json', import.meta.url),
    'utf8',
  ),
)

test('the manifest accounts for every public component export', () => {
  const { components } = buildReference()
  const eligible = new Set(components)
  const covered = new Set()
  for (const { importPath, api, aliases } of manifest.families) {
    for (const { name, props } of api) {
      if (props) covered.add(`${importPath}#${name}`)
    }
    for (const { importPath: path, name } of aliases) {
      covered.add(`${path}#${name}`)
    }
  }
  const excluded = new Set()
  for (const { export: name, reason } of manifest.exclusions) {
    assert.ok(reason.trim(), `Missing exclusion reason for ${name}`)
    assert.ok(eligible.has(name), `Unknown excluded component ${name}`)
    assert.ok(!covered.has(name), `Documented component is excluded: ${name}`)
    assert.ok(!excluded.has(name), `Duplicate exclusion: ${name}`)
    excluded.add(name)
  }
  assert.deepEqual(
    [...eligible].filter((name) => !covered.has(name) && !excluded.has(name)),
    [],
  )
  const dropdownArrowFamilies = manifest.families
    .filter(({ aliases }) =>
      aliases.some(
        ({ importPath, name }) =>
          importPath === '@wfe/components/dropdown-menu' &&
          name === 'DropdownMenuArrow',
      ),
    )
    .map(({ name }) => name)
  assert.deepEqual(dropdownArrowFamilies, ['ContextMenu', 'DropdownMenu'])
})

test('the published export maps resolve reference imports to files', async () => {
  assert.deepEqual(
    manifest.entryPoints,
    packages.flatMap(({ manifest }) =>
      Object.keys(manifest.exports).map((key) => manifest.name + key.slice(1)),
    ),
  )
  const paths = new Set(manifest.entryPoints)
  for (const { importPath, aliases, example, name } of manifest.families) {
    assert.ok(
      paths.has(importPath),
      `${name}: ${importPath} is not a wfe entry point`,
    )
    for (const alias of aliases) assert.ok(paths.has(alias.importPath))
    for (const node of parseSource(`${name}.tsx`, example).body) {
      const source = staticImportSource(node)?.value
      if (!source) continue
      if (source.startsWith('@wfe/')) assert.ok(paths.has(source), source)
      else paths.add(source)
    }
  }
  for (const path of paths) {
    const url = import.meta.resolve(path)
    assert.ok((await stat(fileURLToPath(url))).isFile(), path)
  }
})

test('the manifest names gallery entries and links to repository source files', async () => {
  const root = new URL('../../', import.meta.url)
  const dialog = manifest.families.find(({ name }) => name === 'Dialog')
  assert.equal(dialog.gallery.galleryId, 'dialogs')
  assert.equal(dialog.gallery.href, 'examples/shared/controls/Recipes.tsx')
  for (const { gallery, name, purpose } of manifest.families) {
    assert.ok(purpose.trim(), `${name} must have a purpose`)
    assert.match(gallery.href, /^examples\//, name)
    if (gallery.galleryId) assert.match(gallery.href, /\.tsx$/, name)
    assert.ok((await stat(new URL(gallery.href, root))).isFile(), name)
  }
})
