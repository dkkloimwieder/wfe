import { createMemo, createSignal, onCleanup, untrack } from 'solid-js'
import { For, Show } from '@solidjs/web'
import {
  Button,
  CheckboxField,
  Collapsible,
  Input,
  ToggleGroup,
} from '@wfe/components'
import {
  Chart,
  ChartLegend,
  barX,
  barY,
  chartZoom,
  chartColors,
  chartShape,
  createSeriesVisibility,
  defineChart,
  group,
  lineY,
  recordTooltip,
  scaleBand,
  scaleLinear,
  seriesLegendItems,
  stack,
  type ChartPoint,
  type ChartScene,
  type ChartTooltipContext,
  type ChartZoomWindow,
} from '@wfe/components/chart'
import { ChartView, type ChartDescription } from '@wfe/generator/chart'
import { ChartExample, ChartExamples } from '../shared/charts/ChartExample'

const sites = ['North', 'East', 'West'] as const
const intervals = [0, 1, 2, 3, 4, 5]
const extent = { x: [0, 5] as const }
type Row = {
  id: string
  interval: number
  site: string
  units: number
  share: number
  planned: number
  source: readonly { id: string; units: number }[]
}
const columns = [
  { label: 'Interval', value: (row: Row) => row.interval },
  { label: 'Site', value: (row: Row) => row.site },
  { label: 'Units', value: (row: Row) => row.units },
]
const popup = recordTooltip(
  (row: Row) => row.interval,
  [{ label: (row) => row.site, value: (row) => row.units, unit: 'units' }],
)
const layouts = ['line', 'grouped', 'stacked', 'percent', 'horizontal'] as const
type Layout = (typeof layouts)[number]
const sharedScales = {
  x: { scale: scaleLinear().domain(extent.x) },
  y: { scale: scaleLinear },
}
const layered: ChartDescription<Row> = {
  id: 'fixture-generated-layers',
  ariaLabel: 'Fixture generated layers',
  kind: 'layers',
  key: 'id',
  x: { field: 'site', scale: 'band' },
  y: { label: 'Units' },
  layers: [
    { id: 'volume', kind: 'bar', y: { field: 'units', label: 'Units' } },
    { id: 'plan', kind: 'line', y: { field: 'planned', label: 'Plan' } },
    {
      id: 'plan-points',
      kind: 'scatter',
      y: { field: 'planned', label: 'Plan' },
    },
  ],
  height: 280,
}
const sliceDescription: ChartDescription<Row> = {
  id: 'fixture-generated-pie',
  ariaLabel: 'Fixture generated pie',
  kind: 'pie',
  key: 'id',
  value: { field: 'units', label: 'Units' },
  height: 280,
}

type FixtureHost = HTMLElement & {
  chartEngineFixture?: {
    scene: () => ChartScene | undefined
    selections: () => number
  }
}

/** Interactive qualification fixture for accepted records, pinned owners and linked windows. */
export function EngineFixture() {
  const [revision, setRevision] = createSignal(0)
  const [accepted, setAccepted] = createSignal(true)
  const [reversed, setReversed] = createSignal(false)
  const [empty, setEmpty] = createSignal(false)
  const [missing, setMissing] = createSignal(false)
  const [raw, setRaw] = createSignal(false)
  const [layout, setLayout] = createSignal<Layout>('line')
  const [slice, setSlice] = createSignal(true)
  const [alternatePalette, setAlternatePalette] = createSignal(false)
  const [annotation, setAnnotation] = createSignal<Record<number, string>>({})
  const [note, setNote] = createSignal('')
  let selectionCount = 0
  const [selection, setSelection] = createSignal('No selection')
  const [inspected, setInspected] = createSignal<number>()
  const [window, setWindow] = createSignal<ChartZoomWindow<number, number>>({
    x: [1, 4],
  })
  const [request, setRequest] = createSignal('')
  const visibility = createSeriesVisibility<string>(sites)
  const rows = createMemo(() => {
    if (empty()) return []
    const data = intervals.flatMap((interval) => {
      const records = sites.map((site, index) => {
        const id = `${site}-${interval}`
        const source = [0, 1].map((part) => ({
          id: `${id}-${part}`,
          units: 4 + interval * (index + 1) + part + revision(),
        }))
        return {
          id,
          interval,
          site,
          source,
          units: source.reduce((sum, row) => sum + row.units, 0),
        }
      })
      const total = records.reduce((sum, row) => sum + row.units, 0)
      return records.map((row) => ({
        ...row,
        share: row.units / total,
        planned: row.units + 2,
      }))
    })
    return reversed() ? data.reverse() : data
  })
  const visibleRows = createMemo(() =>
    rows().filter((row) => visibility.isVisible(row.site)),
  )
  const intervalRows = (interval: number) =>
    rows().filter((row) => row.interval === interval)
  const generatedRows = createMemo(() => intervalRows(0))
  const generatedTheme = () =>
    alternatePalette()
      ? {
          palette: [
            chartColors.series(3),
            chartColors.series(4),
            chartColors.series(5),
          ],
        }
      : {}
  const update = () => {
    setRequest(`Requested revision ${untrack(revision) + 1}`)
    if (untrack(accepted)) setRevision((value) => value + 1)
  }
  const requestWindow = (next: ChartZoomWindow<number, number>) => {
    setRequest('Requested range')
    if (untrack(accepted)) setWindow(next)
  }
  function selectPoint(point: ChartPoint<Row> | null) {
    if (!point) return
    selectionCount += 1
    setSelection(
      untrack(rows).includes(point.datum)
        ? 'Source identity retained'
        : 'Source identity lost',
    )
  }
  let scene: ChartScene | undefined
  let host: FixtureHost | undefined
  onCleanup(() => {
    if (host) delete host.chartEngineFixture
  })
  const definition = createMemo(() => {
    const data = visibleRows()
    const mode = layout()
    const gap = missing()
    const channels = {
      id: 'fixture-data',
      key: 'id' as const,
      z: 'site' as const,
    }
    const options = {
      tooltip: popup,
      color: { domain: sites },
      pointerEvent: raw()
        ? ('pointerrawupdate' as const)
        : ('pointermove' as const),
    }
    if (mode === 'line')
      return defineChart({
        ...options,
        marks: [
          lineY(data, {
            ...channels,
            x: 'interval',
            y: (row) => (gap && row.interval === 3 ? null : row.units),
            points: true,
          }),
        ],
        scales: sharedScales,
        focus: 'group-x',
      })
    if (mode === 'horizontal')
      return defineChart({
        ...options,
        marks: [
          barX(data, {
            ...channels,
            x: 'units',
            y: 'interval',
            layout: stack(),
          }),
        ],
        scales: {
          x: { scale: scaleLinear },
          y: { scale: scaleBand<number>().domain(intervals) },
        },
        focus: 'group-y',
      })
    return defineChart({
      ...options,
      marks: [
        barY(data, {
          ...channels,
          x: 'interval',
          y: mode === 'percent' ? 'share' : 'units',
          layout: mode === 'grouped' ? group() : stack(),
        }),
      ],
      scales: {
        x: { scale: scaleBand<number>().domain(intervals) },
        y: { scale: scaleLinear },
      },
      focus: 'group-x',
    })
  })
  const overview = createMemo(() =>
    defineChart({
      marks: [
        lineY(visibleRows(), {
          key: 'id',
          x: 'interval',
          y: 'units',
          z: 'site',
          points: true,
        }),
      ],
      scales: sharedScales,
      color: { domain: sites },
      controls: [
        chartZoom<number, number>({
          id: 'fixture-range',
          mode: 'select',
          axes: 'x',
          extent,
          window: extent,
          selection: window(),
          handles: true,
          onWindowChange: requestWindow,
          onSelect: requestWindow,
        }),
      ],
      tooltip: false,
    }),
  )
  const detail = createMemo(() =>
    defineChart({
      marks: [
        lineY(visibleRows(), {
          key: 'id',
          x: 'interval',
          y: 'units',
          z: 'site',
        }),
      ],
      scales: {
        ...sharedScales,
        x: { ...sharedScales.x, viewport: { domain: window().x! } },
      },
      color: { domain: sites },
      controls: [
        chartZoom<number, number>({
          axes: 'x',
          extent,
          window: window(),
          onWindowChange: requestWindow,
        }),
      ],
      tooltip: popup,
    }),
  )
  const details = (context: ChartTooltipContext<Row>) => (
    <Show when={context.primaryPoint}>
      {(point) => {
        const interval = () => point().datum.interval
        const records = () =>
          intervalRows(interval()).flatMap((row) => row.source)
        return (
          <div data-engine-details>
            <h3>Interval details</h3>
            <output aria-label="Interval total">
              {records().reduce((total, row) => total + row.units, 0)}
            </output>
            <Input
              aria-label="Interval annotation"
              value={annotation()[interval()] ?? ''}
              onInput={(event) => {
                const value = event.currentTarget.value
                const key = interval()
                setAnnotation((notes) => ({ ...notes, [key]: value }))
              }}
            />
            <Button onClick={update}>Update interval records</Button>
            <Button onClick={() => setInspected(interval())}>
              Inspect source records
            </Button>
            <Collapsible summary="Source records">
              <table class="ui-table" aria-label="Interval source records">
                <thead>
                  <tr>
                    <th scope="col">Record</th>
                    <th scope="col">Units</th>
                  </tr>
                </thead>
                <tbody>
                  <For each={records()}>
                    {(row) => (
                      <tr>
                        <td>{row.id}</td>
                        <td>{row.units}</td>
                      </tr>
                    )}
                  </For>
                </tbody>
              </table>
            </Collapsible>
          </div>
        )
      }}
    </Show>
  )
  return (
    <section
      data-chart-engine-fixture
      ref={(element) => {
        host = element as FixtureHost
        host.chartEngineFixture = {
          scene: () => scene,
          selections: () => selectionCount,
        }
      }}
    >
      <ChartExamples>
        <ChartExample
          title="Engine interactions"
          description="Controlled marks and source records."
          rows={visibleRows()}
          columns={columns}
          actions={
            <>
              <Button onClick={update}>Update fixture records</Button>
              <Button onClick={() => setReversed((value) => !value)}>
                Reverse fixture records
              </Button>
              <CheckboxField
                checked={accepted()}
                onCheckedChange={setAccepted}
                label="Accept fixture changes"
              />
              <CheckboxField
                checked={empty()}
                onCheckedChange={setEmpty}
                label="Empty fixture records"
              />
              <CheckboxField
                checked={missing()}
                onCheckedChange={setMissing}
                label="Missing fixture interval"
              />
              <CheckboxField
                checked={raw()}
                onCheckedChange={setRaw}
                label="Raw fixture pointer events"
              />
              <ToggleGroup
                aria-label="Fixture mark layout"
                items={layouts.map((value) => ({ value, label: value }))}
                value={layout()}
                allowEmpty={false}
                onValueChange={(value) => {
                  if (layouts.some((item) => item === value))
                    setLayout(value as Layout)
                }}
              />
              <Input
                aria-label="Retained fixture note"
                value={note()}
                onInput={(event) => setNote(event.currentTarget.value)}
              />
              <output aria-label="Fixture revision">{revision()}</output>
              <output aria-label="Fixture request">{request()}</output>
              <output aria-label="Fixture selection">{selection()}</output>
            </>
          }
          legend={
            <ChartLegend
              label="Fixture series"
              items={seriesLegendItems(sites, 'line').map((item) => ({
                ...item,
                visible: visibility.isVisible(item.id),
              }))}
              onVisibilityChange={(id, value) => {
                if (untrack(accepted)) visibility.setVisible(id, value)
              }}
              onHighlightChange={visibility.setHighlighted}
            />
          }
        >
          <Chart<Row>
            definition={definition()}
            ariaLabel="Controlled chart"
            height={280}
            highlightSeries={visibility.highlighted()}
            onRender={(value) => {
              scene = value.scene
            }}
            onSelect={selectPoint}
            renderTooltipDetails={details}
          />
          <Show when={inspected() !== undefined}>
            <p data-inspected-source>
              {intervalRows(inspected()!)
                .flatMap((row) => row.source)
                .map((row) => row.id)
                .join(', ')}
            </p>
          </Show>
        </ChartExample>
        <ChartExample
          title="Linked chart range"
          description="Overview and accepted detail window."
          rows={visibleRows()}
          columns={columns}
        >
          <output aria-label="Fixture range">{window().x!.join(' to ')}</output>
          <Chart
            definition={overview()}
            ariaLabel="Fixture overview"
            height={280}
          />
          <Chart
            definition={detail()}
            ariaLabel="Fixture detail"
            height={280}
          />
        </ChartExample>
        <ChartExample
          title="Generated layers"
          description="Field-backed layers and original source identity."
          rows={generatedRows()}
          columns={columns}
          actions={
            <CheckboxField
              checked={alternatePalette()}
              onCheckedChange={setAlternatePalette}
              label="Alternate fixture palette"
            />
          }
        >
          <ChartView
            description={layered}
            bindings={{
              rows: generatedRows,
              theme: generatedTheme,
              onSelect: selectPoint,
              renderTooltipDetails: details,
            }}
          />
        </ChartExample>
        <ChartExample
          title="Generated composition"
          description="Pie and donut identity across accepted updates."
          rows={generatedRows()}
          columns={columns}
          actions={
            <CheckboxField
              checked={slice()}
              onCheckedChange={setSlice}
              label="Fixture donut"
            />
          }
        >
          <ChartView
            description={{
              ...sliceDescription,
              innerRadius: slice() ? chartShape.donutHoleRatio : 0,
            }}
            bindings={{
              rows: generatedRows,
              theme: generatedTheme,
              onSelect: selectPoint,
              renderTooltipDetails: details,
            }}
          />
        </ChartExample>
      </ChartExamples>
    </section>
  )
}
