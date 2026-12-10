import { createSignal, createUniqueId, For, Show } from 'solid-js'
import { Button, Field, FieldValue, Input, Label } from '@wfe/components/fields'
import { FieldGroup, FormGrid } from '@wfe/components/form-layout'
import { NumberInput } from '@wfe/components/number-input'
import { SelectField } from '@wfe/components/select'
import { Tabs } from '@wfe/components/tabs'
import { formatDate } from '../shared/issue-workflow/formatDate'
import { EffectTable, PostingActions } from './Tables'
import type { Navigate, OpenPosting } from './Tables'
import {
  choices,
  delayedRead,
  directions,
  historyEffects,
  traceEffects,
} from './store'
import type { Direction, Inventory, InventoryRow, Transaction } from './store'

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
            <FieldValue value={field()[1]} />
          </Field>
        )}
      </For>
    </FieldGroup>
  )
}

function InventoryDetails(props: { row: InventoryRow }) {
  return (
    <FormGrid>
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

function Trace(props: {
  store: Inventory
  row: InventoryRow
  navigate: Navigate
  openPosting: OpenPosting
}) {
  const [direction, setDirection] = createSignal<Direction>('Backward')
  const [other, setOther] = createSignal('')
  const [depth, setDepth] = createSignal<number | undefined>(12)
  const formId = createUniqueId()
  const [request, setRequest] = createSignal<{
    direction: Direction
    other: string
    depth: number
  }>({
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
      return { error: 'The other inventory number was not found.', effects: [] }
    return {
      effects: traceEffects(
        props.store.transactions(),
        props.row.id,
        criteria.direction,
        criteria.other,
        criteria.depth,
      ),
    }
  })

  return (
    <EffectTable
      view="Trace"
      effects={result.pending() ? [] : (result.value()?.effects ?? [])}
      pending={result.pending()}
      empty="No related inventory effects found."
      error={result.value()?.error}
      navigate={props.navigate}
      toolbar={
        <>
          <PostingActions rows={[props.row]} openPosting={props.openPosting} />
          <Button type="submit" form={formId} disabled={result.pending()}>
            Trace inventory
          </Button>
        </>
      }
      extraFilters={
        <form
          id={formId}
          aria-label="Trace inventory"
          onSubmit={(event) => {
            event.preventDefault()
            const steps = depth()
            if (
              result.pending() ||
              steps === undefined ||
              !Number.isInteger(steps) ||
              steps < 0 ||
              steps > 32
            )
              return
            setRequest({
              direction: direction(),
              other: other().trim().toUpperCase(),
              depth: steps,
            })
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
      }
    />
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
        <InventoryDetails row={props.row} />
      </Tabs.Content>
      <Tabs.Content value="history" padding="none">
        <EffectTable
          view="History"
          effects={history.value() ?? []}
          pending={history.pending()}
          navigate={props.navigate}
          toolbar={
            <PostingActions
              rows={[props.row]}
              openPosting={props.openPosting}
            />
          }
        />
      </Tabs.Content>
      <Tabs.Content value="trace" padding="none">
        <Trace
          store={props.store}
          row={props.row}
          navigate={props.navigate}
          openPosting={props.openPosting}
        />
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
