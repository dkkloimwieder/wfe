import { EmptyState } from '@wfe/components/display'
import { PlanningPane } from '../shared/planning/Presentation'
import { HelpLink, type HelpTarget } from '../shared/workspace/Help'
import { createMemo, createSignal, For } from 'solid-js'
import {
  EventCalendar,
  type EventCalendarVisibleRange,
} from '@wfe/components/event-calendar'
import { createRowDetails } from '../shared/workspace/WorkspaceTable'
import {
  Detail,
  PlanningTable,
  type TableDefaults,
} from '../shared/planning/Presentation'
import {
  idField,
  section,
  tables,
  type RecordPage,
  type Tab,
} from '../shared/planning/PlanningWorkspace'
import { choice, row, seconds, text, type Row } from '../shared/planning/fields'
import type { SchedOperationSchedule } from '../shared/planning/types'
import {
  calendars,
  current,
  dateFor,
  operations,
  orderMessages,
  orderOperations,
  orders,
  orderTitle,
  resources,
  runTarget,
  schedules,
  segments,
  type Schedule,
} from './schedule'
import {
  calendarRow,
  exceptionRow,
  operationRow,
  orderRow,
  resourceRow,
  runColumn,
  runRow,
  segmentFields,
} from './rows'
import { weekdays } from '../shared/planning/format'
import { Timeline } from './Timeline'
import { Load } from './Load'

import { RunSchedule } from './RunSchedule'
const exceptionWidths = { Type: '18rem' }
const sort: Record<string, TableDefaults> = {
  Runs: {
    sortBy: ['Snapshot', 'Simulation', 'Capacity mode'],
    descending: ['Snapshot'],
    widths: { Simulation: '10rem' },
  },
  Resources: { sortBy: ['Code'] },
  'Resource groups': { sortBy: ['Code'] },
  'Shift calendars': { sortBy: ['Code'] },
  Orders: { sortBy: ['Due', 'Order'] },
  Exceptions: { widths: exceptionWidths, sortBy: ['Time', 'Type'] },
  'Run orders': { sortBy: ['Due', 'Order'], omit: ['Schedule run'] },
  'Run exceptions': {
    widths: exceptionWidths,
    sortBy: ['Time', 'Type'],
    omit: ['Schedule run'],
  },
  'Order exceptions': {
    widths: exceptionWidths,
    sortBy: ['Time'],
    omit: ['Order', 'Schedule run'],
  },
  'Shift exceptions': { sortBy: ['Start'] },
}
export const table = tables(sort, 'scheduling-')

function Dispatch(props: {
  rows: SchedOperationSchedule[]
  scope?: 'order' | 'resource' | 'run'
}) {
  const details = createRowDetails({
    canExpand: (id) => segments.has(id),
    label: (id, open) => {
      const op = operations.get(id)!
      return (
        (open ? 'Collapse ' : 'Expand ') +
        orderTitle(orders.get(op.sched_order_id)!) +
        ' · ' +
        op.line_number
      )
    },
    render: (id) => (
      <div class="inventory-trace-detail">
        <For each={segments.get(id)}>
          {(b) => <Detail fields={segmentFields(b)} />}
        </For>
      </div>
    ),
  })
  return (
    <PlanningTable
      help={
        props.scope === 'order'
          ? 'schedule#operations'
          : 'schedule#dispatch-list'
      }
      title={props.scope === 'order' ? 'Operations' : 'Dispatch list'}
      viewId={'scheduling-dispatch-' + (props.scope ?? 'all')}
      rows={props.rows.map(operationRow)}
      toolbar={!props.scope ? <RunSchedule /> : undefined}
      rowDetails={details}
      defaults={{
        widths: {
          Resource: '9rem',
          Start: '11rem',
          End: '11rem',
          Due: '11rem',
          Order: '8rem',
          Item: '8rem',
          Operation: '9rem',
          'Order quantity': '12rem',
          Setup: '7rem',
          Run: '6rem',
          Late: '6rem',
        },
        sortBy: props.scope === 'order' ? ['Operation'] : ['Resource', 'Start'],
        omit:
          props.scope === 'order'
            ? ['Order', 'Item', 'Order quantity', 'Due', 'Schedule run']
            : props.scope === 'resource'
              ? ['Resource', 'Schedule run']
              : props.scope === 'run'
                ? ['Schedule run']
                : [],
        views: [
          {
            id: 'late',
            name: 'Late',
            state: {
              version: 1,
              columnFilters: [
                { id: 'Late', value: { operator: 'between', min: 1 } },
              ],
            },
          },
          {
            id: 'unscheduled',
            name: 'Unscheduled',
            state: {
              version: 1,
              columnFilters: [
                {
                  id: 'Status',
                  value: { operator: 'in', values: ['Unscheduled'] },
                },
              ],
            },
          },
        ],
      }}
    />
  )
}

export function schedulePages(s: Schedule | undefined, record = false): Tab[] {
  return [
    {
      label: 'Resource schedule',
      render: () =>
        s ? (
          <Timeline schedule={s} runAction={!record} />
        ) : (
          <PlanningPane
            title="Resource schedule"
            toolbar={<RunSchedule />}
            help="schedule#resource-schedule"
          >
            <EmptyState>No published schedule.</EmptyState>
          </PlanningPane>
        ),
    },
    {
      label: 'Dispatch list',
      render: () => (
        <Dispatch rows={s?.dispatch ?? []} scope={record ? 'run' : undefined} />
      ),
    },
    table(
      'Orders',
      'schedule#orders',
      () => s?.orders.map(orderRow) ?? [],
      record ? 'Run orders' : 'Orders',
      record ? undefined : RunSchedule,
    ),
    table(
      'Exceptions',
      'schedule#exceptions',
      () => s?.messages.map(exceptionRow) ?? [],
      record ? 'Run exceptions' : 'Exceptions',
      record ? undefined : RunSchedule,
    ),
  ]
}
export const loadTab = (
  schedule: Schedule | undefined,
  resource?: string,
): Tab => ({
  label: 'Load',
  render: () =>
    schedule ? (
      <Load schedule={schedule} resource={resource} />
    ) : (
      <PlanningPane title="Load" help="capacity#load-chart">
        <EmptyState>No published schedule.</EmptyState>
      </PlanningPane>
    ),
})

function shifts(s: Schedule, id: string, label = 'Calendar'): Tab {
  const calendar = s.calendar.calendars.get(id)!
  return {
    label,
    render: () => {
      const [range, setRange] = createSignal<
        EventCalendarVisibleRange['timed']
      >(s.calendar.initialRange)
      const events = createMemo(() => calendar.events(range()))
      return (
        <EventCalendar.Root
          class="planning-shifts"
          onRangeChange={(visible) => setRange(visible.timed)}
          label={calendars.get(id)!.name + ' · ' + s.run.planning_timezone}
          defaultDate={s.calendar.days[0]}
          timeZone={s.run.planning_timezone}
          events={events()}
          defaultView="week"
        >
          <EventCalendar.Toolbar
            resultsHeaderAction={
              <HelpLink title={label} to="resources#calendar" />
            }
          />
          <EventCalendar.Content />
        </EventCalendar.Root>
      )
    },
  }
}
function record(
  title: string,
  label: string,
  help: HelpTarget,
  source: Row,
  tabs: Tab[],
): RecordPage {
  const fields = source.fields.map((f) =>
    f.to?.id === source.id ? { ...f, to: undefined } : f,
  )
  return {
    title,
    sections: [section(label, help, [idField(source.id), ...fields])],
    tabs,
  }
}

export function recordPage(
  path: string,
  id: string,
  run = current?.run.id ?? '',
): RecordPage | undefined {
  if (path === 'runs') {
    const s = schedules.get(id)
    return (
      s &&
      record(runTarget(s.run).label, 'Run', 'schedule#run', runRow(s.run), [
        ...schedulePages(s, true),
        loadTab(s),
      ])
    )
  }
  if (path === 'orders') {
    const o = orders.get(id)
    if (!o) return
    const s = schedules.get(o.sched_run_id)!
    return record(orderTitle(o), 'Order', 'schedule#order', orderRow(o), [
      {
        label: 'Operations',
        render: () => (
          <Dispatch scope="order" rows={orderOperations.get(id) ?? []} />
        ),
      },
      { label: 'Schedule', render: () => <Timeline schedule={s} order={id} /> },
      table(
        'Exceptions',
        'schedule#exceptions',
        () => (orderMessages.get(id) ?? []).map(exceptionRow),
        'Order exceptions',
      ),
    ])
  }
  const s = schedules.get(run)
  if (!s) {
    if (run) return
    const r = resources.get(id)
    if (path === 'resources' && r)
      return record(
        r.code,
        'Resource',
        'resources#resource',
        resourceRow(r),
        [],
      )
    const c = calendars.get(id)
    if (path === 'shift-calendars' && c)
      return record(
        c.code,
        'Shift calendar',
        'resources#shift-calendar',
        calendarRow(c),
        [],
      )
    return
  }
  if (path === 'resources') {
    const r = resources.get(id)
    if (!r) return
    const resource = resourceRow(r, run)
    if (s !== current) resource.fields.push(runColumn(run))
    const opIds = new Set(
      s.byResource.get(id)?.map((b) => b.operation_schedule_id),
    )
    return record(r.code, 'Resource', 'resources#resource', resource, [
      {
        label: 'Schedule',
        render: () => <Timeline schedule={s} resource={id} />,
      },
      {
        label: 'Dispatch list',
        render: () => (
          <Dispatch
            scope="resource"
            rows={[...opIds].map((op) => operations.get(op)!)}
          />
        ),
      },
      loadTab(s, id),
      shifts(s, r.shift_calendar_id, 'Shifts'),
    ])
  }
  if (path === 'shift-calendars') {
    const c = calendars.get(id)
    if (!c) return
    const calendar = s.calendar.calendars.get(id)!
    const date = dateFor(run)
    const details = calendarRow(c)
    if (s !== current) details.fields.push(runColumn(run))
    return record(
      c.code,
      'Shift calendar',
      'resources#shift-calendar',
      details,
      [
        table('Hours', 'resources#hours', () =>
          [...calendar.windows]
            .sort((a, b) => a.weekday - b.weekday)
            .map((w) =>
              row(
                w.id,
                [
                  choice('Weekday', weekdays[w.weekday]),
                  text('Start', w.start_time.slice(0, 5)),
                  text('End', w.end_time?.slice(0, 5)),
                ],
                [seconds('Duration', w.duration_s)],
              ),
            ),
        ),
        table(
          'Exceptions',
          'resources#shift-exceptions',
          () =>
            calendar.exceptions.map((e) =>
              row(e.id, [
                date('Start', e.start_at),
                date('End', e.end_at),
                choice('Availability', e.available ? 'Available' : 'Closed'),
                text('Reason', e.reason, '28rem'),
              ]),
            ),
          'Shift exceptions',
        ),
        shifts(s, id),
      ],
    )
  }
  return undefined
}
