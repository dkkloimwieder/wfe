import { createEffect, createMemo, createSignal, Show, untrack } from 'solid-js'
import { InlineAlert } from '@wfe/components/display'
import { Button } from '@wfe/components/fields'
import { SelectField } from '@wfe/components/select'
import {
  barY,
  Chart,
  ChartLegend,
  chartColors,
  defineChart,
  recordTooltip,
  scaleBand,
  scaleLinear,
} from '@wfe/components/chart'
import type { JSX } from '@solidjs/web'
import {
  levels,
  logsOf,
  minutesOf,
  placeName,
  findPlace,
  type LogEntry,
} from './data'
import { placeHref, type Route } from './route'
import {
  allApps,
  AppSelect,
  useSession,
  stamp,
  Go,
  List,
  RangeSelect,
  RecordPage,
  Stack,
  Status,
  useNavigate,
  type PageProps,
} from './kit'

const levelChoices = [
  { value: 'debug', label: 'All levels' },
  { value: 'info', label: 'Info and higher' },
  { value: 'warn', label: 'Warnings and errors' },
  { value: 'error', label: 'Errors only' },
]

const filters = new Map<string, { range: string; level: string }>()
export function LogsPage(props: PageProps) {
  return props.route.id ? (
    <LogDetail route={props.route} />
  ) : (
    <LogList route={props.route} />
  )
}

/** The entry opens from its message. The trace is a second, separate link. */
export function LogTable(props: {
  route: Route
  title: string
  viewId: string
  rows: readonly LogEntry[]
  current?: string
  toolbar?: JSX.Element
}) {
  return (
    <List
      title={props.title}
      viewId={props.viewId}
      remember={props.viewId === 'logs'}
      rows={props.rows}
      sort={[{ id: 'Time', desc: true }]}
      toolbar={props.toolbar}
      columns={[
        {
          id: 'Time',
          value: (e) => new Date(e.at).toISOString(),
          kind: 'date',
        },
        { id: 'Level', value: (e) => e.level, kind: 'status', width: '7rem' },
        {
          id: 'Application',
          value: (e) => e.app,
          kind: 'choice',
          width: '9rem',
        },
        {
          id: 'Component',
          value: (e) => e.component,
          kind: 'choice',
          width: '9rem',
        },
        {
          id: 'Message',
          value: (e) => e.message,
          width: '22rem',
          render: (e) =>
            e.id === props.current ? (
              <strong title={e.message}>{e.message}</strong>
            ) : (
              <Go
                to={placeHref(props.route, 'logs', e.id)}
                text={e.message}
                label={'log entry ' + e.id}
              />
            ),
        },
        {
          id: 'Trace',
          value: (e) => e.trace,
          width: '8rem',
          render: (e) =>
            e.trace ? (
              <Go
                to={placeHref(props.route, 'traces', e.trace)}
                text={e.trace.slice(-8)}
                label={'trace ' + e.trace}
              />
            ) : (
              '—'
            ),
        },
      ]}
    />
  )
}

function LogList(props: PageProps) {
  const key = placeName(props.route)
  const saved = filters.get(key)
  const [range, setRange] = createSignal(saved?.range ?? '1h')
  const [level, setLevel] = createSignal(saved?.level ?? 'info')
  const { app } = useSession()
  const [follow, setFollow] = createSignal(false)
  const [read, setRead] = createSignal(Date.now())
  createEffect(
    () => ({ range: range(), level: level(), app: app() }),
    (value) => {
      filters.set(key, value)
      setRead(Date.now())
    },
  )
  createEffect(follow, (active) => {
    if (!active) return
    const timer = setInterval(() => setRead(Date.now()), 5000)
    return () => clearInterval(timer)
  })
  const source = createMemo(() =>
    logsOf(props.route, read(), undefined, minutesOf(range())),
  )
  const oldest = () => read() - minutesOf(range()) * 60000
  const entries = createMemo(() => {
    const minimum = levels.findIndex((l) => l === level())
    return source().filter(
      (entry) =>
        entry.at >= oldest() &&
        entry.at <= read() &&
        levels.indexOf(entry.level) >= minimum &&
        (app() === allApps || entry.app === app()),
    )
  })
  const volume = createMemo(() => {
    const list = entries()
    const first = oldest()
    const count = Math.min(48, minutesOf(range()))
    const width = (read() - first) / count
    const bins = Array.from({ length: count }, (_, index) => ({
      id: String(index),
      at: new Date(first + index * width).toISOString(),
      total: 0,
      errors: 0,
    }))
    for (const entry of list) {
      const bin =
        bins[Math.min(count - 1, Math.floor((entry.at - first) / width))]!
      bin.total++
      if (entry.level === 'error') bin.errors++
    }
    return bins
  })
  const chart = createMemo(() =>
    defineChart({
      marks: [
        barY(volume(), {
          id: 'total',
          key: 'id',
          x: 'at',
          y: 'total',
          fill: chartColors.series(1),
        }),
        barY(volume(), {
          id: 'errors',
          key: 'id',
          x: 'at',
          y: 'errors',
          fill: chartColors.status.error,
        }),
      ],
      scales: {
        x: {
          scale: scaleBand,
          axis: {
            ticks: { format: (value: string) => stamp(Date.parse(value)) },
            tickLabels: { thin: true },
          },
        },
        y: { scale: scaleLinear, axis: { ticks: { count: 2 } } },
      },
      tooltip: recordTooltip(
        (row: ReturnType<typeof volume>[number]) => stamp(Date.parse(row.at)),
        [
          { label: 'Entries', value: (row) => row.total },
          { label: 'Errors', value: (row) => row.errors },
        ],
      ),
    }),
  )

  return (
    <Stack
      top={
        <>
          <div class="console-filters">
            <RangeSelect value={range()} onChange={setRange} />
            <SelectField
              label="Level"
              choices={levelChoices}
              value={level()}
              onValueChange={setLevel}
            />
            <AppSelect project={props.route.project} />
          </div>
          <Show when={entries().length}>
            <Chart
              definition={chart()}
              ariaLabel="Log entries over time"
              height={90}
              initialWidth={800}
            />
            <ChartLegend
              label="Log sample"
              items={[
                { id: 'total', label: 'Entries', color: chartColors.series(1) },
                {
                  id: 'errors',
                  label: 'Errors',
                  color: chartColors.status.error,
                },
              ]}
            />
          </Show>
        </>
      }
    >
      <LogTable
        route={props.route}
        title="Logs"
        viewId="logs"
        rows={entries()}
        toolbar={
          <Button
            disabled={findPlace(props.route)?.status === 'Inactive'}
            aria-pressed={follow() ? 'true' : 'false'}
            onClick={() => setFollow((on) => !on)}
          >
            {follow() ? 'Stop following' : 'Follow'}
          </Button>
        }
      />
    </Stack>
  )
}

function LogDetail(props: PageProps) {
  const navigate = useNavigate()
  const all = untrack(() =>
    logsOf(props.route, Date.now(), props.route.id?.split('-')[0]),
  )
  const entry = all.find((e) => e.id === props.route.id)
  if (!entry)
    return <InlineAlert tone="error">Log entry not found.</InlineAlert>
  return (
    <RecordPage
      title="Log entry"
      actions={
        <Show when={entry.trace}>
          <Button
            onClick={() =>
              navigate(placeHref(props.route, 'traces', entry.trace))
            }
          >
            Open trace
          </Button>
        </Show>
      }
      sections={[
        {
          title: 'Log entry',
          fields: [
            ['Time', stamp(entry.at)],
            [
              'Level',
              entry.level,
              'start',
              () => <Status value={entry.level} />,
            ],
            ['Application', entry.app],
            ['Component', entry.component],
            ['Origin', entry.origin],
            ['Trace', entry.trace ?? 'None'],
            ['Message', entry.message, 'multiline'],
          ],
        },
        {
          title: 'Fields',
          fields: Object.entries(entry.fields).map(
            ([name, value]) => [name, String(value), 'start'] as const,
          ),
        },
      ]}
      tabs={[
        {
          label: 'Same request',
          render: () => (
            <LogTable
              route={props.route}
              title="Same request"
              viewId="log-request"
              rows={all.filter((e) => e.trace && e.trace === entry.trace)}
              current={entry.id}
            />
          ),
        },
      ]}
    />
  )
}
