import { richAttribute } from './rich-attributes'
import type { Mark, Node as PMNode } from 'prosemirror-model'
import { NodeSelection, Selection } from 'prosemirror-state'
import type { EditorState } from 'prosemirror-state'
import { schema } from './rich-model'

const n = schema.nodes
const m = schema.marks

export type RichLinkRange = {
  from: number
  to: number
  label: string
  url: string
  doc: PMNode
  mark?: Mark
  image?: PMNode
}

export function linkTransaction(
  state: EditorState,
  range: {
    from: number
    to: number
    label: string
    url: string
    mark?: Mark
    image?: PMNode
  },
  href: string | undefined,
  label: string,
) {
  if (range.image) {
    if (!href) return state.tr.delete(range.from, range.to)
    const old = range.image.attrs
    return state.tr.setNodeMarkup(
      range.from,
      undefined,
      href === richAttribute(range.image, 'url')
        ? { ...old, alt: label }
        : { url: href, alt: label, title: richAttribute(range.image, 'title') },
    )
  }
  if (
    state.selection.$from.parent.type === n.code_block &&
    state.selection.$from.sameParent(state.selection.$to)
  ) {
    return state.tr
  }
  if (
    !href &&
    range.to === range.from + 1 &&
    state.doc.nodeAt(range.from)?.type === n.empty_link
  ) {
    return state.tr.delete(range.from, range.to)
  }
  const tr = state.tr.removeMark(range.from, range.to, m.link)
  if (!href) return tr
  const mark =
    href === range.url && range.mark
      ? range.mark
      : m.link.create({
          url: href,
          title: range.mark ? richAttribute(range.mark, 'title') : null,
        })
  const text = label || href
  if (range.from === range.to || label !== range.label) {
    tr.replaceWith(range.from, range.to, schema.text(text, [mark]))
    const end = Math.min(tr.doc.content.size, range.from + text.length)
    tr.setSelection(Selection.near(tr.doc.resolve(end), -1))
  } else {
    tr.addMark(range.from, range.to, mark)
  }
  return tr
}

export function richLinkRange(state: EditorState): RichLinkRange {
  let { from, to } = state.selection
  const { $from } = state.selection
  if (
    state.selection instanceof NodeSelection &&
    state.selection.node.type === n.image
  ) {
    const image = state.selection.node
    return {
      from,
      to,
      url: richAttribute(image, 'url'),
      label: richAttribute(image, 'alt'),
      doc: state.doc,
      image,
    }
  }
  const adjacentAnchor = [$from.nodeBefore, $from.nodeAfter].find(
    (node) => node && m.link.isInSet(node.marks),
  )
  const mark =
    m.link.isInSet($from.marks()) ?? m.link.isInSet(adjacentAnchor?.marks ?? [])
  if (mark && from === to) {
    let left = -1
    let right = -1
    let run = -1
    $from.parent.forEach((node, offset) => {
      const start = $from.start() + offset
      if (!mark.isInSet(node.marks)) {
        run = -1
        return
      }
      if (run < 0) run = start
      if (run <= from && start + node.nodeSize >= from) {
        left = run
        right = start + node.nodeSize
      }
    })
    if (right >= 0) {
      from = left
      to = right
    }
  }
  return {
    from,
    to,
    url: mark ? richAttribute(mark, 'url') : '',
    label: state.doc.textBetween(from, to, ' '),
    doc: state.doc,
    mark,
  }
}
