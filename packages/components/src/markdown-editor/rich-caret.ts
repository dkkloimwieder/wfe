import { richAttribute } from './rich-attributes'
import type { Node as PMNode } from 'prosemirror-model'
import { NodeSelection, Selection, TextSelection } from 'prosemirror-state'
import { Decoration } from 'prosemirror-view'
import type { EditorView } from 'prosemirror-view'
import { getElementDirection } from '../internal/locale'
import { schema } from './rich-model'
import { richResult } from './rich-plugins'
import { visibleBlocks } from './rich-source'
import { nativeText } from './source-commands'

const n = schema.nodes
export function placeCaret(view: EditorView, offset: number) {
  const state = view.state
  const boundary = state.doc.resolve(offset)
  const blank = (node: PMNode | null) =>
    node?.type === n.paragraph && !node.childCount
  const nearby = blank(boundary.nodeBefore)
    ? offset - 1
    : blank(boundary.nodeAfter)
      ? offset + 1
      : undefined
  if (nearby !== undefined) {
    view.dispatch(
      state.tr
        .setSelection(TextSelection.create(state.doc, nearby))
        .scrollIntoView(),
    )
    view.focus()
    return true
  }
  const tr = state.tr.insert(offset, n.paragraph.create())
  if (!tr.docChanged) return false
  view.dispatch(
    tr
      .setSelection(TextSelection.create(tr.doc, offset + 1))
      .setMeta('addToHistory', false)
      .scrollIntoView(),
  )
  view.focus()
  return true
}

export function boundaryBlock(node: PMNode | null) {
  return Boolean(
    node &&
    ((node.isAtom && node.isBlock) ||
      (node.type === n.paragraph &&
        node.childCount &&
        node.content.content.every((child) => child.type === n.image))),
  )
}

export function gapWidget(document: Document, position: number) {
  return Decoration.widget(
    position,
    () => {
      const gap = document.createElement('span')
      gap.className = 'md-caret-gap'
      gap.setAttribute('aria-hidden', 'true')
      return gap
    },
    { key: 'gap' + position, ignoreSelection: true },
  )
}

export function navigateRich(view: EditorView, event: KeyboardEvent): boolean {
  const state = view.state
  const end = event.key === 'End'
  if ((event.ctrlKey || event.metaKey) && (end || event.key === 'Home')) {
    const edge = end ? state.doc.lastChild : state.doc.firstChild
    event.preventDefault()
    if (boundaryBlock(edge))
      return placeCaret(view, end ? state.doc.content.size : 0)
    const selection = end
      ? Selection.atEnd(state.doc)
      : Selection.atStart(state.doc)
    view.dispatch(state.tr.setSelection(selection).scrollIntoView())
    return true
  }
  if (event.ctrlKey || event.metaKey) return false
  const selection = state.selection
  const forward =
    event.key === 'ArrowDown' ||
    event.key ===
      (getElementDirection(view.dom) === 'rtl' ? 'ArrowLeft' : 'ArrowRight')
  const backward =
    event.key === 'ArrowUp' ||
    event.key ===
      (getElementDirection(view.dom) === 'rtl' ? 'ArrowRight' : 'ArrowLeft')
  if (
    selection instanceof NodeSelection &&
    selection.node.isBlock &&
    selection.node.isAtom
  ) {
    if (forward || backward || event.key === 'Enter') {
      event.preventDefault()
      return placeCaret(view, backward ? selection.from : selection.to)
    }
  }
  const { $head } = selection
  if (!(forward || backward) || $head.depth !== 1 || !$head.parent.isTextblock)
    return false
  if (
    selection instanceof NodeSelection &&
    selection.node.type === n.image &&
    boundaryBlock($head.parent)
  ) {
    const atEdge = forward
      ? $head.parentOffset === $head.parent.content.size
      : $head.parentOffset === selection.node.nodeSize
    if (atEdge) {
      event.preventDefault()
      return placeCaret(view, forward ? $head.after(1) : $head.before(1))
    }
  }
  if (
    selection.empty &&
    (forward
      ? $head.parentOffset === $head.parent.content.size
      : !$head.parentOffset)
  ) {
    const index = $head.index(0) + (forward ? 1 : -1)
    const neighbor = index >= 0 && state.doc.maybeChild(index)
    if (neighbor && boundaryBlock(neighbor)) {
      const boundary = forward ? $head.after(1) : $head.before(1)
      event.preventDefault()
      if ($head.parent.childCount) return placeCaret(view, boundary)
      const start = forward ? boundary : boundary - neighbor.nodeSize
      const at = neighbor.isAtom
        ? start
        : start + (forward ? 1 : neighbor.nodeSize - 2)
      view.dispatch(
        state.tr
          .setSelection(NodeSelection.create(state.doc, at))
          .scrollIntoView(),
      )
      return true
    }
  }
  return false
}
export function selectRichImage(
  view: EditorView,
  event: MouseEvent,
  image: Element,
) {
  const position = view.posAtDOM(image, 0)
  if (view.state.doc.nodeAt(position)?.type !== n.image) return false
  const box = image.getBoundingClientRect()
  const fraction = (event.clientX - box.left) / Math.max(1, box.width)
  const after = fraction >= 0.5 !== (getElementDirection(view.dom) === 'rtl')
  const selection =
    fraction > 0.3 && fraction < 0.7
      ? NodeSelection.create(view.state.doc, position)
      : TextSelection.create(view.state.doc, position + Number(after))
  event.preventDefault()
  view.dispatch(view.state.tr.setSelection(selection))
  view.focus()
  return true
}

export function richSourceOffset(view: EditorView, accepted: string) {
  const { doc, selection } = view.state
  const result = richResult(view.state)
  if (result.kind !== 'written') return 0
  const { $head } = selection
  const block = doc.maybeChild($head.index(0))
  const key = block && richAttribute(block, 'sourceKey')
  const index = visibleBlocks(result.doc).findIndex(
    ({ node }) => richAttribute(node, 'sourceKey') === key,
  )
  const entry = result.parsed.entries[index]
  if (!entry) return nativeText(accepted).length
  const text = $head.parent.textContent
  const inRaw = text ? entry.raw.indexOf(text) : -1
  const offset =
    inRaw < 0 ? entry.start : entry.start + inRaw + $head.parentOffset
  return nativeText(accepted.slice(0, offset)).length
}
export function restoreRichSourceOffset(
  view: EditorView,
  accepted: string,
  offset: number,
) {
  const result = richResult(view.state)
  if (result.kind !== 'written') return
  let actual = 0
  for (
    let index = 0;
    index < offset && actual < accepted.length;
    index++, actual++
  ) {
    if (accepted[actual] === '\r' && accepted[actual + 1] === '\n') actual++
  }
  const entry = result.parsed.entries.find((item) => item.end >= actual)
  if (!entry) {
    view.updateState(
      view.state.apply(
        view.state.tr.setSelection(Selection.atEnd(view.state.doc)),
      ),
    )
    return
  }
  const { doc } = view.state
  let at = 0
  let position: number | undefined
  const index = result.parsed.entries.indexOf(entry)
  const block = visibleBlocks(result.doc)[index]?.node
  const key = block && richAttribute(block, 'sourceKey')
  doc.forEach((node, nodeAt) => {
    if (key === undefined || richAttribute(node, 'sourceKey') !== key) return
    at = nodeAt
    const locate = (child: PMNode, start: number) => {
      if (!child.isTextblock || position !== undefined) return
      const inRaw = entry.raw.indexOf(child.textContent)
      if (inRaw >= 0)
        position =
          start +
          Math.max(
            0,
            Math.min(child.content.size, actual - entry.start - inRaw),
          )
    }
    locate(node, nodeAt + 1)
    node.descendants((child, childAt) => {
      locate(child, nodeAt + childAt + 2)
    })
  })
  const selection =
    position === undefined
      ? Selection.near(doc.resolve(at))
      : TextSelection.create(doc, position)
  view.updateState(view.state.apply(view.state.tr.setSelection(selection)))
}
