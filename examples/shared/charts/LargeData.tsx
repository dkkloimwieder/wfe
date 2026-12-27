import { createMemo, createSignal, onSettled, Show, untrack } from 'solid-js'
import { For } from '@solidjs/web'
import { Button, Checkbox, ToggleGroup } from '@wfe/components'
import {
  Chart,
  ChartLegend,
  ChartColorLegend,
  ChartZoomControls,
  chartColors,
  chartZoom,
  createChartZoom,
  createSeriesVisibility,
  defineChart,
  formatChartMeasure,
  formatChartNumber,
  formatChartValue,
  dot,
  lineY,
  pointIndex,
  recordTooltip,
  reduceSeries,
  scaleLinear,
  scaleUtc,
  type ChartZoomWindow,
} from '@wfe/components/chart'
import { canvasRenderer } from '@wfe/components/chart/canvas'
import { hexbin, type HexbinDatum } from '@wfe/components/chart/spatial'
import { LoadingArea } from '../loading/LoadingArea'
import { ChartExample, ChartExamples } from './ChartExample'

import {
  sensorWarehouses as series,
  sensorRecordCount as count,
  sensorTimeExtent as timeExtent,
  liveSensorReader,
  sensorRows,
  powerRows,
  type SensorRow,
  type PowerRow,
  type LiveRow,
} from './operations-data'
const temperatureExtent = [5, 40] as const
const powerExtent = { x: [10, 40] as const, y: [0, 15] as const }
const powerColumns = [
  { label: 'Reading', value: (row: PowerRow) => row.id },
  { label: 'Unit', value: (row: PowerRow) => row.machine },
  { label: 'Temperature (°C)', value: (row: PowerRow) => row.temperature },
  { label: 'Power (kW)', value: (row: PowerRow) => row.power },
]
const sensorColumns = [
  {
    label: 'Time (UTC)',
    value: (row: SensorRow) => formatChartValue(row.time),
  },
  ...series.map((name) => ({
    label: `${name} (°C)`,
    value: (row: SensorRow) => row[name] ?? '—',
  })),
]

/** Schedule one data set per paint so the gallery and earlier charts stay usable. */
function createMountedDataLoader() {
  const pending: (() => void)[] = []
  onSettled(() => {
    let frame = 0
    function next() {
      const load = pending.shift()
      if (!load) return
      // Give the current panels and charts a frame to paint before mounting
      // the next chart with its large data set.
      frame = requestAnimationFrame(() => {
        frame = requestAnimationFrame(() => {
          load()
          next()
        })
      })
    }
    next()
    return () => {
      cancelAnimationFrame(frame)
      pending.length = 0
    }
  })
  return function loadData<T>(generate: () => T[]) {
    const [data, setData] = createSignal<T[]>([])
    pending.push(() => setData(generate()))
    return data
  }
}

function visiblePower(row: PowerRow, window: ChartZoomWindow<number, number>) {
  const x = window.x ?? powerExtent.x
  const y = window.y ?? powerExtent.y
  return (
    row.temperature >= x[0] &&
    row.temperature <= x[1] &&
    row.power >= y[0] &&
    row.power <= y[1]
  )
}

function sensorLines(
  rows: readonly SensorRow[],
  names: readonly (typeof series)[number][],
) {
  return names.map((name) =>
    lineY(rows, {
      id: name,
      key: (row) => +row.time,
      x: 'time',
      y: name,
      z: () => name,
    }),
  )
}

/** Use the union of retained timestamps so the popup can compare all sensors at an x. */
function reduceSensors(
  rows: readonly SensorRow[],
  window: readonly [Date, Date],
  width: number,
) {
  const retained = new Set<SensorRow>()
  for (const name of series) {
    for (const row of reduceSeries(rows, {
      x: (row) => row.time,
      y: (row) => row[name],
      window,
      width,
    })) {
      retained.add(row)
    }
  }
  return [...retained].sort((a, b) => +a.time - +b.time)
}

function History(props: {
  data: () => SensorRow[]
  overviewData: () => SensorRow[]
}) {
  const data = props.data
  const zoom = createChartZoom<Date, number>({ extent: timeExtent, axes: 'x' })
  const [mode, setMode] = createSignal<'zoom' | 'pan' | 'select'>('zoom')
  // Pan only moves a zoomed view, so the full view falls back to Zoom.
  const dragMode = () =>
    mode() === 'pan' && !zoom.isZoomed() ? 'zoom' : mode()
  const [selection, setSelection] =
    createSignal<ChartZoomWindow<Date, number>>()
  const selected = createMemo(() => {
    const range = selection()?.x
    return range
      ? data().filter((row) => row.time >= range[0] && row.time <= range[1])
          .length
      : 0
  })
  const [plotWidth, setPlotWidth] = createSignal(800)
  const [overviewWidth, setOverviewWidth] = createSignal(800)
  const visibility = createSeriesVisibility(series)
  const reduced = createMemo(() =>
    reduceSensors(data(), zoom.window().x!, plotWidth()),
  )
  const overview = createMemo(() =>
    !zoom.isZoomed() && plotWidth() === overviewWidth()
      ? reduced()
      : reduceSensors(props.overviewData(), timeExtent.x, overviewWidth()),
  )
  const definition = createMemo(() =>
    defineChart({
      marks: sensorLines(reduced(), visibility.visibleDomain()),
      color: { domain: series },
      scales: {
        x: {
          scale: scaleUtc().domain(timeExtent.x),
          viewport: { domain: zoom.window().x! },
        },
        y: {
          scale: scaleLinear().domain(temperatureExtent),
          grid: true,
          axis: { label: 'Temperature (°C)' },
        },
      },
      controls: [
        dragMode() === 'select'
          ? zoom.control({
              mode: 'select',
              selection: selection(),
              onSelect: setSelection,
            })
          : dragMode() === 'zoom'
            ? zoom.control({ mode: 'select', onSelect: zoom.setWindow })
            : zoom.control({ mode: 'pan' }),
      ],
      focus: 'group-x',
      tooltip: recordTooltip(
        (row: SensorRow) => row.time,
        [
          {
            label: (_row, point) => String(point.group),
            value: (row, point) =>
              row[series.find((name) => name === point.group) ?? 'North'],
            unit: '°C',
          },
        ],
      ),
    }),
  )
  const overviewDefinition = createMemo(() =>
    defineChart({
      marks: sensorLines(overview(), visibility.visibleDomain()),
      color: { domain: series },
      scales: {
        x: { scale: scaleUtc().domain(timeExtent.x) },
        y: { scale: scaleLinear().domain(temperatureExtent), axis: false },
      },
      controls: [
        chartZoom<Date, number>({
          id: 'history-range',
          mode: 'select',
          axes: 'x',
          extent: timeExtent,
          window: timeExtent,
          selection: zoom.window(),
          handles: true,
          onWindowChange: () => {},
          onSelect: zoom.setWindow,
        }),
      ],
      tooltip: false,
      focus: false,
    }),
  )
  return (
    <ChartExample
      wide
      title="Sensor history"
      description="Time series of minute temperature readings from three sensors."
      rows={reduced().slice(0, 100)}
      columns={sensorColumns}
      dataSummary="View data (100 retained timestamps)"
      legend={
        <ChartLegend
          label="Temperature sensors"
          items={series.map((name, index) => ({
            id: name,
            label: name,
            color: chartColors.series(index + 1),
            visible: visibility.isVisible(name),
            shape: 'line',
          }))}
          onVisibilityChange={(id, checked) => {
            const name = series.find((value) => value === id)
            if (name) visibility.setVisible(name, checked)
          }}
          onHighlightChange={(id) =>
            visibility.setHighlighted(
              series.find((value) => value === id) ?? null,
            )
          }
        />
      }
      actions={
        <>
          <ChartZoomControls zoom={zoom} label="History navigation" />
          <ToggleGroup
            aria-label="History drag mode"
            items={[
              { value: 'zoom', label: 'Zoom' },
              { value: 'pan', label: 'Pan', disabled: !zoom.isZoomed() },
              { value: 'select', label: 'Select' },
            ]}
            value={dragMode()}
            allowEmpty={false}
            onValueChange={(value) => {
              if (value === 'zoom' || value === 'pan' || value === 'select')
                setMode(value)
            }}
          />
          <Button
            onClick={() => setSelection(undefined)}
            disabled={!selection()}
          >
            Clear selection
          </Button>
          <output aria-label="Selected history rows">
            {formatChartNumber(selected())} selected
          </output>
          <output aria-label="History row count">
            {formatChartNumber(data().length)} rows ·{' '}
            {formatChartNumber(reduced().length)} retained timestamps
          </output>
        </>
      }
    >
      <Show
        when={data().length}
        fallback={<LoadingArea label="Preparing sensor records…" />}
      >
        <Chart
          definition={definition()}
          ariaLabel="Sensor temperature history"
          highlightSeries={visibility.highlighted()}
          height={320}
          initialWidth={800}
          renderTooltipDetails={(context) => (
            <ul>
              <For each={series}>
                {(name) => {
                  const reading = () => context.primaryPoint?.datum[name]
                  return (
                    <li>
                      {name} sensor ·{' '}
                      {reading() == null
                        ? 'Unavailable'
                        : formatChartMeasure(reading()!, undefined, '°C')}
                    </li>
                  )
                }}
              </For>
            </ul>
          )}
          onRender={({ scene }) =>
            setPlotWidth(Math.max(1, Math.floor(scene.chart.width)))
          }
        />
        <p>
          Temperature (°C). Drag a range in the overview or adjust either handle
          with the arrow keys.
        </p>
        <Show
          when={props.overviewData().length}
          fallback={
            <LoadingArea
              size="line"
              label="Preparing sensor history overview…"
            />
          }
        >
          <Chart
            definition={overviewDefinition()}
            ariaLabel="Sensor history overview"
            highlightSeries={visibility.highlighted()}
            height={140}
            initialWidth={800}
            onRender={({ scene }) =>
              setOverviewWidth(Math.max(1, Math.floor(scene.chart.width)))
            }
          />
        </Show>
      </Show>
    </ChartExample>
  )
}

function powerScales(window: ChartZoomWindow<number, number>) {
  return {
    x: {
      scale: scaleLinear().domain(powerExtent.x),
      viewport: { domain: window.x! },
      axis: { label: 'Temperature (°C)' },
    },
    y: {
      scale: scaleLinear().domain(powerExtent.y),
      viewport: { domain: window.y! },
      grid: true,
      axis: { label: 'Power (kW)' },
    },
  }
}

const powerTooltip = recordTooltip(
  (row: PowerRow | HexbinDatum<PowerRow>) =>
    'source' in row ? 'Cooling readings' : `Reading ${row.id}`,
  [
    {
      label: 'Temperature',
      value: (row) => ('source' in row ? undefined : row.temperature),
      unit: '°C',
    },
    {
      label: 'Power',
      value: (row) => ('source' in row ? undefined : row.power),
      unit: 'kW',
    },
    {
      label: 'Readings',
      value: (row) => ('source' in row ? row.count : undefined),
      unit: 'records',
    },
  ],
)

function Scatter(props: { data: () => PowerRow[] }) {
  const data = props.data
  const zoom = createChartZoom<number, number>({
    extent: powerExtent,
    axes: 'both',
  })
  const [mode, setMode] = createSignal<'zoom' | 'pan' | 'select'>('zoom')
  // Pan only moves a zoomed view, so the full view falls back to Zoom.
  const dragMode = () =>
    mode() === 'pan' && !zoom.isZoomed() ? 'zoom' : mode()
  const [selection, setSelection] =
    createSignal<ChartZoomWindow<number, number>>()
  const selected = createMemo(() => {
    const range = selection()
    return range ? data().filter((row) => visiblePower(row, range)).length : 0
  })
  const visible = createMemo(() => {
    const window = zoom.window()
    return data().filter((row) => visiblePower(row, window))
  })
  const definition = createMemo(() =>
    defineChart({
      marks: [
        dot(visible(), {
          id: 'power',
          key: 'id',
          x: 'temperature',
          y: 'power',
          fillOpacity: Math.min(0.45, 1600 / Math.max(1, visible().length)),
        }),
      ],
      scales: powerScales(zoom.window()),
      controls: [
        dragMode() === 'select'
          ? zoom.control({
              mode: 'select',
              selection: selection(),
              onSelect: setSelection,
            })
          : dragMode() === 'zoom'
            ? zoom.control({ mode: 'select', onSelect: zoom.setWindow })
            : zoom.control({ mode: 'pan' }),
      ],
      spatialIndex: pointIndex,
      tooltip: powerTooltip,
    }),
  )
  return (
    <ChartExample
      wide
      title="Cooling load scatter"
      description="Scatter plot of outdoor temperature and cooling power."
      rows={visible().slice(0, 100)}
      columns={powerColumns}
      dataSummary="View data (first 100 visible readings)"
      actions={
        <>
          <ChartZoomControls zoom={zoom} label="Scatter navigation" />
          <ToggleGroup
            aria-label="Scatter drag mode"
            items={[
              { value: 'zoom', label: 'Zoom' },
              { value: 'pan', label: 'Pan', disabled: !zoom.isZoomed() },
              { value: 'select', label: 'Select' },
            ]}
            value={dragMode()}
            allowEmpty={false}
            onValueChange={(value) => {
              if (value === 'zoom' || value === 'pan' || value === 'select')
                setMode(value)
            }}
          />
          <Button
            onClick={() => setSelection(undefined)}
            disabled={!selection()}
          >
            Clear selection
          </Button>
          <output aria-label="Selected readings">
            {formatChartNumber(selected())} selected
          </output>
        </>
      }
    >
      <output aria-label="Scatter row count">
        {formatChartNumber(visible().length)} of{' '}
        {formatChartNumber(data().length)} readings
      </output>
      <Show
        when={data().length}
        fallback={<LoadingArea label="Preparing cooling readings…" />}
      >
        <Chart
          definition={definition()}
          renderer={canvasRenderer}
          ariaLabel="Cooling load scatter"
          renderTooltipDetails={(context) => (
            <p>
              WAMN Industries · {context.primaryPoint?.datum.machine} · Reading{' '}
              {context.primaryPoint?.datum.id}
            </p>
          )}
          height={320}
          initialWidth={800}
        />
      </Show>
    </ChartExample>
  )
}

const densityBands = ['1–9', '10–49', '50–199', '200–999', '1,000+'] as const
function densityBand(count: number) {
  return densityBands[
    count < 10 ? 0 : count < 50 ? 1 : count < 200 ? 2 : count < 1000 ? 3 : 4
  ]
}

function Density(props: { data: () => PowerRow[] }) {
  const data = props.data
  const zoom = createChartZoom<number, number>({
    extent: powerExtent,
    axes: 'both',
  })
  const visible = createMemo(() => {
    const window = zoom.window()
    return data().filter((row) => visiblePower(row, window))
  })
  const showPoints = () => visible().length <= 20_000
  const definition = createMemo(() => {
    const rows = visible()
    const scales = powerScales(zoom.window())
    const controls = [zoom.control()]
    if (showPoints()) {
      return defineChart({
        marks: [
          dot(rows, {
            id: 'load-points',
            key: 'id',
            x: 'temperature',
            y: 'power',
            fillOpacity: Math.min(0.45, 1600 / Math.max(1, visible().length)),
          }),
        ],
        scales,
        controls,
        spatialIndex: pointIndex,
        tooltip: powerTooltip,
      })
    }
    return defineChart({
      marks: [
        hexbin(rows, {
          id: 'load-density',
          x: 'temperature',
          y: 'power',
          color: (row) => densityBand(row.count),
        }),
      ],
      scales,
      controls,
      color: { domain: densityBands, range: chartColors.sequential },
      tooltip: powerTooltip,
    })
  })
  return (
    <ChartExample
      wide
      title="Cooling load density"
      description="Density of outdoor temperature and cooling power readings."
      rows={visible().slice(0, 100)}
      columns={powerColumns}
      dataSummary="View data (first 100 visible readings)"
      legend={
        <Show when={!showPoints()}>
          <ChartColorLegend
            label="Readings per bin"
            colors={chartColors.sequential}
            min="1–9"
            max="1,000+"
            mode="stepped"
          />
        </Show>
      }
      actions={
        <>
          <ChartZoomControls zoom={zoom} label="Density navigation" />
          <output aria-label="Density rendering mode">
            {showPoints() ? 'Points' : 'Hexagonal bins'} ·{' '}
            {formatChartNumber(visible().length)} readings
          </output>
        </>
      }
    >
      <Show
        when={data().length}
        fallback={<LoadingArea label="Preparing density readings…" />}
      >
        <Chart<PowerRow | HexbinDatum<PowerRow>, number, number>
          definition={definition()}
          renderer={canvasRenderer}
          ariaLabel="Cooling load density"
          renderTooltipDetails={(context) => {
            const records = () => {
              const row = context.primaryPoint?.datum
              return row ? ('source' in row ? row.source : [row]) : []
            }
            return (
              <>
                <p>
                  {formatChartNumber(records().length)} source readings. First
                  ten:
                </p>
                <ul>
                  <For each={records().slice(0, 10)}>
                    {(row) => (
                      <li>
                        {row.machine} · {row.id} · {row.power} kW
                      </li>
                    )}
                  </For>
                </ul>
              </>
            )
          }}
          height={320}
          initialWidth={800}
        />
      </Show>
    </ChartExample>
  )
}

const second = 1_000
const liveWindow = 120 * second
function LiveLine() {
  const [rows, setRows] = createSignal<LiveRow[]>([])
  const [paused, setPaused] = createSignal(false)
  const [follow, setFollow] = createSignal(true)
  const [end, setEnd] = createSignal(0)
  onSettled(() => {
    const reading = liveSensorReader()
    const now = Date.now()
    setRows(
      Array.from({ length: 121 }, (_, index) =>
        reading(now - liveWindow + index * second),
      ),
    )
    setEnd(now)
    const timer = setInterval(() => {
      if (paused()) return
      const now = Date.now()
      setRows((current) => [...current, reading(now)])
      if (follow()) setEnd(now)
    }, second)
    return () => clearInterval(timer)
  })
  const definition = createMemo(() => {
    const window = [new Date(end() - liveWindow), new Date(end())] as const
    return defineChart({
      marks: [
        lineY(
          reduceSeries(rows(), {
            x: (row) => row.time,
            y: (row) => row.temperature,
            window,
            width: 800,
          }),
          {
            id: 'live-temperature',
            x: 'time',
            y: 'temperature',
            key: (row) => +row.time,
          },
        ),
      ],
      scales: {
        x: { scale: scaleUtc().domain(window), viewport: { domain: window } },
        y: {
          scale: scaleLinear().domain([18, 24]),
          grid: true,
          axis: { label: 'Temperature (°C)' },
        },
      },
      focus: 'group-x',
      tooltip: recordTooltip(
        (row: LiveRow) => row.time,
        [{ label: 'Temperature', value: (row) => row.temperature, unit: '°C' }],
      ),
    })
  })
  return (
    <ChartExample
      wide
      title="Live temperature"
      description="Live line of temperature readings over the latest two minutes."
      rows={rows().slice(-100)}
      columns={[
        { label: 'Time (UTC)', value: (row) => formatChartValue(row.time) },
        { label: 'Temperature (°C)', value: (row) => row.temperature },
      ]}
      dataSummary="View data (latest 100 readings)"
      actions={
        <>
          <Button onClick={() => setPaused((value) => !value)}>
            {paused() ? 'Resume' : 'Pause'}
          </Button>
          <Checkbox
            checked={follow()}
            onCheckedChange={(value) => {
              setFollow(value)
              if (value) setEnd(+(rows().at(-1)?.time ?? Date.now()))
            }}
          >
            <Checkbox.Input />
            <Checkbox.Control>
              <Checkbox.Indicator />
            </Checkbox.Control>
            <Checkbox.Label>Follow latest</Checkbox.Label>
          </Checkbox>
          <output aria-label="Live row count">
            {formatChartNumber(rows().length)} readings
          </output>
        </>
      }
    >
      <Show
        when={rows().length}
        fallback={<LoadingArea label="Preparing live readings…" />}
      >
        <Chart
          definition={definition()}
          ariaLabel="Live temperature"
          height={320}
          initialWidth={800}
        />
      </Show>
    </ChartExample>
  )
}

export function LargeData() {
  const loadData = createMountedDataLoader()
  const history = loadData(sensorRows)
  const overview = loadData(() => untrack(history))
  const scatter = loadData(() => powerRows(20_000, 83))
  const density = loadData(() => powerRows(count, 101))
  return (
    <ChartExamples>
      <History data={history} overviewData={overview} />
      <Scatter data={scatter} />
      <Density data={density} />
      <LiveLine />
    </ChartExamples>
  )
}
