import {
  Chart,
  ChartLegend,
  ChartColorLegend,
  chartColors,
  chartShape,
  defineChart,
  polar,
  radialGrid,
  angleGrid,
  radialLine,
  radialArea,
  radialDot,
  radialBarRadius,
  radialSector,
  scaleBand,
  scaleLinear,
  scaleSqrt,
  curveLinearClosed,
  recordTooltip,
} from '@wfe/components/chart'
import { ChartExample, ChartExamples } from './ChartExample'
import {
  scores,
  metrics,
  directions,
  directionsData,
  wind,
  windBands,
  hourly,
  hours,
  weekdays,
  cycle,
  readings,
  sensorWarehouses as warehouses,
  type Reading,
} from './operations-data'

const noAxes = { x: null, y: null }
const hourLabels = [0, 6, 12, 18]
const hourAngle = { scale: scaleBand<number>().domain(hours) }
const hourGuide = angleGrid({
  values: hourLabels,
  format: (hour) => `${String(hour)}:00`,
})
const scoreLegend = () => (
  <ChartLegend
    label="Warehouses"
    items={warehouses.slice(0, 2).map((id, index) => ({
      id,
      label: id,
      color: chartColors.series(index + 1),
      shape: 'line',
    }))}
  />
)
const radar = defineChart({
  marks: [
    polar({
      scales: {
        angle: { scale: scaleBand().domain(metrics) },
        radius: { scale: scaleLinear().domain([0, 100]) },
      },
      guides: [
        radialGrid({
          values: [25, 50, 100],
          labels: true,
          shape: 'polygon',
        }),
        angleGrid(),
      ],
      marks: [
        radialArea(scores, {
          angle: 'metric',
          radius: 'score',
          z: 'warehouse',
          key: 'id',
          curve: curveLinearClosed,
        }),
        radialLine(scores, {
          angle: 'metric',
          radius: 'score',
          z: 'warehouse',
          key: 'id',
          curve: curveLinearClosed,
        }),
        radialDot(scores, {
          angle: 'metric',
          radius: 'score',
          z: 'warehouse',
          key: 'id',
        }),
      ],
    }),
  ],
  scales: noAxes,
  guides: false,
  color: { domain: warehouses },
  tooltip: recordTooltip(
    (row: (typeof scores)[number]) => row.warehouse,
    [
      { label: 'Measure', value: (row) => row.metric },
      { label: 'Score (%)', value: (row) => row.score },
    ],
  ),
})
const temperatureMark = radialLine(cycle, {
  angle: 'hour',
  radius: 'temperature',
  key: 'hour',
  curve: curveLinearClosed,
  points: true,
})
const temperature = defineChart({
  marks: [
    polar({
      centerFirst: true,
      scales: {
        angle: hourAngle,
        radius: { scale: scaleLinear().domain([0, 30]) },
      },
      guides: [
        radialGrid({
          values: [10, 20, 30],
          labels: true,
        }),
        hourGuide,
      ],
      marks: [temperatureMark],
    }),
  ],
  scales: noAxes,
  guides: false,
  tooltip: recordTooltip(
    (row: (typeof cycle)[number]) => `${row.hour}:00`,
    [{ label: 'Temperature (°C)', value: (row) => row.temperature }],
  ),
})
const area = defineChart({
  marks: [
    polar({
      centerFirst: true,
      scales: {
        angle: hourAngle,
        radius: { scale: scaleLinear().domain([0, 30]) },
      },
      guides: [
        radialGrid({
          values: [10, 20, 30],
          labels: true,
        }),
        hourGuide,
      ],
      marks: [
        radialArea(cycle, {
          angle: 'hour',
          radius: 'picks',
          key: 'hour',
          curve: curveLinearClosed,
        }),
        radialLine(cycle, {
          angle: 'hour',
          radius: 'picks',
          key: 'hour',
          curve: curveLinearClosed,
        }),
      ],
    }),
  ],
  scales: noAxes,
  guides: false,
  tooltip: recordTooltip(
    (row: (typeof cycle)[number]) => `${row.hour}:00`,
    [{ label: 'Picks (count)', value: (row) => row.picks }],
  ),
})
const scatter = defineChart({
  marks: [
    polar({
      centerFirst: true,
      scales: {
        angle: hourAngle,
        radius: { scale: scaleLinear().domain([0, 40]) },
      },
      guides: [
        radialGrid({
          values: [20, 40],
          labels: true,
        }),
        hourGuide,
      ],
      marks: [
        radialDot(readings, {
          angle: 'hour',
          radius: 'temperature',
          z: 'warehouse',
          key: 'id',
        }),
      ],
    }),
  ],
  color: { domain: warehouses },
  scales: noAxes,
  guides: false,
  tooltip: recordTooltip(
    (row: Reading) => row.id,
    [
      { label: 'Warehouse', value: (row) => row.warehouse },
      { label: 'Hour', value: (row) => row.hour },
      { label: 'Temperature (°C)', value: (row) => row.temperature },
    ],
  ),
})
const directionScales = {
  angle: { scale: scaleBand().domain(directions) },
  radius: { scale: scaleLinear().domain([0, 60]) },
}
const directionGuides = [
  radialGrid({
    values: [20, 40, 60],
    labels: true,
    labelAngle: (Math.PI * 9) / 8,
  }),
  angleGrid(),
]
const radialBars = defineChart({
  marks: [
    polar({
      centerFirst: true,
      scales: directionScales,
      guides: directionGuides,
      marks: [
        radialBarRadius(directionsData, {
          angle: 'direction',
          radius: 'count',
          key: 'direction',
        }),
      ],
    }),
  ],
  scales: noAxes,
  guides: false,
  tooltip: recordTooltip(
    (row: (typeof directionsData)[number]) => row.direction,
    [{ label: 'Readings (count)', value: (row) => row.count }],
  ),
})
const windRose = defineChart({
  marks: [
    polar({
      centerFirst: true,
      scales: directionScales,
      guides: directionGuides,
      marks: [
        radialSector(wind, {
          angle: 'direction',
          radius: 'count',
          radius1: 'low',
          radius2: 'high',
          z: 'band',
          key: (row) => `${row.direction}-${row.band}`,
        }),
      ],
    }),
  ],
  scales: noAxes,
  guides: false,
  color: { domain: windBands },
  tooltip: recordTooltip(
    (row: (typeof wind)[number]) => row.direction,
    [
      { label: 'Speed band', value: (row) => row.band },
      { label: 'Readings (count)', value: (row) => row.count },
    ],
  ),
})
const heat = defineChart({
  marks: [
    polar({
      startAngle: Math.PI / 3,
      endAngle: Math.PI * 2 - Math.PI / 3,
      scales: {
        angle: hourAngle,
        radius: {
          scale: scaleLinear().domain([0, 7]),
          range: [
            ({ radius }) => radius * chartShape.radialBandInnerRatio,
            ({ radius }) => radius,
          ],
        },
      },
      guides: [
        angleGrid({
          values: hourLabels,
          format: (hour) => `${String(hour)}:00`,
        }),
        radialGrid({
          values: [0.5, 1.5, 2.5, 3.5, 4.5, 5.5, 6.5],
          labelBackdrop: true,
          maxLabels: weekdays.length,
          staggerLabels: true,
          labelAngle: 0,
          labelAnchor: 'middle',
          labels: true,
          format: (value) => weekdays[Math.floor(Number(value))]!,
        }),
      ],
      marks: [
        radialSector(hourly, {
          angle: 'hour',
          radius: 'high',
          radius1: 'low',
          radius2: 'high',
          color: (row) => Math.min(4, Math.floor(row.count / 7)),
          key: 'id',
        }),
      ],
    }),
  ],
  scales: noAxes,
  guides: false,
  color: { domain: [0, 1, 2, 3, 4], range: chartColors.sequential },
  tooltip: recordTooltip(
    (row: (typeof hourly)[number]) => row.id,
    [{ label: 'Picks (count)', value: (row) => row.count }],
  ),
})
const rose = defineChart({
  marks: [
    polar({
      centerFirst: true,
      scales: {
        ...directionScales,
        radius: { scale: scaleSqrt().domain([0, 60]) },
      },
      guides: directionGuides,
      marks: [
        radialSector(directionsData, {
          angle: 'direction',
          radius: 'count',
          key: 'direction',
        }),
      ],
    }),
  ],
  scales: noAxes,
  guides: false,
  tooltip: recordTooltip(
    (row: (typeof directionsData)[number]) => row.direction,
    [{ label: 'Readings (count)', value: (row) => row.count }],
  ),
})
const cycleColumns = [
  { label: 'Hour', value: (row: (typeof cycle)[number]) => row.hour },
  {
    label: 'Temperature (°C)',
    value: (row: (typeof cycle)[number]) => row.temperature,
  },
  { label: 'Picks', value: (row: (typeof cycle)[number]) => row.picks },
]
const directionColumns = [
  {
    label: 'Direction',
    value: (row: (typeof directionsData)[number]) => row.direction,
  },
  {
    label: 'Readings',
    value: (row: (typeof directionsData)[number]) => row.count,
  },
]
export function PolarCharts() {
  return (
    <ChartExamples>
      <ChartExample
        title="Warehouse service scores"
        description="Radar chart comparing five service measures at two warehouses."
        rows={scores}
        columns={[
          { label: 'Warehouse', value: (row) => row.warehouse },
          { label: 'Measure', value: (row) => row.metric },
          { label: 'Score (%)', value: (row) => row.score },
        ]}
        legend={scoreLegend()}
      >
        <Chart
          definition={radar}
          ariaLabel="Radar of warehouse service scores"
          height={280}
          renderTooltipDetails={(context) => (
            <p>
              {context.primaryPoint?.datum.warehouse} · December service audit ·{' '}
              {context.primaryPoint?.datum.metric}
            </p>
          )}
        />
      </ChartExample>
      <ChartExample
        title="Temperature during a day"
        description="Polar line showing how temperature varies by hour."
        rows={cycle}
        columns={cycleColumns}
      >
        <Chart
          definition={temperature}
          ariaLabel="Polar line of daily temperature"
          height={280}
        />
      </ChartExample>
      <ChartExample
        title="Picking activity during a day"
        description="Polar area showing which hours have the most picks."
        rows={cycle}
        columns={cycleColumns}
      >
        <Chart
          definition={area}
          ariaLabel="Polar area of hourly picking volume"
          height={280}
        />
      </ChartExample>
      <ChartExample
        title="Temperature readings by hour"
        description="Polar scatter showing individual sensor readings around the clock."
        rows={readings}
        columns={[
          { label: 'Sensor', value: (row) => row.id },
          { label: 'Warehouse', value: (row) => row.warehouse },
          { label: 'Hour', value: (row) => row.hour },
          { label: 'Temperature (°C)', value: (row) => row.temperature },
        ]}
        legend={
          <ChartLegend
            label="Warehouses"
            items={warehouses.map((id, index) => ({
              id,
              label: id,
              color: chartColors.series(index + 1),
              shape: 'dot',
            }))}
          />
        }
      >
        <Chart
          definition={scatter}
          ariaLabel="Polar scatter of individual sensor readings"
          height={280}
          renderTooltipDetails={(context) => (
            <p>
              Sensor {context.primaryPoint?.datum.id} ·{' '}
              {context.primaryPoint?.datum.day} ·{' '}
              {context.primaryPoint?.datum.power} kW cooling power
            </p>
          )}
        />
      </ChartExample>
      <ChartExample
        title="Wind observations by direction"
        description="Radial bars comparing the number of readings from each direction."
        rows={directionsData}
        columns={directionColumns}
      >
        <Chart
          definition={radialBars}
          ariaLabel="Radial bars of wind observations"
          height={280}
        />
      </ChartExample>
      <ChartExample
        title="Wind speed by direction"
        description="Wind rose showing the count of readings in two speed bands."
        rows={wind}
        columns={[
          { label: 'Direction', value: (row) => row.direction },
          { label: 'Speed', value: (row) => row.band },
          { label: 'Readings', value: (row) => row.count },
        ]}
        legend={
          <ChartLegend
            label="Wind speed"
            items={windBands.map((id, index) => ({
              id,
              label: id,
              color: chartColors.series(index + 1),
            }))}
          />
        }
      >
        <Chart
          definition={windRose}
          ariaLabel="Stacked wind rose by speed band"
          height={280}
        />
      </ChartExample>
      <ChartExample
        title="Warehouse activity across the week"
        description="Polar heatmap showing picks by hour and weekday."
        rows={hourly}
        columns={[
          { label: 'Day', value: (row) => row.day },
          { label: 'Hour', value: (row) => row.hour },
          { label: 'Picks', value: (row) => row.count },
        ]}
        legend={
          <ChartColorLegend
            label="Picks per hour"
            colors={chartColors.sequential}
            min={0}
            max={35}
            mode="stepped"
          />
        }
      >
        <Chart
          definition={heat}
          ariaLabel="Polar heatmap of weekly picks"
          height={280}
        />
      </ChartExample>
      <ChartExample
        title="Frequency of wind observations"
        description="Nightingale rose comparing counts by the area of each sector."
        rows={directionsData}
        columns={directionColumns}
      >
        <Chart
          definition={rose}
          ariaLabel="Nightingale rose of wind observation frequency"
          height={280}
        />
      </ChartExample>
    </ChartExamples>
  )
}
