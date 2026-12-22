import { live } from '../shared/planning/data'
import { requestedRun, scheduleResults } from '../shared/planning/results'
import {
  groupBy,
  byId,
  catalog,
  items,
  ops,
  work,
} from '../shared/planning/references'
import {
  dateText,
  proposalType,
  reasonText,
  shortId,
  words,
} from '../shared/planning/format'
import { date, target, type Target } from '../shared/planning/fields'
import type {
  SchedOrder,
  SchedRun,
  SchedResourceBooking,
} from '../shared/planning/types'
import { shiftsFor } from './shifts'

export const data = await scheduleResults()
export const published =
  data.sched_planning_control[0]?.authoritative_run_id ?? ''
export const resources = byId(data.sched_resource)
export const groups = byId(data.sched_resource_group)
export const calendars = byId(catalog.shift_calendar)
export const centers = byId(catalog.work_center)
export const equipment = byId(data.equipment)
export const employees = byId(catalog.employee)
export const jobs = byId(ops.work_order_operation)
export const routing = byId(catalog.bom_operation)
export const orders = byId(data.sched_order)
export const operations = byId(data.sched_operation_schedule)
export const runs = byId(data.sched_run)

export const members = groupBy(
  data.sched_resource_group_member,
  (m) => m.group_id,
)
export const memberships = groupBy(
  data.sched_resource_group_member,
  (m) => m.resource_id,
)
export const orderOperations = groupBy(
  [...operations.values()].sort((a, b) => a.line_number - b.line_number),
  (op) => op.sched_order_id,
)
export const segments = groupBy(
  [...data.sched_resource_booking].sort((a, b) =>
    a.segment_start_at.localeCompare(b.segment_start_at),
  ),
  (b) => b.operation_schedule_id,
)
export const orderMessages = groupBy(
  data.sched_exception_message,
  (m) => m.sched_order_id,
)
export const operationMessages = groupBy(
  data.sched_exception_message,
  (m) => m.operation_schedule_id,
)
export const sourceType = (o: SchedOrder) =>
  o.work_order_id ? 'Work order' : proposalType(!!o.firm_planned_order_id)
export const orderNumber = (o: SchedOrder) =>
  o.work_order_id
    ? work.get(o.work_order_id)!.number
    : shortId(o.firm_planned_order_id ?? o.planned_order_id!)
export const orderTitle = (o: SchedOrder) =>
  o.work_order_id ? orderNumber(o) : sourceType(o) + ' ' + orderNumber(o)
export const orderTarget = (o: SchedOrder) => ({
  ...target('orders', o.id, orderNumber(o)),
  run: o.sched_run_id === published ? undefined : o.sched_run_id,
})
const runTargets = new Map(
  data.sched_run.map((r) => [
    r.id,
    target(
      'runs',
      r.id,
      [
        dateText(r.snapshot_at, true, r.planning_timezone),
        words(r.capacity_mode),
        words(r.priority_policy),
      ].join(' · '),
    ),
  ]),
)
export const runTarget = (r: SchedRun) => runTargets.get(r.id)!
export const dateFor =
  (runId: string) => (label: string, instant: string | null, to?: Target) =>
    date(label, instant, to, runs.get(runId)!.planning_timezone)
export const calendarTarget = (id: string, run: string) => ({
  ...target('shift-calendars', id, calendars.get(id)!.code),
  run: run === published ? undefined : run,
})
export const resourceTarget = (id: string, run: string) => ({
  ...target('resources', id, resources.get(id)!.code),
  run: run === published ? undefined : run,
})
export const assignedId = (
  entry: Pick<SchedResourceBooking, 'resource_id' | 'group_id'>,
) => entry.resource_id ?? entry.group_id!
export const assigned = (
  entry: Pick<
    SchedResourceBooking,
    'resource_id' | 'group_id' | 'sched_run_id'
  >,
) =>
  entry.resource_id
    ? resourceTarget(entry.resource_id, entry.sched_run_id)
    : entry.group_id
      ? groups.get(entry.group_id)?.code
      : undefined

const numbers = new Map<string, { number: string }>(items)
for (const list of [work, jobs, routing, centers, equipment]) {
  for (const [id, row] of list) numbers.set(id, row)
}
for (const row of [
  ...resources.values(),
  ...groups.values(),
  ...calendars.values(),
]) {
  numbers.set(row.id, { number: row.code })
}
for (const order of orders.values()) {
  const number = orderTitle(order)
  numbers.set(order.id, { number })
  const source = order.planned_order_id ?? order.firm_planned_order_id
  if (source) numbers.set(source, { number })
}
for (const op of operations.values())
  numbers.set(op.id, { number: String(op.line_number) })
export const reason = (message: string) =>
  reasonText(message, numbers, shortId).replace(/\bwork:(?=WO-)/g, '')

const shifts = new Map<string, ReturnType<typeof shiftsFor>>()
function schedule(run: SchedRun) {
  const key = [run.planning_timezone, run.snapshot_at, run.horizon_end_at].join(
    '/',
  )
  const calendar = shifts.get(key) ?? shiftsFor(run)
  shifts.set(key, calendar)
  const inRun = (row: { sched_run_id: string }) => row.sched_run_id === run.id
  const bookings = data.sched_resource_booking.filter(inRun)
  const dispatch = data.sched_operation_schedule.filter(inRun)
  const loads = data.sched_capacity_load.filter(inRun)
  return {
    run,
    calendar,
    bookings,
    dispatch,
    loads,
    orders: data.sched_order.filter(inRun),
    messages: data.sched_exception_message.filter(inRun),
    byResource: groupBy(bookings, (b) => b.resource_id),
    byOrder: groupBy(
      bookings,
      (b) => operations.get(b.operation_schedule_id)!.sched_order_id,
    ),
  }
}
export type Schedule = ReturnType<typeof schedule>
const selected = live ? requestedRun(location.pathname) : undefined
export const schedules = new Map(
  data.sched_run
    .filter((r) => !live || r.id === published || r.id === selected)
    .map((r) => [r.id, schedule(r)]),
)
export const current = schedules.get(published)
