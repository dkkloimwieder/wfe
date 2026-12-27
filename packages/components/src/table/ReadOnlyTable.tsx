import { displayMessages, resolveTableMessageGroup } from './messageDefaults'
import {
  nativePagination,
  type TableClientPagination,
} from './client-pagination'
import { nativeSorting } from './sort'
import { nativeColumnOrdering } from './column-order'
import { savedColumnWidths } from './resize'
import type { ReadOnlyTableViewsOptions } from './tableViewState'
import {
  createColumnFilterDraft,
  renderColumnFilterControls,
} from './columnFilterControls'
import {
  TableColumnFilter,
  type TableColumnFilterConfig,
} from './TableColumnFilter'
import { TableFilter } from './TableFilter'
import { nativeSearch } from './search'
import { GroupingSection } from './groupingControls'
import { nativeColumnVisibility } from './column-visibility'
import { createColumnAlignment, formatting } from './formatting'
import { cellSelectionControls } from './cell-selection'
import { nativeToolbarCommands } from './toolbar-commands'
import { nativeViews, savedViews } from './views'
import { columnLabel } from './columnLabel'
import type { DatePickerMessages } from '../components/dateMessages'
import type { TableMessages } from './messages'
import type { TablePaginationProps } from './TablePagination'
import {
  Show,
  createMemo,
  createEffect,
  createRenderEffect,
  untrack,
} from 'solid-js'
import { SelectField, type SelectChoice } from '../components/Select'
import type { TableFilterCriteria } from './createTableFilterDraft'
import { treeRowControls } from './TreeRowControls'
import { Table, TableRow } from './Table'
import { useTableDetail } from './TableDetails'
import type { TableRowDetails } from './TableDetails'
import { details } from './details'
import { rowSelection } from './row-selection'
import { rowControls } from './row-controls'
import { registerTableFeatures } from './tableFeature'
import {
  createTableViewSelection,
  type TableSelection,
} from './createTableSelection'
import type { TableColumnAlignment, TableColumnAlignments } from './Table'
import type {
  TableLeadingColumn,
  TableRowAction,
  TableRowActionContext,
  TableRowSelection,
} from './TableRowControls'
import { TableWorkspace } from './TableWorkspace'
import type { TableWorkspaceProps, TableControlsHandle } from './TableWorkspace'
import type { JSX } from '@solidjs/web'
import type { NativeCell, NativeColumn, NativeRow, NativeTable } from './engine'

export type TableFilterConfig = TableColumnFilterConfig
export type TableEmptyResults = {
  /** Applied table criteria or application filters reported through filtersActive. */
  filtered: boolean
  /** Reset table criteria and call onClearFilters for application filters. */
  clearFilters: () => void
}

export type ReadOnlyTableProps<T, M> = {
  messages?: Partial<TableMessages>
  datePickerMessages?: Partial<DatePickerMessages>
  table: NativeTable<T, M>
  pagination?: TablePaginationProps
  /** Local paging uses the standard body. Explicit pagination takes precedence. */
  clientPagination?: TableClientPagination
  /** Connect a virtualizer to the results viewport. */
  scrollRef?: (element: HTMLDivElement) => void
  /** Cell selection is enabled by default. Pass false to disable it. */
  selection?: TableSelection | boolean
  rowDetails?: TableRowDetails
  leadingColumn?: TableLeadingColumn<T>
  rowSelection?: TableRowSelection
  rowActions?: (
    row: NativeRow<T>,
    context: TableRowActionContext,
  ) => readonly TableRowAction[] | undefined
  /** Direct controls in the trailing actions cell, before the optional menu. */
  renderRowActions?: (row: NativeRow<T>) => JSX.Element
  bulkActions?: JSX.Element
  columnAlignment?: TableColumnAlignments
  onColumnAlignmentChange?: (
    id: string,
    alignment: TableColumnAlignment,
  ) => void
  /** Omit the title/actions bar and configuration pane, retaining column headings. */
  headerEnabled?: boolean
  /** Omit the summary and pagination. Defaults to false inside child tables. */
  footerEnabled?: boolean
  /** Omit the configuration button and panel. Defaults to false inside child tables. */
  controlsEnabled?: boolean
  /** Omit the refresh/apply button when false. */
  refreshEnabled?: boolean
  controlsResizable?: boolean
  controlsSize?: number
  defaultControlsSize?: number
  onControlsSizeChange?: (size: number) => void
  controlsPlacement?: TableWorkspaceProps['controlsPlacement']
  defaultControlsPlacement?: TableWorkspaceProps['defaultControlsPlacement']
  onControlsPlacementChange?: TableWorkspaceProps['onControlsPlacementChange']
  controlsCollapsed?: boolean
  defaultControlsCollapsed?: boolean
  onControlsCollapsedChange?: (collapsed: boolean) => void
  title?: string
  /** Hide the workspace title while keeping the accessible names. */
  titleVisible?: boolean
  class?: TableWorkspaceProps['class']
  fill?: boolean
  toolbarLayout?: TableWorkspaceProps['toolbarLayout']
  controls?: {
    sorting?: boolean
    filtering?: boolean
    search?: boolean
    grouping?: boolean
    columnReordering?: boolean
    columnVisibility?: boolean
    alignment?: boolean
  }
  /** Persistent application actions beside the table controls toggle. */
  toolbarActions?: JSX.Element
  actions?: JSX.Element
  configuration?: JSX.Element
  formatting?: JSX.Element
  filterMode?: 'staged' | 'live'
  search?: { label?: string; placeholder?: string }
  views?: ReadOnlyTableViewsOptions
  savedViews?: {
    choices: readonly SelectChoice[]
    value: string
    onChange: (value: string) => void
    label?: string
  }
  extraFilters?: JSX.Element
  /** Report filters that the application applies outside the table controller. */
  filtersActive?: boolean
  onClearFilters?: () => void
  emptyResults?: (state: TableEmptyResults) => JSX.Element
  /** Receives criteria as they apply, including unchanged criteria on refresh. */
  onApplyFilters?: (criteria: TableFilterCriteria) => void
  label?: (column: NativeColumn<T, M>) => string
  /** Omit sorting or filtering controls for a column when false. */
  sortable?: (column: NativeColumn<T, M>) => boolean
  filterable?: (column: NativeColumn<T, M>) => boolean
  filter?: (column: NativeColumn<T, M>) => TableFilterConfig | undefined
  filterKind?: (column: NativeColumn<T, M>) => 'text' | 'boolean' | 'date-range'
  groupable?: (id: string) => boolean
  renderCell?: (cell: NativeCell<T, M>) => JSX.Element
  formatValue?: (value: unknown, column: NativeColumn<T, M>) => JSX.Element
  formatSummary?: (value: unknown, column: NativeColumn<T, M>) => JSX.Element
} & Pick<
  Parameters<typeof Table<T, M>>[0],
  | 'width'
  | 'minWidth'
  | 'columnWidths'
  | 'cellWrap'
  | 'headerEnd'
  | 'renderBody'
  | 'loadMore'
>

export function ReadOnlyTable<T, M>(props: ReadOnlyTableProps<T, M>) {
  const messages = resolveTableMessageGroup(
    displayMessages,
    () => props.messages,
  )
  const isDetail = useTableDetail()
  const { alignment, changeAlignment, editor } = createColumnAlignment(props)
  function DataRow(row: { id: string }) {
    const id = untrack(() => row.id)
    const slots = rowFeatures.map((feature) => feature.row?.(id))
    return (
      <TableRow
        table={table}
        id={id}
        columnAlignment={alignment()}
        renderCell={props.renderCell}
        formatValue={props.formatValue}
        leading={() => slots.map((slot) => slot?.leading?.())}
        trailing={() => slots.map((slot) => slot?.trailing?.())}
        detail={() => slots.map((slot) => slot?.detail?.())}
      />
    )
  }
  const renderDataRow = (id: string) => <DataRow id={id} />
  const table = untrack(() => props.table)
  const processing = () => !table.options.manualProcessing
  createEffect(
    () => props.table,
    (next) => {
      if (next !== table)
        throw new Error(
          'ReadOnlyTable: remount the table presentation to replace its table controller',
        )
    },
  )
  const filterDraft = createColumnFilterDraft(table, props, isDetail)
  const { filters, filterCount } = filterDraft
  let emptyResultsElement: HTMLDivElement | undefined
  function clearFilters() {
    if (
      emptyResultsElement?.contains(
        emptyResultsElement.ownerDocument.activeElement,
      )
    )
      tableElement?.focus({ preventScroll: true })
    filters.clear()
    clientPaging.reset()
    props.onClearFilters?.()
  }
  const grouped = () =>
    !table.treeRows &&
    processing() &&
    !table.options.manualGrouping &&
    table.state.grouping.length > 0
  const {
    clientPaging,
    pagination,
    visibleRowIds,
    feature: paginationFeature,
  } = nativePagination(props, table, grouped)
  const loadMore = () => (pagination() ? undefined : props.loadMore)
  const rowFeatures = registerTableFeatures(table, [
    details(props, {
      edgeCount: (): number =>
        leadingColumns().length + Number(Boolean(trailing())),
      tableElement: () => tableElement,
    }),
    rowSelection(props, visibleRowIds),
    rowControls(props, table.getRow),
  ])
  const leadingColumns = createMemo(() =>
    rowFeatures.flatMap((feature) => feature.leading?.() ?? []),
  )
  const trailing = () =>
    rowFeatures.map((feature) => feature.trailing?.()).find(Boolean)
  const selection = createTableViewSelection(
    table,
    visibleRowIds,
    () => props.selection,
  )
  let scrollElement: HTMLDivElement | undefined
  const scrollRef = untrack(() => props.scrollRef)
  createRenderEffect(clientPaging.rows, (ids) => {
    if (ids && scrollElement) scrollElement.scrollTop = 0
  })
  let tableElement: HTMLTableElement | undefined
  let workspaceControls: TableControlsHandle | undefined
  const label = (column: NativeColumn<T, M>) =>
    props.label?.(column) ?? columnLabel(column)
  const filtering = () =>
    Boolean(props.onApplyFilters) ||
    (processing() && !table.options.manualFiltering)
  const viewOptions = nativeViews(props, table, {
    filters,
    alignment,
    changeAlignment,
    pagination,
    resetPage: clientPaging.reset,
  })
  const viewWidths = savedColumnWidths(props, table)
  const [searchSlots] = registerTableFeatures(table, [
    nativeSearch(props, filters, filtering),
  ])
  const columnFeatures = registerTableFeatures(table, [
    nativeColumnOrdering(table, {
      label,
      get messages() {
        return props.messages
      },
      get enabled() {
        return props.controls?.columnReordering !== false
      },
    }),
    nativeSorting({
      table,
      label,
      get messages() {
        return props.messages
      },
      enabled: (column) =>
        props.controls?.sorting !== false && props.sortable?.(column) !== false,
    }),
  ])
  const features = registerTableFeatures(table, [
    paginationFeature,
    () => ({
      toolbar: () => table.treeRows && treeRowControls(table.treeRows),
    }),
    renderColumnFilterControls<NativeColumn<T, M>, NativeCell<T, M>>(
      { BooleanFilter: TableFilter, ColumnFilter: TableColumnFilter },
      props,
      {
        ...filterDraft,
        label,
        columns: table.getColumns,
        filtering,
        clearFilters,
        workspaceControls: () => workspaceControls,
        search: searchSlots?.controls,
        savedViews: savedViews(props, clientPaging.reset, SelectField),
      },
    ),
    () => ({
      controls: () => (
        <Show when={!table.treeRows && props.controls?.grouping !== false}>
          <GroupingSection configuration={props} table={table} label={label} />
        </Show>
      ),
    }),
    nativeColumnVisibility(props, table, label, editor),
    cellSelectionControls({
      selection,
      focus: () => tableElement?.focus({ preventScroll: true }),
      get messages() {
        return props.messages
      },
    }),
    formatting(props),
    nativeToolbarCommands<NativeColumn<T, M>, NativeCell<T, M>>(
      props,
      () => tableElement,
    ),
  ])
  return (
    <TableWorkspace
      messages={props.messages}
      class={['table-component', props.class]}
      fill={props.fill}
      toolbarLayout={props.toolbarLayout}
      controlsRef={(handle) => {
        workspaceControls = handle
      }}
      headerEnabled={props.headerEnabled}
      footerEnabled={props.footerEnabled ?? !isDetail}
      controlsEnabled={props.controlsEnabled ?? !isDetail}
      controlsResizable={props.controlsResizable}
      controlsSize={props.controlsSize}
      defaultControlsSize={props.defaultControlsSize}
      onControlsSizeChange={props.onControlsSizeChange}
      controlsPlacement={props.controlsPlacement}
      defaultControlsPlacement={props.defaultControlsPlacement}
      onControlsPlacementChange={props.onControlsPlacementChange}
      views={viewOptions()}
      controlsCollapsed={props.controlsCollapsed}
      defaultControlsCollapsed={props.defaultControlsCollapsed}
      onControlsCollapsedChange={props.onControlsCollapsedChange}
      label={props.title ?? messages.readOnlyTable}
      footer={<>{features.map((feature) => feature.footer?.())}</>}
      footerActions={features.map((feature) => feature.footerActions?.())}
      resultsHeader={
        props.titleVisible !== false ? (
          <span data-ui-text="system">
            {props.title ?? messages.readOnlyRecords}
          </span>
        ) : undefined
      }
      controlsHeader={features.map((feature) => feature.toolbar?.())}
      controls={features.map((feature) => feature.controls?.())}
    >
      <div
        class="table-scroll"
        tabindex={selection() ? -1 : 0}
        ref={(node) => {
          scrollElement = node
          scrollRef?.(node)
        }}
        role="region"
        aria-label={messages.results(props.title ?? messages.readOnlyRecords)}
      >
        <Table
          messages={props.messages}
          table={table}
          leadingColumns={leadingColumns()}
          trailing={trailing()}
          renderRow={
            leadingColumns().length || trailing() ? renderDataRow : undefined
          }
          selection={selection() ?? false}
          elementRef={(node) => {
            tableElement = node
          }}
          width={props.width}
          minWidth={props.minWidth}
          columnWidths={viewWidths()}
          cellWrap={props.cellWrap ?? 'ellipsis'}
          headerEnd={props.headerEnd}
          renderBody={props.renderBody}
          loadMore={loadMore()}
          rowIds={clientPaging.rows()}
          displayKeys={clientPaging.displayKeys()}
          columnAlignment={alignment()}
          accessibleLabel={props.title ?? messages.readOnlyRecords}
          grouped={grouped()}
          label={label}
          groupLabel={(id) => label(table.getColumn(id)!)}
          renderCell={props.renderCell}
          formatValue={props.formatValue}
          formatSummary={props.formatSummary}
          features={columnFeatures}
        />
        <Show when={!table.getFilteredRowIds().length && !loadMore()?.pending}>
          <Show
            when={props.emptyResults}
            fallback={
              <p>
                {table.getSourceIds().length
                  ? messages.noMatches
                  : messages.noRecords}
              </p>
            }
          >
            {(render) => (
              <div
                class="table-results-empty"
                ref={(node) => {
                  emptyResultsElement = node
                }}
              >
                {render()({
                  get filtered() {
                    return filterCount() > 0
                  },
                  clearFilters,
                })}
              </div>
            )}
          </Show>
        </Show>
      </div>
    </TableWorkspace>
  )
}
