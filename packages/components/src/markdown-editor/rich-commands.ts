import { richAttribute } from './rich-attributes'
import { Fragment } from 'prosemirror-model'
import type { Node as PMNode } from 'prosemirror-model'
import { Selection, TextSelection } from 'prosemirror-state'
import type { Command, EditorState } from 'prosemirror-state'
import { setBlockType, toggleMark } from 'prosemirror-commands'
import {
  liftListItem,
  sinkListItem,
  splitListItem,
  wrapInList,
} from 'prosemirror-schema-list'
import { schema } from './rich-model'
import type { Formatting, ListKind, TableCommand } from './message-types'

export type { Formatting, ListKind, TableCommand } from './message-types'

const n = schema.nodes
const m = schema.marks
function nearest(selection: Selection, matches: (node: PMNode) => boolean) {
  const { $from } = selection
  for (let depth = $from.depth; depth > 0; depth--) {
    const node = $from.node(depth)
    if (matches(node)) return { node, position: $from.before(depth), depth }
  }
  return undefined
}

export const taskItemAt = (selection: Selection) =>
  nearest(selection, (node) => node.type === n.list_item)
const listAt = (selection: Selection) =>
  nearest(
    selection,
    (node) => node.type === n.bullet_list || node.type === n.ordered_list,
  )
const cellAt = (selection: Selection) =>
  nearest(selection, (node) => node.type === n.table_cell)
const tableAt = (selection: Selection) =>
  nearest(selection, (node) => node.type === n.table)
export const inTable = (selection: Selection) => Boolean(cellAt(selection))

function listKind(list: PMNode): ListKind {
  if (list.type === n.ordered_list) return 'numbered'
  return list.content.content.every(
    (item) => typeof richAttribute(item, 'checked') === 'boolean',
  )
    ? 'checklist'
    : 'bullet'
}

export const splitItem: Command = (state, dispatch) => {
  const item = taskItemAt(state.selection)
  return splitListItem(n.list_item, {
    checked:
      item && typeof richAttribute(item.node, 'checked') === 'boolean'
        ? false
        : null,
  })(state, dispatch)
}
export const leaveEmptyItem: Command = (state, dispatch) => {
  if (
    !state.selection.empty ||
    state.selection.$from.parent.content.size ||
    !taskItemAt(state.selection)
  )
    return false
  return liftListItem(n.list_item)(state, dispatch)
}

function listCommand(kind: ListKind): Command {
  const type = kind === 'numbered' ? n.ordered_list : n.bullet_list
  function convert(list: PMNode, position: number, tr: EditorState['tr']) {
    tr.setNodeMarkup(position, type, {
      ...list.attrs,
      order: richAttribute(list, 'order') ?? 1,
    })
    list.forEach((item, offset) => {
      const checked =
        kind === 'checklist' ? (richAttribute(item, 'checked') ?? false) : null
      if (checked !== richAttribute(item, 'checked'))
        tr.setNodeMarkup(position + 1 + offset, undefined, {
          ...item.attrs,
          checked,
        })
    })
    return tr
  }
  return (state, dispatch) => {
    const list = listAt(state.selection)
    if (list && state.selection.$from.end(list.depth) >= state.selection.to) {
      if (listKind(list.node) === kind)
        return liftListItem(n.list_item)(state, dispatch)
      if (dispatch) dispatch(convert(list.node, list.position, state.tr))
      return true
    }
    return wrapInList(type)(
      state,
      dispatch &&
        ((tr) => {
          const wrapped = listAt(tr.selection)
          if (kind === 'checklist' && wrapped)
            convert(wrapped.node, wrapped.position, tr)
          dispatch(tr)
        }),
    )
  }
}

const codeCommand: Command = (state, dispatch) => {
  const { $from, $to, from, to } = state.selection
  if ($from.parent.type === n.code_block && $from.sameParent($to)) {
    return setBlockType(n.paragraph)(state, dispatch)
  }
  const text = state.doc.textBetween(from, to, '\n', '\n')
  if ($from.sameParent($to) && !text.includes('\n'))
    return toggleMark(m.code)(state, dispatch)
  const range = $from.blockRange($to)
  if (!range) return false
  const blocks = range.parent.content.content.slice(
    range.startIndex,
    range.endIndex,
  )
  if (
    !blocks.every(
      (block) =>
        block.isTextblock &&
        block.type !== n.table_cell &&
        block.content.content.every(
          (child) => child.isText || child.type === n.hard_break,
        ),
    )
  )
    return false
  const code = blocks
    .map((block) => block.textBetween(0, block.content.size, '\n', '\n'))
    .join('\n')
  const node = n.code_block.create(
    { sourceKey: richAttribute(blocks[0]!, 'sourceKey') },
    code ? schema.text(code) : undefined,
  )
  if (
    !range.parent.canReplace(
      range.startIndex,
      range.endIndex,
      Fragment.from(node),
    )
  )
    return false
  if (dispatch) {
    const tr = state.tr.replaceWith(range.start, range.end, node)
    dispatch(
      tr
        .setSelection(
          TextSelection.create(
            tr.doc,
            range.start + 1,
            range.start + 1 + code.length,
          ),
        )
        .scrollIntoView(),
    )
  }
  return true
}

export const formats: Record<Formatting, Command> = {
  bold: toggleMark(m.strong),
  italic: toggleMark(m.em),
  bullet: listCommand('bullet'),
  numbered: listCommand('numbered'),
  checklist: listCommand('checklist'),
  code: codeCommand,
  indent: sinkListItem(n.list_item),
  outdent: liftListItem(n.list_item),
  text: setBlockType(n.paragraph),
  h1: setBlockType(n.heading, { level: 1 }),
  h2: setBlockType(n.heading, { level: 2 }),
  h3: setBlockType(n.heading, { level: 3 }),
}

export function richPressed(state: EditorState): Formatting[] {
  const { empty, from, to, $from } = state.selection
  const active: Formatting[] = []
  for (const [name, mark] of [
    ['bold', m.strong],
    ['italic', m.em],
    ['code', m.code],
  ] as const) {
    if (
      empty
        ? mark.isInSet(state.storedMarks ?? $from.marks())
        : state.doc.rangeHasMark(from, to, mark)
    ) {
      active.push(name)
    }
  }
  if ($from.parent.type === n.code_block && !active.includes('code'))
    active.push('code')
  const list = listAt(state.selection)
  if (list) active.push(listKind(list.node))
  return active
}

export const toggleTask: Command = (state, dispatch) => {
  const item = taskItemAt(state.selection)
  if (!item || typeof richAttribute(item.node, 'checked') !== 'boolean')
    return false
  dispatch?.(
    state.tr.setNodeMarkup(item.position, undefined, {
      ...item.node.attrs,
      checked: !richAttribute(item.node, 'checked'),
    }),
  )
  return true
}

function cellPositions(table: PMNode, position: number) {
  const cells: number[] = []
  table.descendants((child, offset) => {
    if (child.type === n.table_cell) cells.push(position + offset + 2)
  })
  return cells
}

export function nextCell(direction: number): Command {
  return (state, dispatch) => {
    const table = tableAt(state.selection)
    const cell = cellAt(state.selection)
    if (!table || !cell) return false
    const cells = cellPositions(table.node, table.position)
    const next = cells[cells.indexOf(cell.position + 1) + direction]
    if (next === undefined) return false
    dispatch?.(
      state.tr
        .setSelection(TextSelection.create(state.doc, next))
        .scrollIntoView(),
    )
    return true
  }
}

export function editTable(command: TableCommand): Command {
  return (state, dispatch) => {
    const table = tableAt(state.selection)
    const cell = cellAt(state.selection)
    if (!table || !cell) return false
    const { $from } = state.selection
    let row =
      $from.node(cell.depth - 2).type === n.table_head
        ? 0
        : $from.index(cell.depth - 2) + 1
    let column = $from.index(cell.depth - 1)
    const rows = [
      table.node.firstChild!.firstChild!,
      ...table.node.lastChild!.content.content,
    ].map((item) => [...item.content.content])
    if (
      !rows[row]?.[column] ||
      rows.some((cells) => cells.length !== rows[0]!.length)
    )
      return false
    if (command === 'row-remove') {
      if (rows.length === 1) return false
      rows.splice(row, 1)
      if (row === 0) {
        rows[0] = rows[0]!.map((item) =>
          n.table_cell.create({ ...item.attrs, header: true }, item.content),
        )
      }
      row = Math.min(row, rows.length - 1)
    } else if (command === 'row-before' || command === 'row-after') {
      row = Math.max(1, row + Number(command === 'row-after'))
      rows.splice(
        row,
        0,
        rows[0]!.map((item) =>
          n.table_cell.create({ align: richAttribute(item, 'align') }),
        ),
      )
    } else if (command === 'column-remove') {
      if (rows[0]!.length === 1) return false
      for (const cells of rows) cells.splice(column, 1)
      column = Math.min(column, rows[0]!.length - 1)
    } else {
      column += Number(command === 'column-after')
      for (const [index, cells] of rows.entries())
        cells.splice(column, 0, n.table_cell.create({ header: index === 0 }))
    }
    if (dispatch) {
      const nextRows = rows.map((cells) => n.table_row.create(null, cells))
      const next = n.table.create(table.node.attrs, [
        n.table_head.create(null, nextRows[0]),
        n.table_body.create(null, nextRows.slice(1)),
      ])
      const tr = state.tr.replaceWith(
        table.position,
        table.position + table.node.nodeSize,
        next,
      )
      const position = cellPositions(next, table.position)[
        row * rows[0]!.length + column
      ]
      dispatch(
        tr
          .setSelection(TextSelection.create(tr.doc, position!))
          .scrollIntoView(),
      )
    }
    return true
  }
}
