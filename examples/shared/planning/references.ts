import { shortId } from './format'
import { catalog, ops } from './catalog'
import { reference, target, type Target } from './fields'
import type {
  AllocationLine,
  MrpRequirement,
  MrpSupply,
  WorkOrderOperationLine,
} from './types'

export { catalog, ops }
export function byId<T extends { id: string }>(rows: readonly T[]) {
  return new Map(rows.map((row) => [row.id, row]))
}
export const items = byId(catalog.item)
export const locations = byId(catalog.location)
export const sites = catalog.location
  .filter((l) => l.site)
  .map((l) => ({
    label: l.name ? l.number + ' · ' + l.name : l.number,
    value: l.number,
  }))
export const revisions = byId(catalog.bom_revision)
export const vendors = byId(catalog.vendor)
export const sales = byId(ops.sales_order)
export const purchases = byId(ops.purchase_order)
export const transfers = byId(ops.transfer_order)
export const work = byId(ops.work_order)
export const salesLines = byId(ops.sales_order_line)
export const purchaseLines = byId(ops.purchase_order_line)
export const transferLines = byId(ops.transfer_order_line)
export const salesReleases = byId(ops.sales_order_line_release)
export const purchaseReleases = byId(ops.purchase_order_line_release)
export const workLines = byId(ops.work_order_operation_line)
export const operations = byId(ops.work_order_operation)
const units = byId(catalog.unit_of_measure)
const pools = byId(catalog.demand_pool)

export const inventory = byId(ops.inventory)
export const lots = byId(ops.lot)
export const bills = byId(catalog.bom)
export const sources = byId(catalog.item_source)
const billItems = new Map(catalog.bom_item.map((r) => [r.bom_id, r.item_id]))
const baseUnits = new Map(
  catalog.unit_of_measure
    .filter((u) => u.base)
    .map((u) => [u.uom_type_id, u.code]),
)
const names = new WeakMap<object, Map<string | number, string>>()
export function name(
  list: readonly { id: number | string; name: string }[],
  id: number | string | null,
) {
  if (id === null) return
  let index = names.get(list)
  if (!index) {
    index = new Map(list.map((r) => [r.id, r.name]))
    names.set(list, index)
  }
  return index.get(id)
}
export const unit = (id: string | null) => units.get(id ?? '')?.code ?? ''
export const baseUnit = (item: string) =>
  baseUnits.get(items.get(item)!.uom_type_id) ?? ''
export function itemTarget(id: string, tab?: string) {
  return target('items', id, items.get(id)!.number, tab)
}
export const itemColumn = (id: string | null, label = 'Item') =>
  reference(label, id ? itemTarget(id) : undefined)
export const siteColumn = (id: string | null, label = 'Site') =>
  reference(label, id ? locations.get(id)?.number : undefined)
export const poolColumn = (id: string | null) =>
  reference('Demand pool', id ? pools.get(id)?.name : undefined)
export const vendorColumn = (id: string | null) =>
  reference('Vendor', id ? vendors.get(id)?.name : undefined, '16rem')
export function revisionTarget(id: string) {
  return target('bills-of-materials', id, revisions.get(id)!.number)
}
export const revisionColumn = (id: string | null) =>
  reference(
    'Bill of materials revision',
    id ? revisionTarget(id) : undefined,
    '17rem',
  )
export const bomItem = (id: string) => billItems.get(id)!

export function orderTarget(
  path: string,
  order: { id: string; number: string },
  line?: { id: string; number: string },
) {
  return {
    ...target(path, order.id, line?.number ?? order.number),
    line: line?.id,
  }
}
export function workForLine(line: WorkOrderOperationLine) {
  return work.get(operations.get(line.work_order_operation_id)!.work_order_id)!
}

export function demandLine(ref: MrpRequirement | AllocationLine) {
  const release = salesReleases.get(
    ref.demand_sales_order_line_release_id ?? '',
  )
  const line = salesLines.get(
    ref.demand_sales_order_line_id ?? release?.sales_order_line_id ?? '',
  )
  if (line)
    return {
      id: line.id,
      to: orderTarget('sales-orders', sales.get(line.sales_order_id)!, line),
    }
  const component = workLines.get(ref.demand_work_order_operation_line_id ?? '')
  if (component) {
    const order = workForLine(component)
    return { id: order.id, to: orderTarget('work-orders', order) }
  }
  return transferLine(ref.demand_transfer_order_line_id)
}
function transferLine(id: string | null) {
  const line = transferLines.get(id ?? '')
  if (!line) return undefined
  return {
    id: line.id,
    to: orderTarget('transfers', transfers.get(line.transfer_order_id)!, line),
  }
}

export function stockTarget(
  item: string,
  site: string,
  lot: string | null,
): Target {
  return {
    ...itemTarget(item, 'stock'),
    label: lot ? shortId(lot) : locations.get(site)!.number + ' stock',
  }
}
export function supplyLine(ref: MrpSupply | AllocationLine) {
  const allocation = 'allocation_id' in ref
  const release = purchaseReleases.get(
    (allocation
      ? ref.supply_purchase_order_line_release_id
      : ref.purchase_order_line_release_id) ?? '',
  )
  const line = purchaseLines.get(
    (allocation
      ? ref.supply_purchase_order_line_id
      : ref.purchase_order_line_id) ??
      release?.purchase_order_line_id ??
      '',
  )
  if (line)
    return {
      id: line.id,
      to: orderTarget(
        'purchase-orders',
        purchases.get(line.purchase_order_id)!,
        line,
      ),
    }
  const order = work.get(
    (allocation ? ref.supply_work_order_id : ref.work_order_id) ?? '',
  )
  if (order) return { id: order.id, to: orderTarget('work-orders', order) }
  const inventoryId = allocation ? ref.supply_inventory_id : ref.inventory_id
  if (inventoryId) {
    const stock = inventory.get(inventoryId)!
    const site = locations.get(stock.location_id)!.site_location_id
    return {
      id: inventoryId,
      to: stockTarget(stock.item_id!, site, stock.lot_id),
    }
  }
  return transferLine(
    allocation ? ref.supply_transfer_order_line_id : ref.transfer_order_line_id,
  )
}
export function groupBy<T>(rows: T[], key: (row: T) => string | null) {
  const index = new Map<string, T[]>()
  for (const row of rows) {
    const id = key(row)
    if (!id) continue
    const matches = index.get(id)
    if (matches) matches.push(row)
    else index.set(id, [row])
  }
  return index
}
