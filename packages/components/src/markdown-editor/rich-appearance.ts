import { richAttribute } from './rich-attributes'
import type { Node as PMNode } from 'prosemirror-model'

// Compare the editor's content. Source identity, list compactness (which the
// rich surface does not paint), and caret-only blank paragraphs have no DOM
// content. Spaces, distinct breaks, and the visible markers of empty lists,
// checks, quotes, and headings still count.
export function richAppearance(node: PMNode): unknown[] {
  if (node.type.name === 'paragraph' && !node.childCount) return []
  const attrs: Record<string, unknown> = { ...node.attrs }
  for (const key of [
    'sourceKey',
    'spread',
    'label',
    'referenceType',
    'definition',
  ]) {
    delete attrs[key]
  }
  const marks = node.marks.map((mark) =>
    mark.type.name === 'link'
      ? [
          mark.type.name,
          richAttribute(mark, 'url'),
          richAttribute(mark, 'title'),
          richAttribute(mark, 'identifier'),
        ]
      : [mark.type.name],
  )
  const body = node.isText
    ? node.text
    : node.content.content.flatMap(richAppearance)
  return [[node.type.name, attrs, marks, body]]
}

export function sameAppearance(left: PMNode, right: PMNode) {
  return (
    JSON.stringify(richAppearance(left)) ===
    JSON.stringify(richAppearance(right))
  )
}
