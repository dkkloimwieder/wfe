import { createMemo, createSignal } from 'solid-js'
import { For, Show } from '@solidjs/web'
import {
  Chart,
  ChartLegend,
  ChartSizeLegend,
  ChartColorLegend,
  chartColors,
  chartShape,
  defineChart,
  dot,
  lineY,
  rect,
  binX,
  scaleLinear,
  scaleLog,
  symbolDots,
  bubbleSize,
  recordTooltip,
  chartZoom,
  type ChartZoomWindow,
  facetChart,
  pointIndex,
} from '@wfe/components/chart'
import {
  linearRegressionY,
  type LinearRegressionYDatum,
} from '@wfe/components/chart/statistics'
import { hexbin } from '@wfe/components/chart/spatial'
import { ChartExample, ChartExamples } from './ChartExample'
import {
  readings,
  sensorWarehouses as warehouses,
  shiftRows,
  type Reading,
} from './operations-data'

const color = { domain: warehouses }
const items = warehouses.map((id, index) => ({
  id,
  label: id,
  color: chartColors.series(index + 1),
  shape: 'dot' as const,
}))
const legend = () => <ChartLegend label="Warehouses" items={items} />
const symbols = { North: 'dot', East: 'square', West: 'triangle' } as const
const columns = [
  { label: 'Sensor', value: (row: Reading) => row.id },
  { label: 'Warehouse', value: (row: Reading) => row.warehouse },
  { label: 'Temperature (°C)', value: (row: Reading) => row.temperature },
  { label: 'Power (kW)', value: (row: Reading) => row.power },
  { label: 'Load (kg)', value: (row: Reading) => row.load },
  { label: 'Vibration (mm/s)', value: (row: Reading) => row.vibration },
]
const extent = { x: [0, 40] as const, y: [4, 16] as const }
const coolingScales = {
  x: {
    scale: scaleLinear().domain(extent.x),
    axis: { label: 'Temperature (°C)' },
  },
  y: { scale: scaleLinear().domain(extent.y), axis: { label: 'Power (kW)' } },
}
const readingTooltip = recordTooltip(
  (row: Reading) => row.id,
  [
    { label: 'Warehouse', value: (row) => row.warehouse },
    { label: 'Temperature (°C)', value: (row) => row.temperature },
    { label: 'Power (kW)', value: (row) => row.power },
    { label: 'Load (kg)', value: (row) => row.load },
    { label: 'Vibration (mm/s)', value: (row) => row.vibration },
  ],
)
const scatter = (rows: readonly Reading[]) =>
  dot(rows, { x: 'temperature', y: 'power', z: 'warehouse', key: 'id' })
const grouped = defineChart({
  marks: [
    symbolDots(
      scatter(readings),
      (point) =>
        (({ North: 'circle', East: 'square', West: 'triangle' }) as const)[
          point.datum.warehouse
        ],
    ),
  ],
  scales: coolingScales,
  color,
  tooltip: readingTooltip,
})
const size = bubbleSize(1000, [100, 500, 1000])
const bubble = defineChart({
  marks: [
    dot(readings, {
      x: 'temperature',
      y: 'power',
      z: 'warehouse',
      key: 'id',
      r: 'load',
      rScale: size.radius,
      fillOpacity: 0.65,
    }),
  ],
  scales: coolingScales,
  color,
  tooltip: readingTooltip,
})
const regression = defineChart({
  marks: [
    dot(readings, {
      x: 'temperature',
      y: 'power',
      key: 'id',
      fillOpacity: 0.55,
    }),
    linearRegressionY(readings, { x: 'temperature', y: 'power', ci: 0.95 }),
  ],
  scales: coolingScales,
  tooltip: recordTooltip(
    (row: Reading | LinearRegressionYDatum<Reading>) =>
      'id' in row ? row.id : 'Fitted mean',
    [
      {
        label: 'Temperature (°C)',
        value: (row) => ('id' in row ? row.temperature : row.x),
      },
      {
        label: 'Power (kW)',
        value: (row) => ('id' in row ? row.power : row.y),
      },
      {
        label: 'Lower CI (kW)',
        value: (row) => ('id' in row ? undefined : row.y1),
      },
      {
        label: 'Upper CI (kW)',
        value: (row) => ('id' in row ? undefined : row.y2),
      },
    ],
  ),
})
const hex = defineChart({
  marks: [
    hexbin(readings, {
      x: 'temperature',
      y: 'power',
      color: (row) => Math.min(4, Math.floor(row.count / 3)),
    }),
  ],
  scales: coolingScales,
  color: { domain: [0, 1, 2, 3, 4], range: chartColors.sequential },
  tooltip: recordTooltip(
    () => 'Cooling readings',
    [
      {
        label: 'Readings (count)',
        value: (row: { count: number }) => row.count,
      },
    ],
  ),
})
const connected = defineChart({
  marks: [
    lineY(shiftRows, { x: 'temperature', y: 'power', key: 'hour' }),
    dot(shiftRows, { x: 'temperature', y: 'power', key: 'hour' }),
  ],
  scales: {
    x: { ...coolingScales.x, scale: scaleLinear().domain([14, 26]) },
    y: { ...coolingScales.y, scale: scaleLinear().domain([6, 12]) },
  },
  tooltip: recordTooltip(
    (row: (typeof shiftRows)[number]) => `${row.hour}:00`,
    [
      { label: 'Temperature (°C)', value: (row) => row.temperature },
      { label: 'Power (kW)', value: (row) => row.power },
      { label: 'Picks', value: (row) => row.picks },
    ],
  ),
})
const fields = ['temperature', 'power', 'load'] as const
const fieldNames = {
  temperature: 'Temp (°C)',
  power: 'Power (kW)',
  load: 'Load (kg)',
}
const domains = {
  temperature: extent.x,
  power: extent.y,
  load: [0, 1100] as const,
}
const matrixData = fields.flatMap((yField) =>
  fields.flatMap((xField) =>
    readings.map((row) => ({
      ...row,
      xField,
      yField,
      pair: `${xField}/${yField}`,
      x: row[xField],
      y: row[yField],
    })),
  ),
)
type MatrixRow = (typeof matrixData)[number]
type MatrixBin = {
  value: number
  x1: number
  x2: number
  source: readonly MatrixRow[]
}
const matrix = defineChart(
  ({ width }) => {
    const compact = width < fields.length * chartShape.facetMinimumWidth
    return facetChart(matrixData, {
      by: 'pair',
      columns: 3,
      axes: 'cell',
      label: false,
      gap: compact ? chartShape.facetCompactGap : undefined,
      chart: (rows) => {
        const { xField, yField } = rows[0]
        const x = {
          scale: scaleLinear().domain(domains[xField]),
          axis: {
            label:
              yField === fields.at(-1) || (compact && xField === yField)
                ? fieldNames[xField]
                : undefined,
            ticks: { count: 2 },
            tickLabels:
              compact && yField !== fields.at(-1) && xField !== yField
                ? (false as const)
                : undefined,
          },
        }
        if (xField === yField)
          return defineChart({
            marks: [
              rect(
                binX(rows, {
                  value: 'x',
                  domain: domains[xField],
                  thresholds: 8,
                }),
                {
                  x1: 'x1',
                  x2: 'x2',
                  y1: () => 0,
                  y2: 'value',
                  fill: chartColors.sequential[2],
                },
              ),
            ],
            scales: { x, y: { scale: scaleLinear, axis: false } },
          })
        return defineChart({
          marks: [dot(rows, { x: 'x', y: 'y', z: 'warehouse', key: 'id' })],
          color,
          scales: {
            x,
            y: {
              scale: scaleLinear().domain(domains[yField]),
              axis: {
                label:
                  xField === (yField === fields[0] ? fields[1] : fields[0])
                    ? fieldNames[yField]
                    : undefined,
                ticks: { count: 2 },
                tickLabels: compact ? false : undefined,
              },
            },
          },
        })
      },
    })
  },
  {
    tooltip: recordTooltip(
      (row: MatrixRow | MatrixBin) =>
        'source' in row ? 'Measurement distribution' : row.id,
      [
        {
          label: 'Warehouse',
          value: (row) => ('source' in row ? undefined : row.warehouse),
        },
        {
          label: 'Temperature (°C)',
          value: (row) => ('source' in row ? undefined : row.temperature),
        },
        {
          label: 'Power (kW)',
          value: (row) => ('source' in row ? undefined : row.power),
        },
        {
          label: 'Load (kg)',
          value: (row) => ('source' in row ? undefined : row.load),
        },
        {
          label: 'Readings (count)',
          value: (row) => ('source' in row ? row.value : undefined),
        },
      ],
    ),
  },
)
const multiples = {
  ...facetChart(readings, {
    by: 'warehouse',
    minWidth: chartShape.facetMinimumWidth,
    chart: (rows) =>
      defineChart({
        marks: [scatter(rows)],
        color,
        scales: {
          ...coolingScales,
          x: {
            ...coolingScales.x,
            axis: { ...coolingScales.x.axis, ticks: { values: [10, 20, 30] } },
          },
        },
      }),
  }),
  tooltip: readingTooltip,
}
const logarithmic = defineChart({
  marks: [
    dot(readings, { x: 'load', y: 'vibration', z: 'warehouse', key: 'id' }),
  ],
  scales: {
    x: { scale: scaleLog().domain([60, 1100]), axis: { label: 'Load (kg)' } },
    y: {
      scale: scaleLog().domain([0.5, 5]),
      axis: { label: 'Vibration (mm/s)' },
    },
  },
  color,
  tooltip: readingTooltip,
})
function SelectedScatter() {
  const [selection, setSelection] =
    createSignal<ChartZoomWindow<number, number>>()
  const selected = createMemo(() => {
    const range = selection()
    if (!range?.x || !range.y) return []
    return readings.filter(
      (row) =>
        row.temperature >= range.x![0] &&
        row.temperature <= range.x![1] &&
        row.power >= range.y![0] &&
        row.power <= range.y![1],
    )
  })
  const definition = createMemo(() =>
    defineChart({
      marks: [scatter(readings)],
      scales: coolingScales,
      color,
      spatialIndex: pointIndex,
      tooltip: readingTooltip,
      controls: [
        chartZoom<number, number>({
          axes: 'both',
          mode: 'select',
          extent,
          window: extent,
          selection: selection(),
          onSelect: setSelection,
          onWindowChange: () => {},
        }),
      ],
    }),
  )
  return (
    <ChartExample
      wide
      title="Selected cooling readings"
      description="Scatter plot with box selection to identify the underlying sensor records."
      legend={legend()}
      rows={readings}
      columns={columns}
    >
      <Chart
        definition={definition()}
        ariaLabel="Cooling scatter with box selection"
        height={320}
      />
      <Show
        when={selected().length > 0}
        fallback={<p>Drag across the plot to select readings.</p>}
      >
        <p>{selected().length} readings selected</p>
        <table class="ui-table">
          <thead>
            <tr>
              <th>Sensor</th>
              <th>Warehouse</th>
              <th>Power (kW)</th>
            </tr>
          </thead>
          <tbody>
            <For each={selected()}>
              {(row) => (
                <tr>
                  <td>{row.id}</td>
                  <td>{row.warehouse}</td>
                  <td>{row.power}</td>
                </tr>
              )}
            </For>
          </tbody>
        </table>
      </Show>
    </ChartExample>
  )
}
export function RelationCharts() {
  return (
    <ChartExamples>
      <ChartExample
        title="Cooling demand by warehouse"
        description="Grouped scatter plot comparing temperature and power at three sites."
        legend={
          <ChartLegend
            label="Warehouses"
            items={items.map((item) => ({ ...item, shape: symbols[item.id] }))}
          />
        }
        rows={readings}
        columns={columns}
      >
        <Chart
          definition={grouped}
          ariaLabel="Grouped cooling demand scatter"
          height={280}
          renderTooltipDetails={(context) => (
            <p>
              Sensor {context.primaryPoint?.datum.id}, hour{' '}
              {context.primaryPoint?.datum.hour},{' '}
              {context.primaryPoint?.datum.day}
            </p>
          )}
        />
      </ChartExample>
      <ChartExample
        title="Cooling demand under load"
        description="Bubble plot showing power and temperature with bubble area proportional to load."
        legend={
          <>
            {legend()}
            <ChartSizeLegend label="Load (kg)" items={size.items} />
          </>
        }
        rows={readings}
        columns={columns}
      >
        <Chart
          definition={bubble}
          ariaLabel="Bubble plot of cooling demand and load"
          height={280}
          renderTooltipDetails={(context) => (
            <p>
              Sensor {context.primaryPoint?.datum.id} recorded{' '}
              {context.primaryPoint?.datum.defects} defects during inspection.
            </p>
          )}
        />
      </ChartExample>
      <ChartExample
        title="Power response to temperature"
        description="Regression line with a 95% confidence interval for mean power."
        legend={
          <ChartLegend
            label="Regression"
            items={[
              {
                id: 'observed',
                label: 'Readings',
                color: chartColors.series(1),
                shape: 'dot',
              },
              {
                id: 'fit',
                label: 'Fitted mean',
                color: chartColors.series(1),
                shape: 'line',
              },
              {
                id: 'interval',
                label: '95% interval',
                color: chartColors.sequential[2]!,
              },
            ]}
          />
        }
        rows={readings}
        columns={columns}
      >
        <Chart
          definition={regression}
          ariaLabel="Cooling power linear regression with confidence interval"
          height={280}
        />
      </ChartExample>
      <ChartExample
        title="Cooling load clusters"
        description="Hexbin plot showing the number of sensor readings in each cluster."
        legend={
          <ChartColorLegend
            label="Readings per hexagon"
            colors={chartColors.sequential}
            min="1"
            max="12+"
            mode="stepped"
          />
        }
        rows={readings}
        columns={columns}
      >
        <Chart
          definition={hex}
          ariaLabel="Hexbin cooling load scatter"
          height={280}
        />
      </ChartExample>
      <ChartExample
        title="Cooling load over a day"
        description="Connected scatter showing the sequence of temperature and power readings."
        rows={shiftRows}
        columns={[
          { label: 'Hour', value: (row) => row.hour },
          { label: 'Temperature (°C)', value: (row) => row.temperature },
          { label: 'Power (kW)', value: (row) => row.power },
        ]}
      >
        <Chart
          definition={connected}
          ariaLabel="Connected scatter over 24 hours"
          height={280}
        />
      </ChartExample>
      <ChartExample
        title="Machine vibration under load"
        description="Log-log scatter showing the relation between vibration and load over several scales."
        legend={legend()}
        rows={readings}
        columns={columns}
      >
        <Chart
          definition={logarithmic}
          ariaLabel="Log-log vibration scatter"
          height={280}
        />
      </ChartExample>
      <ChartExample
        wide
        title="Relationships among cooling measurements"
        description="Scatter matrix comparing pairs of temperature, power and load measurements."
        legend={legend()}
        rows={readings}
        columns={columns}
      >
        <Chart
          definition={matrix}
          ariaLabel="Scatter matrix of cooling measurements"
          height={480}
        />
      </ChartExample>
      <ChartExample
        wide
        title="Cooling demand at individual sites"
        description="Small multiples comparing the warehouses on common temperature and power axes."
        rows={readings}
        columns={columns}
      >
        <Chart
          definition={multiples}
          ariaLabel="Cooling scatter small multiples with shared domains"
          height={320}
        />
      </ChartExample>
      <SelectedScatter />
    </ChartExamples>
  )
}
