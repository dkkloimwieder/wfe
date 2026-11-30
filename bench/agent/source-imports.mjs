import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { packages, root } from '../../tests/consumers/packages.mjs'
import {
  isStringLiteral,
  parseSource,
  staticImportSource,
  walkSource,
} from '../../scripts/lib/source-syntax.mjs'

const manifests = [
  ...packages.map(({ manifest }) => manifest),
  ...['solid-js', '@solidjs/web'].map((name) =>
    JSON.parse(
      readFileSync(join(root, 'node_modules', name, 'package.json'), 'utf8'),
    ),
  ),
]
const entries = manifests.flatMap(({ name, exports }) =>
  Object.entries(exports)
    .filter(([key, target]) => key.startsWith('.') && target !== null)
    .map(([key]) => name + key.slice(1)),
)
const exact = new Set(entries.filter((entry) => !entry.includes('*')))
const patterns = entries
  .filter((entry) => entry.includes('*'))
  .map((entry) => entry.split('*'))

function isPublic(path) {
  return (
    exact.has(path) ||
    patterns.some(
      ([prefix, suffix]) =>
        path.startsWith(prefix) &&
        path.endsWith(suffix) &&
        path.length > prefix.length + suffix.length,
    )
  )
}

export function sourceImportErrors(file, source) {
  const errors = []
  const program = parseSource(file, source)
  walkSource(program, (node) => {
    const edge =
      staticImportSource(node) ??
      (node.type === 'ImportExpression' || node.type === 'TSImportType'
        ? node.source
        : undefined)
    if (edge && (!isStringLiteral(edge) || !isPublic(edge.value)))
      errors.push(
        `Use a public package entry point: ${edge.value ?? 'computed import'}`,
      )
    if (
      node.type === 'TSImportEqualsDeclaration' ||
      (node.type === 'MemberExpression' &&
        node.object.type === 'MetaProperty' &&
        node.property.name === 'glob') ||
      (node.type === 'CallExpression' &&
        node.callee.type === 'Identifier' &&
        node.callee.name === 'require')
    )
      errors.push('Use ES module imports through public package entry points.')
  })
  return errors
}
