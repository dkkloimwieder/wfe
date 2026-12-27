import { createTraceToolbar } from '../shared/workspace/TraceToolbar'
import { createSignal, createUniqueId, Show } from 'solid-js'
import { LoadingArea } from '../shared/loading/LoadingArea'
import { EmptyState } from '@wfe/components/display'
import { Button, Field, Input, Label } from '@wfe/components/fields'
import { FormGrid } from '@wfe/components/form-layout'
import { NumberInput } from '@wfe/components/number-input'
import { SelectField } from '@wfe/components/select'
import { Tabs } from '@wfe/components/tabs'
import { ToggleGroup } from '@wfe/components/toggle'
import { ControlsPane } from '@wfe/components/table/controls-pane'
import {
  fieldValues,
  ledgerFields,
  recordFields,
  registerFields,
} from './tableFields'
import { RecordFields } from './RecordFields'
import { EffectTable, PostingActions, TraceTable } from './Tables'
import type { OpenPosting } from './Tables'
import type { Navigate } from './routes'
import { TraceViews } from './TraceViews'
import type { TraceTimelineScale, TraceView } from './TraceViews'
import {
  choices,
  delayedRead,
  directions,
  historyEffects,
  traceTransactions,
} from '../shared/inventory/store'
import type {
  Direction,
  Inventory,
  InventoryRow,
  TraceTransaction,
  Transaction,
} from '../shared/inventory/store'

function InventoryDetails(props: { row: InventoryRow }) {
  const {
    id,
    item,
    itemName,
    revision,
    unit,
    unitName,
    facility,
    facilityName,
    location,
    locationName,
    quantity,
    status,
    statusCode,
    available,
    type,
    typeCode,
    itemId,
    revisionId,
    facilityId,
    locationId,
    unitId,
    statusId,
    typeId,
    rowVersion,
    cursor,
  } = recordFields
  return (
    <FormGrid spacing="sections">
      <RecordFields
        title="Identity"
        fields={fieldValues(props.row, [
          id,
          item,
          itemName,
          revision,
          unit,
          unitName,
        ])}
      />
      <RecordFields
        title="Location"
        fields={fieldValues(props.row, [
          facility,
          facilityName,
          location,
          locationName,
        ])}
      />
      <RecordFields
        title="State"
        fields={fieldValues(props.row, [
          quantity,
          status,
          statusCode,
          available,
          type,
          typeCode,
        ])}
      />
      <RecordFields
        title="Record"
        fields={fieldValues(props.row, [
          itemId,
          revisionId,
          facilityId,
          locationId,
          unitId,
          statusId,
          typeId,
          rowVersion,
          cursor,
        ])}
      />
    </FormGrid>
  )
}

type TraceRequest = { direction: Direction; other: string; depth: number }
const traceViews = [
  { value: 'tree', label: 'Tree' },
  { value: 'timeline', label: 'Timeline' },
  { value: 'graph', label: 'Graph' },
  { value: 'table', label: 'Flat table' },
] as const
const emptyTrace = 'No trace transactions found.'

function traceSummary(
  id: string,
  request: TraceRequest,
  transactions: readonly TraceTransaction[],
  limited: boolean,
) {
  if (limited) return `Trace stopped at the ${request.depth}-step limit.`
  if (request.direction === 'Between records') {
    if (!transactions.length)
      return `${id} and ${request.other} are not linked.`
    return undefined
  }
  if (
    !transactions.some(({ effects }) =>
      effects.some(({ inventory }) => inventory !== id),
    )
  )
    return 'No additional records found.'
  return undefined
}

function Trace(props: {
  store: Inventory
  row: InventoryRow
  navigate: Navigate
}) {
  const [direction, setDirection] = createSignal<Direction>('All')
  const [other, setOther] = createSignal('')
  const [depth, setDepth] = createSignal<number | undefined>(12)
  const [invalid, setInvalid] = createSignal<string>()
  const [view, setView] = createSignal<TraceView | 'table'>('table')
  const [timelineScale, setTimelineScale] =
    createSignal<TraceTimelineScale>('sequential')
  const formId = createUniqueId()
  const [request, setRequest] = createSignal<TraceRequest>({
    direction: 'All',
    other: '',
    depth: 12,
  })
  const result = delayedRead(() => {
    const criteria = request()
    if (
      criteria.direction === 'Between records' &&
      !props.store.record(criteria.other)
    )
      return {
        error: 'The other inventory number was not found.',
      }
    const { transactions, limited } = traceTransactions(
      props.store.transactions(),
      props.row.id,
      criteria.direction,
      criteria.other,
      criteria.depth,
    )
    return {
      transactions,
      summary: traceSummary(props.row.id, criteria, transactions, limited),
    }
  })
  // The criteria live in the deferred controls pane, so the action button
  // reads the signals instead of relying on the form element.
  const trace = () => {
    if (result.pending()) return
    const steps = depth()
    const target = other().trim().toUpperCase()
    if (
      steps === undefined ||
      !Number.isInteger(steps) ||
      steps < 0 ||
      steps > 32
    )
      setInvalid('Enter a depth from 0 to 32 in Table controls.')
    else if (direction() === 'Between records' && !target)
      setInvalid('Enter the other inventory number in Table controls.')
    else {
      setInvalid(undefined)
      setRequest({ direction: direction(), other: target, depth: steps })
    }
  }

  const ViewControls = createTraceToolbar({
    direction: () => request().direction,
    onDirection(next) {
      setDirection(next)
      setInvalid(undefined)
      setRequest((previous) => ({ ...previous, direction: next }))
    },
    views: traceViews,
    view,
    onView: setView,
  })

  function TraceToolbar() {
    return (
      <>
        <ViewControls />
        <Show when={view() === 'timeline'}>
          <ToggleGroup
            aria-label="Timeline scale"
            items={[
              { value: 'sequential', label: 'Sequential' },
              { value: 'actual', label: 'Actual' },
            ]}
            value={timelineScale()}
            allowEmpty={false}
            onValueChange={(value) => {
              if (value === 'sequential' || value === 'actual')
                setTimelineScale(value)
            }}
          />
        </Show>
      </>
    )
  }

  function TraceStatus() {
    const message = () =>
      invalid() ?? (result.pending() ? undefined : result.value()?.summary)
    return (
      <Show when={message()}>
        <p role="status" class="table-results-empty">
          {message()}
        </p>
      </Show>
    )
  }

  function TraceCriteria() {
    return (
      <FormGrid
        as="form"
        id={formId}
        aria-label="Trace inventory"
        onSubmit={(event) => {
          event.preventDefault()
          trace()
        }}
      >
        <SelectField
          label="Direction"
          value={direction()}
          choices={choices(directions)}
          onValueChange={(value) => {
            const choice = directions.find((entry) => entry === value)
            if (choice) setDirection(choice)
          }}
        />
        <Show when={direction() === 'Between records'}>
          <Field>
            <Label>Other inventory number</Label>
            <Input required value={other()} onValueChange={setOther} />
          </Field>
        </Show>
        <Field>
          <Label>Depth</Label>
          <NumberInput
            required
            min={0}
            max={32}
            step={1}
            value={depth()}
            onValueChange={setDepth}
          />
        </Field>
        <Button type="submit" tone="primary" variant="filled">
          Trace inventory
        </Button>
      </FormGrid>
    )
  }

  const visualView = () => {
    const current = view()
    return current === 'table' ? undefined : current
  }
  const visualResult = () => {
    const transactions = result.value()?.transactions
    return !result.pending() && transactions?.length ? transactions : undefined
  }

  return (
    <Show
      when={visualView()}
      fallback={
        <TraceTable
          transactions={
            result.pending() ? [] : (result.value()?.transactions ?? [])
          }
          pending={result.pending()}
          empty={emptyTrace}
          error={result.value()?.error}
          navigate={props.navigate}
          toolbar={<TraceToolbar />}
          resultsStatus={<TraceStatus />}
          extraFilters={<TraceCriteria />}
        />
      }
    >
      {(mode) => (
        <ControlsPane
          class="table-component"
          label="Trace transactions"
          resultsHeader="Trace transactions"
          toolbarLayout="nowrap"
          fill={mode() === 'graph'}
          deferControls
          controlsHeader={<TraceToolbar />}
          controls={
            <div class="inventory-trace-criteria">
              <TraceCriteria />
            </div>
          }
        >
          <TraceStatus />
          <Show
            when={visualResult()}
            fallback={
              <div class="table-results-empty">
                <Show
                  when={!result.pending()}
                  fallback={<LoadingArea label="Loading trace" />}
                >
                  <EmptyState>
                    <div role="status">
                      {result.value()?.error ?? emptyTrace}
                    </div>
                  </EmptyState>
                </Show>
              </div>
            }
          >
            {(entry) => (
              <TraceViews
                view={mode()}
                transactions={entry()}
                sourceTransactions={props.store.transactions()}
                timelineScale={timelineScale()}
                navigate={props.navigate}
              />
            )}
          </Show>
        </ControlsPane>
      )}
    </Show>
  )
}

export function InventoryRecord(props: {
  row: InventoryRow
  store: Inventory
  navigate: Navigate
  openPosting: OpenPosting
}) {
  const history = delayedRead(() =>
    historyEffects(props.store.transactions(), props.row.id),
  )
  return (
    <Tabs fill data-form-panels="" defaultValue="details" panelMount="active">
      <Tabs.List
        aria-label="Inventory record sections"
        end={
          <PostingActions
            recordPage
            rows={[props.row]}
            openPosting={props.openPosting}
          />
        }
      >
        <Tabs.Trigger value="details">Details</Tabs.Trigger>
        <Tabs.Trigger value="history">History</Tabs.Trigger>
        <Tabs.Trigger value="trace">Trace</Tabs.Trigger>
      </Tabs.List>
      <Tabs.Content value="details">
        <InventoryDetails row={props.row} />
      </Tabs.Content>
      <Tabs.Content value="history" padding="none">
        <EffectTable
          view="History"
          effects={history.value() ?? []}
          pending={history.pending()}
          navigate={props.navigate}
        />
      </Tabs.Content>
      <Tabs.Content value="trace" padding="none">
        <Trace store={props.store} row={props.row} navigate={props.navigate} />
      </Tabs.Content>
    </Tabs>
  )
}

export function TransactionRecord(props: {
  transaction: Transaction
  navigate: Navigate
}) {
  const {
    action,
    actionCode,
    reason,
    reasonCode,
    memo,
    businessTime,
    recordedTime,
    user,
    userId,
    transactionId,
    actionId,
    reasonId,
  } = ledgerFields
  const row = () => ({
    ...props.transaction,
    count: props.transaction.effects.length,
  })
  return (
    <Tabs fill data-form-panels="" defaultValue="details" panelMount="active">
      <Tabs.List aria-label="Transaction sections">
        <Tabs.Trigger value="details">Details</Tabs.Trigger>
        <Tabs.Trigger value="effects">Effects</Tabs.Trigger>
      </Tabs.List>
      <Tabs.Content value="details">
        <FormGrid spacing="sections">
          <RecordFields
            title="Transaction"
            fields={fieldValues(row(), [
              registerFields.id,
              action,
              actionCode,
              reason,
              reasonCode,
              memo,
            ])}
          />
          <RecordFields
            title="Time"
            fields={fieldValues(row(), [businessTime, recordedTime])}
          />
          <RecordFields
            title="User"
            fields={fieldValues(row(), [user, userId])}
          />
          <RecordFields
            title="Record"
            fields={fieldValues(row(), [
              transactionId,
              actionId,
              reasonId,
              registerFields.count,
            ])}
          />
        </FormGrid>
      </Tabs.Content>
      <Tabs.Content value="effects" padding="none">
        <EffectTable
          view="Inventory effects"
          effects={props.transaction.effects}
          navigate={props.navigate}
        />
      </Tabs.Content>
    </Tabs>
  )
}
