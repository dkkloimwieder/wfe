import { cellSelection } from './cell-selection'
import { nativeGrouping } from './grouping'
import { nativeSorting } from './sort'
import { registerTableFeatures, type TableFeatureSlots } from './tableFeature'
import { columnLabel } from './columnLabel'
import type { TableMessages } from './messages'
import { For, Show, createMemo, createEffect, untrack } from 'solid-js'
import type { TableSelection } from './createTableSelection'
import type { TableRangeEdits } from './createRangeEdits'
import { displayRowIds } from './tableData'
import type { JSX } from '@solidjs/web'
import type { NativeCell, NativeColumn, NativeTable } from './engine'

import { DisplayTable, DisplayRow } from './DisplayTable'
import type {
  TableColumnAlignments,
  TableColumnWidths,
  TableCellWrap,
  TableEdge,
} from './DisplayTable'

export type {
  TableColumnAlignment,
  TableColumnAlignments,
  TableColumnWidths,
  TableCellWrap,
  TableEdge,
} from './DisplayTable'

export type { TableLoadMore } from './load-more'
import { loadMore, type TableLoadMore } from './load-more'
/** Shared presentation. Applications own data, processing and editing policy. */
export function Table<T, M>(props: {
  messages?: Partial<TableMessages>
  table: NativeTable<T, M>
  features?: readonly TableFeatureSlots<NativeColumn<T, M>, NativeCell<T, M>>[]
  /** Cell selection is enabled by default. Pass false to disable it. */
  selection?: TableSelection | false
  /** Enable inline editing and clipboard changes using this controller's selection. */
  rangeEdits?: TableRangeEdits
  columnAlignment?: TableColumnAlignments
  caption?: string
  accessibleLabel?: string
  label?: (column: NativeColumn<T, M>) => string
  header?: (column: NativeColumn<T, M>) => JSX.Element
  headerEnd?: (column: NativeColumn<T, M>) => JSX.Element
  summaryHeader?: (column: NativeColumn<T, M>) => JSX.Element
  ariaSort?: (column: NativeColumn<T, M>) => JSX.AriaAttributes['aria-sort']
  renderRow?: (id: string, grouped: boolean) => JSX.Element
  renderBody?: () => JSX.Element
  loadMore?: TableLoadMore
  renderCell?: (cell: NativeCell<T, M>) => JSX.Element
  formatValue?: (value: unknown, column: NativeColumn<T, M>) => JSX.Element
  formatSummary?: (value: unknown, column: NativeColumn<T, M>) => JSX.Element
  groupLabel?: (id: string) => string
  grouped?: boolean
  rowIds?: readonly string[]
  displayKeys?: readonly string[]
  canToggleGroup?: () => boolean
  leading?: TableEdge
  leadingColumns?: readonly TableEdge[]
  trailing?: TableEdge
  /** Exact pixel width when supplied. Otherwise the table fills its container. */
  width?: number
  minWidth?: number | string
  columnWidths?: TableColumnWidths
  cellWrap?: TableCellWrap
  elementRef?: (element: HTMLTableElement) => void
  onGroupMount?: () => void
  onGroupCleanup?: () => void
  onGroupCell?: () => void
}) {
  const table = untrack(() => props.table)
  createEffect(
    () => props.table,
    (next) => {
      if (next !== table)
        throw new Error(
          'Table: remount the table presentation to replace its table controller',
        )
    },
  )
  const grouped = () =>
    !table.treeRows && (props.grouped ?? table.state.grouping.length > 0)
  const rowIds = () => props.rowIds ?? table.getRowIds()
  const displayKeys = () => props.displayKeys ?? table.getDisplayKeys()
  const elementRef = untrack(() => props.elementRef)
  const leading = createMemo(() =>
    props.leading
      ? [props.leading, ...(props.leadingColumns ?? [])]
      : props.leadingColumns,
  )
  const label = (column: NativeColumn<T, M>) =>
    props.label?.(column) ?? columnLabel(column)
  function DataRow(row: { id: string; grouped: boolean }) {
    return (
      <Show
        when={props.renderRow}
        keyed
        fallback={
          <TableRow
            table={table}
            columnAlignment={props.columnAlignment}
            id={row.id}
            renderCell={props.renderCell}
            formatValue={props.formatValue}
          />
        }
      >
        {(renderRow) => renderRow(row.id, row.grouped)}
      </Show>
    )
  }
  const features = registerTableFeatures(table, [
    nativeSorting({
      table,
      label,
      get messages() {
        return props.messages
      },
    }),
    nativeGrouping({
      table,
      get enabled() {
        return grouped()
      },
      get keys() {
        return displayKeys()
      },
      get messages() {
        return props.messages
      },
      get columnAlignment() {
        return props.columnAlignment
      },
      get label() {
        return props.groupLabel
      },
      get formatValue() {
        return props.formatValue
      },
      get formatSummary() {
        return props.formatSummary
      },
      get canToggle() {
        return props.canToggleGroup
      },
      get summaryHeader() {
        return props.summaryHeader
      },
      leading: () => <For each={leading()}>{(edge) => edge.group()}</For>,
      get trailing() {
        return props.trailing?.group
      },
      get onMount() {
        return props.onGroupMount
      },
      get onCleanup() {
        return props.onGroupCleanup
      },
      get onCell() {
        return props.onGroupCell
      },
      renderRow: (id) => <DataRow id={id} grouped />,
    }),
    cellSelection({
      get messages() {
        return props.messages
      },
      get selection() {
        return props.selection
      },
      get rangeEdits() {
        return props.rangeEdits
      },
      rows: () => (grouped() ? displayRowIds(table, displayKeys()) : rowIds()),
    }),
    loadMore(() => props.loadMore, {
      get messages() {
        return props.messages
      },
      edgeCount: () =>
        (leading()?.length ?? 0) + Number(Boolean(props.trailing)),
    }),
  ])
  const registered = untrack(() => [...features, ...(props.features ?? [])])
  return (
    <DisplayTable
      table={table}
      features={registered}
      caption={props.caption}
      accessibleLabel={props.accessibleLabel}
      width={props.width}
      minWidth={props.minWidth}
      columnWidths={props.columnWidths}
      columnAlignment={props.columnAlignment}
      cellWrap={props.cellWrap}
      leadingColumns={leading()}
      trailing={props.trailing}
      rowIds={rowIds()}
      renderRow={(id) => <DataRow id={id} grouped={false} />}
      renderBody={props.renderBody}
      label={label}
      header={props.header}
      headerEnd={props.headerEnd}
      ariaSort={props.ariaSort}
      elementRef={elementRef}
    />
  )
}

export function TableRow<T, M>(props: {
  table: NativeTable<T, M>
  columnAlignment?: TableColumnAlignments
  id: string
  renderCell?: (cell: NativeCell<T, M>) => JSX.Element
  formatValue?: (value: unknown, column: NativeColumn<T, M>) => JSX.Element
  leading?: () => JSX.Element
  trailing?: () => JSX.Element
  detail?: () => JSX.Element
  onCell?: () => void
}) {
  return <DisplayRow {...props} />
}
