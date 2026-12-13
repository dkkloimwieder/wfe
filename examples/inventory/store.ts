import { createEffect, createSignal, untrack } from 'solid-js'
import type { FormErrors } from '@wfe/form'
import { commandTitle } from './routes'
import type { Command } from './routes'

export { commands, commandLabel, commandTitle } from './routes'
export type { Command } from './routes'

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
function fixtureId(group: number, number: number) {
  return `019af000-0000-7000-8${String(group).padStart(3, '0')}-${String(number).padStart(12, '0')}`
}

const warehouses = [
  { number: 'WH01', name: 'North warehouse' },
  { number: 'WH02', name: 'South warehouse' },
]
export const facilities = warehouses.map(({ number }) => number)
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

export const choices = (values: readonly string[]) =>
  values.map((value) => ({ value, label: value }))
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
export const quantityLabel = (row: InventoryRow) =>
  `${row.quantity} ${row.unit}`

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
const operator = { userId: fixtureId(6, 1), user: 'Morgan Lee' }
const supervisor = { userId: fixtureId(6, 2), user: 'Alex Rivera' }
export const users = [operator, supervisor].map(({ userId, user }) => ({
  value: userId,
  label: user,
}))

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
}
export type PostingDraft = {
  reason: string
  businessTime: string
  memo: string
  destination: string
  lines: readonly PostingLine[]
}

type LineErrors = Partial<Record<keyof PostingLine, string>>

/** Each message belongs to the field that the user must change. */
export function postingErrors(
  command: Command,
  rows: readonly InventoryRow[],
  draft: PostingDraft,
): FormErrors<PostingDraft> {
  const fields: Partial<Record<keyof PostingDraft, string>> = {}
  if (!draft.reason) fields.reason = 'Select a reason.'
  if (!draft.businessTime) fields.businessTime = 'Enter a transaction date.'
  const first = rows[0]
  const sameFacility = locations.some(
    ({ value, facilityId }) =>
      value === draft.destination && facilityId === first?.facilityId,
  )
  if (command === 'Move' && !sameFacility)
    fields.destination = draft.destination
      ? 'Select a destination location in the same facility.'
      : 'Select a destination location.'
  if (command === 'Split' && !sameFacility)
    fields.destination = draft.destination
      ? 'Select a target location in the same facility.'
      : 'Select a target location.'
  if (command === 'Status' && !statuses.includes(draft.destination))
    fields.destination = 'Select a destination status.'
  if (command === 'Merge' && !rows.some(({ id }) => id === draft.destination))
    fields.destination = 'Select destination inventory.'
  const lines: Record<string, { fields: LineErrors }> = {}
  for (const line of draft.lines) {
    const errors: LineErrors = {}
    const quantity = decimal(line.quantity)
    if (command === 'inventory.open') {
      if (!items.some(({ value }) => value === line.item))
        errors.item = 'Select an item.'
      if (!locations.some(({ value }) => value === line.location))
        errors.location = 'Select a location.'
      if (!line.quantity) errors.quantity = 'Enter a quantity.'
      else if (quantity === undefined || quantity <= 0n)
        errors.quantity = 'Enter a quantity greater than zero.'
    } else if (command === 'Adjust') {
      if (quantity === undefined) errors.quantity = 'Enter a target quantity.'
    } else if (command === 'Split') {
      const available = first ? decimal(first.quantity) : undefined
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
    if (Object.keys(errors).length) lines[line.id] = { fields: errors }
  }
  return { fields, rows: { lines } }
}

export function planPosting(
  command: Command,
  rows: readonly InventoryRow[],
  draft: PostingDraft,
  newId: () => string,
): Plan | string {
  const refusal = commandRefusal(command, rows)
  if (refusal) return refusal
  if (command === 'inventory.open') {
    const changes: Change[] = []
    for (const line of draft.lines) {
      if (
        !items.some(({ value }) => value === line.item) ||
        !locations.some(({ value }) => value === line.location)
      )
        return 'Select an item and a location for every line.'
      const quantity = decimal(line.quantity)
      if (quantity === undefined || quantity <= 0n)
        return 'Enter a quantity greater than zero for every line.'
      changes.push({
        after: inventoryRow({
          id: newId(),
          item: line.item,
          revision: line.revision,
          location: line.location,
          quantity: decimalText(quantity),
          type: line.type,
          status: line.status,
        }),
      })
    }
    return { changes, links: [] }
  }
  const first = rows[0]!
  if (command === 'Split') {
    const quantity = decimal(draft.lines[0]!.quantity)
    const available = decimal(first.quantity)!
    if (quantity === undefined || quantity <= 0n || quantity >= available)
      return 'Enter a split quantity greater than zero and less than the quantity now.'
    const targetId = draft.destination || first.locationId
    const target = locations.find(
      ({ value, facilityId }) =>
        value === targetId && facilityId === first.facilityId,
    )
    if (!target) return 'Select a target location in the same facility.'
    const id = newId()
    return {
      changes: [
        {
          before: first,
          after: {
            ...first,
            quantity: decimalText(available - quantity),
            rowVersion: first.rowVersion + 1,
          },
        },
        {
          after: {
            ...first,
            ...inventoryLocation(target),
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
    const destination = rows.find((row) => row.id === draft.destination)
    if (!destination) return 'Select destination inventory.'
    const quantity = rows.reduce(
      (total, row) => total + decimal(row.quantity)!,
      0n,
    )
    return {
      changes: rows.map((before) => ({
        before,
        after: {
          ...before,
          quantity: before === destination ? decimalText(quantity) : '0',
          rowVersion: before.rowVersion + 1,
        },
      })),
      links: rows
        .filter((row) => row !== destination)
        .map(({ id }) => ({ from: id, to: destination.id })),
    }
  }
  const changes: Change[] = []
  for (const before of rows) {
    const after = { ...before, rowVersion: before.rowVersion + 1 }
    if (command === 'Adjust') {
      const value = draft.lines.find((line) => line.id === before.id)
      const quantity = decimal(value?.quantity ?? '')
      if (quantity === undefined)
        return 'Enter a target quantity for every line.'
      after.quantity = decimalText(quantity)
    } else if (command === 'Move') {
      const destination = locations.find(
        ({ value, facilityId }) =>
          value === draft.destination && facilityId === before.facilityId,
      )
      if (!destination)
        return 'Select a destination location in the same facility.'
      Object.assign(after, inventoryLocation(destination))
    } else {
      if (!statuses.includes(draft.destination))
        return 'Select a destination status.'
      Object.assign(after, inventoryStatus(draft.destination))
    }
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
    ...author,
  }
  return {
    ...header,
    effects: plan.changes.map((change, index) =>
      ledgerEffect(header, change, number, index + 1, plan.links.length > 0),
    ),
    links: plan.links,
  }
}

function ledgerEffect(
  { id: transaction, ...header }: TransactionFields,
  change: Change,
  transactionNumber: number,
  line: number,
  linked: boolean,
) {
  const { before, after } = change
  const quantityBefore = before?.quantity ?? '0'
  const delta = decimal(after.quantity)! - decimal(quantityBefore)!
  return {
    ...header,
    id: fixtureId(8, transactionNumber * 1000 + line),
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
export type TraceEffect = Effect & { direction: Direction; depth: number }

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

export function createInventory() {
  const [state, setState] = createSignal({
    records: [...initialRecords, ...traceSampleRecords],
    transactions: initialTransactions,
  })
  let nextRecord = 1001 + initialRecords.length
  let nextTransaction = 1003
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
    ) {
      await new Promise<void>((resolve) => setTimeout(resolve, responseTime))
      if (signal.aborted) return undefined
      const current = untrack(state)
      if (rows.some((row) => !current.records.includes(row)))
        return 'Inventory records changed. Close the posting drawer and select the records again.'
      let nextId = nextRecord
      const plan = planPosting(command, rows, draft, () => `INV-${nextId++}`)
      if (typeof plan === 'string') return plan
      const posted = transaction(
        nextTransaction++,
        command,
        {
          ...draft,
          recordedTime: new Date().toISOString(),
        },
        plan,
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
export const directions = ['Backward', 'Forward', 'Between records'] as const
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

export function traceEffects(
  transactions: readonly Transaction[],
  id: string,
  direction: Direction,
  other: string,
  depth: number,
): TraceEffect[] {
  const links = transactions.flatMap((entry) => entry.links)
  const paths = new Map([[id, [id]]])
  for (let step = 0, frontier = [id]; step < depth && frontier.length; step++) {
    const next: string[] = []
    for (const record of frontier) {
      for (const { from, to } of links) {
        const neighbor =
          from === record && direction !== 'Backward'
            ? to
            : to === record && direction !== 'Forward'
              ? from
              : undefined
        if (!neighbor || paths.has(neighbor)) continue
        paths.set(neighbor, [...paths.get(record)!, neighbor])
        next.push(neighbor)
      }
    }
    frontier = next
  }
  const matched = new Set(
    direction === 'Between records' ? paths.get(other) : paths.keys(),
  )
  // The traced record comes first, then records in order of distance.
  return transactions
    .flatMap(({ effects }) =>
      effects
        .filter((effect) => matched.has(effect.inventory))
        .map((effect) => ({
          ...effect,
          direction,
          depth: paths.get(effect.inventory)!.length - 1,
        })),
    )
    .sort((left, right) => left.depth - right.depth)
}
