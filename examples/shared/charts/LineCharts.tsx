import { createMemo } from 'solid-js'
import { For } from '@solidjs/web'
import {
  Chart,
  ChartColorLegend,
  ChartLegend,
  ChartZoomControls,
  areaY,
  calendarRows,
  cell,
  chartColors,
  chartShape,
  createChartZoom,
  crosshair,
  curveMonotoneX,
  curveStepAfter,
  d3Curve,
  decorative,
  defineChart,
  dot,
  formatChartNumber,
  formatChartValue,
  intervalY,
  lineY,
  recordTooltip,
  referenceLabel,
  ruleY,
  scaleBand,
  scaleLinear,
  scaleLog,
  scaleQuantize,
  scaleUtc,
  seriesLabels,
  seriesLegendItems,
  stack,
  symbolDots,
} from '@wfe/components/chart'
import {
  ChartExample,
  ChartExamples,
  type ChartExampleColumn,
} from './ChartExample'
import {
  warehouses,
  warehouseColorDomain,
  warehousePicks,
  dailyPicks,
  dailyBacklog,
  dailyTemperature,
  intermittentTemperature,
  controlMean,
  controlLow,
  controlHigh,
  controlWeights,
  pickTarget,
  dailyQuotes,
  quoteExtent,
  recoveryTimes,
  type DailyPick,
  type DailyQuote,
  type DailyTemperature,
  type ControlWeight,
  type PickDay,
  sum,
} from './operations-data'

const timeAxis = { scale: scaleUtc, axis: { ticks: { count: 5 } } }
const picksAxis = { scale: scaleLinear, nice: true, axis: { label: 'Picks' } }
const temperatureAxis = {
  scale: scaleLinear,
  nice: true,
  axis: { label: 'Temperature (°C)' },
}
const warehouseColor = { domain: warehouseColorDomain }
const pickColumns: ChartExampleColumn<DailyPick>[] = [
  { label: 'Date', value: (row) => formatChartValue(row.date) },
  { label: 'Picks', value: (row) => row.picks, align: 'end' },
  { label: 'Plan', value: (row) => row.plan, align: 'end' },
]
const warehousePickColumns: ChartExampleColumn<PickDay>[] = [
  { label: 'Date', value: (row) => formatChartValue(row.date) },
  { label: 'Warehouse', value: (row) => row.warehouse },
  { label: 'Picks', value: (row) => row.picks, align: 'end' },
]
const tempColumns: ChartExampleColumn<DailyTemperature>[] = [
  { label: 'Date', value: (row) => formatChartValue(row.date) },
  { label: 'Minimum (°C)', value: (row) => row.low, align: 'end' },
  {
    label: 'Mean (°C)',
    value: (row) => formatChartNumber(row.mean),
    align: 'end',
  },
  { label: 'Maximum (°C)', value: (row) => row.high, align: 'end' },
]
const quoteColumns: ChartExampleColumn<DailyQuote>[] = [
  { label: 'Date', value: (row) => formatChartValue(row.date) },
  { label: 'Open (USD)', value: (row) => row.open, align: 'end' },
  { label: 'High (USD)', value: (row) => row.high, align: 'end' },
  { label: 'Low (USD)', value: (row) => row.low, align: 'end' },
  { label: 'Close (USD)', value: (row) => row.close, align: 'end' },
]
const pickPopup = recordTooltip(
  (row: DailyPick) => row.date,
  [
    { label: 'Picks', value: (row) => row.picks, unit: 'units' },
    { label: 'Planned', value: (row) => row.plan, unit: 'units' },
  ],
)
const warehousePickPopup = recordTooltip(
  (row: PickDay) => row.date,
  [{ label: (row) => row.warehouse, value: (row) => row.picks, unit: 'picks' }],
)
const tempPopup = recordTooltip(
  (row: DailyTemperature) => row.date,
  [
    { label: 'Mean', value: (row) => row.mean, unit: '°C' },
    { label: 'Minimum', value: (row) => row.low, unit: '°C' },
    { label: 'Maximum', value: (row) => row.high, unit: '°C' },
  ],
)
const quotePopup = recordTooltip(
  (row: DailyQuote) => row.date,
  [
    { label: 'Open', value: (row) => row.open, unit: 'USD' },
    { label: 'High', value: (row) => row.high, unit: 'USD' },
    { label: 'Low', value: (row) => row.low, unit: 'USD' },
    { label: 'Close', value: (row) => row.close, unit: 'USD' },
  ],
)
const quoteDirections = ['Price rose', 'Price fell']
const quoteLegend = () => (
  <ChartLegend
    label="Quote direction"
    items={seriesLegendItems(quoteDirections)}
  />
)
const warehouseLineLegend = () => (
  <ChartLegend
    label="Warehouses"
    items={seriesLegendItems(warehouseColorDomain, 'line')}
  />
)

const dailyLine = defineChart({
  marks: [lineY(dailyPicks, { x: 'date', y: 'picks', key: 'id' })],
  scales: { x: timeAxis, y: picksAxis },
  tooltip: pickPopup,
})
const multiLine = defineChart({
  marks: [
    seriesLabels(
      lineY(warehousePicks, {
        x: 'date',
        y: 'picks',
        z: 'warehouse',
        key: 'id',
      }),
      { format: (point) => point.datum.site },
    ),
  ],
  scales: { x: timeAxis, y: picksAxis },
  color: warehouseColor,
  tooltip: warehousePickPopup,
  focus: 'group-x',
})
const stepLine = defineChart({
  marks: [
    lineY(dailyBacklog, {
      x: 'date',
      y: 'pending',
      key: 'id',
      curve: d3Curve(curveStepAfter),
    }),
  ],
  scales: {
    x: timeAxis,
    y: { scale: scaleLinear, nice: true, axis: { label: 'Pending lines' } },
  },
  tooltip: recordTooltip(
    (row: (typeof dailyBacklog)[number]) => row.date,
    [
      { label: 'Opening queue', value: (row) => row.opening, unit: 'lines' },
      { label: 'Incoming', value: (row) => row.arrivals, unit: 'lines' },
      { label: 'Picked', value: (row) => row.picks, unit: 'lines' },
      { label: 'Pending', value: (row) => row.pending, unit: 'lines' },
    ],
  ),
})
const smoothLine = defineChart({
  marks: [
    lineY(dailyTemperature, {
      x: 'date',
      y: 'mean',
      key: 'id',
      curve: d3Curve(curveMonotoneX),
      points: true,
    }),
  ],
  scales: { x: timeAxis, y: temperatureAxis },
  tooltip: tempPopup,
})
const area = defineChart({
  marks: [
    decorative(areaY(dailyPicks, { x: 'date', y: 'picks', key: 'id' })),
    lineY(dailyPicks, { x: 'date', y: 'picks', key: 'id' }),
  ],
  scales: { x: timeAxis, y: picksAxis },
  tooltip: pickPopup,
})
const stackedArea = defineChart({
  marks: [
    areaY(warehousePicks, {
      x: 'date',
      y: 'picks',
      z: 'warehouse',
      key: 'id',
      layout: stack({ order: warehouses }),
    }),
  ],
  scales: { x: timeAxis, y: picksAxis },
  color: warehouseColor,
  tooltip: warehousePickPopup,
  focus: 'group-x',
})
const band = defineChart({
  marks: [
    decorative(
      areaY(dailyTemperature, {
        x: 'date',
        y: 'mean',
        y1: 'low',
        y2: 'high',
        key: 'id',
      }),
    ),
    lineY(dailyTemperature, { x: 'date', y: 'mean', key: 'id' }),
  ],
  scales: { x: timeAxis, y: temperatureAxis },
  tooltip: tempPopup,
})
const target = defineChart({
  marks: [
    lineY(dailyPicks, { x: 'date', y: 'picks', key: 'id' }),
    referenceLabel(ruleY([pickTarget]), 'Target'),
  ],
  scales: { x: timeAxis, y: picksAxis },
  tooltip: pickPopup,
})
const weightPrecision = { numberFormat: { maximumFractionDigits: 1 } }
const control = defineChart({
  marks: [
    referenceLabel(ruleY([controlHigh]), 'Upper', weightPrecision),
    referenceLabel(ruleY([controlMean]), 'Mean', weightPrecision),
    referenceLabel(ruleY([controlLow]), 'Lower', weightPrecision),
    lineY(controlWeights, { x: 'batch', y: 'weight', key: 'id' }),
    decorative(
      symbolDots(
        dot(
          controlWeights.filter((row) => row.outside),
          {
            x: 'batch',
            y: 'weight',
            key: 'id',
            fill: chartColors.status.error,
          },
        ),
        () => 'diamond',
      ),
    ),
  ],
  scales: {
    x: { scale: scaleLinear, axis: { label: 'Batch', ticks: { count: 4 } } },
    y: { scale: scaleLinear, nice: true, axis: { label: 'Weight (g)' } },
  },
  tooltip: recordTooltip(
    (row: ControlWeight) => row.id,
    [
      { label: 'Fill weight', value: (row) => row.weight, unit: 'g' },
      {
        label: 'Process status',
        value: (row) => (row.outside ? 'Outside limits' : 'Within limits'),
      },
    ],
  ),
})
const gaps = defineChart({
  marks: [
    lineY(intermittentTemperature, {
      x: 'date',
      y: 'mean',
      key: 'id',
      points: true,
    }),
  ],
  scales: { x: timeAxis, y: temperatureAxis },
  tooltip: recordTooltip(
    (row: (typeof intermittentTemperature)[number]) => row.date,
    [{ label: 'Mean temperature', value: (row) => row.mean, unit: '°C' }],
  ),
})
const sparkRows = warehouses.map((warehouse) => {
  const rows = warehousePicks.filter((row) => row.warehouse === warehouse)
  return {
    warehouse,
    site: rows[0]!.site,
    total: sum(rows, (row) => row.picks),
    definition: defineChart({
      marks: [
        lineY(rows, { x: 'date', y: 'picks', z: 'warehouse', key: 'id' }),
      ],
      scales: { x: timeAxis, y: { scale: scaleLinear } },
      guides: false,
      color: warehouseColor,
      tooltip: warehousePickPopup,
    }),
  }
})
const calendar = calendarRows(dailyPicks, (row) => row.date)
const calendarMin = Math.min(...dailyPicks.map((row) => row.picks))
const calendarMax = Math.max(...dailyPicks.map((row) => row.picks))
const calendarDef = defineChart({
  marks: [
    cell(calendar, {
      x: 'week',
      y: 'weekday',
      color: (row) => row.source.picks,
      key: (row) => row.source.id,
    }),
  ],
  scales: {
    x: { scale: scaleBand, grid: false },
    y: { scale: scaleBand, grid: false },
  },
  color: {
    scale: scaleQuantize<string>()
      .domain([calendarMin, calendarMax])
      .range([...chartColors.sequential]),
  },
  tooltip: recordTooltip(
    (row: (typeof calendar)[number]) => row.date,
    [
      { label: 'Picks', value: (row) => row.source.picks, unit: 'units' },
      { label: 'Planned', value: (row) => row.source.plan, unit: 'units' },
    ],
  ),
})
const quoteAxis = {
  scale: scaleLinear,
  nice: true,
  axis: { label: 'Quote (USD)' },
}
const quoteTimeAxis = { ...timeAxis, scale: scaleUtc().domain(quoteExtent) }
const candles = defineChart({
  marks: [
    intervalY(dailyQuotes, {
      x: 'date',
      low: 'low',
      high: 'high',
      open: 'open',
      close: 'close',
      z: 'direction',
      key: 'id',
      mode: 'candle',
    }),
  ],
  scales: { x: quoteTimeAxis, y: quoteAxis },
  color: { domain: quoteDirections },
  tooltip: quotePopup,
})
const ohlc = defineChart({
  marks: [
    intervalY(dailyQuotes, {
      x: 'date',
      low: 'low',
      high: 'high',
      open: 'open',
      close: 'close',
      z: 'direction',
      key: 'id',
      mode: 'ohlc',
    }),
  ],
  scales: { x: quoteTimeAxis, y: quoteAxis },
  color: { domain: quoteDirections },
  tooltip: quotePopup,
})
const logLine = defineChart({
  marks: [
    lineY(recoveryTimes, {
      x: 'date',
      y: 'milliseconds',
      key: 'id',
      points: true,
    }),
  ],
  scales: {
    x: timeAxis,
    y: {
      scale: scaleLog().domain([10, 10000]),
      axis: {
        label: 'Recovery time (ms, log)',
      },
    },
  },
  tooltip: recordTooltip(
    (row: (typeof recoveryTimes)[number]) => row.date,
    [
      { label: 'Restart record', value: (row) => row.id },
      { label: 'Recovery time', value: (row) => row.milliseconds, unit: 'ms' },
    ],
  ),
})

function ZoomedPicks() {
  const extent = { x: [dailyPicks[0]!.date, dailyPicks.at(-1)!.date] as const }
  const zoom = createChartZoom<Date, number>({ extent, axes: 'x' })
  const definition = createMemo(() =>
    defineChart({
      marks: [
        lineY(warehousePicks, {
          x: 'date',
          y: 'picks',
          z: 'warehouse',
          key: 'id',
        }),
        crosshair({ x: true, y: true }),
      ],
      scales: {
        x: { ...timeAxis, scale: scaleUtc().domain(extent.x) },
        y: picksAxis,
      },
      color: warehouseColor,
      focus: 'group-x',
      controls: [zoom.control()],
      tooltip: warehousePickPopup,
    }),
  )
  return (
    <ChartExample
      title="Warehouse picks over time"
      description="Crosshair and zoom help compare picking volumes in a selected period."
      wide
      rows={warehousePicks}
      columns={warehousePickColumns}
      legend={warehouseLineLegend()}
      actions={<ChartZoomControls zoom={zoom} />}
    >
      <Chart
        definition={definition()}
        ariaLabel="Zoomable warehouse picking volumes with crosshair"
        height={320}
      />
    </ChartExample>
  )
}

export function LineCharts() {
  return (
    <ChartExamples>
      <ChartExample
        title="Daily picking volume"
        description="Line chart shows how many units WAMN picks each day."
        rows={dailyPicks}
        columns={pickColumns}
      >
        <Chart
          definition={dailyLine}
          ariaLabel="Daily units picked across all warehouses"
          height={280}
          renderTooltipDetails={(context) => (
            <div>
              <strong>Warehouse records</strong>
              <ul>
                <For each={context.primaryPoint?.datum.source ?? []}>
                  {(row) => (
                    <li>
                      {row.id} · {row.warehouse} ·{' '}
                      {formatChartNumber(row.picks)} picks
                    </li>
                  )}
                </For>
              </ul>
            </div>
          )}
        />
      </ChartExample>
      <ChartExample
        title="Picking volume by warehouse"
        description="Multi-series lines compare warehouse trends with names at their ends."
        wide
        rows={warehousePicks}
        columns={warehousePickColumns}
      >
        <Chart
          definition={multiLine}
          ariaLabel="Daily warehouse picks and labeled series ends"
          height={320}
        />
      </ChartExample>
      <ChartExample
        title="Open picking backlog"
        description="Step line shows how pending order lines change at each daily balance."
        rows={dailyBacklog}
        columns={[
          { label: 'Date', value: (row) => formatChartValue(row.date) },
          { label: 'Opening', value: (row) => row.opening },
          { label: 'Incoming', value: (row) => row.arrivals },
          { label: 'Completed', value: (row) => row.picks },
          { label: 'Pending', value: (row) => row.pending },
        ]}
      >
        <Chart
          definition={stepLine}
          ariaLabel="Pending order lines after each day of picking"
          height={280}
        />
      </ChartExample>
      <ChartExample
        title="Daily warehouse temperature"
        description="Smooth line shows the trend between measured daily averages."
        rows={dailyTemperature}
        columns={tempColumns}
      >
        <Chart
          definition={smoothLine}
          ariaLabel="Daily average warehouse temperature in degrees Celsius"
          height={280}
        />
      </ChartExample>
      <ChartExample
        title="Total picking activity"
        description="Area chart shows the scale of daily picking volume over time."
        rows={dailyPicks}
        columns={pickColumns}
      >
        <Chart
          definition={area}
          ariaLabel="Daily total picking activity with filled area"
          height={280}
        />
      </ChartExample>
      <ChartExample
        title="Warehouse contributions to daily picks"
        description="Stacked area chart shows the total volume and each warehouse's contribution."
        rows={warehousePicks}
        columns={warehousePickColumns}
        legend={
          <ChartLegend
            label="Warehouses"
            items={seriesLegendItems(warehouseColorDomain)}
          />
        }
      >
        <Chart
          definition={stackedArea}
          ariaLabel="Daily picking totals stacked by warehouse"
          height={280}
        />
      </ChartExample>
      <ChartExample
        title="Daily temperature range"
        description="Band chart compares measured minimum and maximum with the mean temperature."
        rows={dailyTemperature}
        columns={tempColumns}
        legend={
          <ChartLegend
            label="Temperature statistics"
            items={[
              {
                id: 'mean',
                label: 'Mean',
                color: chartColors.series(1),
                shape: 'line',
              },
              {
                id: 'range',
                label: 'Measured range',
                color: chartColors.sequential[0]!,
              },
            ]}
          />
        }
      >
        <Chart
          definition={band}
          ariaLabel="Daily mean, minimum and maximum warehouse temperature"
          height={280}
          renderTooltipDetails={(context) => (
            <div>
              <strong>Shift sensor readings</strong>
              <ul>
                <For each={context.primaryPoint?.datum.source ?? []}>
                  {(row) => (
                    <li>
                      {row.id} · {row.shift} ·{' '}
                      {formatChartNumber(row.temperature)} °C
                    </li>
                  )}
                </For>
              </ul>
            </div>
          )}
        />
      </ChartExample>
      <ChartExample
        title="Picking volume against target"
        description="Line chart with a target reference shows days above and below planned throughput."
        rows={dailyPicks}
        columns={pickColumns}
        legend={
          <ChartLegend
            label="Actual and target"
            items={[
              {
                id: 'actual',
                label: 'Picks',
                color: chartColors.series(1),
                shape: 'line',
              },
              {
                id: 'target',
                label: 'Target',
                color: chartColors.reference,
                shape: 'line',
                lineStyle: 'dashed',
              },
            ]}
          />
        }
      >
        <Chart
          definition={target}
          ariaLabel="Daily picking volume compared with the average planned target"
          height={280}
        />
      </ChartExample>
      <ChartExample
        title="Packaging fill weight by batch"
        description="Control chart flags batches outside the baseline three-sigma limits."
        wide
        rows={controlWeights}
        columns={[
          { label: 'Batch', value: (row) => row.id },
          { label: 'Weight (g)', value: (row) => row.weight, align: 'end' },
          {
            label: 'Status',
            value: (row) => (row.outside ? 'Outside limits' : 'Within limits'),
          },
        ]}
        legend={
          <ChartLegend
            label="Control chart signals"
            items={[
              {
                id: 'weight',
                label: 'Weight',
                color: chartColors.series(1),
                shape: 'line',
              },
              {
                id: 'limits',
                label: 'Control limits',
                color: chartColors.reference,
                shape: 'line',
                lineStyle: 'dashed',
              },
              {
                id: 'outside',
                label: 'Outside limits',
                color: chartColors.status.error,
                shape: 'diamond',
              },
            ]}
          />
        }
      >
        <Chart
          definition={control}
          ariaLabel="Packaging fill weights with calculated upper and lower control limits"
          height={320}
        />
      </ChartExample>
      <ChartExample
        title="Temperature sensor outages"
        description="Line chart leaves gaps where daily readings are missing."
        rows={intermittentTemperature}
        columns={[
          { label: 'Date', value: (row) => formatChartValue(row.date) },
          {
            label: 'Mean (°C)',
            value: (row) =>
              row.mean == null ? 'Missing' : formatChartNumber(row.mean),
            align: 'end',
          },
        ]}
      >
        <Chart
          definition={gaps}
          ariaLabel="Daily mean temperatures with gaps for unavailable readings"
          height={280}
        />
      </ChartExample>
      <ChartExample
        title="Warehouse picking trends"
        description="Sparklines compare each warehouse's daily activity beside its total picks."
        rows={warehousePicks}
        columns={warehousePickColumns}
      >
        <table class="ui-table">
          <thead>
            <tr>
              <th scope="col">Warehouse</th>
              <th scope="col">Trend</th>
              <th scope="col" data-align="end">
                Picks
              </th>
            </tr>
          </thead>
          <tbody>
            <For each={sparkRows}>
              {(row) => (
                <tr>
                  <td>{row.site}</td>
                  <td>
                    <Chart
                      definition={row.definition}
                      ariaLabel={`${row.warehouse} daily picks sparkline`}
                      height={chartShape.sparklineHeight}
                    />
                  </td>
                  <td data-align="end">{formatChartNumber(row.total)}</td>
                </tr>
              )}
            </For>
          </tbody>
        </table>
      </ChartExample>
      <ChartExample
        title="Picking activity by calendar day"
        description="Calendar heatmap shows which dates have the highest picking volume."
        rows={dailyPicks}
        columns={pickColumns}
        legend={
          <ChartColorLegend
            label="Daily picks"
            colors={chartColors.sequential}
            min={calendarMin}
            max={calendarMax}
            mode="stepped"
          />
        }
      >
        <Chart
          definition={calendarDef}
          ariaLabel="Calendar of daily picking counts from October through November"
          height={280}
        />
      </ChartExample>
      <ChartExample
        title="Daily bearing supplier quotes"
        description="Candlestick chart shows each day's opening and closing quote and full price range."
        rows={dailyQuotes}
        columns={quoteColumns}
        legend={quoteLegend()}
      >
        <Chart
          definition={candles}
          ariaLabel="Daily steel bearing quote candlesticks in USD"
          height={280}
          renderTooltipDetails={(context) => (
            <div>
              <strong>Supplier quotes</strong>
              <ul>
                <For each={context.primaryPoint?.datum.source ?? []}>
                  {(row) => (
                    <li>
                      {row.id} · {row.time} · {formatChartNumber(row.price)} USD
                    </li>
                  )}
                </For>
              </ul>
            </div>
          )}
        />
      </ChartExample>
      <ChartExample
        title="Opening and closing bearing quotes"
        description="OHLC chart compares open, high, low and close quotes for each day."
        rows={dailyQuotes}
        columns={quoteColumns}
        legend={quoteLegend()}
      >
        <Chart
          definition={ohlc}
          ariaLabel="Daily steel bearing opening, high, low and closing quotes"
          height={280}
        />
      </ChartExample>
      <ChartExample
        title="Machine restart recovery times"
        description="Logarithmic line chart shows recovery times across several orders of magnitude."
        rows={recoveryTimes}
        columns={[
          { label: 'Restart', value: (row) => row.id },
          { label: 'Date', value: (row) => formatChartValue(row.date) },
          {
            label: 'Recovery (ms)',
            value: (row) => row.milliseconds,
            align: 'end',
          },
        ]}
      >
        <Chart
          definition={logLine}
          ariaLabel="Machine restart recovery durations on a logarithmic axis"
          height={280}
        />
      </ChartExample>
      <ZoomedPicks />
    </ChartExamples>
  )
}
