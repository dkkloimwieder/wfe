import { postingCommands } from '../shared/inventory/postingFields'
import type { Navigate } from './routes'
import { formatDate } from '../shared/issue-workflow/formatDate'
import {
  effectFieldOrder,
  filterText,
  inventoryFields,
  recordFieldOrder,
  registerFields,
  registerFieldOrder,
  sortText,
  transactionActions,
} from './tableFields'
import type { EffectRow } from './tableFields'
import { createMemo, createSignal, For, Show, untrack } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { DropdownMenu } from '@wfe/components/dropdown-menu'
import { IconButton } from '@wfe/components/fields'
import { Icon } from '@wfe/components/icon'
import { iconEllipsis, iconX } from '@wfe/components/icons'
import type { CoreCell, NativeTableState } from '@wfe/components/table/core'
import {
  matchesReferenceFilter,
  type TableFilterCriteria,
} from '@wfe/components/table/column-filters'
import { LoadingArea } from '../shared/loading/LoadingArea'
import { createRowDetails } from '../shared/workspace/WorkspaceTable'
import type { TableView } from '@wfe/components/table/views'
import {
  WorkspaceTable,
  TableEmptyResults,
  StatusBadge,
  recordValue,
} from '../shared/workspace/WorkspaceTable'
export { StatusBadge }
import { localTableViews } from '../shared/controls/tableViewStorage'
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
  itemRecords,
  statuses,
} from '../shared/inventory/store'
import {
  referenceField,
  referenceSource,
  type ReferenceFields,
} from './referenceFilters'
import type {
  Command,
  Inventory,
  InventoryRow,
  RegisterRow,
  TraceTransaction,
} from '../shared/inventory/store'
import { TraceDetail } from './TraceDetail'

export type OpenPosting = (
  command: Command,
  rows: readonly InventoryRow[],
  restoreFocus?: () => HTMLElement | undefined,
) => void

function inventoryTableViews(tableId: string, views: readonly TableView[]) {
  return localTableViews(`inventory-mockup-${tableId}`, {
    initialViewId: 'all',
    systemViews: [{ id: 'all', name: 'All', state: { version: 1 } }, ...views],
  })
}

export function PostingActions(props: {
  rows: readonly InventoryRow[]
  openPosting: OpenPosting
  recordPage?: boolean
}) {
  let actions: HTMLButtonElement | undefined
  return (
    <DropdownMenu placement={props.recordPage ? 'bottom-end' : 'bottom-start'}>
      <DropdownMenu.Trigger
        as={IconButton}
        aria-label="Actions"
        title="Actions"
        ref={(node: HTMLButtonElement) => {
          actions = node
        }}
      >
        <Icon glyph={iconEllipsis} />
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content>
          <For each={props.recordPage ? commands : postingCommands}>
            {(command) => {
              const refusal = () =>
                props.recordPage && command === 'Merge'
                  ? undefined
                  : commandRefusal(command, props.rows)
              return (
                <DropdownMenu.Item
                  disabled={Boolean(refusal())}
                  onSelect={() =>
                    props.openPosting(
                      command,
                      command === 'inventory.open' ? [] : props.rows,
                      () => actions,
                    )
                  }
                >
                  <div>
                    <DropdownMenu.ItemLabel>
                      {props.recordPage
                        ? commandTitle(command)
                        : commandLabel(command)}
                    </DropdownMenu.ItemLabel>
                    <Show when={refusal()}>
                      {(reason) => (
                        <DropdownMenu.ItemDescription>
                          {reason()}
                        </DropdownMenu.ItemDescription>
                      )}
                    </Show>
                  </div>
                </DropdownMenu.Item>
              )
            }}
          </For>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu>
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

function renderFieldCell<Row>(
  cell: CoreCell<Row>,
  fields: ReturnType<typeof inventoryFields<Row>>,
  navigate: Navigate,
  transactionNumber?: (row: Row) => string,
) {
  const row = cell.row.original
  if (!row) return
  const value = scalarText(cell.getValue())
  const field = fields.byId.get(cell.column.id)
  if (!value) return '—'
  if (field?.kind === 'date')
    return <time datetime={value}>{formatDate(value)}</time>
  if (field?.display === 'status') return <StatusBadge value={value} />
  if (field?.display === 'available') return value === 'true' ? 'Yes' : 'No'
  const path = field?.display
  if (path === 'inventory' || path === 'transaction') {
    return (
      <InventoryRecordLink
        path={path}
        id={
          path === 'transaction' ? (transactionNumber?.(row) ?? value) : value
        }
        text={value}
        navigate={navigate}
      />
    )
  }
  return value
}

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
const recordTable = inventoryFields<InventoryRow>(recordFieldOrder)
const { columns: recordColumns } = recordTable

const recordColumnById = new Map(
  recordColumns.map((column) => [column.id, column]),
)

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
  const record = referenceField(
    'id',
    referenceSource(() => choices(props.store.records().map(({ id }) => id))),
  )
  const { columns, widths, alignment, filter, references } =
    inventoryFields<InventoryRow>(recordFieldOrder, { id: record })
  const result = delayedRead(() =>
    queryInventory(props.store.records(), criteria(), sorting(), references),
  )
  const selected = createMemo(() =>
    (result.value() ?? []).filter((row) => selection()[row.id]),
  )
  return (
    <WorkspaceTable
      title="Inventory"
      rows={result.value() ?? []}
      columns={columns}
      views={recordViews}
      toolbarLayout="nowrap"
      filter={({ id }) => filter(id)}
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
      clientPagination={{}}
      columnAlignment={alignment}
      columnWidths={widths}
      rowSelection={{
        get selected() {
          return selection()
        },
        onChange: setSelection,
        selectAll: 'page',
      }}
      toolbarActions={
        <PostingActions rows={selected()} openPosting={props.openPosting} />
      }
      resultsStatus={
        <Show when={result.pending() && result.value()?.length}>
          <LoadingArea over label="Loading inventory" />
        </Show>
      }
      bulkActions={
        <IconButton
          aria-label="Clear selection"
          title="Clear selection"
          onClick={() => setSelection({})}
        >
          <Icon glyph={iconX} />
        </IconButton>
      }
      emptyResults={(state) => (
        <Show
          when={!result.pending() || result.value()?.length}
          fallback={<LoadingArea label="Loading inventory" />}
        >
          <TableEmptyResults
            state={state}
            message={
              state.filtered
                ? 'No inventory matches these filters.'
                : 'No inventory yet.'
            }
          />
        </Show>
      )}
      renderCell={(cell) => renderFieldCell(cell, recordTable, props.navigate)}
    />
  )
}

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
  const fields = inventoryFields<RegisterRow>(registerFieldOrder, {
    id: transactionField,
    transactionId: transactionField,
  })
  return (
    <WorkspaceTable
      title="Transaction register"
      rows={result.value() ?? []}
      columns={fields.columns}
      views={transactionViews}
      filter={({ id }) => fields.filter(id)}
      clientPagination={{}}
      columnAlignment={fields.alignment}
      columnWidths={fields.widths}
      emptyResults={(state) => (
        <Show
          when={!result.pending()}
          fallback={<LoadingArea label="Loading transactions" />}
        >
          <TableEmptyResults
            state={state}
            message={
              state.filtered
                ? 'No transactions match these filters.'
                : 'No transactions yet.'
            }
          />
        </Show>
      )}
      renderCell={(cell) =>
        renderFieldCell(cell, fields, props.navigate, (row) => row.id)
      }
    />
  )
}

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
  'Inventory effects': inventoryTableViews('effects', effectSystemViews),
}
const traceTableViews = inventoryTableViews(
  'trace-transactions',
  effectSystemViews,
)

export function TraceTable(props: {
  transactions: readonly TraceTransaction[]
  navigate: Navigate
  toolbar?: JSX.Element
  resultsStatus?: JSX.Element
  extraFilters?: JSX.Element
  pending?: boolean
  empty?: string
  error?: string
}) {
  const byId = createMemo(
    () =>
      new Map(
        props.transactions.map((transaction) => [transaction.id, transaction]),
      ),
  )
  const rowDetails = createRowDetails({
    label: (id, open) => `${open ? 'Collapse' : 'Expand'} ${id}`,
    render: (id) => (
      <Show when={byId().get(id)}>
        {(transaction) => <TraceDetail transaction={transaction()} />}
      </Show>
    ),
  })
  const fields = inventoryFields<RegisterRow>(
    [
      registerFields.id,
      registerFields.action,
      registerFields.businessTime,
      registerFields.recordedTime,
      registerFields.reason,
      registerFields.user,
    ],
    {
      id: referenceField(
        'transactionId',
        referenceSource(() =>
          props.transactions.map(({ id, transactionId }) => ({
            value: transactionId,
            label: id,
          })),
        ),
      ),
    },
  )
  return (
    <WorkspaceTable
      title="Trace transactions"
      rows={props.transactions}
      columns={fields.columns}
      views={traceTableViews}
      filter={({ id }) => fields.filter(id)}
      toolbarLayout="nowrap"
      toolbarActions={props.toolbar}
      resultsStatus={props.resultsStatus}
      extraFilters={props.extraFilters}
      rowDetails={rowDetails}
      columnWidths={fields.widths}
      columnAlignment={fields.alignment}
      emptyResults={(state) => (
        <Show
          when={!props.pending}
          fallback={<LoadingArea label="Loading trace" />}
        >
          <TableEmptyResults
            state={state}
            message={
              props.error ??
              (state.filtered
                ? 'No transactions match these filters.'
                : (props.empty ?? 'No trace transactions found.'))
            }
          />
        </Show>
      )}
      renderCell={(cell) =>
        renderFieldCell(cell, fields, props.navigate, (row) => row.id)
      }
    />
  )
}

export function EffectTable(props: {
  effects: readonly EffectRow[]
  view: 'History' | 'Inventory effects'
  navigate: Navigate
  pending?: boolean
}) {
  const view = untrack(() => props.view)
  const title = view === 'History' ? 'Inventory changes' : view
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
  const fields = inventoryFields<EffectRow>(effectFieldOrder(view), {
    id: referenceField(
      'id',
      referenceSource(() => choices(props.effects.map(({ id }) => id))),
    ),
    inventory: referenceField('inventory', inventory),
    parentBefore: referenceField('parentBefore', inventory),
    parentAfter: referenceField('parentAfter', inventory),
    transaction: transactionField,
    transactionId: transactionField,
  })
  return (
    <WorkspaceTable
      title={title}
      rows={props.effects}
      columns={fields.columns}
      views={effectViews[view]}
      filter={({ id }) => fields.filter(id)}
      toolbarLayout="nowrap"
      columnWidths={fields.widths}
      columnAlignment={fields.alignment}
      resultsStatus={
        <Show when={props.pending && props.effects.length}>
          <LoadingArea over label={`Loading ${view.toLowerCase()}`} />
        </Show>
      }
      emptyResults={(state) => (
        <Show
          when={!props.pending || props.effects.length}
          fallback={<LoadingArea label={`Loading ${view.toLowerCase()}`} />}
        >
          <TableEmptyResults
            state={state}
            message={
              state.filtered
                ? 'No effects match these filters.'
                : 'No inventory effects found.'
            }
          />
        </Show>
      )}
      renderCell={(cell) =>
        renderFieldCell(cell, fields, props.navigate, (row) => row.transaction)
      }
    />
  )
}
