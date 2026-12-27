import { ChartDescriptions } from '../shared/charts/DescriptionExample'
import { Theme } from '@wfe/components/theme'
import { createMemo, createSignal, Show, untrack } from 'solid-js'
import { Button, Input, Card, EmptyState } from '@wfe/components'
import {
  Chart,
  ChartLegend,
  chartColors,
  scaleUtc,
  defineChart,
  lineY,
  scaleLinear,
  tooltip,
  tooltipPortal,
  barY,
  areaY,
  dot,
  scaleBand,
} from '@wfe/components/chart'
import type { ChartProps, ChartTooltipContext } from '@wfe/components/chart'
import { ChartView } from '@wfe/generator/chart'
import type { ChartDescription } from '@wfe/generator/chart'
import { AppearanceReview } from '../shared/appearance/AppearanceReview'
import {
  schemeMode,
  primaryOption,
  defaultLayers,
  schemes,
  primaryColors,
} from '../shared/appearance/appearance'
import type { SurfaceLayers } from '../shared/appearance/appearance'
import { LoadingArea } from '../shared/loading/LoadingArea'
import '@wfe/components/styles.css'
import '../shared/appearance/style.css'
import './style.css'
import { EngineFixture } from './EngineFixture'
import { BarCharts } from '../shared/charts/BarCharts'
import { LineCharts } from '../shared/charts/LineCharts'
import { PartCharts } from '../shared/charts/PartCharts'
import { DistributionCharts } from '../shared/charts/DistributionCharts'
import { RelationCharts } from '../shared/charts/RelationCharts'
import { PolarCharts } from '../shared/charts/PolarCharts'
import { FlowCharts } from '../shared/charts/FlowCharts'
import { MapCharts } from '../shared/charts/MapCharts'
import { LargeData } from '../shared/charts/LargeData'
import { ChartExample, ChartExamples } from '../shared/charts/ChartExample'

const examples = {
  bars: BarCharts,
  lines: LineCharts,
  parts: PartCharts,
  distribution: DistributionCharts,
  relation: RelationCharts,
  radial: PolarCharts,
  flow: FlowCharts,
  maps: MapCharts,
  'large-data': LargeData,
  descriptions: ChartDescriptions,
}

type Row = { id: string; x: number; y: number }
type Context = Parameters<
  NonNullable<ChartProps<Row, number, number>['onRender']>
>[0]
export type ChartFixture = { context: () => Context | undefined }
export function App(props: {
  ready?: (api: ChartFixture) => void
  standalone?: boolean
  hidden?: boolean
  example?: string
}) {
  if (untrack(() => props.standalone))
    return (
      <div
        data-chart-test-host
        style={{ display: props.hidden ? 'none' : undefined, width: '100%' }}
      >
        <Chart
          definition={defineChart({
            marks: [lineY([1, 3, 2])],
            scales: { x: { scale: scaleLinear }, y: { scale: scaleLinear } },
          })}
          ariaLabel="Standalone chart"
          height={280}
        />
      </div>
    )
  const Example = untrack(() =>
    props.example && Object.hasOwn(examples, props.example)
      ? examples[props.example as keyof typeof examples]
      : undefined,
  )
  if (Example)
    return (
      <Theme class="chart-preview">
        <Example />
      </Theme>
    )
  const [scheme, setScheme] = createSignal(schemes[1]!)
  const [primary, setPrimary] = createSignal(primaryColors[1]!)
  const [layers, setLayers] = createSignal<SurfaceLayers>(defaultLayers)
  const [series, setSeries] = createSignal({ requests: true, capacity: true })
  const [rejectSeries, setRejectSeries] = createSignal(false)
  const [reverseLegend, setReverseLegend] = createSignal(false)
  const legendItems = createMemo(() => {
    const items = [
      {
        id: 'requests',
        label: 'Requests',
        lineStyle: 'solid' as const,
        color: chartColors.series(1),
        visible: series().requests,
      },
      {
        id: 'capacity',
        label: 'Capacity',
        lineStyle: 'dashed' as const,
        color: chartColors.series(2),
        visible: series().capacity,
      },
    ]
    return reverseLegend() ? items.reverse() : items
  })
  const [empty, setEmpty] = createSignal(false)
  const [loading, setLoading] = createSignal(false)
  const [revision, setRevision] = createSignal(0)
  const [visible, setVisible] = createSignal(true)
  const [label, setLabel] = createSignal('Requests')
  const [rich, setRich] = createSignal(false)
  let context: Context | undefined
  const spec = createMemo(() =>
    defineChart({
      marks: [
        lineY(
          empty() || !series().requests
            ? []
            : [
                { id: 'a', x: 0, y: 2 + revision() },
                { id: 'b', x: 1, y: 4 },
                { id: 'c', x: 2, y: 1 + revision() },
              ],
          {
            id: 'requests',
            x: 'x',
            y: 'y',
            key: 'id',
            z: () => 'requests',
            points: true,
          },
        ),
        lineY(
          empty() || !series().capacity
            ? []
            : [
                { id: 'capacity-a', x: 0, y: 5 },
                { id: 'capacity-b', x: 1, y: 5 },
                { id: 'capacity-c', x: 2, y: 5 },
              ],
          {
            id: 'capacity',
            x: 'x',
            y: 'y',
            key: 'id',
            z: () => 'capacity',
            strokeDasharray: '4 3',
            strokeOpacity: 0.55,
          },
        ),
      ],
      color: { domain: ['requests', 'capacity'] },
      focus: 'group-x',
      scales: { x: { scale: scaleLinear }, y: { scale: scaleLinear } },
      tooltip: {
        use: tooltip,
        portal: tooltipPortal,
        className: 'chart-primary-tooltip',
      },
      maxFocusDistance: 1000,
    }),
  )
  const renderBody = (tip: ChartTooltipContext<Row, number, number>) => (
    <Card data-custom-tooltip>
      {tip.defaultBody}
      <Input aria-label="Tooltip note" />
    </Card>
  )
  untrack(() => props.ready?.({ context: () => context }))
  return (
    <Theme
      class="chart-preview"
      mode={schemeMode(scheme())}
      primary={primaryOption(primary())}
      layers={layers()}
    >
      <header>
        <h1>CHARTS</h1>
        <div class="chart-review-actions">
          <Button onClick={() => setRevision((value) => value + 1)}>
            Update data
          </Button>
          <Button onClick={() => setLabel('Updated requests')}>
            Rename chart
          </Button>
          <Button onClick={() => setVisible((value) => !value)}>
            Toggle chart
          </Button>
          <Button onClick={() => setEmpty((value) => !value)}>
            Toggle empty results
          </Button>
          <Button onClick={() => setLoading((value) => !value)}>
            Toggle loading
          </Button>
          <Button onClick={() => setRich((value) => !value)}>
            Toggle custom tooltip
          </Button>
        </div>
      </header>
      <AppearanceReview
        scheme={scheme()}
        primary={primary()}
        layers={layers()}
        onSchemeChange={setScheme}
        onPrimaryChange={setPrimary}
        onLayersChange={setLayers}
      />
      <ChartExamples>
        <ChartExample
          title="Line chart panel"
          description="Requests and capacity."
          actions={
            <div class="chart-review-actions">
              <ChartLegend
                label="Request series"
                items={legendItems()}
                onVisibilityChange={(id, value) => {
                  if (!rejectSeries())
                    setSeries((previous) => ({ ...previous, [id]: value }))
                }}
              />
              <Button
                aria-pressed={rejectSeries() ? 'true' : 'false'}
                onClick={() => setRejectSeries((value) => !value)}
              >
                Reject visibility changes
              </Button>
              <Button onClick={() => setReverseLegend((value) => !value)}>
                Reverse legend
              </Button>
            </div>
          }
        >
          <div aria-busy={loading() ? 'true' : 'false'}>
            <Show when={loading()}>
              <LoadingArea over={visible()} label="Loading chart data" />
            </Show>
            <Show when={empty()}>
              <EmptyState>No chart data</EmptyState>
            </Show>
            <Show when={visible()}>
              <Chart
                definition={spec()}
                ariaLabel={label()}
                height={280}
                initialWidth={640}
                renderTooltipBody={rich() ? renderBody : undefined}
                onRender={(value) => {
                  context = value
                }}
              />
            </Show>
          </div>
        </ChartExample>
        <ForCharts revision={revision()} />
      </ChartExamples>
      <EngineFixture />
    </Theme>
  )
}

const utcDate = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'UTC',
  day: '2-digit',
  month: 'short',
})

function ForCharts(props: { revision: number }) {
  const rows = () => [
    { label: 'Mon', value: 2 + props.revision },
    { label: 'Tue', value: 4 },
    { label: 'Wed', value: 0 },
    { label: 'Thu', value: -1 },
  ]
  const bars = createMemo(() =>
    defineChart({
      marks: [barY(rows(), { x: 'label', y: 'value' })],
      scales: {
        x: { scale: scaleBand },
        y: { scale: scaleLinear },
      },
    }),
  )
  const area = createMemo(() =>
    defineChart({
      marks: [
        areaY(
          rows().map((row, index) => ({
            ...row,
            at: new Date(Date.UTC(2026, 0, index + 1)),
          })),
          { x: 'at', y: 'value' },
        ),
      ],
      scales: {
        x: {
          scale: scaleUtc,
          axis: {
            ticks: {
              values: [1, 2, 3, 4].map(
                (day) => new Date(Date.UTC(2026, 0, day)),
              ),
              format: (value: Date) => utcDate.format(value),
            },
          },
        },
        y: { scale: scaleLinear },
      },
    }),
  )
  const scatter = createMemo(() =>
    defineChart({
      marks: [dot(rows(), { x: (_, context) => context.index, y: 'value' })],
      scales: { x: { scale: scaleLinear }, y: { scale: scaleLinear } },
    }),
  )
  return (
    <>
      <ChartExample title="Bar chart panel" description="Daily requests.">
        <Chart definition={bars()} ariaLabel="Daily requests" height={280} />
      </ChartExample>
      <ChartExample
        title="Area chart panel"
        description="Request volume over time."
      >
        <Chart definition={area()} ariaLabel="Request volume" height={280} />
      </ChartExample>
      <ChartExample
        title="Scatter chart panel"
        description="Request observations."
      >
        <Chart
          definition={scatter()}
          ariaLabel="Request observations"
          height={280}
        />
      </ChartExample>
      <ChartExample
        title="Generated chart panel"
        description="Generated daily requests."
      >
        <ChartView
          description={generatedDescription}
          bindings={{
            rows,
            formatters: { count: (value) => `${String(value)} requests` },
          }}
        />
      </ChartExample>
    </>
  )
}

const generatedDescription: ChartDescription<{ label: string; value: number }> =
  {
    id: 'generated-requests',
    kind: 'bar',
    ariaLabel: 'Generated daily requests',
    key: 'label',
    x: { field: 'label', scale: 'band', label: 'DAY' },
    y: { field: 'value', label: 'REQUESTS', formatter: 'count' },
    height: 280,
  }
