import { For } from 'solid-js'
import { DetailLabel, DetailList } from '../shared/workspace/DetailList'
import { formatDate } from '../shared/issue-workflow/formatDate'
import { ledgerFields, recordFields, registerFields } from './tableFields'
import { inventoryTypes } from '../shared/inventory/store'
import type { Effect, TraceTransaction } from '../shared/inventory/store'

type DetailLine = { field: string; text: string; datetime?: string }

function inventoryValues(effect: Effect) {
  const exists = effect.locationIdBefore !== undefined
  const initial = (value: string) => (exists ? value : undefined)
  const type = (id: number | undefined) =>
    id === undefined ? undefined : inventoryTypes[id - 1]
  return [
    {
      field: recordFields.item.label,
      before: initial(effect.item),
      after: effect.item,
    },
    {
      field: recordFields.itemName.label,
      before: initial(effect.itemName),
      after: effect.itemName,
    },
    {
      field: recordFields.quantity.label,
      before: effect.quantityBefore,
      after: effect.quantityAfter,
    },
    {
      field: recordFields.unit.label,
      before: initial(effect.unit),
      after: effect.unit,
    },
    {
      field: recordFields.facility.label,
      before: initial(effect.facility),
      after: effect.facility,
    },
    {
      field: recordFields.location.label,
      before: effect.locationBefore,
      after: effect.locationAfter,
    },
    {
      field: recordFields.status.label,
      before: effect.statusBefore,
      after: effect.statusAfter,
    },
    {
      field: recordFields.revision.label,
      before: effect.revisionBefore,
      after: effect.revisionAfter,
    },
    {
      field: recordFields.type.label,
      before: type(effect.typeIdBefore),
      after: type(effect.typeIdAfter),
    },
  ]
}

function inventoryDetailLine({
  field,
  before,
  after,
}: ReturnType<typeof inventoryValues>[number]): DetailLine {
  return {
    field,
    text:
      before === after || before === undefined
        ? after || '—'
        : `${before || '—'} → ${after || '—'}`,
  }
}

function recordDetails(effect: Effect): DetailLine[] {
  return [
    { field: recordFields.id.label, text: effect.inventory },
    ...inventoryValues(effect).map(inventoryDetailLine),
  ]
}

function transactionDetails(transaction: TraceTransaction): DetailLine[] {
  return [
    { field: registerFields.id.label, text: transaction.id },
    { field: ledgerFields.action.label, text: transaction.action },
    { field: ledgerFields.reason.label, text: transaction.reason || '—' },
    { field: ledgerFields.memo.label, text: transaction.memo || '—' },
    { field: ledgerFields.user.label, text: transaction.user },
    {
      field: ledgerFields.businessTime.label,
      text: formatDate(transaction.businessTime),
      datetime: transaction.businessTime,
    },
    {
      field: ledgerFields.recordedTime.label,
      text: formatDate(transaction.recordedTime),
      datetime: transaction.recordedTime,
    },
  ]
}

export function TraceRecordDetail(props: { effect: Effect }) {
  return <DetailList lines={recordDetails(props.effect)} />
}

export function TraceDetail(props: { transaction: TraceTransaction }) {
  return (
    <div class="inventory-trace-detail">
      <DetailList lines={transactionDetails(props.transaction)} />
      <For each={props.transaction.effects}>
        {(effect) => <TraceRecordDetail effect={effect} />}
      </For>
    </div>
  )
}

function inventoryStateLines(effect: Effect): DetailLine[] {
  const values = inventoryValues(effect)
  return effect.locationIdBefore === undefined
    ? values.map(({ field, after }) => ({ field, text: after || '—' }))
    : values
        .filter(({ before, after }) => before !== after)
        .map(inventoryDetailLine)
}

export function TraceGraphRecordDetail(props: {
  effect: Effect
  root: boolean
}) {
  return (
    <DetailList
      lines={[
        ...(props.root
          ? [{ field: recordFields.id.label, text: props.effect.inventory }]
          : []),
        ...inventoryStateLines(props.effect),
      ]}
    />
  )
}

export function TraceTimelineRecordDetail(props: { effect: Effect }) {
  return (
    <span class="inventory-trace-leg">
      <For each={inventoryStateLines(props.effect)}>
        {(line) => (
          <span>
            <DetailLabel field={line.field} />
            <span data-ui-text="value">{line.text}</span>
          </span>
        )}
      </For>
    </span>
  )
}

export function TraceGraphRecordTitle(props: { effect: Effect }) {
  return (
    <span>
      <DetailLabel field={recordFields.id.label} />
      <span data-ui-text="value">{props.effect.inventory}</span>
    </span>
  )
}
