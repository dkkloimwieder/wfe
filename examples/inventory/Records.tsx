import { createSignal, createUniqueId, For, onSettled, Show } from 'solid-js'
import { EmptyState, Spinner } from '@wfe/components/display'
import { Button, Field, FieldValue, Input, Label } from '@wfe/components/fields'
import { FieldGroup, FormActions, FormGrid } from '@wfe/components/form-layout'
import { NumberInput } from '@wfe/components/number-input'
import { SelectField } from '@wfe/components/select'
import { Tabs } from '@wfe/components/tabs'
import { ControlsPane } from '@wfe/components/table/controls-pane'
import { ToggleGroup } from '@wfe/components/toggle'
import { formatDate } from '../shared/issue-workflow/formatDate'
import { EffectTable, PostingActions } from './Tables'
import type { Navigate, OpenPosting } from './Tables'
import { TraceViews } from './TraceViews'
import type { TraceView } from './TraceViews'
import {
  choices,
  delayedRead,
  directions,
  historyEffects,
  traceEffects,
} from './store'
import type {
  Direction,
  Inventory,
  InventoryRow,
  TraceEffect,
  Transaction,
} from './store'

function RecordFields(props: {
  title: string
  fields: readonly (readonly [string, string | number | undefined])[]
}) {
  return (
    <FieldGroup title={props.title} columns={3}>
      <For each={props.fields} keyed={false}>
        {(field) => (
          <Field readonly>
            <Label>{field()[0]}</Label>
            <FieldValue
              value={field()[1]}
              // Quantities and other number text align at the end.
              align={
                /^[-+]?\d[\d,.]*$/.test(String(field()[1] ?? ''))
                  ? 'end'
                  : undefined
              }
            />
          </Field>
        )}
      </For>
    </FieldGroup>
  )
}

function InventoryDetails(props: {
  row: InventoryRow
  openPosting: OpenPosting
}) {
  return (
    <FormGrid>
      {/* Record actions act on this record, above its details. */}
      <FormActions role="group" aria-label="Record actions">
        <PostingActions
          recordPage
          rows={[props.row]}
          openPosting={props.openPosting}
        />
      </FormActions>
      <RecordFields
        title="Identity"
        fields={[
          ['Inventory number', props.row.id],
          ['Item number', props.row.item],
          ['Item name', props.row.itemName],
          ['Revision', props.row.revision],
          ['Unit', props.row.unit],
          ['Unit name', props.row.unitName],
        ]}
      />
      <RecordFields
        title="Location"
        fields={[
          ['Facility', props.row.facility],
          ['Facility name', props.row.facilityName],
          ['Location', props.row.location],
          ['Location name', props.row.locationName],
        ]}
      />
      <RecordFields
        title="State"
        fields={[
          ['Quantity', props.row.quantity],
          ['Status', props.row.status],
          ['Status code', props.row.statusCode],
          ['Available', props.row.available ? 'Yes' : 'No'],
          ['Type', props.row.type],
          ['Type code', props.row.typeCode],
        ]}
      />
      <RecordFields
        title="Record"
        fields={[
          ['Item ID', props.row.itemId],
          ['Revision ID', props.row.revisionId],
          ['Facility ID', props.row.facilityId],
          ['Location ID', props.row.locationId],
          ['Unit ID', props.row.unitId],
          ['Status ID', props.row.statusId],
          ['Type ID', props.row.typeId],
          ['Row version', props.row.rowVersion],
          ['Cursor', props.row.cursor],
        ]}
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
const emptyTrace = 'No related inventory effects found.'

function plural(count: number, word: string) {
  return `${count} ${word}${count === 1 ? '' : 's'}`
}

function traceSummary(
  id: string,
  request: TraceRequest,
  effects: readonly TraceEffect[],
) {
  const steps = plural(request.depth, 'step')
  if (request.direction === 'Between records') {
    if (!effects.length)
      return `${id} and ${request.other} are not linked within ${steps}.`
    const distance = Math.max(...effects.map(({ depth }) => depth))
    return `${id} links to ${request.other} in ${plural(distance, 'step')}.`
  }
  const related = new Set(
    effects.flatMap(({ inventory }) => (inventory === id ? [] : [inventory])),
  ).size
  const direction = request.direction.toLowerCase()
  return related
    ? `Found ${plural(related, 'related record')} ${direction} within ${steps}.`
    : `No related records ${direction} within ${steps}. Showing ${id} only.`
}

function Trace(props: {
  store: Inventory
  row: InventoryRow
  navigate: Navigate
}) {
  const [direction, setDirection] = createSignal<Direction>('Backward')
  const [other, setOther] = createSignal('')
  const [depth, setDepth] = createSignal<number | undefined>(12)
  const [invalid, setInvalid] = createSignal<string>()
  const [view, setView] = createSignal<TraceView | 'table'>('table')
  let restoreViewFocus = false
  const formId = createUniqueId()
  const [request, setRequest] = createSignal<TraceRequest>({
    direction: 'Backward',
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
    const transactions = props.store.transactions()
    const effects = traceEffects(
      transactions,
      props.row.id,
      criteria.direction,
      criteria.other,
      criteria.depth,
    )
    return {
      trace: { effects, transactions, direction: criteria.direction },
      summary: traceSummary(props.row.id, criteria, effects),
    }
  })
  // The criteria live in the deferred controls pane, so the toolbar button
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

  function TraceToolbar() {
    let group: HTMLDivElement | undefined
    onSettled(() => {
      // The table and visual results use separate workspace instances.
      if (!restoreViewFocus || !group?.isConnected) return
      restoreViewFocus = false
      group.querySelector<HTMLButtonElement>('[aria-pressed="true"]')?.focus()
    })
    return (
      <>
        {/* Pending runs are ignored, so the button keeps focus. */}
        <Button
          type="submit"
          form={formId}
          onClick={(event) => {
            event.preventDefault()
            trace()
          }}
        >
          Trace inventory
        </Button>
        <ToggleGroup
          aria-label="Trace view"
          items={traceViews}
          value={view()}
          allowEmpty={false}
          ref={(element) => {
            group = element
          }}
          onValueChange={(value) => {
            const next = traceViews.find((item) => item.value === value)?.value
            if (!next) return
            restoreViewFocus = (next === 'table') !== (view() === 'table')
            setView(next)
          }}
        />
        <span class="inventory-trace-status" role="status">
          {invalid() ??
            (result.pending() ? 'Tracing inventory…' : result.value()?.summary)}
        </span>
      </>
    )
  }

  function TraceCriteria() {
    return (
      <form
        id={formId}
        aria-label="Trace inventory"
        onSubmit={(event) => {
          event.preventDefault()
          trace()
        }}
      >
        <FormGrid columns={1}>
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
        </FormGrid>
      </form>
    )
  }

  const visualView = () => {
    const current = view()
    return current === 'table' ? undefined : current
  }
  const visualResult = () => {
    const trace = result.value()?.trace
    return !result.pending() && trace?.effects.length ? trace : undefined
  }

  return (
    <Show
      when={visualView()}
      fallback={
        <EffectTable
          view="Trace"
          effects={
            result.pending() ? [] : (result.value()?.trace?.effects ?? [])
          }
          pending={result.pending()}
          empty={emptyTrace}
          error={result.value()?.error}
          navigate={props.navigate}
          toolbar={<TraceToolbar />}
          extraFilters={<TraceCriteria />}
        />
      }
    >
      {(mode) => (
        <ControlsPane
          class="table-component"
          label="Related inventory effects"
          resultsHeader="Related inventory effects"
          toolbarLayout="wrap"
          fill
          deferControls
          controlsHeader={<TraceToolbar />}
          controls={
            <div class="inventory-trace-criteria">
              <TraceCriteria />
            </div>
          }
        >
          <Show
            when={visualResult()}
            fallback={
              <div class="table-results-empty">
                <Show
                  when={!result.pending()}
                  fallback={<Spinner aria-label="Loading trace" />}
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
                root={props.row.id}
                direction={entry().direction}
                effects={entry().effects}
                transactions={entry().transactions}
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
    <Tabs class="blocks-tabs" defaultValue="history" panelMount="active">
      <Tabs.List aria-label="Inventory record sections">
        <Tabs.Trigger value="details">Details</Tabs.Trigger>
        <Tabs.Trigger value="history">History</Tabs.Trigger>
        <Tabs.Trigger value="trace">Trace</Tabs.Trigger>
      </Tabs.List>
      <Tabs.Content value="details">
        <InventoryDetails row={props.row} openPosting={props.openPosting} />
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
  return (
    <Tabs class="blocks-tabs" defaultValue="effects" panelMount="active">
      <Tabs.List aria-label="Transaction sections">
        <Tabs.Trigger value="details">Details</Tabs.Trigger>
        <Tabs.Trigger value="effects">Effects</Tabs.Trigger>
      </Tabs.List>
      <Tabs.Content value="details">
        <FormGrid>
          <RecordFields
            title="Transaction"
            fields={[
              ['Transaction number', props.transaction.id],
              ['Action', props.transaction.action],
              ['Action code', props.transaction.actionCode],
              ['Reason', props.transaction.reason],
              ['Reason code', props.transaction.reasonCode],
              ['Memo', props.transaction.memo],
            ]}
          />
          <RecordFields
            title="Time"
            fields={[
              ['Business time', formatDate(props.transaction.businessTime)],
              ['Recorded time', formatDate(props.transaction.recordedTime)],
            ]}
          />
          <RecordFields
            title="User"
            fields={[
              ['User', props.transaction.user],
              ['User ID', props.transaction.userId],
            ]}
          />
          <RecordFields
            title="Record"
            fields={[
              ['Transaction ID', props.transaction.transactionId],
              ['Action ID', props.transaction.actionId],
              ['Reason ID', props.transaction.reasonId],
              ['Effects', props.transaction.effects.length],
              [
                'Inventory links',
                props.transaction.links
                  .map(({ from, to }) => `${from} → ${to}`)
                  .join(', '),
              ],
            ]}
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
