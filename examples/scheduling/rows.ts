import {
  choice,
  code,
  flag,
  numeric,
  quantity,
  reference,
  row,
  seconds,
  status,
  text,
} from '../shared/planning/fields'
import { words } from '../shared/planning/format'
import { baseUnit, items, siteColumn } from '../shared/planning/references'
import type {
  SchedExceptionMessage,
  SchedOperationSchedule,
  SchedOrder,
  SchedResource,
  SchedResourceBooking,
  SchedResourceGroup,
  SchedRun,
  ShiftCalendar,
} from '../shared/planning/types'
import {
  assigned,
  calendarTarget,
  centers,
  dateFor,
  employees,
  equipment,
  groups,
  jobs,
  members,
  memberships,
  operationMessages,
  operations,
  orderMessages,
  orderOperations,
  orders,
  orderTarget,
  published,
  reason,
  resourceTarget,
  routing,
  runs,
  runTarget,
  segments,
  sourceType,
} from './schedule'

export const runColumn = (id: string) =>
  reference('Schedule run', runTarget(runs.get(id)!), '32rem')
const item = (o: SchedOrder) => reference('Item', items.get(o.item_id)?.number)
const workCenter = (id: string | null | undefined) =>
  reference('Work center', centers.get(id ?? '')?.number)
export function runRow(r: SchedRun) {
  const date = dateFor(r.id)
  return row(
    r.id,
    [
      date('Snapshot', r.snapshot_at, runTarget(r)),
      status(words(r.status)),
      flag('Simulation', r.simulation),
      code('Capacity mode', r.capacity_mode),
      code('Direction', r.direction),
      code('Priority policy', r.priority_policy),
      code('Material checks', r.material_mode),
      date('Horizon end', r.horizon_end_at),
    ],
    [
      date('Started', r.started_at),
      date('Completed', r.completed_at),
      text('Planning time zone', r.planning_timezone),
      numeric('Admission sequence', r.admission_seq),
      text('Engine version', r.engine_version),
      seconds('Lookahead', r.lookahead_s),
      flag('Fail fast', r.fail_fast),
      text('Snapshot URI', r.snapshot_uri),
      text('Error', r.error_message && reason(r.error_message)),
    ],
  )
}

export function resourceRow(r: SchedResource, run = published) {
  const machine = equipment.get(r.equipment_id ?? '')
  const group = memberships
    .get(r.id)
    ?.map((m) => groups.get(m.group_id)!.code)
    .join(', ')
  return row(
    r.id,
    [
      reference('Code', resourceTarget(r.id, run)),
      text('Name', r.name, '16rem'),
      code('Type', r.resource_type),
      reference('Group', group),
      workCenter(r.work_center_id ?? machine?.work_center_id),
      reference('Shift calendar', calendarTarget(r.shift_calendar_id, run)),
      numeric('Efficiency', r.efficiency_factor),
      flag('Active', r.active),
    ],
    [
      siteColumn(r.site_location_id),
      reference('Equipment', machine?.number),
      reference('Employee', employees.get(r.employee_id ?? '')?.number),
    ],
  )
}
export function groupRow(g: SchedResourceGroup) {
  return row(
    g.id,
    [
      text('Code', g.code),
      text('Name', g.name, '16rem'),
      workCenter(g.work_center_id),
      numeric('Resources', members.get(g.id)?.length ?? 0),
    ],
    [siteColumn(g.site_location_id)],
  )
}
export function calendarRow(c: ShiftCalendar) {
  return row(c.id, [
    reference('Code', calendarTarget(c.id, published)),
    text('Name', c.name),
    flag('Active', c.active),
  ])
}

export function operationReason(op: SchedOperationSchedule) {
  if (!op.status_reason) return undefined
  const message = operationMessages
    .get(op.id)
    ?.find((m) => m.exception_type === op.status_reason)
  return message ? reason(message.reason) : words(reason(op.status_reason))
}

function late(secondsLate: number | null) {
  const field = seconds('Late', secondsLate)
  if (!secondsLate) return { ...field, text: '—' }
  const hours = Math.floor(secondsLate / 3600)
  if (hours < 24) return field
  return {
    ...field,
    text: Math.floor(hours / 24) + ' d ' + (hours % 24) + ' h',
  }
}
const operation = (number: number | undefined) => ({
  ...numeric('Operation', number ?? null),
  kind: 'reference' as const,
})

export function orderRow(o: SchedOrder) {
  const date = dateFor(o.sched_run_id)
  const ops = orderOperations.get(o.id) ?? []
  const scheduled = ops.filter((op) => op.status === 'scheduled')
  const complete = ops.length > 0 && scheduled.length === ops.length
  const final = complete ? ops.at(-1) : undefined
  const reasons = ops.length
    ? ops.filter((op) => op.status === 'unscheduled').map(operationReason)
    : (orderMessages.get(o.id)?.map((m) => reason(m.reason)) ?? [])
  return row(
    o.id,
    [
      reference('Order', orderTarget(o)),
      choice('Source type', sourceType(o)),
      item(o),
      quantity('Quantity', o.qty, baseUnit(o.item_id)),
      date('Earliest start', o.earliest_start_at),
      date('Due', o.due_at),
      date('Scheduled finish', final?.scheduled_end_at ?? null),
      late(final?.late_s ?? null),
      numeric('Operations scheduled', scheduled.length),
      numeric('Operations total', ops.length),
      status(
        complete
          ? 'Scheduled'
          : scheduled.length
            ? 'Partially scheduled'
            : 'Unscheduled',
      ),
      text(
        'Reason',
        [...new Set(reasons.filter(Boolean))].join(' ') || undefined,
        '42rem',
      ),
    ],
    [
      siteColumn(o.site_location_id),
      numeric('Priority', o.priority),
      runColumn(o.sched_run_id),
    ],
  )
}

export function operationRow(op: SchedOperationSchedule) {
  const date = dateFor(op.sched_run_id)
  const o = orders.get(op.sched_order_id)!
  const booking = segments.get(op.id)?.[0]
  return row(
    op.id,
    [
      reference('Resource', booking && assigned(booking)),
      date('Start', op.scheduled_start_at),
      date('End', op.scheduled_end_at),
      reference('Order', orderTarget(o)),
      item(o),
      operation(op.line_number),
      quantity('Order quantity', o.qty, baseUnit(o.item_id)),
      seconds('Setup', op.setup_s),
      seconds('Run', op.run_s),
      date('Due', o.due_at),
      late(op.late_s),
      status(words(op.status)),
      text('Reason', operationReason(op), '42rem'),
    ],
    [
      reference(
        'Work order operation',
        jobs.get(op.work_order_operation_id ?? '')?.number,
      ),
      reference(
        'Bill of materials operation',
        routing.get(op.bom_operation_id ?? '')?.number,
      ),
      runColumn(op.sched_run_id),
    ],
  )
}
export function segmentFields(b: SchedResourceBooking) {
  const date = dateFor(b.sched_run_id)
  return [
    code('Phase', b.phase),
    date('Start', b.segment_start_at),
    date('End', b.segment_end_at),
  ]
}
export function bookingFields(b: SchedResourceBooking) {
  const op = operations.get(b.operation_schedule_id)!
  return operationRow(op).fields.filter((field) => !field.hidden)
}
export function exceptionRow(m: SchedExceptionMessage) {
  const date = dateFor(m.sched_run_id)
  const op = operations.get(m.operation_schedule_id ?? '')
  const o = orders.get(m.sched_order_id ?? op?.sched_order_id ?? '')
  const booking = op && segments.get(op.id)?.[0]
  return row(
    m.id,
    [
      code('Type', m.exception_type),
      reference('Order', o && orderTarget(o)),
      operation(op?.line_number),
      reference('Resource', assigned(m) ?? (booking && assigned(booking))),
      date('Time', m.occur_at),
      text('Reason', reason(m.reason), '42rem'),
    ],
    [runColumn(m.sched_run_id)],
  )
}
