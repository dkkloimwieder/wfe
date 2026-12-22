import { registerHooks } from 'node:module'
import { fixtureId } from '../../inventory/fixtures.ts'

// The inventory store uses extensionless imports.
const hooks = registerHooks({
  resolve(specifier, context, next) {
    if (
      context.parentURL?.endsWith('/inventory/store.ts') &&
      specifier.startsWith('./')
    )
      return next(specifier + '.ts', context)
    return next(specifier, context)
  },
})
const { createInventory, items, itemRecords, locationDirectory, units } =
  await import('../../inventory/store.ts')
hooks.deregister()
const inventory = createInventory()

function copy(table, rows) {
  console.log(`COPY ${table} FROM stdin WITH (FORMAT csv);`)
  for (const row of rows) {
    console.log(
      row
        .map((field) => '"' + String(field).replaceAll('"', '""') + '"')
        .join(','),
    )
  }
  console.log('\\.')
}

const sites = new Map(locationDirectory.map((rack) => [rack.facilityId, rack]))
copy(
  'sites',
  [...sites.values()].map((s) => [s.facilityId, s.facility, s.facilityName]),
)
copy(
  'racks',
  locationDirectory.map((r) => [r.value, r.facilityId, r.number, r.name]),
)
copy(
  'units',
  units.map((u) => [u.value, u.label]),
)
copy('parts', [
  ...items.map((part, i) => [
    itemRecords[i].value,
    part.value,
    part.name,
    part.unit,
  ]),
  [fixtureId(1, 7), 'STL-400', 'Steel strip', 'kg'],
  [fixtureId(1, 8), 'BRK-220', 'Corner bracket', 'ea'],
  [fixtureId(1, 9), 'BRK-260', 'Damped mounting bracket', 'ea'],
  [fixtureId(1, 10), 'PAD-500', 'Nylon isolation pad', 'ea'],
])

const statuses = {
  available: 'active',
  on_hold: 'inspection',
  damaged: 'defective',
}
copy(
  'balances',
  inventory.records().map((r) => {
    const status = statuses[r.statusCode]
    if (!status) throw new Error(`Unknown inventory status ${r.statusCode}`)
    return [r.id, r.itemId, r.locationId, r.quantity, r.unitId, status]
  }),
)

const receipts = []
for (const { memo, businessTime, effects } of inventory.transactions()) {
  const number = memo?.match(/^Receive PO (\d+),/)?.[1]
  if (!number) continue
  for (const e of effects) {
    receipts.push([
      number,
      businessTime,
      e.facilityId,
      e.locationIdAfter,
      e.line,
      e.itemId,
      e.unitId,
      e.quantityDelta,
    ])
  }
}
copy('deliveries', receipts)
