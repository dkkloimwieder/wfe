import {
  choice,
  code,
  date,
  days,
  flag,
  numeric,
  quantity,
  reference,
  row,
  seconds,
  status,
  text,
} from './fields'
import { shortId } from './format'
import { lotRules, planningMethods, workingDays } from './format'
import {
  baseUnit,
  groupBy,
  bomItem,
  catalog as c,
  itemColumn,
  items,
  locations,
  name,
  byId,
  bills,
  operations,
  revisions,
  poolColumn,
  revisionColumn,
  revisionTarget,
  siteColumn,
  unit,
  vendorColumn,
} from './references'
import type {
  BomOperation,
  BomOperationLine,
  BomRevision,
  Inventory,
  Item,
  ItemPlanningPolicy,
  ItemSource,
  WorkOrderOperation,
  WorkOrderOperationLine,
} from './types'

export function itemFields(item: Item) {
  return [
    choice('Type', name(c.item_type, item.type_id)),
    status(name(c.item_status, item.status_id)),
    reference('Stock unit', unit(item.stock_uom_id)),
    reference('Purchase unit', unit(item.purchase_uom_id)),
    reference('Sales unit', unit(item.sales_uom_id)),
    reference('Consumption unit', unit(item.consumption_uom_id)),
    text('Description', item.description),
    text('Reference number', item.reference_number),
    flag('Has stock unit', item.has_stock_uom),
  ]
}
export function policyFields(policy: ItemPlanningPolicy) {
  const u = baseUnit(policy.item_id)
  return {
    visible: [
      siteColumn(policy.site_location_id),
      choice('Planning method', planningMethods[policy.planning_method]),
      choice('Lot sizing rule', lotRules[policy.lot_sizing_rule]),
      quantity('Fixed order quantity', policy.fixed_order_qty, u),
      days('Period', policy.period_order_days),
      quantity('Maximum stock', policy.max_stock_qty, u),
      quantity('Safety stock', policy.safety_stock_qty, u),
      quantity('Reorder point', policy.reorder_point_qty, u),
      days('Time fence', policy.planning_time_fence_days),
    ],
    extra: [
      code('Safety stock policy', policy.safety_stock_policy),
      flag('Phantom', policy.phantom),
      flag('Pool isolated', policy.pool_isolated),
      flag('Engineering definition required', policy.requires_engineering_def),
      days('Receiving time', policy.gr_processing_days),
      days('Reschedule in dampener', policy.reschedule_in_dampener_days),
      days('Reschedule out dampener', policy.reschedule_out_dampener_days),
      days('Consume forecast backward', policy.forecast_consume_back_days),
      days('Consume forecast forward', policy.forecast_consume_fwd_days),
    ],
  }
}
export function policyRow(policy: ItemPlanningPolicy) {
  const item = items.get(policy.item_id)!
  const fields = policyFields(policy)
  return row(
    item.id + '/' + policy.site_location_id,
    [
      itemColumn(item.id, 'Number'),
      text('Name', item.name, '16rem'),
      ...fields.visible,
    ],
    [...fields.extra, ...itemFields(item)],
  )
}
const effective = (r: ItemSource | BomRevision) => [
  date('Effective', r.effective_at),
  date('Expires', r.expiration_at),
]
export const sourcing = (
  r: Pick<ItemSource, 'vendor_id' | 'src_site_location_id' | 'bom_revision_id'>,
) => [
  vendorColumn(r.vendor_id),
  siteColumn(r.src_site_location_id, 'Source site'),
  revisionColumn(r.bom_revision_id),
]
export function sourceRow(r: ItemSource) {
  const u = baseUnit(r.item_id)
  return row(
    r.id,
    [
      itemColumn(r.item_id),
      siteColumn(r.site_location_id),
      code('Type', r.source_type),
      numeric('Priority', r.priority),
      ...sourcing(r),
      days('Lead time', r.lead_time_days),
      quantity('Minimum', r.min_order_qty, u),
      quantity('Maximum', r.max_order_qty, u),
      quantity('Multiple', r.order_multiple, u),
      ...effective(r),
      flag('Active', r.active),
    ],
    [reference('Bill of materials', bills.get(r.bom_id ?? '')?.number)],
  )
}
export function revisionRow(r: BomRevision) {
  const bill = bills.get(r.bom_id ?? '')!
  return row(
    r.id,
    [
      reference('Revision number', revisionTarget(r.id), '15rem'),
      itemColumn(bomItem(r.bom_id)),
      siteColumn(r.site_location_id),
      status(name(c.bom_revision_status, r.status_id)),
      ...effective(r),
    ],
    [
      text('Revision', r.revision),
      reference('Bill of materials', bill.number),
      text('Name', bill.name),
    ],
  )
}
export const calendars = c.calendar.map((r) =>
  row(
    r.id,
    [
      text('Code', r.code),
      text('Name', r.name, '18rem'),
      text('Working days', workingDays(r.workday_mask), '28rem'),
      flag('Active', r.active),
    ],
    [text('Time zone', r.timezone)],
  ),
)

export function stockRow(r: Inventory) {
  return row(
    r.id,
    [
      text('Inventory number', shortId(r.id)),
      siteColumn(locations.get(r.location_id)!.site_location_id),
      siteColumn(r.location_id, 'Location'),
      quantity('Quantity', r.quantity, unit(r.uom_id)),
      status(name(c.inventory_status, r.status_id)),
    ],
    [
      reference('Lot', r.lot_id ? shortId(r.lot_id) : undefined),
      poolColumn(r.demand_pool_id),
      revisionColumn(r.bom_revision_id),
      choice('Type', name(c.inventory_type, r.type_id)),
      flag('Composite', r.composite),
      flag('Requires inventory', r.requires_inventory),
      flag('Requires composite parent', r.requires_composite_parent),
    ],
  )
}

export function operationRow(r: BomOperation | WorkOrderOperation) {
  const job = 'work_order_id' in r
  const outputUnit = job
    ? unit(r.uom_id)
    : baseUnit(bomItem(revisions.get(r.bom_revision_id)!.bom_id))
  return row(
    r.id,
    [
      text('Number', r.number, '16rem'),
      reference('Work center', name(c.work_center, r.work_center_id)),
      seconds('Setup time', r.setup_time),
      quantity('Run rate', r.run_rate, outputUnit + '/h'),
      ...(job
        ? [
            quantity('Quantity', r.quantity, unit(r.uom_id)),
            date('Planned start', r.planned_start_at),
            date('Planned end', r.planned_end_at),
          ]
        : []),
      status(
        name(
          job ? c.work_order_operation_status : c.bom_operation_status,
          r.status_id,
        ),
      ),
    ],
    [
      numeric('Line', r.line_number),
      choice(
        'Type',
        name(
          job ? c.work_order_operation_type : c.bom_operation_type,
          r.type_id,
        ),
      ),
      flag('Optional', r.optional),
      siteColumn(r.location_id, 'Location'),
      ...(job
        ? [
            reference(
              'Bill operation',
              billSteps.get(r.bom_operation_id ?? '')?.number,
            ),
          ]
        : []),
    ],
  )
}
const percent = new Intl.NumberFormat('en-US', {
  style: 'percent',
  maximumFractionDigits: 6,
})
export function componentRow(r: BomOperationLine | WorkOrderOperationLine) {
  const job = 'work_order_operation_id' in r
  const op = job
    ? operations.get(r.work_order_operation_id)
    : billSteps.get(r.bom_operation_id)
  const u = unit(r.uom_id)
  return row(
    r.id,
    [
      itemColumn(r.item_id),
      quantity('Quantity per unit', r.quantity_per_unit, u),
      numeric(
        'Scrap allowance',
        r.scrap_allowance_rate,
        percent.format(Number(r.scrap_allowance_rate)),
      ),
      reference('Operation', op?.number),
      ...(job
        ? [
            quantity('Expected', r.expected_quantity, u),
            quantity('Consumed', r.consumed_quantity, u),
          ]
        : []),
    ],
    [
      text('Number', r.number),
      numeric('Line', r.line_number),
      reference('Unit', u),
      choice(
        'Type',
        name(
          job ? c.work_order_operation_line_type : c.bom_operation_line_type,
          r.type_id,
        ),
      ),
      status(
        name(
          job
            ? c.work_order_operation_line_status
            : c.bom_operation_line_status,
          r.status_id,
        ),
      ),
      reference('Requirement', name(c.operation_requirement, r.requirement_id)),
      code('Role', r.requirement_role),
      choice('Inventory type', name(c.inventory_type, r.inventory_type_id)),
      ...(job
        ? [poolColumn(r.demand_pool_id), bomLineColumn(r.bom_operation_line_id)]
        : []),
    ],
  )
}
export const bomLineColumn = (id: string | null) =>
  reference('Bill component', billLines.get(id ?? '')?.number)
const billSteps = byId(c.bom_operation)
const billLines = byId(c.bom_operation_line)
const steps = groupBy(c.bom_operation, (o) => o.bom_revision_id)
const components = groupBy(c.bom_operation_line, (l) => l.bom_operation_id)
export function billOperations(id: string) {
  return (steps.get(id) ?? []).sort((a, b) => a.line_number - b.line_number)
}
export function billComponents(id: string) {
  return billOperations(id).flatMap((o) => components.get(o.id) ?? [])
}
