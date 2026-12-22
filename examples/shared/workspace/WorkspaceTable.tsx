import { createMemo, createSignal, Show, untrack } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { Badge, EmptyState } from '@wfe/components/display'
import { Button } from '@wfe/components/fields'
import { formatDate } from '../issue-workflow/formatDate'
import { scalarText } from '../scalarText'
import { indexTableRows } from '../controls/tableRows'
import { filterNumber, filterDate, filterRecordText } from './filters'
import { choices } from './values'
import { referenceSource } from './referenceFilters'
import { createTableCore, DisplayTable } from '@wfe/components/table/core'
import type {
  CoreCell,
  CoreColumn,
  NativeColumnDef,
  NativeTableState,
  TableFeature,
  TableColumnAlignments,
  TableColumnWidths,
} from '@wfe/components/table/core'
import { stagedFilters } from '@wfe/components/table/column-filters'
import type {
  TableFilterConfig,
  TableFilterCriteria,
} from '@wfe/components/table/column-filters'
import { columnOrder } from '@wfe/components/table/column-order'
import { columnVisibility } from '@wfe/components/table/column-visibility'
import { controlsPane } from '@wfe/components/table/controls-pane'
import type {
  ControlsPaneProps,
  TableControlsHandle,
} from '@wfe/components/table/controls-pane'
import { cellSelection } from '@wfe/components/table/cell-selection'
import { details } from '@wfe/components/table/details'
import type { TableRowDetails } from '@wfe/components/table/details'
import { clientPagination } from '@wfe/components/table/client-pagination'
import type { TableClientPagination } from '@wfe/components/table/client-pagination'
import { grouping } from '@wfe/components/table/grouping'
import { rowSelection } from '@wfe/components/table/row-selection'
import type { TableRowSelection } from '@wfe/components/table/row-selection'
import { sorting } from '@wfe/components/table/sort'
import { nativeToolbarCommands } from '@wfe/components/table/toolbar-commands'
import { views } from '@wfe/components/table/views'
import type { TableViewsOptions } from '@wfe/components/table/views'
type TableEmptyState = { filtered: boolean; clearFilters: () => void }

export function TableEmptyResults(props: {
  state: TableEmptyState
  message: string
}) {
  return (
    <EmptyState>
      <div role="status">{props.message}</div>
      <Show when={props.state.filtered}>
        <Button onClick={props.state.clearFilters}>Clear filters</Button>
      </Show>
    </EmptyState>
  )
}

export function recordValue<Row>(row: Row, column: NativeColumnDef<Row>) {
  return column.accessorFn
    ? column.accessorFn(row)
    : column.accessorKey === undefined
      ? undefined
      : row[column.accessorKey]
}

type WorkspaceTableProps<Row> = {
  rows: readonly Row[]
  columns: readonly NativeColumnDef<Row>[]
  title: string
  titleAction?: JSX.Element
  views: TableViewsOptions
  visibility?: Readonly<Record<string, boolean>>
  defaultSorting?: NativeTableState['sorting']
  toolbarLayout?: ControlsPaneProps['toolbarLayout']
  toolbarActions?: JSX.Element
  resultsStatus?: JSX.Element
  bulkActions?: JSX.Element
  extraFilters?: JSX.Element
  columnWidths: TableColumnWidths
  columnAlignment: TableColumnAlignments
  clientPagination?: TableClientPagination
  rowSelection?: TableRowSelection
  rowDetails?: TableRowDetails
  filter: (column: CoreColumn<Row>) => TableFilterConfig | undefined
  emptyResults: (state: TableEmptyState) => JSX.Element
  renderCell: (cell: CoreCell<Row>) => JSX.Element
  query?: {
    sourceRows: readonly Row[]
    criteria: TableFilterCriteria
    onApply: (criteria: TableFilterCriteria) => void
    sorting: NativeTableState['sorting']
    onSort: (sorting: NativeTableState['sorting']) => void
  }
}

export function WorkspaceTable<Row extends { id: string }>(
  props: WorkspaceTableProps<Row>,
) {
  const [localCriteria, setLocalCriteria] = createSignal<TableFilterCriteria>({
    globalFilter: '',
    columnFilters: [],
  })
  const query = untrack(() => props.query)
  const recordFilters = new Map(
    untrack(() => props.columns).map((column) => [
      column.id,
      referenceSource(() =>
        choices([
          ...new Set(
            (query?.sourceRows ?? props.rows)
              .map((row) => scalarText(recordValue(row, column)))
              .filter(Boolean),
          ),
        ]),
      ),
    ]),
  )
  const [localSorting, setLocalSorting] = createSignal<
    NativeTableState['sorting']
  >(untrack(() => props.defaultSorting ?? []))
  const [groupColumns, setGroupColumns] = createSignal<string[]>([])
  const activeSorting = () => query?.sorting ?? localSorting()
  const criteria = () => query?.criteria ?? localCriteria()
  const apply = (next: TableFilterCriteria) => {
    if (query) query.onApply(next)
    else setLocalCriteria(next)
  }
  const pagination = untrack(() => props.clientPagination)
  let tableElement: HTMLTableElement | undefined
  let controls: TableControlsHandle | undefined
  const features: TableFeature<CoreColumn<Row>, CoreCell<Row>>[] = [
    controlsPane({
      class: 'table-component',
      get resultsHeader() {
        return props.title
      },
      get resultsHeaderAction() {
        return props.titleAction
      },
      get resultsLabel() {
        return `${props.title} results`
      },
      get label() {
        return props.title
      },
      get toolbarLayout() {
        return props.toolbarLayout
      },
      fill: true,
      deferControls: true,
      controlsRef: (handle) => {
        controls = handle
      },
    }),
    views(untrack(() => props.views)),
    stagedFilters({
      get criteria() {
        return criteria()
      },
      onApply: apply,
      filter: (column) => {
        const configured = props.filter(column)
        if (configured) return configured
        const match = column.columnDef?.filterFn
        if (match === filterNumber) return { kind: 'number-range' }
        if (match === filterDate) return { kind: 'date-range' }
        if (match === filterRecordText) return recordFilters.get(column.id)
        return undefined
      },
      get extraFilters() {
        return props.extraFilters
      },
      controlsRef: () => controls,
      manual: Boolean(query),
      searchScope: 'all',
      emptyResults: (state) => (
        <div class="table-results-empty">{props.emptyResults(state)}</div>
      ),
    }),
    sorting({
      get value() {
        return activeSorting()
      },
      onChange: query?.onSort ?? setLocalSorting,
      manual: Boolean(query),
    }),
    columnOrder(),
    grouping({ onChange: setGroupColumns }),
    columnVisibility({ defaultValue: untrack(() => props.visibility) }),
    nativeToolbarCommands(props, () => tableElement),
  ]
  if (pagination) {
    const resetKey = createMemo(() => [
      pagination.resetKey,
      criteria(),
      activeSorting(),
      groupColumns(),
    ])
    features.push(
      clientPagination({
        ...pagination,
        get resetKey() {
          return resetKey()
        },
      }),
    )
  } else
    // The count matches the paged tables, which show shown/total.
    features.push((table) => ({
      footer: () =>
        `${table.getRowIdsBefore('sort').length}/${table.getSourceIds().length}`,
    }))
  if (untrack(() => props.rowSelection)) features.push(rowSelection(props))
  if (untrack(() => props.rowDetails)) features.push(details(props))
  features.push(cellSelection({ controls: true }))
  const table = createTableCore({
    get columns() {
      return props.columns
    },
    source: indexTableRows(
      () => props.rows,
      (row) => row.id,
    ),
    features,
  })
  return (
    <DisplayTable
      table={table}
      accessibleLabel={props.title}
      cellWrap="ellipsis"
      beforeTable={() => props.resultsStatus}
      columnWidths={props.columnWidths}
      columnAlignment={props.columnAlignment}
      elementRef={(element) => {
        tableElement = element
      }}
      formatValue={(value, column) => {
        const text = scalarText(value)
        return column.columnDef?.aggregation?.type === 'date'
          ? formatDate(text)
          : text || '—'
      }}
      renderCell={props.renderCell}
    />
  )
}

export function StatusBadge(props: { value: string }) {
  return (
    <Badge
      tone={
        props.value === 'On hold'
          ? 'warning'
          : props.value === 'Damaged'
            ? 'error'
            : 'neutral'
      }
    >
      {props.value}
    </Badge>
  )
}

export function createRowDetails(
  options: Omit<TableRowDetails, 'expanded' | 'onExpandedChange'>,
): TableRowDetails {
  const [expanded, setExpanded] = createSignal<ReadonlySet<string>>(new Set())
  return {
    ...options,
    expanded: (id) => expanded().has(id),
    onExpandedChange: (id, open) => {
      setExpanded((current) => {
        const next = new Set(current)
        if (open) next.add(id)
        else next.delete(id)
        return next
      })
    },
  }
}
