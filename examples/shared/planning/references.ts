import { loadCatalog, loadOperations } from './data'
import { reference, target, type Target } from './fields'
import type {
  AllocationLine,
  MrpRequirement,
  MrpSupply,
  WorkOrderOperationLine,
} from './types'

export const [catalog, ops] = await Promise.all([
  loadCatalog(),
  loadOperations(),
])
export function byId<T extends { id: string }>(rows: readonly T[]) {
  return new Map(rows.map((row) => [row.id, row]))
}
export const items = byId(catalog.item)
export const locations = byId(catalog.location)
export const revisions = byId(catalog.bom_revision)
export const vendors = byId(catalog.vendor)
export const sales = byId(ops.sales_order)
export const purchases = byId(ops.purchase_order)
export const transfers = byId(ops.transfer_order)
export const work = byId(ops.work_order)
export const salesLines = byId(ops.sales_order_line)
export const purchaseLines = byId(ops.purchase_order_line)
export const transferLines = byId(ops.transfer_order_line)
const salesReleases = byId(ops.sales_order_line_release)
const purchaseReleases = byId(ops.purchase_order_line_release)
const workLines = byId(ops.work_order_operation_line)
const operations = byId(ops.work_order_operation)
const units = byId(catalog.unit_of_measure)
const pools = byId(catalog.demand_pool)

export function name(
  list: readonly { id: number | string; name: string }[],
  id: number | string | null,
) {
  return list.find((entry) => entry.id === id)?.name
}
export const unit = (id: string | null) => units.get(id ?? '')?.code ?? ''
export const baseUnit = (item: string) =>
  catalog.unit_of_measure.find(
    (u) => u.base && u.uom_type_id === items.get(item)?.uom_type_id,
  )?.code ?? ''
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
export const bomItem = (id: string) =>
  catalog.bom_item.find((item) => item.bom_id === id)!.item_id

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
    label: lot ?? locations.get(site)!.number + ' stock',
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
  const inventory = allocation ? ref.supply_inventory_id : ref.inventory_id
  if (inventory) {
    const stock = ops.inventory.find((stock) => stock.id === inventory)!
    const site = locations.get(stock.location_id)!.site_location_id
    return {
      id: inventory,
      to: stockTarget(stock.item_id!, site, stock.lot_id),
    }
  }
  return transferLine(
    allocation ? ref.supply_transfer_order_line_id : ref.transfer_order_line_id,
  )
}
