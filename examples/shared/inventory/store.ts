import { choices, quantityLabel, traceDirections } from '../workspace/values.ts'
export { choices, quantityLabel, traceDirections }
import { createEffect, createSignal, untrack } from 'solid-js'
import type { FormErrors } from '@wfe/form'
import { fixtureId, inventoryAccounts } from './fixtures.ts'
import { commandTitle } from './commands.ts'
import { postingCommand } from './postingFields.ts'
import type { Command } from './commands.ts'

export { commands, commandLabel, commandTitle } from './commands.ts'
export type { Command } from './commands.ts'

export const responseTime = 150

export function delayedRead<T>(read: () => T) {
  const [value, setValue] = createSignal<T>()
  const [pending, setPending] = createSignal(true)
  createEffect(read, (result) => {
    setPending(true)
    const timer = setTimeout(() => {
      setValue(() => result)
      setPending(false)
    }, responseTime)
    return () => clearTimeout(timer)
  })
  return { value, pending }
}

export const items = [
  { value: 'FST-100', name: 'M8 hex bolt', unit: 'ea' },
  { value: 'FST-120', name: 'M8 flange nut', unit: 'ea' },
  { value: 'BRK-200', name: 'Angle bracket', unit: 'ea' },
  { value: 'BRK-240', name: 'Mounting bracket', unit: 'ea' },
  { value: 'RSN-300', name: 'Nylon resin', unit: 'kg' },
  { value: 'RSN-340', name: 'Epoxy resin', unit: 'kg' },
]
const warehouses = [
  { number: 'WH01', name: 'North warehouse' },
  { number: 'WH02', name: 'South warehouse' },
]
export const facilityChoices = warehouses.map(({ number, name }, index) => ({
  value: fixtureId(3, index + 1),
  label: `${number} · ${name}`,
}))
export const locations = warehouses.flatMap((warehouse, facilityIndex) =>
  [
    { number: 'A01', name: 'Receiving rack 1' },
    { number: 'A02', name: 'Receiving rack 2' },
    { number: 'B01', name: 'Picking rack 1' },
    { number: 'B02', name: 'Picking rack 2' },
  ].map(({ number, name }, index) => ({
    value: fixtureId(4, facilityIndex * 4 + index + 1),
    label: `${number} · ${warehouse.number}`,
    facility: warehouse.number,
    facilityId: fixtureId(3, facilityIndex + 1),
    facilityName: warehouse.name,
    number,
    name,
  })),
)
export const locationDirectory = [
  ...locations,
  ...warehouses.flatMap((warehouse, facilityIndex) =>
    Array.from({ length: 1500 }, (_, index) => {
      const number = `R${String(index + 1).padStart(4, '0')}`
      return {
        value: fixtureId(
          4,
          locations.length + facilityIndex * 1500 + index + 1,
        ),
        label: `${number} · ${warehouse.number}`,
        facility: warehouse.number,
        facilityId: fixtureId(3, facilityIndex + 1),
        facilityName: warehouse.name,
        number,
        name: `Storage rack ${index + 1}`,
      }
    }),
  ),
]
export const statuses = ['Available', 'On hold', 'Damaged']
export const inventoryTypes = ['Owned', 'Consigned']
export const reasons = [
  { id: 1, code: 'opening_balance', name: 'Opening balance' },
  { id: 3, code: 'count_discrepancy', name: 'Cycle count' },
  { id: 12, code: 'repack', name: 'Repack' },
  { id: 8, code: 'replenishment', name: 'Replenishment' },
  { id: 4, code: 'damage', name: 'Damage' },
]

export const itemChoices = items.map((item) => ({
  value: item.value,
  label: `${item.value} · ${item.name}`,
}))
export const itemRecords = itemChoices.map(({ label }, index) => ({
  value: fixtureId(1, index + 1),
  label,
}))
export const revisions = items.flatMap((item, index) =>
  ['A', 'B', 'C'].map((revision, revisionIndex) => ({
    value: fixtureId(2, index * 3 + revisionIndex + 1),
    label: `${item.value} · ${revision}`,
  })),
)
export const units = [
  { value: fixtureId(5, 1), label: 'Each' },
  { value: fixtureId(5, 2), label: 'Kilogram' },
]
export const itemLabel = (item: string) =>
  itemChoices.find(({ value }) => value === item)?.label ?? item
type InventoryRowInput = {
  id: string
  item: string
  revision: string
  location: string
  quantity: string
  type: string
  status: string
}
function inventoryLocation(location: (typeof locations)[number]) {
  return {
    facilityId: location.facilityId,
    facility: location.facility,
    facilityName: location.facilityName,
    locationId: location.value,
    location: location.number,
    locationName: location.name,
  }
}

function inventoryStatus(status: string) {
  return {
    status,
    statusId: statuses.indexOf(status) + 1,
    statusCode: status.toLowerCase().replaceAll(' ', '_'),
    available: status === 'Available',
  }
}

function inventoryRow({ location, ...row }: InventoryRowInput) {
  const itemIndex = items.findIndex(({ value }) => value === row.item)
  const item = items[itemIndex]!
  const revision = ['A', 'B', 'C'].indexOf(row.revision)
  return {
    ...row,
    itemId: fixtureId(1, itemIndex + 1),
    itemName: item.name,
    revisionId:
      revision < 0 ? undefined : fixtureId(2, itemIndex * 3 + revision + 1),
    ...inventoryLocation(locations.find(({ value }) => value === location)!),
    unitId: fixtureId(5, item.unit === 'ea' ? 1 : 2),
    unit: item.unit,
    unitName: item.unit === 'ea' ? 'Each' : 'Kilogram',
    typeId: inventoryTypes.indexOf(row.type) + 1,
    typeCode: row.type.toLowerCase(),
    ...inventoryStatus(row.status),
    rowVersion: 1,
    cursor: row.id,
  }
}

export type InventoryRow = ReturnType<typeof inventoryRow>

type Change = { before?: InventoryRow; after: InventoryRow; memo?: string }
type Link = { from: string; to: string }
type Plan = { changes: Change[]; links: Link[] }

const actions = {
  'inventory.open': { actionId: 1, actionCode: 'create' },
  Adjust: { actionId: 2, actionCode: 'adjust' },
  Move: { actionId: 3, actionCode: 'move' },
  Status: { actionId: 4, actionCode: 'status' },
  Split: { actionId: 5, actionCode: 'split' },
  Merge: { actionId: 6, actionCode: 'merge' },
} satisfies Record<Command, { actionId: number; actionCode: string }>
const [operator, supervisor] = inventoryAccounts

type TransactionFields = {
  id: string
  transactionId: string
  action: string
  actionId: number
  actionCode: string
  reasonId: number | undefined
  reasonCode: string | undefined
  reason: string
  memo: string
  businessTime: string
  recordedTime: string
  userId: string
  user: string
}
export type RegisterRow = TransactionFields & { count: number }
export type Transaction = TransactionFields & {
  effects: Effect[]
  links: Link[]
}

export function commandRefusal(
  command: Command,
  rows: readonly InventoryRow[],
) {
  const first = rows[0]
  if (command === 'inventory.open') return undefined
  if (!first) return 'Select at least one row.'
  if (
    command === 'Move' &&
    rows.some((row) => row.facilityId !== first.facilityId)
  )
    return 'Select rows from one facility.'
  if (command === 'Split' && rows.length !== 1)
    return 'Select one row to split.'
  if (command === 'Split' && first.quantity === '0')
    return 'Select a row with a quantity above zero.'
  if (command === 'Merge') {
    if (rows.length < 2) return 'Select at least two rows to merge.'
    const same = [
      'itemId',
      'revisionId',
      'locationId',
      'statusId',
      'typeId',
    ] as const
    if (rows.some((row) => same.some((key) => row[key] !== first[key])))
      return 'Select rows with the same item, revision, unit, location, status, and type.'
  }
  return undefined
}

/** Quantities in this mockup have at most four decimal places. */
function decimal(value: string) {
  if (!/^\d+(\.\d{1,4})?$/.test(value)) return undefined
  const [whole, fraction = ''] = value.split('.')
  return BigInt(whole + fraction.padEnd(4, '0'))
}

function decimalText(value: bigint) {
  const digits = (value < 0n ? -value : value).toString().padStart(5, '0')
  const fraction = digits.slice(-4).replace(/0+$/, '')
  const magnitude = digits.slice(0, -4) + (fraction ? `.${fraction}` : '')
  return value < 0n ? `-${magnitude}` : magnitude
}

function changeLabel({ before, after }: Change, change: bigint) {
  if (change !== 0n)
    return `${change > 0n ? '+' : ''}${decimalText(change)} ${after.unit}`
  if (before && before.locationId !== after.locationId)
    return `${before.location} → ${after.location}`
  if (before && before.statusId !== after.statusId) return after.status
  return '0'
}

export type PostingLine = {
  id: string
  item: string
  revision: string
  location: string
  type: string
  status: string
  now: string
  quantity: string
  lot: string
  note: string
}
export type PostingDraft = {
  reason: string
  businessTime: string
  memo: string
  destination: string
  lines: readonly PostingLine[]
}

type LineErrors = Partial<Record<keyof PostingLine, string>>
type PostingPolicy = 'review' | 'operator'

export function inventoryLine(row: InventoryRow, quantity = ''): PostingLine {
  return {
    id: row.id,
    item: row.item,
    revision: row.revision,
    location: row.locationId,
    type: row.type,
    status: row.status,
    now: quantityLabel(row),
    quantity,
    lot: '',
    note: '',
  }
}

export function postingLocations(row: InventoryRow | undefined) {
  return locations.filter(({ facilityId }) => facilityId === row?.facilityId)
}

export function defaultDestination(command: Command, row?: InventoryRow) {
  return command === 'Split' ? (row?.locationId ?? '') : ''
}

function openLineErrors(line: PostingLine, quantity: bigint | undefined) {
  const errors: LineErrors = {}
  if (!items.some(({ value }) => value === line.item))
    errors.item = 'Select an item.'
  if (!locations.some(({ value }) => value === line.location))
    errors.location = 'Select a location.'
  if (!inventoryTypes.includes(line.type)) errors.type = 'Select a type.'
  if (!statuses.includes(line.status)) errors.status = 'Select a status.'
  if (line.revision && !['A', 'B', 'C'].includes(line.revision))
    errors.revision = 'Select a revision.'
  if (!line.quantity) errors.quantity = 'Enter a quantity.'
  else if (quantity === undefined || quantity <= 0n)
    errors.quantity = 'Enter a quantity greater than zero.'
  return errors
}

export function postingEntryErrors(line: PostingLine) {
  const fields = openLineErrors(line, decimal(line.quantity))
  return Object.keys(fields).length ? { fields } : undefined
}

function validatePosting(
  command: Command,
  rows: readonly InventoryRow[],
  draft: PostingDraft,
  policy: PostingPolicy,
) {
  const config = postingCommand(command)
  const fields: Partial<Record<keyof PostingDraft, string>> = {}
  if (
    (policy === 'review' || config.operatorReasonRequired || draft.reason) &&
    !reasons.some(({ name }) => name === draft.reason)
  )
    fields.reason = 'Select a reason.'
  if (policy === 'review' && !Number.isFinite(Date.parse(draft.businessTime)))
    fields.businessTime = 'Enter a transaction date.'
  const first = rows[0]
  const location =
    config.destination === 'location'
      ? postingLocations(first).find(({ value }) => value === draft.destination)
      : undefined
  const destinationRow =
    config.destination === 'inventory'
      ? rows.find(({ id }) => id === draft.destination)
      : undefined
  if (config.destination === 'location' && !location) {
    const label =
      command === 'Split' ? 'target location' : 'destination location'
    fields.destination = draft.destination
      ? `Select a ${label} in the same facility.`
      : `Select a ${label}.`
  }
  if (config.destination === 'status' && !statuses.includes(draft.destination))
    fields.destination = 'Select a destination status.'
  if (config.destination === 'inventory' && !destinationRow)
    fields.destination = 'Select destination inventory.'

  const lines = new Map<string, { fields: LineErrors }>()
  const linesById = new Map(draft.lines.map((line) => [line.id, line]))
  const quantities = new Map<string, bigint>()
  const available = first ? decimal(first.quantity) : undefined
  if (command === 'inventory.open' && !draft.lines.length)
    fields.lines = 'Add at least one line.'
  const quantityLines =
    command === 'inventory.open'
      ? draft.lines
      : config.quantity
        ? rows.map(({ id }) => ({
            id,
            quantity: linesById.get(id)?.quantity ?? '',
          }))
        : []
  for (const line of quantityLines) {
    const quantity = decimal(line.quantity)
    let errors: LineErrors = {}
    if ('item' in line) errors = openLineErrors(line, quantity)
    else if (command === 'Adjust' && quantity === undefined)
      errors.quantity = 'Enter a target quantity.'
    else if (command === 'Split') {
      if (!line.quantity) errors.quantity = 'Enter a split quantity.'
      else if (
        quantity === undefined ||
        available === undefined ||
        quantity <= 0n ||
        quantity >= available
      )
        errors.quantity =
          'Enter a quantity greater than zero and less than the quantity now.'
    }
    if (Object.keys(errors).length) lines.set(line.id, { fields: errors })
    if (quantity !== undefined) quantities.set(line.id, quantity)
  }
  const refusal = commandRefusal(command, rows)
  const selectionError =
    refusal ??
    (linesById.size !== draft.lines.length ||
    new Set(rows.map(({ id }) => id)).size !== rows.length
      ? 'Remove duplicate lines.'
      : undefined)
  const firstError =
    selectionError ??
    Object.values(fields)[0] ??
    Object.values(lines.values().next().value?.fields ?? {})[0]
  const errors: FormErrors<PostingDraft> = {
    fields,
    rows: { lines: Object.fromEntries(lines) },
    form:
      !Object.keys(fields).length && !lines.size ? selectionError : undefined,
  }
  return { errors, firstError, quantities, available, location, destinationRow }
}

export function postingErrors(
  command: Command,
  rows: readonly InventoryRow[],
  draft: PostingDraft,
) {
  return validatePosting(command, rows, draft, 'review').errors
}

function planPosting(
  command: Command,
  rows: readonly InventoryRow[],
  draft: PostingDraft,
  newId: () => string,
  policy: PostingPolicy,
): Plan | string {
  const { firstError, quantities, available, location, destinationRow } =
    validatePosting(command, rows, draft, policy)
  if (firstError) return firstError
  if (command === 'inventory.open') {
    const changes: Change[] = []
    for (const line of draft.lines) {
      changes.push({
        after: inventoryRow({
          id: newId(),
          item: line.item,
          revision: line.revision,
          location: line.location,
          quantity: decimalText(quantities.get(line.id)!),
          type: line.type,
          status: line.status,
        }),
      })
    }
    return { changes, links: [] }
  }
  const first = rows[0]!
  if (command === 'Split') {
    const quantity = quantities.get(first.id)!
    const id = newId()
    return {
      changes: [
        {
          before: first,
          after: {
            ...first,
            quantity: decimalText(available! - quantity),
            rowVersion: first.rowVersion + 1,
          },
        },
        {
          after: {
            ...first,
            ...inventoryLocation(location!),
            id,
            quantity: decimalText(quantity),
            rowVersion: 1,
            cursor: id,
          },
        },
      ],
      links: [{ from: first.id, to: id }],
    }
  }
  if (command === 'Merge') {
    const quantity = rows.reduce(
      (total, row) => total + decimal(row.quantity)!,
      0n,
    )
    return {
      changes: rows.map((before) => ({
        before,
        after: {
          ...before,
          quantity: before === destinationRow ? decimalText(quantity) : '0',
          rowVersion: before.rowVersion + 1,
        },
      })),
      links: rows
        .filter((row) => row !== destinationRow)
        .map(({ id }) => ({ from: id, to: destinationRow!.id })),
    }
  }
  const changes: Change[] = []
  for (const before of rows) {
    const after = { ...before, rowVersion: before.rowVersion + 1 }
    if (command === 'Adjust')
      after.quantity = decimalText(quantities.get(before.id)!)
    else if (command === 'Move')
      Object.assign(after, inventoryLocation(location!))
    else Object.assign(after, inventoryStatus(draft.destination))
    changes.push({ before, after })
  }
  return { changes, links: [] }
}

function transaction(
  number: number,
  command: Command,
  draft: {
    reason: string
    memo: string
    businessTime?: string
    recordedTime: string
  },
  plan: Plan,
  author = operator,
  effectId = (line: number) => fixtureId(8, number * 1000 + line),
): Transaction {
  const reason = reasons.find(({ name }) => name === draft.reason)
  const header: TransactionFields = {
    id: `TX-${String(number).padStart(4, '0')}`,
    transactionId: fixtureId(7, number),
    action: commandTitle(command),
    ...actions[command],
    reasonId: reason?.id,
    reasonCode: reason?.code,
    reason: draft.reason,
    memo: draft.memo,
    businessTime: draft.businessTime || draft.recordedTime,
    recordedTime: draft.recordedTime,
    userId: author.userId,
    user: author.name,
  }
  return {
    ...header,
    effects: plan.changes.map((change, index) =>
      ledgerEffect(
        header,
        change,
        effectId(index + 1),
        index + 1,
        plan.links.length > 0,
      ),
    ),
    links: plan.links,
  }
}

function ledgerEffect(
  { id: transaction, ...header }: TransactionFields,
  change: Change,
  effectId: string,
  line: number,
  linked: boolean,
) {
  const { before, after } = change
  const quantityBefore = before?.quantity ?? '0'
  const delta = decimal(after.quantity)! - decimal(quantityBefore)!
  return {
    ...header,
    id: effectId,
    transaction,
    inventory: after.id,
    line,
    reference: linked ? '1' : undefined,
    item: after.item,
    itemId: after.itemId,
    itemName: after.itemName,
    facility: after.facility,
    facilityId: after.facilityId,
    unit: after.unit,
    unitId: after.unitId,
    change: changeLabel(change, delta),
    quantityBefore,
    quantityAfter: after.quantity,
    quantityDelta: decimalText(delta),
    locationIdBefore: before?.locationId,
    locationIdAfter: after.locationId,
    locationBefore: before?.location,
    locationAfter: after.location,
    // WAMN reserves parent IDs for composite inventory records.
    // These fixtures are standalone.
    parentBefore: undefined as string | undefined,
    parentAfter: undefined as string | undefined,
    statusIdBefore: before?.statusId,
    statusIdAfter: after.statusId,
    statusCodeBefore: before?.statusCode,
    statusCodeAfter: after.statusCode,
    statusBefore: before?.status,
    statusAfter: after.status,
    typeIdBefore: before?.typeId,
    typeIdAfter: after.typeId,
    typeCodeBefore: before?.typeCode,
    typeCodeAfter: after.typeCode,
    revisionIdBefore: before?.revisionId,
    revisionIdAfter: after.revisionId,
    revisionBefore: before?.revision,
    revisionAfter: after.revision,
    effectMemo: change.memo,
  }
}

export type Effect = ReturnType<typeof ledgerEffect>
export type HistoryEffect = Effect & { cursor: string }
export type TraceTransaction = RegisterRow & { effects: readonly Effect[] }

const initialRecords = Array.from({ length: 28 }, (_, index): InventoryRow => {
  const item = items[index % items.length]!
  const location =
    locations[
      (Math.floor(index / items.length) + (index % 2) * 4) % locations.length
    ]!
  return inventoryRow({
    id: `INV-${1001 + index}`,
    item: item.value,
    revision: index % 3 === 2 ? 'B' : 'A',
    location: location.value,
    quantity:
      item.unit === 'kg' ? `${24 + index}.125` : String(80 + index * 12),
    type: index % 5 === 4 ? 'Consigned' : 'Owned',
    status:
      index % 9 === 3 ? 'On hold' : index % 9 === 7 ? 'Damaged' : 'Available',
  })
})
// The first two records share a split and can be merged.
const openedSource = { ...initialRecords[0]!, quantity: '100' }
const source = { ...initialRecords[0]!, rowVersion: 2 }
const childId = initialRecords[1]!.id
const child = { ...openedSource, id: childId, cursor: childId, quantity: '20' }
initialRecords[0] = source
initialRecords[1] = child

function traceSampleRecord(id: string, quantity: string) {
  return inventoryRow({
    id,
    item: 'FST-100',
    revision: 'A',
    location: locations[0]!.value,
    quantity,
    type: 'Owned',
    status: 'Available',
  })
}

// Trace backward from INV-0904 to see both branches of the split rejoin.
const traceSource = traceSampleRecord('INV-0901', '120')
const traceBranches = [
  traceSampleRecord('INV-0902', '50'),
  traceSampleRecord('INV-0903', '70'),
]
const traceDestination = traceSampleRecord('INV-0904', '120')
const traceSourceChange = {
  before: traceSource,
  after: { ...traceSource, quantity: '0', rowVersion: 2 },
}
const traceBranchChanges = traceBranches.map((before) => ({
  before,
  after: { ...before, quantity: '0', rowVersion: 2 },
}))
const traceSampleRecords = [
  traceSourceChange.after,
  ...traceBranchChanges.map(({ after }) => after),
  traceDestination,
]

const initialTransactions = [
  transaction(
    1002,
    'Split',
    {
      reason: 'Repack',
      memo: 'Separate a carton for picking.',
      businessTime: '2026-12-07T15:20:00Z',
      recordedTime: '2026-12-07T15:30:00Z',
    },
    {
      changes: [
        { before: openedSource, after: source },
        { after: child, memo: 'Label the carton for the picking area.' },
      ],
      links: [{ from: source.id, to: child.id }],
    },
  ),
  transaction(
    1001,
    'inventory.open',
    {
      reason: 'Opening balance',
      memo: 'Warehouse count.',
      businessTime: '2026-12-04T13:45:00Z',
      recordedTime: '2026-12-04T14:00:00Z',
    },
    {
      changes: [openedSource, ...initialRecords.slice(2)].map((after) => ({
        after,
      })),
      links: [],
    },
    supervisor,
  ),
  transaction(
    903,
    'Merge',
    {
      reason: 'Repack',
      memo: 'Recombine the two cartons into one lot.',
      businessTime: '2026-12-03T16:30:00Z',
      recordedTime: '2026-12-03T16:35:00Z',
    },
    {
      changes: [...traceBranchChanges, { after: traceDestination }],
      links: traceBranches.map(({ id }) => ({
        from: id,
        to: traceDestination.id,
      })),
    },
  ),
  transaction(
    902,
    'Split',
    {
      reason: 'Repack',
      memo: 'Pack the lot into two cartons.',
      businessTime: '2026-12-03T13:30:00Z',
      recordedTime: '2026-12-03T13:35:00Z',
    },
    {
      changes: [
        traceSourceChange,
        ...traceBranches.map((after) => ({ after })),
      ],
      links: traceBranches.map(({ id }) => ({ from: traceSource.id, to: id })),
    },
  ),
  transaction(
    901,
    'inventory.open',
    {
      reason: 'Opening balance',
      memo: 'Count the lot before repacking.',
      businessTime: '2026-12-03T10:00:00Z',
      recordedTime: '2026-12-03T10:05:00Z',
    },
    { changes: [{ after: traceSource }], links: [] },
    supervisor,
  ),
]

// Additional ledger histories for exploring every Trace view. The INV-TR
// prefix identifies the samples without changing the normal inventory sequence.
function complexTraceSamples() {
  const records = new Map<string, InventoryRow>()
  const transactions: Transaction[] = []
  // Reserve fixture transaction numbers below the original sample (TX-0901).
  let nextNumber = 700
  const recordingDelay = 5 * 60_000
  const northA01 = locations[0]!.value
  const northA02 = locations[1]!.value
  const northB01 = locations[2]!.value
  const northB02 = locations[3]!.value
  const southA01 = locations[4]!.value
  const southA02 = locations[5]!.value
  const southB01 = locations[6]!.value
  const southB02 = locations[7]!.value

  function add(
    command: Command,
    businessTime: string,
    reason: string,
    memo: string,
    plan: Plan,
    author = operator,
  ) {
    const posted = transaction(
      nextNumber++,
      command,
      {
        reason,
        memo,
        businessTime,
        recordedTime: new Date(
          Date.parse(businessTime) + recordingDelay,
        ).toISOString(),
      },
      plan,
      author,
    )
    for (const { after } of plan.changes) records.set(after.id, after)
    transactions.push(posted)
    return posted
  }

  function lot(
    id: string,
    item: string,
    quantity: string,
    location: string,
    status = 'Available',
  ) {
    return inventoryRow({
      id,
      item,
      revision: 'A',
      location,
      quantity,
      type: 'Owned',
      status,
    })
  }

  function receive(time: string, memo: string, ...lots: InventoryRow[]) {
    add(
      'inventory.open',
      time,
      'Opening balance',
      memo,
      { changes: lots.map((after) => ({ after })), links: [] },
      supervisor,
    )
  }

  // Historical split and merge transactions can have multiple outputs or
  // create a new destination, as in the original INV-0901 trace sample.
  function split(
    time: string,
    sourceId: string,
    parts: readonly [id: string, quantity: string][],
    memo: string,
  ) {
    const before = records.get(sourceId)!
    const allocated = parts.reduce(
      (total, [, quantity]) => total + decimal(quantity)!,
      0n,
    )
    add('Split', time, 'Repack', memo, {
      changes: [
        {
          before,
          after: {
            ...before,
            quantity: decimalText(decimal(before.quantity)! - allocated),
            rowVersion: before.rowVersion + 1,
          },
        },
        ...parts.map(([id, quantity]) => ({
          after: { ...before, id, cursor: id, quantity, rowVersion: 1 },
        })),
      ],
      links: parts.map(([to]) => ({ from: sourceId, to })),
    })
  }

  function merge(
    time: string,
    sourceIds: readonly string[],
    id: string,
    memo: string,
  ) {
    const sources = sourceIds.map((sourceId) => records.get(sourceId)!)
    const quantity = sources.reduce(
      (total, row) => total + decimal(row.quantity)!,
      0n,
    )
    add('Merge', time, 'Repack', memo, {
      changes: [
        ...sources.map((before) => ({
          before,
          after: {
            ...before,
            quantity: '0',
            rowVersion: before.rowVersion + 1,
          },
        })),
        {
          after: {
            ...sources[0]!,
            id,
            cursor: id,
            quantity: decimalText(quantity),
            rowVersion: 1,
          },
        },
      ],
      links: sourceIds.map((from) => ({ from, to: id })),
    })
  }

  function post(
    command: 'Move' | 'Status' | 'Adjust',
    time: string,
    ids: readonly string[],
    reason: string,
    memo: string,
    destination = '',
    quantities: readonly string[] = [],
  ) {
    const rows = ids.map((id) => records.get(id)!)
    const plan = planPosting(
      command,
      rows,
      {
        reason,
        memo,
        businessTime: time,
        destination,
        lines: rows.map((row, index) => inventoryLine(row, quantities[index])),
      },
      () => {
        throw new Error('Unexpected inventory creation in trace fixture.')
      },
      'review',
    )
    if (typeof plan === 'string') throw new Error(plan)
    return add(command, time, reason, memo, plan)
  }

  // A four-way receipt split, two further repacks and a branch reunion.
  receive(
    '2026-07-06T13:25:00Z',
    'Receive PO 46218, six pallets of M8 hex bolts, at North warehouse.',
    lot('INV-TR-B0', 'FST-100', '1200', northA01),
  )
  split(
    '2026-07-07T14:10:00Z',
    'INV-TR-B0',
    [
      ['INV-TR-B1', '360'],
      ['INV-TR-B2', '300'],
      ['INV-TR-B3', '240'],
      ['INV-TR-B4', '300'],
    ],
    'Separate the receipt into four production allocations.',
  )
  split(
    '2026-07-14T15:30:00Z',
    'INV-TR-B1',
    [
      ['INV-TR-B11', '180'],
      ['INV-TR-B12', '120'],
    ],
    'Repack the first allocation for two assembly orders.',
  )
  split(
    '2026-07-17T13:40:00Z',
    'INV-TR-B2',
    [
      ['INV-TR-B21', '200'],
      ['INV-TR-B22', '80'],
    ],
    'Prepare service stock and an engineering sample carton.',
  )
  const branchMoves = [
    ['2026-07-20T14:15:00Z', 'INV-TR-B11', northA02, 'Stage for inspection.'],
    ['2026-07-21T15:05:00Z', 'INV-TR-B21', northA02, 'Stage service carton.'],
    [
      '2026-08-04T12:50:00Z',
      'INV-TR-B11',
      northB01,
      'Replenish assembly picking.',
    ],
    [
      '2026-08-06T15:20:00Z',
      'INV-TR-B21',
      northB01,
      'Release service stock to picking.',
    ],
    [
      '2026-08-24T16:10:00Z',
      'INV-TR-B11',
      northB02,
      'Return unused bolts for consolidation.',
    ],
    [
      '2026-08-26T14:45:00Z',
      'INV-TR-B21',
      northB02,
      'Stage unused service stock for consolidation.',
    ],
    [
      '2026-09-01T13:25:00Z',
      'INV-TR-B4',
      northB01,
      'Replenish the second assembly line.',
    ],
  ] as const
  for (const [time, id, destination, memo] of branchMoves)
    post('Move', time, [id], 'Replenishment', memo, destination)
  post(
    'Status',
    '2026-08-13T15:00:00Z',
    ['INV-TR-B3'],
    'Damage',
    'Hold pallet pending packaging inspection.',
    'On hold',
  )
  merge(
    '2026-09-03T14:00:00Z',
    ['INV-TR-B11', 'INV-TR-B21'],
    'INV-TR-BM',
    'Consolidate unused assembly and service stock at picking rack 2.',
  )
  post(
    'Adjust',
    '2026-11-10T15:35:00Z',
    ['INV-TR-BM'],
    'Cycle count',
    'Recount finds two fewer bolts in the consolidated carton.',
    '',
    ['378'],
  )

  // A long individual history followed by eleven linked repacks.
  const longRoot = 'INV-TR-L0'
  receive(
    '2026-05-05T13:15:00Z',
    'Receive PO 45192, angle brackets awaiting incoming inspection.',
    lot(longRoot, 'BRK-200', '480', northA01, 'On hold'),
  )
  const longHistory = [
    [
      'Status',
      '2026-05-06T14:20:00Z',
      'Available',
      'Repack',
      'Incoming dimensional inspection passed.',
    ],
    [
      'Move',
      '2026-05-07T15:15:00Z',
      northA02,
      'Replenishment',
      'Put inspected brackets into receiving reserve.',
    ],
    [
      'Move',
      '2026-05-20T13:30:00Z',
      northB01,
      'Replenishment',
      'Pick brackets for work order 8124.',
    ],
    [
      'Status',
      '2026-06-02T14:10:00Z',
      'On hold',
      'Damage',
      'Quarantine after a coating defect is reported.',
    ],
    [
      'Move',
      '2026-06-03T16:05:00Z',
      northA01,
      'Repack',
      'Return the quarantine pallet to inspection.',
    ],
    [
      'Status',
      '2026-06-10T14:35:00Z',
      'Available',
      'Repack',
      'Quality releases the inspected pallet.',
    ],
    [
      'Move',
      '2026-06-15T13:25:00Z',
      northB02,
      'Replenishment',
      'Pick for work order 8236.',
    ],
    [
      'Move',
      '2026-06-23T18:15:00Z',
      northB01,
      'Replenishment',
      'Return unused brackets from the shop floor.',
    ],
    [
      'Status',
      '2026-06-24T14:40:00Z',
      'Damaged',
      'Damage',
      'Identify distortion during returned-stock inspection.',
    ],
    [
      'Move',
      '2026-06-26T15:00:00Z',
      northA02,
      'Repack',
      'Stage the carton for rework.',
    ],
    [
      'Status',
      '2026-07-10T13:10:00Z',
      'On hold',
      'Repack',
      'Rework complete; awaiting final inspection.',
    ],
    [
      'Adjust',
      '2026-07-15T16:20:00Z',
      '',
      'Damage',
      'Scrap four brackets rejected during rework.',
    ],
    [
      'Status',
      '2026-07-17T14:45:00Z',
      'Available',
      'Repack',
      'Release reworked stock after final inspection.',
    ],
    [
      'Move',
      '2026-07-24T12:55:00Z',
      northB01,
      'Replenishment',
      'Return released stock to picking.',
    ],
    [
      'Status',
      '2026-08-19T15:30:00Z',
      'On hold',
      'Cycle count',
      'Freeze the carton for the quarterly stocktake.',
    ],
    [
      'Status',
      '2026-08-20T14:05:00Z',
      'Available',
      'Cycle count',
      'Stocktake complete; count confirmed.',
    ],
    [
      'Move',
      '2026-08-27T16:15:00Z',
      northB02,
      'Replenishment',
      'Stage the carton for scheduled allocations.',
    ],
  ] as const
  for (const [command, time, destination, reason, memo] of longHistory)
    post(
      command,
      time,
      [longRoot],
      reason,
      memo,
      destination,
      command === 'Adjust' ? ['476'] : [],
    )
  const repackTimes = [
    '2026-09-02T13:15:00Z',
    '2026-09-09T14:20:00Z',
    '2026-09-16T15:10:00Z',
    '2026-09-23T13:30:00Z',
    '2026-09-30T16:05:00Z',
    '2026-10-07T14:15:00Z',
    '2026-10-14T13:40:00Z',
    '2026-10-21T15:20:00Z',
    '2026-10-28T13:50:00Z',
    '2026-11-04T14:30:00Z',
    '2026-11-11T15:15:00Z',
  ]
  const weeklyAllocation = decimal('12')!
  let previous = longRoot
  for (const [index, time] of repackTimes.entries()) {
    const id = `INV-TR-L${String(index + 1).padStart(2, '0')}`
    const remaining =
      decimal(records.get(previous)!.quantity)! - weeklyAllocation
    split(
      time,
      previous,
      [[id, decimalText(remaining)]],
      'Retain twelve brackets in the source record for the weekly work order and relabel the remaining carton.',
    )
    previous = id
  }

  // One split with eight outputs, each receiving subsequent activity.
  receive(
    '2026-08-03T13:20:00Z',
    'Receive PO 46820, flange nuts for assembly replenishment at South warehouse.',
    lot('INV-TR-W0', 'FST-120', '800', southA01),
  )
  const wideParts: [string, string][] = Array.from(
    { length: 8 },
    (_, index) => [`INV-TR-W${index + 1}`, '100'],
  )
  split(
    '2026-08-04T14:30:00Z',
    'INV-TR-W0',
    wideParts,
    'Repack one pallet into eight cartons for separate work orders.',
  )
  const wideActivity = [
    [
      'Move',
      '2026-08-05T15:20:00Z',
      'INV-TR-W1',
      'Replenishment',
      'Put away in reserve.',
      southA02,
    ],
    [
      'Move',
      '2026-08-05T15:20:00Z',
      'INV-TR-W2',
      'Replenishment',
      'Replenish line 1 picking.',
      southB01,
    ],
    [
      'Status',
      '2026-08-13T13:05:00Z',
      'INV-TR-W3',
      'Damage',
      'Hold carton with torn packaging.',
      'On hold',
    ],
    [
      'Move',
      '2026-08-19T14:40:00Z',
      'INV-TR-W5',
      'Replenishment',
      'Replenish line 2 picking.',
      southB02,
    ],
    [
      'Status',
      '2026-09-04T15:10:00Z',
      'INV-TR-W6',
      'Damage',
      'Report corroded nuts.',
      'Damaged',
    ],
    [
      'Move',
      '2026-09-24T13:50:00Z',
      'INV-TR-W8',
      'Replenishment',
      'Stage for final assembly.',
      southB01,
    ],
    [
      'Status',
      '2026-10-02T14:20:00Z',
      'INV-TR-W3',
      'Repack',
      'Replace torn packaging and release stock.',
      'Available',
    ],
  ] as const
  for (const [command, time, id, reason, memo, destination] of wideActivity)
    post(command, time, [id], reason, memo, destination)
  post(
    'Adjust',
    '2026-10-13T14:10:00Z',
    ['INV-TR-W4'],
    'Cycle count',
    'Count two missing nuts.',
    '',
    ['98'],
  )
  post(
    'Adjust',
    '2026-11-02T15:25:00Z',
    ['INV-TR-W7'],
    'Cycle count',
    'Find one extra nut in the carton.',
    '',
    ['101'],
  )

  // A complete diamond with three inputs into a fresh merged lot and two
  // outputs downstream. All quantities use the same item and kilogram unit.
  receive(
    '2026-06-08T13:40:00Z',
    'Receive PO 45773, nylon resin from one supplier batch.',
    lot('INV-TR-D0', 'RSN-300', '80.5', northA01),
  )
  split(
    '2026-06-09T14:20:00Z',
    'INV-TR-D0',
    [
      ['INV-TR-D1', '24.125'],
      ['INV-TR-D2', '26.375'],
      ['INV-TR-D3', '30'],
    ],
    'Divide resin into three sealed drums for moulding allocations.',
  )
  const drums = ['INV-TR-D1', 'INV-TR-D2', 'INV-TR-D3']
  post(
    'Move',
    '2026-07-22T15:30:00Z',
    drums,
    'Repack',
    'Return unused drums to the same receiving rack.',
    northA02,
  )
  merge(
    '2026-08-11T14:15:00Z',
    drums,
    'INV-TR-DM',
    'Consolidate the three drums after verifying supplier batch identity.',
  )
  split(
    '2026-09-15T15:45:00Z',
    'INV-TR-DM',
    [
      ['INV-TR-D4', '40.25'],
      ['INV-TR-D5', '40.25'],
    ],
    'Dispense two equal allocations for moulding work orders.',
  )
  post(
    'Adjust',
    '2026-11-06T14:20:00Z',
    ['INV-TR-D4'],
    'Cycle count',
    'Reweigh the drum after dispensing samples.',
    '',
    ['39.875'],
  )
  post(
    'Status',
    '2026-11-20T15:50:00Z',
    ['INV-TR-D5'],
    'Damage',
    'Hold the second drum after a seal integrity issue.',
    'On hold',
  )

  // Mixed-unit receipt and stocktake, isolated scrap, and an offsetting
  // adjustment that voids an erroneous posting while preserving its history.
  const mixedEach = 'INV-TR-ME'
  const mixedKg = 'INV-TR-MK'
  receive(
    '2026-09-08T13:45:00Z',
    'Receive PO 47412, mounting brackets and epoxy resin for joining operations.',
    lot(mixedEach, 'BRK-240', '240', southA01),
    lot(mixedKg, 'RSN-340', '36.625', southA01),
  )
  post(
    'Adjust',
    '2026-10-01T15:30:00Z',
    [mixedEach, mixedKg],
    'Cycle count',
    'Quarterly count and reweigh of joining materials.',
    '',
    ['238', '36.125'],
  )
  split(
    '2026-10-12T14:10:00Z',
    mixedEach,
    [['INV-TR-MS', '5']],
    'Isolate five bent mounting brackets for disposal.',
  )
  post(
    'Status',
    '2026-10-12T14:25:00Z',
    ['INV-TR-MS'],
    'Damage',
    'Confirm the isolated brackets are unsalvageable.',
    'Damaged',
  )
  post(
    'Adjust',
    '2026-10-14T16:00:00Z',
    ['INV-TR-MS'],
    'Damage',
    'Scrap all five damaged mounting brackets.',
    '',
    ['0'],
  )
  const erroneous = post(
    'Adjust',
    '2026-11-18T14:05:00Z',
    [mixedKg],
    'Cycle count',
    'Enter a four-kilogram count correction.',
    '',
    ['32.125'],
  )
  post(
    'Adjust',
    '2026-11-18T14:20:00Z',
    [mixedKg],
    'Cycle count',
    `Void ${erroneous.id}: duplicate count correction. Restore original stock.`,
    '',
    ['36.125'],
  )

  return {
    records: [...records.values()],
    transactions: transactions.sort((a, b) =>
      b.recordedTime.localeCompare(a.recordedTime),
    ),
  }
}

const complexTrace = complexTraceSamples()

export function createInventory() {
  const [state, setState] = createSignal({
    records: [
      ...initialRecords,
      ...traceSampleRecords,
      ...complexTrace.records,
    ],
    transactions: [...initialTransactions, ...complexTrace.transactions],
  })
  let nextRecord = 1001 + initialRecords.length
  let nextTransaction = 1003
  let nextEffect = 1
  return {
    records: () => state().records,
    transactions: () => state().transactions,
    register: (): RegisterRow[] =>
      state().transactions.map(({ effects, links: _links, ...header }) => ({
        ...header,
        count: effects.length,
      })),
    record: (id: string) => state().records.find((row) => row.id === id),
    async post(
      command: Command,
      rows: readonly InventoryRow[],
      draft: PostingDraft,
      signal: AbortSignal,
      policy: PostingPolicy = 'review',
    ) {
      await new Promise<void>((resolve) => setTimeout(resolve, responseTime))
      if (signal.aborted) return undefined
      const current = untrack(state)
      if (rows.some((row) => !current.records.includes(row)))
        return 'Inventory records changed. Close the posting drawer and select the records again.'
      let nextId = nextRecord
      const plan = planPosting(
        command,
        rows,
        draft,
        () => `INV-${nextId++}`,
        policy,
      )
      if (typeof plan === 'string') return plan
      const posted = transaction(
        nextTransaction++,
        command,
        {
          ...draft,
          businessTime: policy === 'review' ? draft.businessTime : undefined,
          recordedTime: new Date().toISOString(),
        },
        plan,
        operator,
        () => fixtureId(9, nextEffect++),
      )
      nextRecord = nextId
      const updates = new Map(
        plan.changes
          .filter(({ before }) => before)
          .map(({ after }) => [after.id, after]),
      )
      setState({
        records: [
          ...plan.changes
            .filter(({ before }) => !before)
            .map(({ after }) => after),
          ...current.records.map((row) => updates.get(row.id) ?? row),
        ],
        transactions: [posted, ...current.transactions],
      })
      return posted
    },
  }
}

export type Inventory = ReturnType<typeof createInventory>
export const directions = [...traceDirections, 'Between records'] as const
export type Direction = (typeof directions)[number]

export function historyEffects(
  transactions: readonly Transaction[],
  id: string,
): HistoryEffect[] {
  return transactions.flatMap(({ effects }) =>
    effects
      .filter((effect) => effect.inventory === id)
      .map((effect) => ({ ...effect, cursor: effect.id })),
  )
}

export function traceTransactions(
  transactions: readonly Transaction[],
  id: string,
  direction: Direction,
  other: string,
  depth: number,
): { transactions: TraceTransaction[]; limited: boolean } {
  // Only explicit quantity changes on both ends establish lineage.
  const links = transactions.flatMap(({ effects, links }) => {
    const changes = new Map(
      effects.map(({ inventory, quantityDelta }) => [inventory, quantityDelta]),
    )
    return links.filter(({ from, to }) => {
      const source = changes.get(from)
      const target = changes.get(to)
      return (
        source?.startsWith('-') &&
        target &&
        target !== '0' &&
        !target.startsWith('-')
      )
    })
  })
  const paths = new Map([[id, [id]]])
  const neighbors = (record: string) =>
    links.flatMap(({ from, to }) => {
      if (from === record && direction !== 'Backward') return [to]
      if (to === record && direction !== 'Forward') return [from]
      return []
    })
  let frontier = [id]
  for (let step = 0; step < depth && frontier.length; step++) {
    const next: string[] = []
    for (const record of frontier) {
      for (const neighbor of neighbors(record)) {
        if (paths.has(neighbor)) continue
        paths.set(neighbor, [...paths.get(record)!, neighbor])
        next.push(neighbor)
      }
    }
    frontier = next
  }
  const matched = new Set(
    direction === 'Between records' ? paths.get(other) : paths.keys(),
  )
  const limited =
    frontier.some((record) =>
      neighbors(record).some((neighbor) => !paths.has(neighbor)),
    ) &&
    (direction !== 'Between records' || !matched.size)
  const reached = transactions
    .flatMap(({ effects, links: _links, ...header }) => {
      const selected = effects.filter(({ inventory }) => matched.has(inventory))
      return selected.length
        ? [{ ...header, count: effects.length, effects: selected }]
        : []
    })
    .sort(
      (left, right) =>
        left.businessTime.localeCompare(right.businessTime) ||
        left.recordedTime.localeCompare(right.recordedTime) ||
        left.id.localeCompare(right.id),
    )
  return { transactions: reached, limited }
}
