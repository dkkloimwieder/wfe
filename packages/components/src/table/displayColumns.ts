import { createContext, useContext } from 'solid-js'
import type { DisplayColumn, TableColumnAlignments } from './DisplayTable'
import type { NativeColumnAggregation } from './engine/types'
import type { TableMessages } from './messages'

export const GroupColumnsContext = createContext<
  () => readonly DisplayColumn[]
>(() => [])

export const useGroupColumns = () => useContext(GroupColumnsContext)

export const ColumnMoveContext = createContext<() => boolean>(() => false)

export function columnAlignment(
  column: {
    id: string
    columnDef?: { aggregation?: NativeColumnAggregation }
  },
  alignments: TableColumnAlignments | undefined,
  value: unknown,
) {
  if (
    column.columnDef?.aggregation?.type === 'number' ||
    typeof value === 'number' ||
    typeof value === 'bigint'
  )
    return 'right'
  return alignments?.[column.id]
}

export function observeGroupColumnWidths(
  table: HTMLTableElement,
  onWidths: (widths: ReadonlyMap<string, number>) => void,
) {
  const view = table.ownerDocument.defaultView
  if (!view?.requestAnimationFrame) return
  const viewport = table.parentElement ?? table
  const theme = table.closest('[data-ui-tokens]')
  const fonts = table.ownerDocument.fonts
  let frame: number | undefined
  const schedule = () => {
    frame ??= view.requestAnimationFrame(() => {
      frame = undefined
      const widths = new Map<string, number>()
      const available = viewport.clientWidth || Number.POSITIVE_INFINITY
      // Measure the rendered content at its natural width in the current theme.
      // Keep it in the same table so declared data-column widths still apply.
      table.setAttribute('data-measure-group-columns', '')
      for (const heading of table.querySelectorAll<HTMLElement>(
        ':scope > thead > tr:first-child > [data-group-column] > .column-heading, :scope > tbody > tr[data-group] > [data-group-column] > .group-heading',
      )) {
        const cell = heading.parentElement!
        const column = cell.dataset.groupColumn!
        const style = view.getComputedStyle(cell)
        const width = Math.ceil(
          heading.getBoundingClientRect().width +
            parseFloat(style.paddingInlineStart) +
            parseFloat(style.paddingInlineEnd) +
            parseFloat(style.borderInlineStartWidth) +
            parseFloat(style.borderInlineEndWidth),
        )
        widths.set(
          column,
          Math.min(available, Math.max(widths.get(column) ?? 0, width)),
        )
      }
      table.removeAttribute('data-measure-group-columns')
      onWidths(widths)
    })
  }
  const content = new view.MutationObserver(schedule)
  content.observe(table, {
    childList: true,
    characterData: true,
    subtree: true,
  })
  if (theme) content.observe(theme, { attributes: true })
  const resize =
    typeof view.ResizeObserver === 'function'
      ? new view.ResizeObserver(schedule)
      : undefined
  resize?.observe(viewport)
  fonts?.addEventListener('loadingdone', schedule)
  table.addEventListener('load', schedule, true)
  schedule()
  return () => {
    content.disconnect()
    resize?.disconnect()
    fonts?.removeEventListener('loadingdone', schedule)
    table.removeEventListener('load', schedule, true)
    if (frame !== undefined) view.cancelAnimationFrame(frame)
  }
}

export type ResizeMessages = () => Partial<TableMessages> | undefined

export const DataColumnResizeContext = createContext<
  ((messages: ResizeMessages) => () => void) | null
>(null)
