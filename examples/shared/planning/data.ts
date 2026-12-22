import type {
  CatalogData,
  MrpData,
  MrpRequirement,
  MrpSupply,
  OperationsData,
  SchedOrder,
  SchedulingData,
} from './types'

type Files = {
  catalog: CatalogData
  operations: OperationsData
  mrp: MrpData
  scheduling: SchedulingData
}

const isFile = <K extends keyof Files>(
  module: unknown,
): module is { default: Files[K] } =>
  typeof module === 'object' && module !== null && 'default' in module

async function load<K extends keyof Files>(file: K): Promise<Files[K]> {
  const module: unknown = await import(`./data/${file}.json`, {
    with: { type: 'json' },
  })
  if (!isFile<K>(module)) throw new Error(`Invalid planning data: ${file}`)
  return module.default
}

export const loadCatalog = () => load('catalog')
export const loadOperations = () => load('operations')
export const loadMrp = () => load('mrp')
export const loadScheduling = () => load('scheduling')

export const itemById = (catalog: CatalogData, id: string) =>
  catalog.item.find((row) => row.id === id)

export const siteById = (catalog: CatalogData, id: string) =>
  catalog.location.find((row) => row.site && row.id === id)

function numberOf(rows: { id: string; number: string }[], id: string | null) {
  return id ? rows.find((row) => row.id === id)?.number : undefined
}

export function orderLabelByReference(
  ops: OperationsData,
  ref: SchedOrder | MrpSupply | MrpRequirement,
) {
  if ('demand_planned_order_id' in ref) {
    if (ref.demand_forecast_id) return `Forecast · ${ref.need_date}`
    if (ref.demand_firm_planned_order_line_id)
      return `Firm line · ${ref.demand_firm_planned_order_line_id}`
    if (ref.demand_planned_order_id)
      return `Planned · ${ref.demand_planned_order_id}`
    return (
      numberOf(
        ops.sales_order_line_release,
        ref.demand_sales_order_line_release_id,
      ) ??
      numberOf(ops.sales_order_line, ref.demand_sales_order_line_id) ??
      numberOf(ops.transfer_order_line, ref.demand_transfer_order_line_id) ??
      numberOf(
        ops.work_order_operation_line,
        ref.demand_work_order_operation_line_id,
      )
    )
  }
  if (ref.work_order_id) return numberOf(ops.work_order, ref.work_order_id)
  if (ref.firm_planned_order_id) return `Firm · ${ref.firm_planned_order_id}`
  if (ref.planned_order_id) return `Planned · ${ref.planned_order_id}`
  if ('supply_type' in ref) {
    if (ref.supply_type === 'inventory')
      return ref.inventory_id ?? ref.lot_id ?? 'Stock'
    return (
      numberOf(
        ops.purchase_order_line_release,
        ref.purchase_order_line_release_id,
      ) ??
      numberOf(ops.purchase_order_line, ref.purchase_order_line_id) ??
      numberOf(ops.transfer_order_line, ref.transfer_order_line_id)
    )
  }
  return undefined
}

export const pegsByRequirement = (mrp: MrpData, id: string) =>
  mrp.mrp_pegging.filter((peg) => peg.requirement_id === id)

export const pegsBySupply = (mrp: MrpData, id: string) =>
  mrp.mrp_pegging.filter((peg) => peg.supply_id === id)

export const bookingsByOperation = (schedule: SchedulingData, id: string) =>
  schedule.sched_resource_booking.filter(
    (row) => row.operation_schedule_id === id,
  )

export const messagesByOrder = (schedule: SchedulingData, id: string) =>
  schedule.sched_exception_message.filter((row) => row.sched_order_id === id)
