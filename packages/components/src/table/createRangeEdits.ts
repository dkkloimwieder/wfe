import { untrack } from 'solid-js'
import type { TableSelection, TableSelectionCell } from './createTableSelection'

export type TableCellEdit = TableSelectionCell & Readonly<{ value: string }>
export type TableRangeEditRequest = Readonly<{
  reason: 'edit' | 'paste' | 'clear' | 'cut' | 'fill'
  changes: readonly TableCellEdit[]
}>

export interface TableRangeEditsOptions {
  selection: TableSelection
  canEdit?: (cell: TableSelectionCell) => boolean
  onChange: (request: TableRangeEditRequest) => void
}

export interface TableRangeEdits {
  selection: TableSelection
  canEdit(cell: TableSelectionCell): boolean
  edit(cell: TableSelectionCell, value: string): boolean
  paste(text: string): boolean
  clear(): boolean
  cut(): boolean
  fill(
    value: string | ((cell: TableSelectionCell) => string | undefined),
  ): boolean
}

/** Read tab-separated clipboard text, including the quoting used by copyText. */
function readCells(text: string) {
  const rows: string[][] = []
  let row: string[] = []
  let value = ''
  let quoted = false
  let endedRow = false
  for (let index = 0; index < text.length; index++) {
    const char = text[index]!
    endedRow = false
    if (quoted) {
      if (char === '"') {
        if (text[index + 1] === '"') {
          value += '"'
          index++
        } else quoted = false
      } else value += char
    } else if (char === '"' && value === '') quoted = true
    else if (char === '\t' || char === '\n' || char === '\r') {
      row.push(value)
      value = ''
      if (char !== '\t') {
        if (char === '\r' && text[index + 1] === '\n') index++
        rows.push(row)
        row = []
        endedRow = true
      }
    } else value += char
  }
  if (!endedRow) rows.push([...row, value])
  return rows
}

/** Map one gesture or command to one request in the current displayed order. */
export function createRangeEdits(
  options: TableRangeEditsOptions,
): TableRangeEdits {
  const selection = options.selection
  function canEdit(cell: TableSelectionCell) {
    return selection.contains(cell) && options.canEdit?.(cell) !== false
  }
  function request(
    reason: TableRangeEditRequest['reason'],
    changes: TableCellEdit[],
  ) {
    if (!changes.length) return false
    options.onChange({ reason, changes })
    return true
  }
  function range(
    reason: 'fill' | 'clear' | 'cut',
    value: string | ((cell: TableSelectionCell) => string | undefined),
  ) {
    return untrack(() => {
      const bounds = selection.bounds
      if (!bounds) return false
      const rows = selection.rowIds
      const columns = selection.columnIds
      const changes: TableCellEdit[] = []
      for (let r = bounds.top; r <= bounds.bottom; r++) {
        for (let c = bounds.left; c <= bounds.right; c++) {
          const cell = { row: rows[r]!, column: columns[c]! }
          if (!canEdit(cell)) continue
          const text = typeof value === 'string' ? value : value(cell)
          if (text !== undefined) changes.push({ ...cell, value: text })
        }
      }
      return request(reason, changes)
    })
  }
  return {
    selection,
    canEdit,
    edit(cell: TableSelectionCell, value: string) {
      return untrack(
        () => canEdit(cell) && request('edit', [{ ...cell, value }]),
      )
    },
    paste(text: string) {
      return untrack(() => {
        const bounds = selection.bounds
        if (!bounds) return false
        const rows = selection.rowIds
        const columns = selection.columnIds
        const changes: TableCellEdit[] = []
        for (const [r, values] of readCells(text).entries()) {
          const row = rows[bounds.top + r]
          if (row === undefined) break
          for (const [c, value] of values.entries()) {
            const column = columns[bounds.left + c]
            if (column === undefined) break
            const cell = { row, column }
            if (canEdit(cell)) changes.push({ ...cell, value })
          }
        }
        return request('paste', changes)
      })
    },
    clear: () => range('clear', ''),
    cut: () => range('cut', ''),
    fill: (
      value: string | ((cell: TableSelectionCell) => string | undefined),
    ) => range('fill', value),
  }
}
