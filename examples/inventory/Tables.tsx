import { createMemo, createSignal, For, Show, untrack } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { Badge, EmptyState, Spinner } from '@wfe/components/display'
import { Button } from '@wfe/components/fields'
import { Tooltip } from '@wfe/components/tooltip'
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
import {
  matchesReferenceFilter,
  stagedFilters,
} from '@wfe/components/table/column-filters'
import type {
  TableFilterConfig,
  TableFilterCriteria,
} from '@wfe/components/table/column-filters'
import { columnOrder } from '@wfe/components/table/column-order'
import { columnVisibility } from '@wfe/components/table/column-visibility'
import { controlsPane } from '@wfe/components/table/controls-pane'
import type { TableControlsHandle } from '@wfe/components/table/controls-pane'
import { cellSelection } from '@wfe/components/table/cell-selection'
import { clientPagination } from '@wfe/components/table/client-pagination'
import type { TableClientPagination } from '@wfe/components/table/client-pagination'
import { grouping } from '@wfe/components/table/grouping'
import { rowSelection } from '@wfe/components/table/row-selection'
import type { TableRowSelection } from '@wfe/components/table/row-selection'
import { sorting } from '@wfe/components/table/sort'
import { nativeToolbarCommands } from '@wfe/components/table/toolbar-commands'
import { views } from '@wfe/components/table/views'
import type { TableView, TableViewsOptions } from '@wfe/components/table/views'
import { localTableViews } from '../shared/controls/tableViewStorage'
import { formatDate } from '../shared/issue-workflow/formatDate'
import { RecordLink } from '../shared/issue-workflow/RecordLink'
import { scalarText } from '../shared/scalarText'
import {
  choices,
  commandLabel,
  commandRefusal,
  commands,
  commandTitle,
  delayedRead,
  facilityChoices,
  inventoryTypes,
  itemRecords,
  locationDirectory,
  reasons,
  revisions,
  statuses,
  units,
  users,
} from './store'
import {
  referenceColumns,
  referenceField,
  referenceSource,
  type ReferenceFields,
} from './referenceFilters'
import type {
  Command,
  Effect,
  HistoryEffect,
  Inventory,
  InventoryRow,
  RegisterRow,
  TraceEffect,
} from './store'

export type Navigate = (path: string) => void
export type OpenPosting = (
  command: Command,
  rows: readonly InventoryRow[],
  restoreFocus?: () => HTMLElement | undefined,
) => void

const postingCommands = [
  'inventory.open',
  'Adjust',
  'Move',
  'Status',
  'Split',
  'Merge',
] as const satisfies readonly Command[]
const transactionActions = postingCommands.map(commandTitle)

export function inventoryTableViews(
  tableId: string,
  views: readonly TableView[],
) {
  return localTableViews(`inventory-mockup-${tableId}`, {
    initialViewId: 'all',
    systemViews: [{ id: 'all', name: 'All', state: { version: 1 } }, ...views],
  })
}

function PostingButton(props: {
  label: string
  reason?: string
  onOpen: (trigger: HTMLButtonElement) => void
}) {
  return (
    <Tooltip openDelay={0} closeDelay={0}>
      <Tooltip.Trigger
        aria-disabled={props.reason ? 'true' : undefined}
        onClick={(event) => {
          if (!props.reason) props.onOpen(event.currentTarget)
        }}
      >
        {props.label}
      </Tooltip.Trigger>
      <Show when={props.reason}>
        {(reason) => (
          <Tooltip.Portal>
            <Tooltip.Content>{reason()}</Tooltip.Content>
          </Tooltip.Portal>
        )}
      </Show>
    </Tooltip>
  )
}

export function PostingActions(props: {
  rows: readonly InventoryRow[]
  openPosting: OpenPosting
  recordPage?: boolean
}) {
  return (
    <For each={props.recordPage ? commands : postingCommands}>
      {(command) => (
        <PostingButton
          label={
            props.recordPage ? commandTitle(command) : commandLabel(command)
          }
          reason={
            props.recordPage && command === 'Merge'
              ? undefined
              : commandRefusal(command, props.rows)
          }
          onOpen={(trigger) =>
            props.openPosting(
              command,
              command === 'inventory.open' ? [] : props.rows,
              () => trigger,
            )
          }
        />
      )}
    </For>
  )
}

type InventoryEmptyState = { filtered: boolean; clearFilters: () => void }

function InventoryEmptyResults(props: {
  state: InventoryEmptyState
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

const sortText = (left: unknown, right: unknown) =>
  scalarText(left).localeCompare(scalarText(right))
const filterText = (value: unknown, filter: unknown) =>
  scalarText(value).toLowerCase().includes(scalarText(filter).toLowerCase())
function numericValue(value: unknown) {
  if (typeof value === 'number') return value
  return typeof value === 'string' && value.trim() ? Number(value) : NaN
}
function filterNumber(value: unknown, filter: unknown) {
  if (!filter || typeof filter !== 'object' || !('operator' in filter))
    return true
  if (filter.operator !== 'between') return true
  const number = numericValue(value)
  return (
    Number.isFinite(number) &&
    (!('min' in filter) ||
      typeof filter.min !== 'number' ||
      number >= filter.min) &&
    (!('max' in filter) ||
      typeof filter.max !== 'number' ||
      number <= filter.max)
  )
}
function filterDate(value: unknown, filter: unknown) {
  if (!filter || typeof filter !== 'object') return true
  const date = new Date(scalarText(value))
  if (!Number.isFinite(date.getTime())) return false
  const day = [
    String(date.getFullYear()).padStart(4, '0'),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-')
  return (
    (!('start' in filter) ||
      typeof filter.start !== 'string' ||
      day >= filter.start) &&
    (!('end' in filter) || typeof filter.end !== 'string' || day <= filter.end)
  )
}
const filterRecordText = (value: unknown, filter: unknown) =>
  Array.isArray(filter)
    ? matchesReferenceFilter(value, filter)
    : filterText(value, filter)
const filterChoice = (value: unknown, filter: unknown) =>
  typeof filter === 'object' &&
  filter !== null &&
  'values' in filter &&
  Array.isArray(filter.values) &&
  filter.values.includes(scalarText(value))
const sortNumber = (left: unknown, right: unknown) =>
  Number(left ?? 0) - Number(right ?? 0)

function inventoryColumns<Row>(
  headers: Partial<Record<keyof Row & string, string>>,
  numeric: readonly (keyof Row & string)[],
  dates: readonly (keyof Row & string)[] = [],
  freeText: readonly (keyof Row & string)[] = [],
): NativeColumnDef<Row>[] {
  const fields = Object.entries(headers) as [keyof Row & string, string][]
  return fields.map(([id, header]) => {
    const number = numeric.includes(id)
    const date = dates.includes(id)
    const text = freeText.includes(id)
    return {
      id,
      header,
      accessorKey: id,
      accessorFn: number
        ? (row) => {
            const value = numericValue(row[id])
            return Number.isFinite(value) ? value : undefined
          }
        : undefined,
      aggregation: number
        ? { type: 'number', default: id === 'quantity' ? 'sum' : 'none' }
        : date
          ? { type: 'date', default: 'range' }
          : { type: text ? 'text' : 'record', default: 'none' },
      sortFn: number ? sortNumber : sortText,
      filterFn: number
        ? filterNumber
        : date
          ? filterDate
          : text
            ? filterText
            : filterRecordText,
    }
  })
}

function inventoryWidths(
  columns: readonly { id: string }[],
  widths: Readonly<Record<string, string>>,
) {
  return Object.fromEntries(
    columns.map(({ id }) => [id, widths[id] ?? '11rem']),
  )
}

function InventoryRecordLink(props: {
  path: 'inventory' | 'transaction'
  id: string
  text?: string
  navigate: Navigate
}) {
  return (
    <RecordLink
      path={props.path}
      id={props.id}
      text={props.text ?? props.id}
      label={props.text ?? props.id}
      onOpen={(id) => props.navigate(`/${props.path}/${id}`)}
    />
  )
}

function Time(props: { value: string }) {
  return <time datetime={props.value}>{formatDate(props.value)}</time>
}

type InventoryTableDisplayProps<Row> = {
  rows: readonly Row[]
  columns: readonly NativeColumnDef<Row>[]
  title: string
  views: TableViewsOptions
  toolbarLayout?: 'wrap'
  toolbarActions?: JSX.Element
  bulkActions?: JSX.Element
  extraFilters?: JSX.Element
  columnWidths: TableColumnWidths
  columnAlignment: TableColumnAlignments
  clientPagination?: TableClientPagination
  rowSelection?: TableRowSelection
  filter: (column: CoreColumn<Row>) => TableFilterConfig | undefined
  emptyResults: (state: InventoryEmptyState) => JSX.Element
  renderCell: (cell: CoreCell<Row>) => JSX.Element
  query?: {
    sourceRows: readonly Row[]
    criteria: TableFilterCriteria
    onApply: (criteria: TableFilterCriteria) => void
    sorting: NativeTableState['sorting']
    onSort: (sorting: NativeTableState['sorting']) => void
  }
}

function InventoryTableDisplay<Row extends { id: string }>(
  props: InventoryTableDisplayProps<Row>,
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
  >([])
  const [groupColumns, setGroupColumns] = createSignal<string[]>([])
  const activeSorting = () => query?.sorting ?? localSorting()
  const criteria = () => query?.criteria ?? localCriteria()
  const apply = (next: TableFilterCriteria) => {
    if (query) query.onApply(next)
    else setLocalCriteria(next)
  }
  const records = createMemo(() => {
    const rows = props.rows
    return {
      ids: rows.map(({ id }) => id),
      byId: new Map(rows.map((row) => [row.id, row])),
    }
  })
  const pagination = untrack(() => props.clientPagination)
  let tableElement: HTMLTableElement | undefined
  let controls: TableControlsHandle | undefined
  const features: TableFeature<CoreColumn<Row>, CoreCell<Row>>[] = [
    controlsPane({
      class: 'table-component',
      get resultsHeader() {
        return props.title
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
    columnVisibility(),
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
  features.push(cellSelection({ controls: true }))
  const table = createTableCore({
    get columns() {
      return props.columns
    },
    source: { ids: () => records().ids, get: (id) => records().byId.get(id) },
    features,
  })
  return (
    <DisplayTable
      table={table}
      accessibleLabel={props.title}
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

const recordHeaders = {
  id: 'Inventory number',
  item: 'Item number',
  quantity: 'Quantity',
  unit: 'Unit',
  status: 'Status',
  itemName: 'Item name',
  revision: 'Revision',
  facility: 'Facility',
  facilityName: 'Facility name',
  location: 'Location',
  locationName: 'Location name',
  unitName: 'Unit name',
  type: 'Type',
  available: 'Available',
  itemId: 'Item ID',
  revisionId: 'Revision ID',
  facilityId: 'Facility ID',
  locationId: 'Location ID',
  unitId: 'Unit ID',
  typeId: 'Type ID',
  typeCode: 'Type code',
  statusId: 'Status ID',
  statusCode: 'Status code',
  rowVersion: 'Row version',
  cursor: 'Cursor',
} satisfies Record<keyof InventoryRow, string>
const recordViews = inventoryTableViews(
  'inventory',
  statuses.map((status) => ({
    id: status,
    name: status,
    state: {
      version: 1,
      columnFilters: [
        { id: 'status', value: { operator: 'in', values: [status] } },
      ],
    },
  })),
)
const recordViewStorage = recordViews.storage
function migrateRecordView(view: TableView): TableView {
  const columnFilters = view.state.columnFilters
  if (!columnFilters) return view
  return {
    ...view,
    state: {
      ...view.state,
      columnFilters: columnFilters
        .filter(
          ({ id, value }) =>
            id !== 'quantity' ||
            (typeof value === 'object' &&
              value !== null &&
              'operator' in value &&
              value.operator === 'between'),
        )
        .map((filter) => {
          const { id, value } = filter
          if (
            typeof value !== 'object' ||
            value === null ||
            !('operator' in value) ||
            value.operator !== 'in' ||
            !Array.isArray(value.values)
          )
            return filter
          const codes = value.values.filter(
            (code: unknown): code is string => typeof code === 'string',
          )
          if (id === 'locationId') return { id, value: codes }
          const records =
            id === 'item'
              ? itemRecords
              : id === 'facility'
                ? facilityChoices
                : undefined
          if (!records) return filter
          return {
            id,
            value: codes.map(
              (code) =>
                records.find(({ label }) => label.split(' · ')[0] === code)
                  ?.value ?? code,
            ),
          }
        }),
    },
  }
}
recordViews.storage = {
  ...recordViewStorage,
  async list(signal) {
    const list = await recordViewStorage.list(signal)
    return { ...list, views: list.views.map(migrateRecordView) }
  },
  subscribe(listener) {
    return (
      recordViewStorage.subscribe?.((list) =>
        listener({ ...list, views: list.views.map(migrateRecordView) }),
      ) ?? (() => {})
    )
  },
}
const recordColumns = inventoryColumns<InventoryRow>(recordHeaders, [
  'quantity',
  'typeId',
  'statusId',
  'rowVersion',
])
const recordWidths = inventoryWidths(recordColumns, {
  id: '12rem',
  item: '9rem',
  itemName: '14rem',
  quantity: '7rem',
  unit: '6rem',
  status: '9rem',
  facilityName: '14rem',
  locationName: '14rem',
  itemId: '22rem',
  revisionId: '22rem',
  facilityId: '22rem',
  locationId: '22rem',
  unitId: '22rem',
})
const locationSource = referenceSource(locationDirectory)
const itemField = referenceField('itemId', referenceSource(itemRecords))
const facilityField = referenceField(
  'facilityId',
  referenceSource(facilityChoices),
)
const unitField = referenceField('unitId', referenceSource(units))
const userField = referenceField('userId', referenceSource(users))
const revisionSource = referenceSource(revisions)

const enumFilter = (values: readonly string[]) => ({
  kind: 'multi-select' as const,
  choices: choices(values),
})
const statusFilter = enumFilter(statuses)
const typeFilter = enumFilter(inventoryTypes)
const reasonFilter = enumFilter(reasons.map(({ name }) => name))
const recordFilters: Readonly<Record<string, TableFilterConfig>> = {
  available: { kind: 'boolean' },
  status: statusFilter,
  type: typeFilter,
}
const locationField = referenceField('locationId', locationSource)
const revisionField = referenceField('revisionId', revisionSource)

function inventoryReferences(store: Inventory): ReferenceFields<InventoryRow> {
  const inventory = referenceField(
    'id',
    referenceSource(() => choices(store.records().map(({ id }) => id))),
  )
  return {
    id: inventory,
    item: itemField,
    itemId: itemField,
    itemName: itemField,
    facility: facilityField,
    facilityId: facilityField,
    facilityName: facilityField,
    location: locationField,
    locationId: locationField,
    locationName: locationField,
    revision: revisionField,
    revisionId: revisionField,
    unit: unitField,
    unitId: unitField,
    unitName: unitField,
  }
}
const recordColumnById = new Map(
  recordColumns.map((column) => [column.id, column]),
)

function recordValue<Row>(row: Row, column: NativeColumnDef<Row>) {
  return column.accessorFn
    ? column.accessorFn(row)
    : column.accessorKey === undefined
      ? undefined
      : row[column.accessorKey]
}

function queryInventory(
  rows: readonly InventoryRow[],
  { globalFilter, columnFilters }: TableFilterCriteria,
  sorting: NativeTableState['sorting'],
  references: ReferenceFields<InventoryRow>,
) {
  const search = globalFilter.trim().toLowerCase()
  const matching = rows.filter((row) => {
    if (
      search &&
      !recordColumns.some((column) => {
        const value =
          column.accessorKey === undefined ? undefined : row[column.accessorKey]
        return typeof value === 'string' && value.toLowerCase().includes(search)
      })
    )
      return false
    return columnFilters.every(({ id, value }) => {
      const column = recordColumnById.get(id)
      if (!column) return true
      const field = recordValue(row, column)
      const reference = references[id]
      if (reference && Array.isArray(value))
        return matchesReferenceFilter(row[reference.key], value)
      if (id === 'id') return row.id === scalarText(value).trim().toUpperCase()
      if (typeof value === 'boolean') return field === value
      return typeof value === 'object' &&
        value !== null &&
        'values' in value &&
        Array.isArray(value.values)
        ? value.values.includes(field)
        : (column.filterFn ?? filterText)(field, value)
    })
  })
  return matching.sort((left, right) => {
    for (const { id, desc } of sorting) {
      const column = recordColumnById.get(id)
      if (!column) continue
      const order = (column.sortFn ?? sortText)(
        recordValue(left, column),
        recordValue(right, column),
      )
      if (order) return desc ? -order : order
    }
    return 0
  })
}

export function InventoryTable(props: {
  store: Inventory
  navigate: Navigate
  openPosting: OpenPosting
}) {
  const [criteria, setCriteria] = createSignal<TableFilterCriteria>({
    globalFilter: '',
    columnFilters: [],
  })
  const [sorting, setSorting] = createSignal<NativeTableState['sorting']>([])
  const [selection, setSelection] = createSignal<
    Readonly<Record<string, boolean>>
  >({})
  const references = inventoryReferences(untrack(() => props.store))
  const result = delayedRead(() =>
    queryInventory(props.store.records(), criteria(), sorting(), references),
  )
  const selected = createMemo(() =>
    (result.value() ?? []).filter((row) => selection()[row.id]),
  )
  return (
    <InventoryTableDisplay
      title="Inventory"
      rows={result.value() ?? []}
      columns={recordColumns}
      views={recordViews}
      toolbarLayout="wrap"
      filter={({ id }) => references[id]?.config ?? recordFilters[id]}
      query={{
        get sourceRows() {
          return props.store.records()
        },
        get criteria() {
          return criteria()
        },
        onApply(next) {
          setSelection({})
          setCriteria(next)
        },
        get sorting() {
          return sorting()
        },
        onSort: setSorting,
      }}
      clientPagination={{
        pageSizes: [10, 25, 50],
      }}
      columnAlignment={{
        quantity: 'right',
        typeId: 'right',
        statusId: 'right',
        rowVersion: 'right',
      }}
      columnWidths={recordWidths}
      rowSelection={{
        get selected() {
          return selection()
        },
        onChange: setSelection,
        selectAll: 'page',
      }}
      toolbarActions={
        <>
          <PostingActions rows={selected()} openPosting={props.openPosting} />
          <Show when={result.pending() && result.value()}>
            <Spinner aria-label="Loading inventory" />
          </Show>
        </>
      }
      bulkActions={
        <Button onClick={() => setSelection({})}>Clear selection</Button>
      }
      emptyResults={(state) => (
        <Show
          when={!result.pending()}
          fallback={<Spinner aria-label="Loading inventory" />}
        >
          <InventoryEmptyResults
            state={state}
            message={
              state.filtered
                ? 'No inventory matches these filters.'
                : 'No inventory yet.'
            }
          />
        </Show>
      )}
      renderCell={(cell) => {
        const row = cell.row.original
        if (!row) return
        switch (cell.column.id) {
          case 'id':
            return (
              <InventoryRecordLink
                path="inventory"
                id={row.id}
                navigate={props.navigate}
              />
            )
          case 'status':
            return <StatusBadge value={row.status} />
          case 'available':
            return row.available ? 'Yes' : 'No'
          default:
            return scalarText(cell.getValue()) || '—'
        }
      }}
    />
  )
}

const transactionHeaders = {
  id: 'Transaction number',
  businessTime: 'Business time',
  recordedTime: 'Recorded time',
  action: 'Action',
  reason: 'Reason',
  user: 'User',
  memo: 'Memo',
  count: 'Effects',
  transactionId: 'Transaction ID',
  actionId: 'Action ID',
  actionCode: 'Action code',
  reasonId: 'Reason ID',
  reasonCode: 'Reason code',
  userId: 'User ID',
} satisfies Record<keyof RegisterRow, string>
const transactionViews = inventoryTableViews(
  'transactions',
  transactionActions.map((action) => ({
    id: action,
    name: action,
    state: {
      version: 1,
      columnFilters: [
        { id: 'action', value: { operator: 'in', values: [action] } },
      ],
    },
  })),
)
const transactionActionFilter = enumFilter(transactionActions)
const transactionColumns = inventoryColumns<RegisterRow>(
  transactionHeaders,
  ['count', 'actionId', 'reasonId'],
  ['businessTime', 'recordedTime'],
  ['memo'],
).map((column) =>
  ['action', 'reason'].includes(column.id)
    ? { ...column, filterFn: filterChoice }
    : column,
)
const transactionWidths = inventoryWidths(transactionColumns, {
  id: '13rem',
  businessTime: '15rem',
  recordedTime: '15rem',
  memo: '20rem',
  transactionId: '22rem',
  userId: '22rem',
})

export function TransactionsTable(props: {
  store: Inventory
  navigate: Navigate
}) {
  const result = delayedRead(props.store.register)
  const transactionField = referenceField(
    'transactionId',
    referenceSource(() =>
      props.store.register().map(({ id, transactionId }) => ({
        value: transactionId,
        label: id,
      })),
    ),
  )
  const references: ReferenceFields<RegisterRow> = {
    id: transactionField,
    transactionId: transactionField,
    user: userField,
    userId: userField,
  }
  const fixedFilters: Readonly<Record<string, TableFilterConfig>> = {
    action: transactionActionFilter,
    reason: reasonFilter,
  }
  const columns = referenceColumns(transactionColumns, references)
  return (
    <InventoryTableDisplay
      title="Transaction register"
      rows={result.value() ?? []}
      columns={columns}
      views={transactionViews}
      filter={({ id }) => references[id]?.config ?? fixedFilters[id]}
      clientPagination={{ pageSizes: [10, 25, 50] }}
      columnAlignment={{ count: 'right', actionId: 'right', reasonId: 'right' }}
      columnWidths={transactionWidths}
      emptyResults={(state) => (
        <Show
          when={!result.pending()}
          fallback={<Spinner aria-label="Loading transactions" />}
        >
          <InventoryEmptyResults
            state={state}
            message={
              state.filtered
                ? 'No transactions match these filters.'
                : 'No transactions yet.'
            }
          />
        </Show>
      )}
      renderCell={(cell) => {
        const row = cell.row.original
        if (!row) return
        switch (cell.column.id) {
          case 'id':
          case 'transactionId':
            return (
              <InventoryRecordLink
                path="transaction"
                id={row.id}
                text={scalarText(cell.getValue())}
                navigate={props.navigate}
              />
            )
          case 'businessTime':
          case 'recordedTime':
            return <Time value={scalarText(cell.getValue())} />
          default:
            return scalarText(cell.getValue()) || '—'
        }
      }}
    />
  )
}

const effectHeaders = {
  inventory: 'Inventory number',
  transaction: 'Transaction number',
  user: 'User',
  businessTime: 'Business time',
  recordedTime: 'Recorded time',
  action: 'Action',
  line: 'Line number',
  reason: 'Reason',
  item: 'Item number',
  itemName: 'Item name',
  facility: 'Facility',
  change: 'Change',
  quantityBefore: 'Quantity before',
  quantityAfter: 'Quantity after',
  quantityDelta: 'Quantity delta',
  unit: 'Unit',
  locationBefore: 'Location before',
  locationAfter: 'Location after',
  statusBefore: 'Status before',
  statusAfter: 'Status after',
  revisionBefore: 'Revision before',
  revisionAfter: 'Revision after',
  memo: 'Memo',
  effectMemo: 'Effect memo',
  id: 'Effect ID',
  transactionId: 'Transaction ID',
  actionId: 'Action ID',
  actionCode: 'Action code',
  reasonId: 'Reason ID',
  reasonCode: 'Reason code',
  userId: 'User ID',
  reference: 'Reference',
  locationIdBefore: 'Location ID before',
  locationIdAfter: 'Location ID after',
  parentBefore: 'Parent inventory before',
  parentAfter: 'Parent inventory after',
  statusIdBefore: 'Status ID before',
  statusIdAfter: 'Status ID after',
  statusCodeBefore: 'Status code before',
  statusCodeAfter: 'Status code after',
  typeIdBefore: 'Type ID before',
  typeIdAfter: 'Type ID after',
  typeCodeBefore: 'Type code before',
  typeCodeAfter: 'Type code after',
  revisionIdBefore: 'Revision ID before',
  revisionIdAfter: 'Revision ID after',
} satisfies Record<
  Exclude<keyof Effect, 'itemId' | 'facilityId' | 'unitId'>,
  string
>

type EffectRow = Effect &
  Partial<
    Pick<HistoryEffect, 'cursor'> & Pick<TraceEffect, 'direction' | 'depth'>
  >

const effectSystemViews = [
  {
    id: 'latest',
    name: 'Latest recorded first',
    state: { version: 1, sorting: [{ id: 'recordedTime', desc: true }] },
  },
  {
    id: 'by-user',
    name: 'By user',
    state: { version: 1, sorting: [{ id: 'user', desc: false }] },
  },
] as const satisfies readonly TableView[]
const effectViews = {
  History: inventoryTableViews('history', effectSystemViews),
  Trace: inventoryTableViews('trace', effectSystemViews),
  'Inventory effects': inventoryTableViews('effects', effectSystemViews),
}
const effectFilters: Readonly<Record<string, TableFilterConfig>> = {
  action: transactionActionFilter,
  reason: reasonFilter,
  statusBefore: statusFilter,
  statusAfter: statusFilter,
}

export function EffectTable(props: {
  effects: readonly EffectRow[]
  view: 'History' | 'Trace' | 'Inventory effects'
  navigate: Navigate
  toolbar?: JSX.Element
  extraFilters?: JSX.Element
  pending?: boolean
  empty?: string
  error?: string
}) {
  const view = untrack(() => props.view)
  const title =
    view === 'History'
      ? 'Inventory changes'
      : view === 'Trace'
        ? 'Related inventory effects'
        : view
  const columns = inventoryColumns<EffectRow>(
    {
      // Trace leads with each record's distance and direction.
      ...(view === 'Trace'
        ? {
            inventory: effectHeaders.inventory,
            depth: 'Depth',
            direction: 'Direction',
          }
        : {}),
      ...effectHeaders,
      ...(view === 'History' ? { cursor: 'Cursor' } : {}),
    },
    [
      'line',
      'quantityBefore',
      'quantityAfter',
      'quantityDelta',
      'actionId',
      'reasonId',
      'statusIdBefore',
      'statusIdAfter',
      'typeIdBefore',
      'typeIdAfter',
      'depth',
    ],
    ['businessTime', 'recordedTime'],
    ['memo', 'effectMemo'],
  )
  const widths = inventoryWidths(columns, {
    inventory: '12rem',
    transaction: '13rem',
    businessTime: '15rem',
    recordedTime: '15rem',
    itemName: '14rem',
    memo: '20rem',
    effectMemo: '20rem',
    id: '22rem',
    transactionId: '22rem',
    userId: '22rem',
    locationIdBefore: '22rem',
    locationIdAfter: '22rem',
    parentBefore: '15rem',
    parentAfter: '15rem',
    statusCodeBefore: '13rem',
    statusCodeAfter: '13rem',
    revisionIdBefore: '22rem',
    revisionIdAfter: '22rem',
    cursor: '22rem',
  })
  const inventory = referenceSource(() =>
    choices([
      ...new Set(
        props.effects.flatMap(({ inventory, parentBefore, parentAfter }) =>
          [inventory, parentBefore, parentAfter].filter(
            (id): id is string => id !== undefined,
          ),
        ),
      ),
    ]),
  )
  const transactionSource = createMemo(() =>
    referenceSource([
      ...new Map(
        props.effects.map(({ transactionId, transaction }) => [
          transactionId,
          { value: transactionId, label: transaction },
        ]),
      ).values(),
    ]),
  )
  const transactionField = {
    key: 'transactionId' as const,
    get config() {
      return transactionSource()
    },
  }
  const beforeLocation = referenceField('locationIdBefore', locationSource)
  const afterLocation = referenceField('locationIdAfter', locationSource)
  const beforeRevision = referenceField('revisionIdBefore', revisionSource)
  const afterRevision = referenceField('revisionIdAfter', revisionSource)
  const references: ReferenceFields<EffectRow> = {
    id: referenceField(
      'id',
      referenceSource(() => choices(props.effects.map(({ id }) => id))),
    ),
    inventory: referenceField('inventory', inventory),
    parentBefore: referenceField('parentBefore', inventory),
    parentAfter: referenceField('parentAfter', inventory),
    transaction: transactionField,
    transactionId: transactionField,
    user: userField,
    userId: userField,
    item: itemField,
    itemName: itemField,
    facility: facilityField,
    unit: unitField,
    locationBefore: beforeLocation,
    locationIdBefore: beforeLocation,
    locationAfter: afterLocation,
    locationIdAfter: afterLocation,
    revisionBefore: beforeRevision,
    revisionIdBefore: beforeRevision,
    revisionAfter: afterRevision,
    revisionIdAfter: afterRevision,
  }
  const configuredColumns = referenceColumns(
    columns.map((column) =>
      effectFilters[column.id] ? { ...column, filterFn: filterChoice } : column,
    ),
    references,
  )
  return (
    <InventoryTableDisplay
      title={title}
      rows={props.effects}
      columns={configuredColumns}
      views={effectViews[view]}
      filter={({ id }) => references[id]?.config ?? effectFilters[id]}
      toolbarLayout="wrap"
      toolbarActions={props.toolbar}
      extraFilters={props.extraFilters}
      columnWidths={widths}
      columnAlignment={{
        change: 'right',
        quantityBefore: 'right',
        quantityAfter: 'right',
        quantityDelta: 'right',
        line: 'right',
        reference: 'right',
        depth: 'right',
        actionId: 'right',
        reasonId: 'right',
        statusIdBefore: 'right',
        statusIdAfter: 'right',
        typeIdBefore: 'right',
        typeIdAfter: 'right',
      }}
      emptyResults={(state) => (
        <Show
          when={!props.pending}
          fallback={<Spinner aria-label={`Loading ${view.toLowerCase()}`} />}
        >
          <InventoryEmptyResults
            state={state}
            message={
              props.error ??
              (state.filtered
                ? 'No effects match these filters.'
                : (props.empty ?? 'No inventory effects found.'))
            }
          />
        </Show>
      )}
      renderCell={(cell) => {
        const row = cell.row.original
        if (!row) return
        const value = scalarText(cell.getValue())
        switch (cell.column.id) {
          case 'businessTime':
          case 'recordedTime':
            return <Time value={value} />
          case 'transaction':
          case 'transactionId':
            return (
              <InventoryRecordLink
                path="transaction"
                id={row.transaction}
                text={value}
                navigate={props.navigate}
              />
            )
          case 'inventory':
          case 'parentBefore':
          case 'parentAfter':
            return value ? (
              <InventoryRecordLink
                path="inventory"
                id={value}
                navigate={props.navigate}
              />
            ) : (
              '—'
            )
          case 'statusBefore':
          case 'statusAfter':
            return value ? <StatusBadge value={value} /> : '—'
          default:
            return value || '—'
        }
      }}
    />
  )
}
