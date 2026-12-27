import {
  createMemo,
  createSignal,
  merge,
  onSettled,
  Show,
  untrack,
} from 'solid-js'
import type { JSX } from '@solidjs/web'
import { Badge, EmptyState } from '@wfe/components/display'
import { Button } from '@wfe/components/fields'
import { formatDate } from '../issue-workflow/formatDate'
import { scalarText } from '../scalarText'
import { indexTableRows } from '../controls/tableRows'
import { filterNumber, filterDate, filterRecordText } from './filters'
import { choices } from './values'
import { VirtualBody } from './VirtualBody'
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
import type { TableTreeFeature } from '@wfe/components/table/tree-rows'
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
import { rowControls } from '@wfe/components/table/row-controls'
import { details } from '@wfe/components/table/details'
import type { TableRowDetails } from '@wfe/components/table/details'
import {
  TablePagination,
  type TablePaginationProps,
  clientPagination,
} from '@wfe/components/table/client-pagination'
import type { TableClientPagination } from '@wfe/components/table/client-pagination'
import { grouping } from '@wfe/components/table/grouping'
import { rowSelection } from '@wfe/components/table/row-selection'
import type { TableRowSelection } from '@wfe/components/table/row-selection'
import { sorting } from '@wfe/components/table/sort'
import { nativeToolbarCommands } from '@wfe/components/table/toolbar-commands'
import { tableEntry, entryCriteria, entryViews } from './tableEntry'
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

export type WorkspaceTableProps<Row> = {
  rows: readonly Row[]
  treeRows?: TableTreeFeature<Row>
  columns: readonly NativeColumnDef<Row>[]
  title: string
  titleAction?: JSX.Element
  views: TableViewsOptions
  historyKey?: string
  visibility?: Readonly<Record<string, boolean>>
  defaultSorting?: NativeTableState['sorting']
  toolbarLayout?: ControlsPaneProps['toolbarLayout']
  exportFeature?: (
    sort: () => NativeTableState['sorting'],
  ) => TableFeature<CoreColumn<Row>, CoreCell<Row>>
  toolbarActions?: JSX.Element
  resultsStatus?: JSX.Element
  /** A text above the rows. It stays in view while the rows scroll. */
  resultsNote?: string | undefined
  /** Takes the place of the rows and the footer. The filters stay the same. */
  renderResults?: () => JSX.Element
  bulkActions?: JSX.Element
  extraFilters?: JSX.Element
  columnWidths: TableColumnWidths
  columnAlignment: TableColumnAlignments
  clientPagination?: TableClientPagination
  rowSelection?: TableRowSelection
  /** Names a row for screen readers at its checkbox. */
  rowName?: (row: Row) => string
  rowDetails?: TableRowDetails
  renderRowActions?: (id: string) => JSX.Element
  filter: (column: CoreColumn<Row>) => TableFilterConfig | undefined
  emptyResults: (state: TableEmptyState) => JSX.Element
  renderCell: (cell: CoreCell<Row>) => JSX.Element
  query?: {
    page?: () => number
    searchable?: boolean
    sourceRows: readonly Row[]
    pagination?: TablePaginationProps
    sortable?: (id: string) => boolean
    filterable?: (id: string) => boolean
    criteria: TableFilterCriteria
    onApply: (criteria: TableFilterCriteria) => void
    sorting: NativeTableState['sorting']
    onSort: (sorting: NativeTableState['sorting']) => void
  }
}

export function WorkspaceTable<Row extends { id: string }>(
  props: WorkspaceTableProps<Row>,
) {
  const key = untrack(() => props.historyKey)
  const entry = key ? tableEntry(key) : undefined
  const [localSize, setLocalSize] = createSignal(entry?.state.pageSize)
  const [localPage, setLocalPage] = createSignal(entry?.page ?? 0)
  const [localCriteria, setLocalCriteria] = createSignal<TableFilterCriteria>(
    entryCriteria(entry),
  )
  const query = untrack(() => props.query)
  const treeRows = untrack(() => props.treeRows)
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
  >(entry?.state.sorting?.slice() ?? untrack(() => props.defaultSorting ?? []))
  const [groupColumns, setGroupColumns] = createSignal(
    treeRows ? [] : (entry?.state.grouping?.slice() ?? []),
    {
      equals: (a, b) =>
        a.length === b.length && a.every((id, i) => b[i] === id),
    },
  )
  const activeSorting = () => query?.sorting ?? localSorting()
  // Restoring the initial view can repeat the default sort before any user change.
  let sorted =
    !!entry &&
    JSON.stringify(untrack(activeSorting)) !==
      JSON.stringify(untrack(() => props.defaultSorting))
  /** Another order, page or filter starts with its first row. */
  function toStart() {
    const pane = tableElement?.closest('.table-scroll')
    if (pane) pane.scrollTop = 0
  }
  function changeSort(next: NativeTableState['sorting']) {
    const current = activeSorting()
    if (
      next.length !== current.length ||
      next.some(
        (s, i) => s.id !== current[i]?.id || s.desc !== current[i]?.desc,
      )
    ) {
      sorted = true
      toStart()
    }
    if (query) query.onSort(next)
    else setLocalSorting(next)
  }
  const criteria = () => query?.criteria ?? localCriteria()
  const apply = (next: TableFilterCriteria) => {
    if (JSON.stringify(next) !== JSON.stringify(criteria())) toStart()
    if (query) query.onApply(next)
    else setLocalCriteria(next)
  }
  const pagination = untrack(() => props.clientPagination)
  let tableElement: HTMLTableElement | undefined
  let controls: TableControlsHandle | undefined
  const pane = controlsPane<CoreColumn<Row>, CoreCell<Row>>({
    class: 'table-component',
    get resultsHeader() {
      return props.title
    },
    get resultsHeaderAction() {
      return props.titleAction
    },
    get label() {
      return props.title
    },
    get toolbarLayout() {
      return props.toolbarLayout
    },
    get footerEnabled() {
      return !props.renderResults
    },
    fill: true,
    deferControls: true,
    defaultControlsCollapsed: entry?.state.controls?.collapsed,
    defaultControlsPlacement: entry?.state.controls?.placement,
    controlsRef: (handle) => {
      controls = handle
    },
  })
  const filterable = (column: CoreColumn<Row>) =>
    query?.filterable?.(column.id) ?? true
  const filters = stagedFilters<Row>({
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
    searchScope: query?.pagination && !query.searchable ? false : 'all',
    filterable,
    emptyResults: (state) => (
      <div class="table-results-empty">{props.emptyResults(state)}</div>
    ),
  })
  const features: TableFeature<CoreColumn<Row>, CoreCell<Row>>[] = [
    (table) => {
      const { layout } = pane(table)
      return {
        layout: (slots) =>
          layout!(
            merge(slots, {
              get children() {
                return (
                  <>
                    <Show when={!props.renderResults && props.resultsNote}>
                      {(note) => <p role="status">{note()}</p>}
                    </Show>
                    <div
                      class="table-scroll"
                      role="region"
                      aria-label={`${props.title} results`}
                      tabindex={0}
                    >
                      <Show
                        when={props.renderResults}
                        keyed
                        fallback={slots.children}
                      >
                        {(render) => render()}
                      </Show>
                    </div>
                  </>
                )
              },
            }),
          ),
      }
    },
    key
      ? entryViews(
          key,
          entry,
          untrack(() => props.views),
          query?.page ?? localPage,
          untrack(() => props.renderResults) ? undefined : () => tableElement,
        )
      : views(untrack(() => props.views)),
    (table) => {
      const slots = filters(table)
      return {
        ...slots,
        controls: () =>
          !query?.pagination ||
          query.searchable ||
          props.extraFilters != null ||
          table.getColumns().some(filterable)
            ? slots.controls?.()
            : undefined,
      }
    },
    sorting({
      get value() {
        return activeSorting()
      },
      enabled: (column: CoreColumn<Row>) =>
        query?.sortable?.(column.id) ?? true,
      onChange: changeSort,
      manual: Boolean(query),
    }),
    columnOrder({ defaultValue: entry?.state.columnOrder }),
    (table) => {
      const grouped =
        treeRows || query?.pagination
          ? undefined
          : grouping<Row>({
              get value() {
                return groupColumns()
              },
              onChange: setGroupColumns,
            })(table)
      // Expanded groups and aggregations need the registered column definitions.
      if (entry?.state.grouping?.length && grouped)
        onSettled(() => grouped.view?.restore(entry.state))
      return {
        ...grouped,
        body: (slots) => (
          <Show
            when={groupColumns().length}
            fallback={
              <VirtualBody
                ids={table.getRowIds()}
                sourceCount={treeRows ? table.getSourceIds().length : undefined}
                columns={table.getVisibleColumns().length}
                table={() => tableElement}
                row={slots.row}
              />
            }
          >
            {grouped?.body?.(slots)}
          </Show>
        ),
      }
    },
    columnVisibility({
      defaultValue:
        entry?.state.columnVisibility ?? untrack(() => props.visibility),
    }),
    nativeToolbarCommands(props, () => tableElement),
  ]
  const exportFeature = untrack(() =>
    props.exportFeature?.(() => (sorted ? activeSorting() : [])),
  )
  if (exportFeature) features.push(exportFeature)
  if (query?.pagination) {
    const page = query.pagination
    const paging = merge(page, {
      onPrevious() {
        toStart()
        page.onPrevious?.()
      },
      onNext() {
        toStart()
        page.onNext?.()
      },
    })
    features.push(() => ({
      footer: () => (
        <>
          {props.rows.length}
          {page.totalRows == null ? '' : '/' + page.totalRows}
        </>
      ),
      footerActions: () => <TablePagination {...paging} />,
      view: {
        capture: () => ({ pageSize: page.pageSize?.value }),
        restore: (state) => {
          if (state.pageSize) page.pageSize?.onValueChange(state.pageSize)
        },
      },
    }))
  } else if (pagination) {
    const resetKey = createMemo(() => [
      pagination.resetKey,
      criteria(),
      activeSorting(),
      groupColumns(),
    ])
    features.push(
      clientPagination({
        ...pagination,
        ...(key
          ? {
              onPageChange(page: number) {
                toStart()
                setLocalPage(page)
              },
              onPageSizeChange: setLocalSize,
            }
          : {}),
        get pageSize() {
          return key ? localSize() : pagination.pageSize
        },
        get page() {
          return key ? localPage() : pagination.page
        },

        get resetKey() {
          return resetKey()
        },
      }),
    )
  } else
    // The count matches the paged tables, which show shown/total.
    features.push((table) => ({
      footer: () =>
        treeRows
          ? String(table.getRowIds().length)
          : `${table.getRowIdsBefore('sort').length}/${table.getSourceIds().length}`,
    }))
  const rowNames = createMemo(
    () => new Map(props.rows.map((row) => [row.id, props.rowName?.(row)])),
  )
  if (untrack(() => props.rowSelection))
    features.push(
      rowSelection({
        get rowSelection() {
          return props.rowSelection
        },
        messages: {
          selectRow: (id) => 'Select ' + (rowNames().get(id) || 'row ' + id),
        },
      }),
    )
  if (untrack(() => props.rowDetails)) features.push(details(props))
  if (untrack(() => props.renderRowActions))
    features.push(rowControls(props, (id) => id))
  features.push(cellSelection({ controls: true }))
  const table = createTableCore({
    get columns() {
      return props.columns
    },
    treeRows,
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
