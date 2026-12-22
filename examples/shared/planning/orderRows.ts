import {
  date,
  flag,
  numeric,
  quantity,
  reference,
  row,
  status,
  choice,
  text,
} from './fields'
import {
  catalog as c,
  ops,
  byId,
  demandLine,
  itemColumn,
  name,
  orderTarget,
  poolColumn,
  purchases,
  revisionColumn,
  sales,
  siteColumn,
  supplyLine,
  transfers,
  unit,
  vendorColumn,
} from './references'
import type {
  PurchaseOrder,
  PurchaseOrderLine,
  SalesOrder,
  SalesOrderLine,
  TransferOrder,
  TransferOrderLine,
  WorkOrder,
} from './types'

export type Order = SalesOrder | PurchaseOrder | TransferOrder | WorkOrder
export function orderFields(order: Order) {
  const info =
    'customer_id' in order
      ? {
          path: 'sales-orders',
          statuses: c.sales_order_status,
          types: c.sales_order_type,
          party: [
            reference('Customer', name(c.customer, order.customer_id), '16rem'),
          ],
        }
      : 'vendor_id' in order
        ? {
            path: 'purchase-orders',
            statuses: c.purchase_order_status,
            types: c.purchase_order_type,
            party: [vendorColumn(order.vendor_id)],
          }
        : 'dispatch_at' in order
          ? {
              path: 'transfers',
              statuses: c.transfer_order_status,
              types: c.transfer_order_type,
              party: [
                siteColumn(order.src_site_location_id, 'Source site'),
                siteColumn(order.dst_site_location_id, 'Destination site'),
              ],
            }
          : {
              path: 'work-orders',
              statuses: c.work_order_status,
              types: c.work_order_type,
              party: [],
            }
  return {
    number: reference('Order number', orderTarget(info.path, order)),
    party: info.party,
    site:
      'site_location_id' in order ? [siteColumn(order.site_location_id)] : [],
    dates: [
      date('Issued', order.issued_at),
      ...('dispatch_at' in order
        ? [
            date('Dispatch', order.dispatch_at),
            date('Delivery', order.delivery_at),
          ]
        : 'closed_at' in order
          ? [date('Closed', order.closed_at)]
          : []),
    ],
    status: status(name(info.statuses, order.status_id)),
    more: [
      choice('Type', name(info.types, order.type_id)),
      text('Reference number', order.reference_number),
      ...('subsidiary_id' in order
        ? [reference('Subsidiary', name(c.subsidiary, order.subsidiary_id))]
        : []),
    ],
  }
}

export function lineRow(
  line: SalesOrderLine | PurchaseOrderLine | TransferOrderLine,
) {
  const sale = 'sales_order_id' in line
  const purchase = 'purchase_order_id' in line
  const header = orderFields(
    sale
      ? sales.get(line.sales_order_id)!
      : purchase
        ? purchases.get(line.purchase_order_id)!
        : transfers.get(line.transfer_order_id)!,
  )
  const statuses = sale
    ? c.sales_order_line_status
    : purchase
      ? c.purchase_order_line_status
      : c.transfer_order_line_status
  const u = unit(line.uom_id)
  const number = reference('Order number', {
    ...header.number.to!,
    line: line.id,
  })
  return row(
    line.id,
    [
      number,
      ...header.party,
      itemColumn(line.item_id),
      ...header.site,
      quantity(
        'Ordered',
        'ordered_quantity' in line ? line.ordered_quantity : line.quantity,
        u,
      ),
      ...('fulfilled_quantity' in line
        ? [quantity('Fulfilled', line.fulfilled_quantity, u)]
        : []),
      ...('received_quantity' in line
        ? [quantity('Received', line.received_quantity, u)]
        : []),
      ...header.dates,
      ...('requested_at' in line
        ? [
            date('Requested', line.requested_at),
            date('Promised', line.promised_at),
          ]
        : []),
      status(name(statuses, line.status_id)),
    ],
    [
      text('Line number', line.number),
      numeric('Line', line.line_number),
      reference('Unit', unit(line.uom_id)),
      poolColumn(line.demand_pool_id),
      { ...header.status, label: 'Order status' },
      ...header.more,
      ...('unit_price' in line
        ? [
            numeric('Unit price', line.unit_price),
            text('Description', line.description),
            date('Line closed', line.closed_at),
            sale
              ? text('Customer item', line.customer_item_number)
              : text('Vendor item', line.vendor_item_number),
          ]
        : [flag('Requires inventory', line.requires_inventory)]),
    ],
  )
}

export function workRow(order: WorkOrder) {
  const header = orderFields(order)
  const u = unit(order.uom_id)
  return row(
    order.id,
    [
      header.number,
      itemColumn(order.item_id),
      ...header.site,
      quantity('Ordered', order.quantity, u),
      quantity('Built', order.built_quantity, u),
      ...header.dates,
      date('Planned start', order.planned_start_at),
      date('Planned end', order.planned_end_at),
      date('Required completion', order.required_completion_at),
      header.status,
    ],
    [
      poolColumn(order.demand_pool_id),
      reference('Unit', u),
      revisionColumn(order.bom_revision_id),
      ...header.more,
    ],
  )
}

const allocationIndex = byId(ops.allocation)
export const allocations = ops.allocation_line.map((line) => {
  const a = allocationIndex.get(line.allocation_id)!
  const demand = demandLine(line)?.to
  return row(
    line.id,
    [
      text('Number', a.number),
      itemColumn(line.item_id),
      quantity('Quantity', line.quantity, unit(line.uom_id)),
      reference('Supply', supplyLine(line)?.to),
      reference('Demand', demand),
      status(name(c.allocation_status, a.status_id)),
      date('Expires', a.expires_at),
    ],
    [
      text('Line number', line.number),
      numeric('Line', line.line_number),
      reference('Unit', unit(line.uom_id)),
      status(name(c.allocation_line_status, line.status_id), 'Line status'),
      quantity('Consumed', line.consumed_quantity, unit(line.uom_id)),
      siteColumn(a.site_location_id),
      poolColumn(line.demand_pool_id),
      flag('Requires inventory', line.requires_inventory),
      reference(
        'Reference number',
        demand?.label === a.reference_number
          ? demand
          : (a.reference_number ?? undefined),
      ),
      date('Created', a.created_at),
      date('Line created', line.created_at),
      choice('Type', name(c.allocation_type, a.type_id)),
    ],
  )
})
export const forecasts = ops.demand_forecast.map((r) =>
  row(r.id, [
    itemColumn(r.item_id),
    siteColumn(r.site_location_id),
    date('Bucket date', r.bucket_date),
    quantity('Quantity', r.quantity, unit(r.uom_id)),
    choice('Scenario', r.scenario),
    poolColumn(r.demand_pool_id),
  ]),
)
