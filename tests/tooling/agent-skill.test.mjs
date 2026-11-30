import assert from 'node:assert/strict'
import { readdir, readFile } from 'node:fs/promises'
import { test } from 'node:test'
import { typeScriptFences } from '../../scripts/coverage-inventory.mjs'
import { generateAgentSkill } from '../../scripts/generate-agent-skill.mjs'
import { parseSource, walkSource } from '../../scripts/lib/source-syntax.mjs'

const skill = new URL('../../packages/components/skills/wfe/', import.meta.url)
const manifest = JSON.parse(
  await readFile(new URL('../../manifest.json', skill), 'utf8'),
)
const publicPaths = new Set(manifest.entryPoints)
const namesByPath = new Map(
  manifest.entryPoints.map((path) => [path, new Map()]),
)
for (const { importPath, api, aliases } of manifest.families) {
  for (const { name, parts = [] } of api) {
    namesByPath
      .get(importPath)
      .set(name, new Set(parts.map((part) => part.name)))
  }
  for (const alias of aliases) {
    const original = namesByPath.get(importPath).get(alias.of)
    namesByPath.get(alias.importPath).set(alias.name, original ?? new Set())
  }
}
const publicNames = new Set(
  [...namesByPath.values()].flatMap((names) => [...names.keys()]),
)

async function* files(directory) {
  for (const item of await readdir(directory, { withFileTypes: true })) {
    const file = new URL(item.name + (item.isDirectory() ? '/' : ''), directory)
    if (item.isDirectory()) yield* files(file)
    else yield file
  }
}

function checkImports(source, file) {
  const program = parseSource(file, source)
  const components = new Map()
  for (const node of program.body) {
    if (node.type !== 'ImportDeclaration') continue
    const path = node.source.value
    if (path === 'solid-js' || path === '@solidjs/web') continue
    assert.ok(publicPaths.has(path), `${file}: unknown path ${path}`)
    if (node.importKind === 'type') continue
    for (const specifier of node.specifiers) {
      if (specifier.importKind === 'type') continue
      assert.equal(specifier.type, 'ImportSpecifier', file)
      const name = specifier.imported.name
      const parts = namesByPath.get(path).get(name)
      assert.ok(parts, `${file}: ${path} has no manifest entry for ${name}`)
      components.set(specifier.local.name, { name, parts })
    }
  }
  walkSource(program, (node) => {
    if (
      node.type !== 'JSXOpeningElement' ||
      node.name.type !== 'JSXMemberExpression'
    )
      return
    const { object, property } = node.name
    const component = components.get(object.name)
    if (!component) return
    const part = `${component.name}.${property.name}`
    assert.ok(component.parts.has(part), `${file}: unknown part ${part}`)
  })
}

test('the skill table and recipes match their manifest and runnable inputs', async () => {
  await generateAgentSkill({ check: true })
})

test('every wfe import, component and compound part in the skill exists in the manifest', async () => {
  for await (const file of files(skill)) {
    const source = await readFile(file, 'utf8')
    if (file.pathname.endsWith('.tsx')) {
      checkImports(source, file.pathname)
      continue
    }
    if (!file.pathname.endsWith('.md')) continue
    for (const { code } of typeScriptFences(source)) {
      checkImports(code, file.pathname + '.tsx')
    }
    const prose = source.replaceAll(/^```[^]*?^```[ \t]*$/gm, '')
    for (const [, path] of prose.matchAll(/`(@wfe\/[^`]+)`/g)) {
      assert.ok(publicPaths.has(path), `${file.pathname}: unknown path ${path}`)
    }
    for (const [, name] of prose.matchAll(
      /`([A-Z]\w*|(?:create|validate|resolve)[A-Z]\w*)`/g,
    )) {
      if (name === 'createEffect') continue
      assert.ok(
        publicNames.has(name),
        `${file.pathname}: unknown symbol ${name}`,
      )
    }
    for (const [, name, path] of prose.matchAll(
      /\|\s*`(\w+)`\s*\|\s*`(@wfe\/[^`]+)`\s*\|/g,
    )) {
      assert.ok(
        namesByPath.get(path)?.has(name),
        `${file.pathname}: ${path} has no ${name}`,
      )
    }
  }
})
