import type { NativeColumnDef } from '@wfe/components/table/core'
import { columnBehavior, numericValue } from '../shared/workspace/filters'
export {
  filterDate,
  filterNumber,
  filterRecordText,
  filterText,
  sortText,
} from '../shared/workspace/filters'
import type { TableFilterConfig } from '@wfe/components/table/column-filters'
import { formatDate } from '../shared/issue-workflow/formatDate'
import { users } from '../shared/inventory/fixtures'
import { postingCommands } from '../shared/inventory/postingFields'
import { scalarText } from '../shared/scalarText'
import {
  referenceColumns,
  referenceField,
  referenceSource,
} from './referenceFilters'
import type { ReferenceFields } from './referenceFilters'
import {
  choices,
  commandTitle,
  facilityChoices,
  inventoryTypes,
  itemRecords,
  locationDirectory,
  reasons,
  revisions,
  statuses,
  units,
} from '../shared/inventory/store'
import type {
  Effect,
  HistoryEffect,
  InventoryRow,
  RegisterRow,
} from '../shared/inventory/store'

type FieldOptions<Row> = {
  kind?: 'number' | 'date' | 'text'
  width?: string
  align?: 'right'
  display?: 'inventory' | 'transaction' | 'status' | 'available'
  filter?: TableFilterConfig
  reference?: NonNullable<ReferenceFields<Row>[string]>
  total?: boolean
}

type Field<Row> = FieldOptions<Row> & { id: keyof Row & string; label: string }

function field<Row>() {
  return (
    id: keyof Row & string,
    label: string,
    options?: FieldOptions<Row>,
  ): Field<Row> => ({ id, label, ...options })
}

const identifier = { width: '22rem' }
const inventoryNumber = { width: '12rem', display: 'inventory' } as const
const transactionNumber = { width: '13rem', display: 'transaction' } as const
const timestamp = { width: '15rem', kind: 'date' } as const
const number = { kind: 'number' } as const
const memo = { width: '20rem', kind: 'text' } as const
const itemName = { width: '14rem' }
const locationSource = referenceSource(locationDirectory)
const revisionSource = referenceSource(revisions)
const itemReference = referenceField('itemId', referenceSource(itemRecords))
const facilityReference = referenceField(
  'facilityId',
  referenceSource(facilityChoices),
)
const unitReference = referenceField('unitId', referenceSource(units))
const userReference = referenceField('userId', referenceSource(users))
const locationReference = referenceField('locationId', locationSource)
const revisionReference = referenceField('revisionId', revisionSource)

export const transactionActions = postingCommands.map(commandTitle)
const enumFilter = (values: readonly string[]): TableFilterConfig => ({
  kind: 'multi-select',
  choices: choices(values),
})
const statusFilter = enumFilter(statuses)
const status = { display: 'status', filter: statusFilter } as const

const record = field<InventoryRow>()
export const recordFields = {
  id: record('id', 'Inventory number', inventoryNumber),
  item: record('item', 'Item number', {
    reference: itemReference,
    width: '9rem',
  }),
  quantity: record('quantity', 'Quantity', {
    ...number,
    width: '7rem',
    total: true,
  }),
  unit: record('unit', 'Unit', { reference: unitReference, width: '6rem' }),
  status: record('status', 'Status', { ...status, width: '9rem' }),
  itemName: record('itemName', 'Item name', {
    ...itemName,
    reference: itemReference,
  }),
  revision: record('revision', 'Revision', { reference: revisionReference }),
  facility: record('facility', 'Facility', { reference: facilityReference }),
  facilityName: record('facilityName', 'Facility name', {
    ...itemName,
    reference: facilityReference,
  }),
  location: record('location', 'Location', { reference: locationReference }),
  locationName: record('locationName', 'Location name', {
    ...itemName,
    reference: locationReference,
  }),
  unitName: record('unitName', 'Unit name', { reference: unitReference }),
  type: record('type', 'Type', { filter: enumFilter(inventoryTypes) }),
  available: record('available', 'Available', {
    display: 'available',
    filter: { kind: 'boolean' },
  }),
  itemId: record('itemId', 'Item ID', {
    ...identifier,
    reference: itemReference,
  }),
  revisionId: record('revisionId', 'Revision ID', {
    ...identifier,
    reference: revisionReference,
  }),
  facilityId: record('facilityId', 'Facility ID', {
    ...identifier,
    reference: facilityReference,
  }),
  locationId: record('locationId', 'Location ID', {
    ...identifier,
    reference: locationReference,
  }),
  unitId: record('unitId', 'Unit ID', {
    ...identifier,
    reference: unitReference,
  }),
  typeId: record('typeId', 'Type ID', number),
  typeCode: record('typeCode', 'Type code'),
  statusId: record('statusId', 'Status ID', number),
  statusCode: record('statusCode', 'Status code'),
  rowVersion: record('rowVersion', 'Row version', number),
  cursor: record('cursor', 'Cursor'),
}
export const recordFieldOrder = Object.values(recordFields)

const ledger = field<Omit<RegisterRow, 'id' | 'count'>>()
export const ledgerFields = {
  businessTime: ledger('businessTime', 'Transaction date/time', timestamp),
  recordedTime: ledger('recordedTime', 'Recorded date/time', timestamp),
  action: ledger('action', 'Action', {
    filter: enumFilter(transactionActions),
  }),
  reason: ledger('reason', 'Reason', {
    filter: enumFilter(reasons.map(({ name }) => name)),
  }),
  user: ledger('user', 'User', { reference: userReference }),
  memo: ledger('memo', 'Memo', memo),
  transactionId: ledger('transactionId', 'Transaction ID', {
    ...identifier,
    display: 'transaction',
  }),
  actionId: ledger('actionId', 'Action ID', number),
  actionCode: ledger('actionCode', 'Action code'),
  reasonId: ledger('reasonId', 'Reason ID', number),
  reasonCode: ledger('reasonCode', 'Reason code'),
  userId: ledger('userId', 'User ID', {
    ...identifier,
    reference: userReference,
  }),
}
const register = field<RegisterRow>()
export const registerFields = {
  id: register('id', 'Transaction number', transactionNumber),
  ...ledgerFields,
  count: register('count', 'Effects', number),
}
export const registerFieldOrder = [
  registerFields.id,
  ledgerFields.businessTime,
  ledgerFields.recordedTime,
  ledgerFields.action,
  ledgerFields.reason,
  ledgerFields.user,
  ledgerFields.memo,
  registerFields.count,
  ledgerFields.transactionId,
  ledgerFields.actionId,
  ledgerFields.actionCode,
  ledgerFields.reasonId,
  ledgerFields.reasonCode,
  ledgerFields.userId,
]

export type EffectRow = Effect & Partial<Pick<HistoryEffect, 'cursor'>>

const effect = field<EffectRow>()
const beforeLocation = referenceField('locationIdBefore', locationSource)
const afterLocation = referenceField('locationIdAfter', locationSource)
const beforeRevision = referenceField('revisionIdBefore', revisionSource)
const afterRevision = referenceField('revisionIdAfter', revisionSource)
const inventory = effect('inventory', 'Inventory number', inventoryNumber)
const effectFieldTail = [
  effect('transaction', 'Transaction number', transactionNumber),
  ledgerFields.user,
  ledgerFields.businessTime,
  ledgerFields.recordedTime,
  ledgerFields.action,
  effect('line', 'Line number', number),
  ledgerFields.reason,
  effect('item', 'Item number', { reference: itemReference }),
  effect('itemName', 'Item name', { ...itemName, reference: itemReference }),
  effect('facility', 'Facility', { reference: facilityReference }),
  effect('change', 'Change', { align: 'right' }),
  effect('quantityBefore', 'Quantity before', number),
  effect('quantityAfter', 'Quantity after', number),
  effect('quantityDelta', 'Quantity delta', number),
  effect('unit', 'Unit', { reference: unitReference }),
  effect('locationBefore', 'Location before', { reference: beforeLocation }),
  effect('locationAfter', 'Location after', { reference: afterLocation }),
  effect('statusBefore', 'Status before', status),
  effect('statusAfter', 'Status after', status),
  effect('revisionBefore', 'Revision before', { reference: beforeRevision }),
  effect('revisionAfter', 'Revision after', { reference: afterRevision }),
  ledgerFields.memo,
  effect('effectMemo', 'Effect memo', memo),
  effect('id', 'Effect ID', identifier),
  ledgerFields.transactionId,
  ledgerFields.actionId,
  ledgerFields.actionCode,
  ledgerFields.reasonId,
  ledgerFields.reasonCode,
  ledgerFields.userId,
  effect('reference', 'Reference', { align: 'right' }),
  effect('locationIdBefore', 'Location ID before', {
    ...identifier,
    reference: beforeLocation,
  }),
  effect('locationIdAfter', 'Location ID after', {
    ...identifier,
    reference: afterLocation,
  }),
  effect('parentBefore', 'Parent inventory before', {
    ...inventoryNumber,
    width: '15rem',
  }),
  effect('parentAfter', 'Parent inventory after', {
    ...inventoryNumber,
    width: '15rem',
  }),
  effect('statusIdBefore', 'Status ID before', number),
  effect('statusIdAfter', 'Status ID after', number),
  effect('statusCodeBefore', 'Status code before', { width: '13rem' }),
  effect('statusCodeAfter', 'Status code after', { width: '13rem' }),
  effect('typeIdBefore', 'Type ID before', number),
  effect('typeIdAfter', 'Type ID after', number),
  effect('typeCodeBefore', 'Type code before'),
  effect('typeCodeAfter', 'Type code after'),
  effect('revisionIdBefore', 'Revision ID before', {
    ...identifier,
    reference: beforeRevision,
  }),
  effect('revisionIdAfter', 'Revision ID after', {
    ...identifier,
    reference: afterRevision,
  }),
]
const cursor = effect('cursor', 'Cursor', identifier)
export function effectFieldOrder(view: 'History' | 'Inventory effects') {
  return [
    inventory,
    ...effectFieldTail,
    ...(view === 'History' ? [cursor] : []),
  ]
}

export function inventoryFields<Row>(
  fields: readonly Field<Row>[],
  overrides: ReferenceFields<Row> = {},
) {
  const byId = new Map<string, Field<Row>>(
    fields.map((field) => [field.id, field]),
  )
  const references: ReferenceFields<Row> = Object.fromEntries(
    fields.map(({ id, reference }) => [id, overrides[id] ?? reference]),
  )
  const columns = fields.map<NativeColumnDef<Row>>(
    ({ id, label, kind, filter, total }) => ({
      id,
      header: label,
      accessorKey: id,
      accessorFn:
        kind === 'number'
          ? (row) => {
              const value = numericValue(row[id])
              return Number.isFinite(value) ? value : undefined
            }
          : undefined,
      ...columnBehavior(
        filter?.kind === 'multi-select' ? 'choice' : kind,
        total,
      ),
    }),
  )
  return {
    byId,
    references,
    columns: referenceColumns(columns, references),
    widths: Object.fromEntries(
      fields.map(({ id, width }) => [id, width ?? '11rem']),
    ),
    alignment: Object.fromEntries(
      fields.flatMap(({ id, kind, align }) =>
        align || kind === 'number' ? [[id, 'right' as const]] : [],
      ),
    ),
    filter: (id: string) => references[id]?.config ?? byId.get(id)?.filter,
  }
}

export function fieldValues<Row>(row: Row, fields: readonly Field<Row>[]) {
  return fields.map(({ id, label, kind, display }) => {
    const value = row[id]
    const text = typeof value === 'number' ? value : scalarText(value)
    return [
      label,
      kind === 'date' && typeof text === 'string'
        ? formatDate(text)
        : display === 'available'
          ? value
            ? 'Yes'
            : 'No'
          : text,
      id === 'memo' ? 'multiline' : undefined,
    ] as const
  })
}
