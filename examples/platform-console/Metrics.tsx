import { createMemo, createSignal, Show, untrack } from 'solid-js'
import { Button } from '@wfe/components/fields'
import { DashboardGrid } from '@wfe/components/dashboard'
import {
  statsOf,
  databaseOf,
  demoOf,
  outbound,
  consumersOf,
  series,
  failures,
  latency,
  summarize,
} from './data'
import {
  allApps,
  AppSelect,
  useSession,
  stamp,
  RangeSelect,
  Trend,
  type PageProps,
} from './kit'

export function MetricsPage(props: PageProps) {
  const [range, setRange] = createSignal('6h')
  const { app } = useSession()
  const [refresh, setRefresh] = createSignal(0)
  const read = createMemo(() => {
    refresh()
    range()
    app()
    return Date.now()
  })
  return (
    <div class="console-attention">
      <div class="console-filters">
        <RangeSelect value={range()} onChange={setRange} />
        <AppSelect project={props.route.project} />
        <Button onClick={() => setRefresh((n) => n + 1)}>Refresh</Button>
        <span class="console-note" role="status">
          Read at {stamp(read())}
        </span>
      </div>
      <Show when={range() + app() + read()} keyed>
        {(_) => (
          <Charts
            route={props.route}
            range={range()}
            end={read()}
            app={app()}
          />
        )}
      </Show>
    </div>
  )
}

function Charts(props: {
  route: PageProps['route']
  range: string
  end: number
  app: string
}) {
  const { route, range, app, end } = untrack(() => ({
    route: props.route,
    range: props.range,
    app: props.app,
    end: props.end,
  }))
  const stats = statsOf(route).filter((s) => app === allApps || s.app === app)
  const total = summarize(stats)
  const db = untrack(() => databaseOf(route))
  const consumers = consumersOf(route).filter(
    (c) => app === allApps || c.app === app,
  )
  const pending = consumers.reduce((n, c) => n + c.pending, 0)
  const sample = (seed: number, options: Parameters<typeof series>[2]) =>
    series(seed, range, options, end)
  const state = untrack(() => demoOf(route))
  const calls = (failed: boolean) =>
    sample(6, { base: 0, before: 0 }).map((point) => ({
      ...point,
      value: stats
        .flatMap((s) => outbound(state, s.app, point.time.getTime()))
        .reduce((n, c) => n + (!failed || c.failed ? c.rate : 0), 0),
    }))
  const share = total.requests / Math.max(1, summarize(statsOf(route)).requests)
  return (
    <DashboardGrid minPanelWidth="24rem" gap="layout">
      <Trend
        title="Requests by application"
        unit="per minute"
        series={stats.map((s) => ({
          label: s.app,
          samples: sample(1, { base: s.requests }),
        }))}
      />
      <Trend
        title="Failed requests"
        unit="per minute"
        series={stats.map((s) => ({
          label: s.app,
          samples: sample(1, failures(s)),
        }))}
      />
      <Trend
        title="Response time"
        unit="ms"
        series={[
          {
            label: 'p50',
            samples: sample(3, {
              base: total.p95 / 4,
              before: total.incident ? 46 : undefined,
            }),
          },
          { label: 'p95', samples: sample(4, latency(total)) },
          {
            label: 'p99',
            samples: sample(5, {
              base: total.p95 * 2,
              before: total.incident ? 368 : undefined,
            }),
          },
        ]}
      />
      <Trend
        title="Outbound calls"
        unit="per minute"
        series={[
          { label: 'Calls', samples: calls(false) },
          { label: 'Failed', error: true, samples: calls(true) },
        ]}
      />
      <Trend
        title="Host CPU"
        unit="% of limit"
        series={[{ label: app, samples: sample(7, { base: share * 34 }) }]}
      />
      <Trend
        title="Host memory"
        unit="MiB"
        series={[{ label: app, samples: sample(8, { base: share * 410 }) }]}
      />
      <Trend
        title="Pending events"
        unit="events"
        series={[
          {
            label: app,
            samples: sample(9, {
              base: pending,
              before: total.incident ? pending - 1284 : undefined,
              fixed: true,
            }),
          },
        ]}
      />
      <Show when={app === allApps}>
        <Trend
          title="Database sessions"
          unit="sessions"
          series={[
            {
              label: app,
              samples: sample(10, { base: db.activity.length, fixed: true }),
            },
          ]}
        />
        <Trend
          title="Event capture delay"
          unit="seconds"
          series={[
            {
              label: app,
              samples: sample(11, {
                base: db.captureSeconds,
                before: total.incident ? 1.2 : undefined,
                fixed: true,
              }),
            },
          ]}
        />
      </Show>
    </DashboardGrid>
  )
}
