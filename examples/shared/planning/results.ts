import { live, loadMrp, loadScheduling } from './data'

// A document holds the published results and, when needed, the run in its URL.
export const requestedRun = (path: string) =>
  /\/runs\/([a-f0-9-]+)\/?$/.exec(path)?.[1]
export async function materialResults() {
  const data = await loadMrp()
  if (live) {
    const published = data.mrp_planning_control[0]?.authoritative_run_id
    const firmId =
      location.pathname.split('/')[1] === 'firm-orders'
        ? location.pathname.split('/')[2]
        : undefined
    const origin =
      firmId &&
      data.mrp_firm_planned_order.find((f) => f.id === firmId)?.origin_run_id
    const ids = new Set([requestedRun(location.pathname), origin])
    for (const id of ids) {
      if (!id || id === published || !data.mrp_run.some((r) => r.id === id))
        continue
      const other = await loadMrp(id)
      data.mrp_planned_order = data.mrp_planned_order.concat(
        other.mrp_planned_order,
      )
      data.mrp_supply = data.mrp_supply.concat(other.mrp_supply)
      data.mrp_pegging = data.mrp_pegging.concat(other.mrp_pegging)
      data.mrp_requirement = data.mrp_requirement.concat(other.mrp_requirement)
      data.mrp_action_message = data.mrp_action_message.concat(
        other.mrp_action_message,
      )
    }
  }
  return data
}
export async function scheduleResults() {
  const data = await loadScheduling()
  if (live) {
    const published = data.sched_planning_control[0]?.authoritative_run_id
    const id = requestedRun(location.pathname)
    if (id && id !== published && data.sched_run.some((r) => r.id === id)) {
      const other = await loadScheduling(id)
      data.sched_order = data.sched_order.concat(other.sched_order)
      data.sched_operation_schedule = data.sched_operation_schedule.concat(
        other.sched_operation_schedule,
      )
      data.sched_resource_booking = data.sched_resource_booking.concat(
        other.sched_resource_booking,
      )
      data.sched_capacity_load = data.sched_capacity_load.concat(
        other.sched_capacity_load,
      )
      data.sched_capacity_load_capability =
        data.sched_capacity_load_capability.concat(
          other.sched_capacity_load_capability,
        )
      data.sched_exception_message = data.sched_exception_message.concat(
        other.sched_exception_message,
      )
    }
  }
  return data
}
