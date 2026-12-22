import { createMemo, createSignal, Show } from 'solid-js'
import {
  barY,
  cell,
  Chart,
  chartColors,
  ChartLegend,
  chartShape,
  defineChart,
  formatChartNumber,
  formatChartPercent,
  scaleBand,
  scaleLinear,
  tickY,
  type ChartTooltipContext,
} from '@wfe/components/chart'
import { EmptyState } from '@wfe/components/display'
import { date, numeric, reference, row } from '../shared/planning/fields'
import { dateText } from '../shared/planning/format'
import {
  Detail,
  PlanningPane,
  PlanningTable,
} from '../shared/planning/Presentation'
import { createViewToolbar } from '../shared/workspace/TraceToolbar'
import { assigned, assignedId, data, type Schedule } from './schedule'

const levels = [
  ...chartColors.sequential.map((color, i) => ({
    id: String(i),
    label: [i, i + 1]
      .map((n) => formatChartPercent(n / chartColors.sequential.length))
      .join('–'),
    color,
  })),
  { id: 'over', label: 'Over 100%', color: chartColors.status.error },
  { id: 'none', label: 'No capacity', color: chartColors.axis },
]
const noData = {
  id: 'blank',
  label: 'No data',
  color: 'transparent',
  visible: false,
}
const measures = [
  { id: 'load', label: 'Load', color: chartColors.series(1) },
  {
    id: 'capacity',
    label: 'Capacity',
    color: chartColors.series(2),
    shape: 'line' as const,
  },
]

function dailyLoad(s: Schedule) {
  const buckets = new Map<
    string,
    {
      day: string
      code: string
      to: ReturnType<typeof assigned>
      load: number
      capacity: number
    }
  >()
  for (const entry of s.loads) {
    const day = s.calendar.dayOf(entry.bucket_start_at)
    const id = assignedId(entry) + '/' + day
    const to = assigned(entry)!
    const code = typeof to === 'string' ? to : to.label
    const bucket = buckets.get(id) ?? { day, code, to, load: 0, capacity: 0 }
    bucket.load += entry.load_s
    bucket.capacity += entry.capacity_s
    buckets.set(id, bucket)
  }
  return [...buckets]
    .sort(([, a], [, b]) => a.day.localeCompare(b.day))
    .map(([id, b]) => {
      const ratio = b.capacity ? b.load / b.capacity : undefined
      const level =
        ratio === undefined
          ? 'none'
          : ratio > 1
            ? 'over'
            : String(
                Math.max(
                  0,
                  Math.ceil(ratio * chartColors.sequential.length) - 1,
                ),
              )
      return {
        id,
        day: b.day,
        code: b.code,
        to: b.to,
        load: b.load / 3600,
        capacity: b.capacity / 3600,
        level,
        ratio,
        utilization:
          ratio === undefined ? 'No capacity' : formatChartPercent(ratio),
      }
    })
}
type Daily = ReturnType<typeof dailyLoad>[number]
const cache = new WeakMap<Schedule, Daily[]>()
function dayAxis(s: Schedule, rows: Daily[]) {
  const last = rows.at(-1)?.day ?? ''
  return {
    scale: scaleBand().domain(s.calendar.days.filter((day) => day <= last)),
    grid: false,
    axis: { ticks: { format: (day: string) => dateText(day) } },
  }
}

function heatmap(schedule: Schedule, rows: Daily[]) {
  const loaded = new Set(rows.filter((d) => d.load > 0).map((d) => d.code))
  const visible = rows.filter((d) => loaded.has(d.code))
  const groups = new Set(
    visible.flatMap((d) => (typeof d.to === 'string' ? [d.code] : [])),
  )
  const codes = data.sched_resource
    .filter((r) => loaded.has(r.code))
    .map((r) => r.code)
  return {
    count: loaded.size,
    definition: defineChart({
      marks: [
        cell(visible, { key: 'id', x: 'day', y: 'code', color: 'level' }),
      ],
      scales: {
        x: dayAxis(schedule, rows),
        y: { scale: scaleBand().domain([...groups, ...codes]), grid: false },
      },
      color: {
        domain: levels.map((l) => l.id),
        range: levels.map((l) => l.color),
      },
    }),
  }
}
function dailyBars(schedule: Schedule, rows: Daily[]) {
  return defineChart({
    marks: [
      barY(rows, {
        id: 'load',
        key: 'id',
        x: 'day',
        y: 'load',
        fill: chartColors.series(1),
      }),
      tickY(rows, {
        id: 'capacity',
        key: 'id',
        x: 'day',
        y: 'capacity',
        stroke: chartColors.series(2),
        span: 1,
        inset: chartShape.gap / 2,
      }),
    ],
    scales: {
      x: dayAxis(schedule, rows),
      y: { scale: scaleLinear, axis: { label: 'Hours' } },
    },
  })
}

function tableRow(d: Daily) {
  return row(d.id, [
    reference('Resource', d.to),
    date('Day', d.day),
    numeric('Load hours', d.load, formatChartNumber(d.load)),
    numeric('Capacity hours', d.capacity, formatChartNumber(d.capacity)),
    d.ratio === undefined
      ? { label: 'Utilization', value: d.utilization }
      : numeric('Utilization', d.ratio * 100, d.utilization),
  ])
}

function loadDetails(context: ChartTooltipContext<Daily>) {
  return (
    <Show when={context.primaryPoint?.datum} keyed>
      {(d) => <Detail fields={tableRow(d).fields} links={context.pinned} />}
    </Show>
  )
}

export function Load(props: { schedule: Schedule; resource?: string }) {
  const [view, setView] = createSignal<'chart' | 'table'>('chart')
  const rows = createMemo(() => {
    const all = cache.get(props.schedule) ?? dailyLoad(props.schedule)
    cache.set(props.schedule, all)
    return props.resource
      ? all.filter(
          (d) => typeof d.to === 'object' && d.to.id === props.resource,
        )
      : all
  })
  const heat = createMemo(() => heatmap(props.schedule, rows()), { lazy: true })
  const bars = createMemo(() => dailyBars(props.schedule, rows()), {
    lazy: true,
  })
  const View = createViewToolbar({
    label: 'Load view',
    views: [
      { value: 'chart', label: 'Chart' },
      { value: 'table', label: 'Table' },
    ],
    view,
    onView: setView,
  })
  return (
    <Show
      when={view() === 'chart'}
      fallback={
        <PlanningTable
          help="capacity#load-table"
          title="Load"
          viewId={
            props.resource ? 'scheduling-resource-load' : 'scheduling-load'
          }
          rows={rows().map(tableRow)}
          defaults={{
            sortBy: ['Resource', 'Day'],
            omit: props.resource ? ['Resource'] : [],
          }}
          toolbar={<View />}
        />
      }
    >
      <PlanningPane
        help={props.resource ? 'capacity#resource-load' : 'capacity#load-chart'}
        title="Load"
        toolbar={<View />}
      >
        <Show
          when={props.resource ? rows().length : heat().count}
          fallback={<EmptyState>No load data.</EmptyState>}
        >
          <div class="scheduling-load">
            <ChartLegend
              label="Load"
              items={[...(props.resource ? measures : levels), noData]}
            />
            <Show
              when={props.resource}
              fallback={
                <div
                  class="table-scroll"
                  role="region"
                  aria-label="Resource load"
                  tabindex={0}
                >
                  <Chart
                    ariaLabel="Daily capacity utilization"
                    definition={heat().definition}
                    style={{
                      height: 'max(100%, ' + (4 + 2 * heat().count) + 'rem)',
                    }}
                    renderTooltipBody={loadDetails}
                  />
                </div>
              }
            >
              <Chart
                ariaLabel="Daily load and capacity"
                definition={bars()}
                style={{ height: '100%' }}
                renderTooltipBody={loadDetails}
              />
            </Show>
          </div>
        </Show>
      </PlanningPane>
    </Show>
  )
}
