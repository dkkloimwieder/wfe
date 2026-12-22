import { live } from '../shared/planning/data'
import { HelpLink } from '../shared/workspace/Help'
import { createMemo, createSignal, Show, useContext } from 'solid-js'
import { ChartLegend, chartColors } from '@wfe/components/chart'
import type {
  GanttDependency,
  GanttInterval,
  GanttRange,
  GanttRow,
} from '@wfe/components/gantt'
import { Tooltip } from '@wfe/components/tooltip'
import { ToggleGroup } from '@wfe/components/toggle'
import { Detail, Link, Navigation } from '../shared/planning/Presentation'
import { href, type Target } from '../shared/planning/fields'
import { dateText } from '../shared/planning/format'
import type { SchedResourceBooking } from '../shared/planning/types'
import { WorkspaceTimeline } from '../shared/workspace/timeline'
import {
  assigned,
  assignedId,
  data,
  members,
  operations,
  orderOperations,
  orders,
  orderTarget,
  orderNumber,
  orderTitle,
  resources,
  resourceTarget,
  segments,
  type Schedule,
} from './schedule'
import { uncoveredTime } from './shifts'
import { bookingFields, operationReason } from './rows'
import './timeline.css'
import { RunSchedule } from './RunSchedule'

// Keep toolbar choices across page and record mounts.
const [view, setView] = createSignal<'resource' | 'order'>('resource')
const [allDependencies, setAllDependencies] = createSignal(true)
const [hideClosed, setHideClosed] = createSignal(true)

const phases = [
  { id: 'setup', label: 'Setup', color: 'var(--planning-setup-fill)' },
  { id: 'run', label: 'Run', color: 'var(--planning-run-fill)' },
  { id: 'closed', label: 'Nonworking time', color: chartColors.band },
]
const orderOf = (booking: SchedResourceBooking) =>
  orders.get(operations.get(booking.operation_schedule_id)!.sched_order_id)!
const intervalId = (booking: SchedResourceBooking) =>
  booking.id + '/' + booking.phase

function timeline(schedule: Schedule, order?: string, resource?: string) {
  const bookings = order
    ? (schedule.byOrder.get(order) ?? [])
    : resource
      ? (schedule.byResource.get(resource) ?? [])
      : schedule.bookings
  const owners = new Map(bookings.map((b) => [intervalId(b), b]))
  const reasons = new Map<string, string>()
  const related = new Map<string, string[]>()
  const dependencies: GanttDependency[] = []
  const links = new Map<string, Target>()
  const intervals: GanttInterval[] = bookings.map((b) => {
    const o = orderOf(b)
    const id = intervalId(b)
    const ids = related.get(o.id) ?? []
    ids.push(id)
    related.set(o.id, ids)
    return {
      id,
      rowId: assignedId(b),
      label:
        orderNumber(o) +
        ' · ' +
        operations.get(b.operation_schedule_id)!.line_number,
      start: new Date(b.segment_start_at),
      end: new Date(b.segment_end_at),
    }
  })
  for (const id of related.keys()) {
    let previous: SchedResourceBooking | undefined
    for (const op of orderOperations.get(id) ?? []) {
      const parts = op.status === 'scheduled' ? segments.get(op.id) : undefined
      const first = parts?.[0]
      if (
        previous &&
        first &&
        owners.has(intervalId(previous)) &&
        owners.has(intervalId(first))
      ) {
        dependencies.push({
          id: op.id,
          from: intervalId(previous),
          to: intervalId(first),
        })
      }
      previous = parts?.at(-1)
    }
  }
  const rowCalendars = new Map<string, string>()
  const rows: GanttRow[] = []
  const groups: string[] = []
  for (const group of data.sched_resource_group) {
    const children = (members.get(group.id) ?? []).filter(
      (m) => !resource || resource === m.resource_id,
    )
    if (!children.length && resource) continue
    groups.push(group.id)
    rows.push({ id: group.id, label: group.code + ' · ' + group.name })
    for (const m of children) {
      const r = resources.get(m.resource_id)!
      links.set(r.id, resourceTarget(r.id, schedule.run.id))
      rowCalendars.set(r.id, r.shift_calendar_id)
      rows.push({ id: r.id, parentId: group.id, label: r.code })
    }
  }

  const orderRows: GanttRow[] = []
  const rowIntervals = new Map<string, string>()
  const orderGroups: string[] = []
  const plans = (order ? [orders.get(order)!] : schedule.orders)
    .map((o) => {
      const ops = orderOperations.get(o.id) ?? []
      const scheduled = ops.filter((op) => op.status === 'scheduled')
      const summary = scheduled.length
        ? {
            start: new Date(
              Math.min(
                ...scheduled.map((op) => Date.parse(op.scheduled_start_at!)),
              ),
            ),
            end: new Date(
              Math.max(
                ...scheduled.map((op) => Date.parse(op.scheduled_end_at!)),
              ),
            ),
          }
        : undefined
      return { o, ops, summary, label: orderTitle(o) }
    })
    .sort(
      (a, b) =>
        (a.summary?.start.getTime() ?? Infinity) -
          (b.summary?.start.getTime() ?? Infinity) ||
        a.label.localeCompare(b.label),
    )
  for (const { o, ops, summary, label } of plans) {
    orderGroups.push(o.id)
    links.set(o.id, { ...orderTarget(o), label })
    orderRows.push({ id: o.id, label, summary })
    const first = related.get(o.id)?.[0]
    if (first) rowIntervals.set(o.id, first)
    for (const op of ops) {
      if (first) rowIntervals.set(op.id, first)
      const booking = segments.get(op.id)?.[0]
      const to = booking && assigned(booking)
      const name = typeof to === 'string' ? to : to?.label
      const caption = op.line_number + ' · ' + (name ?? 'Unscheduled')
      if (typeof to === 'object') links.set(op.id, { ...to, label: caption })
      if (op.status === 'unscheduled')
        reasons.set(op.id, operationReason(op) ?? 'Unscheduled')
      if (booking?.resource_id)
        rowCalendars.set(
          op.id,
          resources.get(booking.resource_id)!.shift_calendar_id,
        )
      orderRows.push({ id: op.id, parentId: o.id, label: caption })
    }
  }

  function calendar(
    range: GanttRange,
    expanded: ReadonlySet<string>,
    byOrder: boolean,
    hide: boolean,
  ) {
    const { frame, shifts } = schedule.calendar.coverage(range)
    function shadedRows() {
      return (byOrder ? orderRows : rows).map((row) => {
        const id = rowCalendars.get(row.id)
        return id ? { ...row, shadedRanges: shifts.get(id)?.shading } : row
      })
    }
    if (!hide) return { rows: shadedRows() }
    const visible = new Set<string>()
    function include(id: string) {
      const r = resources.get(id)!
      if (resource === id || r.active) visible.add(r.shift_calendar_id)
    }
    if (resource) include(resource)
    else if (byOrder) {
      for (const booking of bookings) {
        if (!expanded.has(orderOf(booking).id)) continue
        if (booking.resource_id) include(booking.resource_id)
        else
          for (const m of members.get(booking.group_id!) ?? [])
            include(m.resource_id)
      }
    } else {
      for (const row of rows) {
        if (row.parentId && expanded.has(row.parentId)) include(row.id)
      }
    }
    if (!visible.size && !bookings.length) return { rows: shadedRows() }
    const hiddenPeriods = uncoveredTime(frame, [
      ...intervals,
      ...[...visible].flatMap((id) => shifts.get(id)!.working),
    ])
    // A closed period hidden on the time axis needs no shading on each row.
    // Compare the sorted ranges once per calendar, before rendering any cells.
    for (const [id, shift] of shifts) {
      let cursor = 0
      const shading = shift.shading.filter((span) => {
        while (
          cursor < hiddenPeriods.length &&
          hiddenPeriods[cursor]!.end <= span.start
        )
          cursor++
        const gap = hiddenPeriods[cursor]
        return !gap || gap.start > span.start || gap.end < span.end
      })
      shifts.set(id, { ...shift, shading })
    }
    return { rows: shadedRows(), hiddenPeriods }
  }
  const initialRange = schedule.calendar.initialRange
  const start = initialRange.start
  const range = intervals.length
    ? {
        start:
          order || resource
            ? new Date(Math.min(...intervals.map((i) => +i.start)))
            : start,
        end: new Date(Math.max(...intervals.map((i) => +i.end))),
      }
    : initialRange
  const common = {
    owners,
    dependencies,
    range,
    initialRange: order ? range : initialRange,
  }
  return {
    links,
    related,
    reasons,
    calendar,
    resource: { ...common, rows, intervals, groups },
    order: {
      ...common,
      rows: orderRows,
      groups: orderGroups,
      rowIntervals,
      intervals: intervals.map((i) => ({
        ...i,
        rowId: owners.get(i.id)!.operation_schedule_id,
      })),
    },
  }
}

export function Timeline(props: {
  runAction?: boolean
  schedule: Schedule
  order?: string
  resource?: string
}) {
  const navigate = useContext(Navigation)
  const byOrder = () => !!props.order || (!props.resource && view() === 'order')
  const model = createMemo(() =>
    timeline(props.schedule, props.order, props.resource),
  )
  const details = (booking: SchedResourceBooking) => (
    <Detail fields={bookingFields(booking)} links />
  )
  return (
    <WorkspaceTimeline
      label={props.order || props.resource ? 'Schedule' : 'Resource schedule'}
      rowHeading={byOrder() ? 'Order and operation' : 'Resource'}
      timeZone={props.schedule.run.planning_timezone}
      model={byOrder() ? model().order : model().resource}
      allDependencies={allDependencies()}
      calendar={(range, expanded) =>
        model().calendar(range, expanded, byOrder(), hideClosed())
      }
      fitIfEmpty={live && !byOrder() && !props.resource}
      compactBars
      resultsHeaderAction={
        <HelpLink
          title={
            props.order || props.resource ? 'Schedule' : 'Resource schedule'
          }
          to="schedule#resource-schedule"
        />
      }
      toolbar={
        <>
          <Show when={props.runAction}>
            <RunSchedule />
          </Show>
          <Show when={!props.order && !props.resource}>
            <ToggleGroup
              aria-label="Schedule rows"
              items={[
                { value: 'resource', label: 'By resource' },
                { value: 'order', label: 'By order' },
              ]}
              value={view()}
              allowEmpty={false}
              onValueChange={(value) => {
                if (value === 'resource' || value === 'order') setView(value)
              }}
            />
          </Show>
          <div class="schedule-option">
            <span class="ui-system-label">Dependencies</span>
            <ToggleGroup
              aria-label="Dependencies"
              items={[
                { value: 'all', label: 'All' },
                { value: 'selected', label: 'Selected' },
              ]}
              value={allDependencies() ? 'all' : 'selected'}
              allowEmpty={false}
              onValueChange={(value) => setAllDependencies(value === 'all')}
            />
          </div>
          <div class="schedule-option">
            <span class="ui-system-label">Closed hours</span>
            <ToggleGroup
              aria-label="Closed hours"
              items={[
                { value: 'hide', label: 'Hide' },
                { value: 'show', label: 'Show' },
              ]}
              value={hideClosed() ? 'hide' : 'show'}
              allowEmpty={false}
              onValueChange={(value) => setHideClosed(value === 'hide')}
            />
          </div>
        </>
      }
      legend={<ChartLegend label="Booking phases" items={phases} />}
      formatTime={(instant, dayStart) => {
        const stamp = dateText(
          instant.toISOString(),
          false,
          props.schedule.run.planning_timezone,
        )
        return dayStart || stamp.endsWith('00:00')
          ? stamp.slice(0, 10)
          : stamp.slice(11)
      }}
      renderRow={(row) => (
        <Show
          when={model().reasons.get(row.id)}
          fallback={
            <Show when={model().links.get(row.id)} fallback={row.label}>
              {(to) => <Link to={to()} />}
            </Show>
          }
        >
          {(reason) => (
            <Tooltip.Root>
              <Tooltip.Trigger kind="embedded" variant="ghost">
                {row.label}
              </Tooltip.Trigger>
              <Tooltip.Portal>
                <Tooltip.Content>{reason()}</Tooltip.Content>
              </Tooltip.Portal>
            </Tooltip.Root>
          )}
        </Show>
      )}
      renderInterval={(interval) => interval.label}
      related={(b) => model().related.get(orderOf(b).id)!}
      tooltip={details}
      onActivate={(b) => navigate(href(orderTarget(orderOf(b))))}
    />
  )
}
