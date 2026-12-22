import { For } from '@solidjs/web'
import {
  Chart,
  ChartColorLegend,
  ChartLegend,
  chartColors,
  defineChart,
  dot,
  rect,
  cell,
  binX,
  binXY,
  lineY,
  scaleLinear,
  scaleBand,
  valueLabels,
  recordTooltip,
  d3Curve,
  curveStepAfter,
  formatChartNumber,
} from '@wfe/components/chart'
import {
  boxY,
  boxRows,
  type BoxDatum,
  violinY,
  ridgelineY,
  densityRows,
  dodgeY,
} from '@wfe/components/chart/statistics'
import { densityContour } from '@wfe/components/chart/spatial'
import { ChartExample, ChartExamples } from './ChartExample'
import {
  readings,
  sensorWarehouses as warehouses,
  type Reading,
  hourly,
  weekdays,
  hours,
} from './operations-data'

const columns = [
  { label: 'Sensor', value: (row: Reading) => row.id },
  { label: 'Warehouse', value: (row: Reading) => row.warehouse },
  { label: 'Cycle (min)', value: (row: Reading) => row.minutes },
]
const legendItems = warehouses.map((id, index) => ({
  id,
  label: id,
  color: chartColors.series(index + 1),
}))
const warehouseLegend = () => (
  <ChartLegend label="Warehouse" items={legendItems} />
)
const color = { domain: warehouses }
const minutesScale = {
  scale: scaleLinear().domain([0, 60]),
  axis: { label: 'Cycle (min)' },
}
const histogram = binX(readings, {
  value: 'minutes',
  domain: [0, 60],
  thresholds: [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60],
})
const histogramDef = defineChart({
  marks: [
    valueLabels(
      rect(histogram, { x1: 'x1', x2: 'x2', y1: () => 0, y2: 'value' }),
      {
        value: (point) => point.datum.value,
        which: (point) => point.datum.value > 0,
      },
    ),
  ],
  scales: {
    x: minutesScale,
    y: { scale: scaleLinear, axis: { label: 'Cycles (count)' } },
  },
  tooltip: recordTooltip(
    (row: (typeof histogram)[number]) => `${row.x1}–${row.x2} min`,
    [{ label: 'Cycles', value: (row) => row.value }],
  ),
})
const boxData = boxRows(readings, { category: 'warehouse', value: 'minutes' })
const boxDef = defineChart({
  marks: warehouses.map((warehouse, index) =>
    boxY(
      readings.filter((row) => row.warehouse === warehouse),
      {
        id: warehouse,
        x: 'warehouse',
        y: 'minutes',
        fill: chartColors.series(index + 1),
      },
    ),
  ),
  scales: { x: { scale: scaleBand().domain(warehouses) }, y: minutesScale },
  tooltip: recordTooltip(
    (row: BoxDatum<Reading, string>) => String(row.category),
    [
      {
        label: 'Median (min)',
        value: (row) => (row.kind === 'summary' ? row.median : undefined),
      },
      {
        label: 'Q1 (min)',
        value: (row) => (row.kind === 'summary' ? row.q1 : undefined),
      },
      {
        label: 'Q3 (min)',
        value: (row) => (row.kind === 'summary' ? row.q3 : undefined),
      },
      {
        label: 'Low (min)',
        value: (row) => (row.kind === 'summary' ? row.whiskerLow : undefined),
      },
      {
        label: 'High (min)',
        value: (row) => (row.kind === 'summary' ? row.whiskerHigh : undefined),
      },
      {
        label: 'Outlier (min)',
        value: (row) => (row.kind === 'outlier' ? row.value : undefined),
      },
    ],
  ),
})
const profiles = warehouses.flatMap((warehouse) =>
  densityRows(
    readings.filter((row) => row.warehouse === warehouse),
    { value: (row) => row.minutes, bandwidth: 2.5 },
  ).map((row) => ({ ...row, warehouse })),
)
const densityTooltip = recordTooltip(
  (row: (typeof profiles)[number]) => row.warehouse,
  [
    { label: 'Cycle (min)', value: (row) => row.x },
    { label: 'Density (per min)', value: (row) => row.density },
  ],
)
const violinDef = defineChart({
  marks: [
    violinY(profiles, {
      x: 'warehouse',
      y: 'x',
      width: 'width',
      color: 'warehouse',
    }),
  ],
  scales: { x: { scale: scaleBand().domain(warehouses) }, y: minutesScale },
  color,
  tooltip: densityTooltip,
})
const ridgeDef = defineChart({
  marks: [
    ridgelineY(profiles, {
      x: 'x',
      y: 'warehouse',
      height: 'width',
      color: 'warehouse',
      overlap: 0.45,
    }),
  ],
  scales: { x: minutesScale, y: { scale: scaleBand().domain(warehouses) } },
  color,
  tooltip: densityTooltip,
})
const readingTooltip = recordTooltip(
  (row: Reading) => row.id,
  [
    { label: 'Warehouse', value: (row) => row.warehouse },
    { label: 'Cycle (min)', value: (row) => row.minutes },
  ],
)
const beeswarmDef = defineChart({
  marks: [
    dot(readings, {
      x: 'minutes',
      color: 'warehouse',
      z: 'warehouse',
      layout: dodgeY({ anchor: 'middle', fit: 'compress' }),
      key: 'id',
    }),
  ],
  scales: { x: minutesScale, y: null },
  color,
  tooltip: readingTooltip,
})
const cdf = warehouses.flatMap((warehouse) => {
  const source = readings
    .filter((row) => row.warehouse === warehouse)
    .sort((a, b) => a.minutes - b.minutes)
  return [
    { ...source[0]!, fraction: 0 },
    ...source.map((row, index) => ({
      ...row,
      fraction: (index + 1) / source.length,
    })),
  ]
})
const cdfDef = defineChart({
  marks: [
    lineY(cdf, {
      x: 'minutes',
      y: 'fraction',
      z: 'warehouse',
      key: (_row, context) => context.index,
      curve: d3Curve(curveStepAfter),
    }),
  ],
  scales: {
    x: minutesScale,
    y: {
      scale: scaleLinear().domain([0, 1]),
      axis: {
        label: 'Cumulative share',
        ticks: {
          format: (value) =>
            formatChartNumber(value, undefined, { style: 'percent' }),
        },
      },
    },
  },
  color,
  tooltip: recordTooltip(
    (row: (typeof cdf)[number]) => row.warehouse,
    [
      { label: 'Cycle (min)', value: (row) => row.minutes },
      { label: 'Cumulative (%)', value: (row) => row.fraction * 100 },
    ],
  ),
})
const bands = [0, 1, 2, 3, 4]
const ramp = { domain: bands, range: chartColors.sequential }
const heat = hourly.filter((row) => row.hour % 4 === 0)
const heatDef = defineChart({
  marks: [
    valueLabels(
      cell(heat, {
        x: 'hour',
        y: 'day',
        color: (row) => Math.min(4, Math.floor(row.count / 7)),
        key: 'id',
      }),
      { value: (point) => point.datum.count, placement: 'center' },
    ),
  ],
  scales: {
    x: {
      scale: scaleBand<number>().domain(hours.filter((hour) => hour % 4 === 0)),
      axis: { label: 'Hour' },
    },
    y: { scale: scaleBand().domain(weekdays) },
  },
  color: ramp,
  tooltip: recordTooltip(
    (row: (typeof heat)[number]) => row.id,
    [{ label: 'Picks (count)', value: (row) => row.count }],
  ),
})
const bins = binXY(readings, {
  x: 'temperature',
  y: 'power',
  xThresholds: 5,
  yThresholds: 5,
})
const binMax = Math.max(...bins.map((row) => row.value))
const binDef = defineChart({
  marks: [
    rect(
      bins.filter((row) => row.value > 0),
      {
        x1: 'x1',
        x2: 'x2',
        y1: 'y1',
        y2: 'y2',
        color: (row) => Math.min(4, Math.floor((row.value / binMax) * 5)),
      },
    ),
  ],
  scales: {
    x: { scale: scaleLinear, axis: { label: 'Temperature (°C)' } },
    y: { scale: scaleLinear, axis: { label: 'Power (kW)' } },
  },
  color: ramp,
  tooltip: recordTooltip(
    () => 'Cooling readings',
    [
      {
        label: 'Readings (count)',
        value: (row: (typeof bins)[number]) => row.value,
      },
    ],
  ),
})
const contourDef = defineChart({
  marks: [
    densityContour(readings, {
      x: 'temperature',
      y: 'power',
      thresholds: 5,
    }),
    dot(readings, {
      x: 'temperature',
      y: 'power',
      key: 'id',
      fill: chartColors.label,
    }),
  ],
  scales: {
    x: {
      scale: scaleLinear().domain([0, 40]),
      axis: { label: 'Temperature (°C)' },
    },
    y: { scale: scaleLinear().domain([4, 16]), axis: { label: 'Power (kW)' } },
  },
  tooltip: recordTooltip(
    (row: Reading) => row.id,
    [
      { label: 'Temperature (°C)', value: (row) => row.temperature },
      { label: 'Power (kW)', value: (row) => row.power },
    ],
  ),
})
const coolingColumns = [
  { label: 'Sensor', value: (row: Reading) => row.id },
  { label: 'Temperature (°C)', value: (row: Reading) => row.temperature },
  { label: 'Power (kW)', value: (row: Reading) => row.power },
]
export function DistributionCharts() {
  return (
    <ChartExamples>
      <ChartExample
        title="Picking cycle times"
        description="Histogram showing how often each cycle duration occurs."
        rows={histogram}
        columns={[
          { label: 'From (min)', value: (row) => row.x1 },
          { label: 'To (min)', value: (row) => row.x2 },
          { label: 'Cycles', value: (row) => row.value },
        ]}
      >
        <Chart
          definition={histogramDef}
          ariaLabel="Picking cycle time histogram"
          height={280}
          renderTooltipDetails={(context) => (
            <ul>
              <For each={context.primaryPoint?.datum.source}>
                {(row) => (
                  <li>
                    {row.id} · {row.warehouse} · {row.minutes} min
                  </li>
                )}
              </For>
            </ul>
          )}
        />
      </ChartExample>
      <ChartExample
        title="Cycle times by warehouse"
        description="Box plot showing median, quartiles, whiskers and unusual cycles."
        rows={boxData}
        columns={[
          { label: 'Warehouse', value: (row) => String(row.category) },
          {
            label: 'Median or outlier (min)',
            value: (row) => (row.kind === 'summary' ? row.median : row.value),
          },
          {
            label: 'Q1 (min)',
            value: (row) => (row.kind === 'summary' ? row.q1 : '—'),
          },
          {
            label: 'Q3 (min)',
            value: (row) => (row.kind === 'summary' ? row.q3 : '—'),
          },
        ]}
      >
        <Chart
          definition={boxDef}
          ariaLabel="Picking cycle box plot by warehouse"
          height={280}
          renderTooltipDetails={(context) => (
            <ul>
              <For each={context.primaryPoint?.datum.source}>
                {(row) => (
                  <li>
                    {row.id} · {row.minutes} min
                  </li>
                )}
              </For>
            </ul>
          )}
        />
      </ChartExample>
      <ChartExample
        title="Picking duration profiles"
        description="Violin plot showing where cycle times concentrate by warehouse."
        rows={readings}
        columns={columns}
      >
        <Chart
          definition={violinDef}
          ariaLabel="Violin plot of cycle times by warehouse"
          height={280}
        />
      </ChartExample>
      <ChartExample
        title="Cycle distributions by warehouse"
        description="Ridgeline plot comparing the shapes of cycle time distributions."
        rows={readings}
        columns={columns}
      >
        <Chart
          definition={ridgeDef}
          ariaLabel="Ridgeline plot of picking cycles"
          height={280}
        />
      </ChartExample>
      <ChartExample
        title="Individual picking cycles"
        description="Beeswarm plot showing each observed cycle without stacking identical points."
        legend={warehouseLegend()}
        rows={readings}
        columns={columns}
      >
        <Chart
          definition={beeswarmDef}
          ariaLabel="Beeswarm of picking cycle observations"
          height={280}
        />
      </ChartExample>
      <ChartExample
        title="Cycles completed within time"
        description="Empirical cumulative distribution showing the share finished within each duration."
        legend={warehouseLegend()}
        rows={cdf}
        columns={[
          { label: 'Warehouse', value: (row) => row.warehouse },
          { label: 'Minutes', value: (row) => row.minutes },
          {
            label: 'Share (%)',
            value: (row) => formatChartNumber(row.fraction * 100),
          },
        ]}
      >
        <Chart
          definition={cdfDef}
          ariaLabel="Empirical cumulative distribution of picking time"
          height={280}
        />
      </ChartExample>
      <ChartExample
        title="Picks by weekday and hour"
        description="Heatmap showing the busiest four-hour sampling times."
        legend={
          <ChartColorLegend
            label="Picks per hour"
            colors={chartColors.sequential}
            min={0}
            max={35}
            mode="stepped"
          />
        }
        rows={heat}
        columns={[
          { label: 'Day', value: (row) => row.day },
          { label: 'Hour', value: (row) => row.hour },
          { label: 'Picks', value: (row) => row.count },
        ]}
      >
        <Chart
          definition={heatDef}
          ariaLabel="Heatmap of picks by weekday and hour"
          height={280}
        />
      </ChartExample>
      <ChartExample
        title="Cooling readings by temperature and power"
        description="Two-dimensional histogram showing how many readings occupy each interval."
        legend={
          <ChartColorLegend
            label="Readings per bin"
            colors={chartColors.sequential}
            min={0}
            max={binMax}
            mode="stepped"
          />
        }
        rows={bins}
        columns={[
          { label: 'Temperature (°C)', value: (row) => row.x },
          { label: 'Power (kW)', value: (row) => row.y },
          { label: 'Readings', value: (row) => row.value },
        ]}
      >
        <Chart
          definition={binDef}
          ariaLabel="Two-dimensional cooling load histogram"
          height={280}
        />
      </ChartExample>
      <ChartExample
        title="Cooling load concentration"
        description="Density contour showing where temperature and power readings concentrate."
        legend={
          <ChartColorLegend
            label="Relative reading density"
            colors={chartColors.sequential}
            min="Low"
            max="High"
          />
        }
        rows={readings}
        columns={coolingColumns}
      >
        <Chart
          definition={contourDef}
          ariaLabel="Density contours of cooling readings"
          height={280}
        />
      </ChartExample>
    </ChartExamples>
  )
}
