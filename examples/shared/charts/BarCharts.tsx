import { For } from '@solidjs/web'
import {
  Chart,
  ChartLegend,
  barX,
  barY,
  bulletX,
  chartColors,
  decorative,
  defineChart,
  dot,
  formatChartNumber,
  formatChartPercent,
  chartPercentFormat,
  group,
  intervalY,
  lineY,
  link,
  mosaicY,
  overlapBarY,
  recordTooltip,
  rect,
  scaleBand,
  scaleLinear,
  scalePoint,
  seriesLabels,
  seriesLegendItems,
  stack,
  symbolDots,
  valueLabels,
  waterfall,
  waterfallConnectors,
} from '@wfe/components/chart'
import {
  ChartExample,
  ChartExamples,
  type ChartExampleColumn,
} from './ChartExample'
import {
  items,
  warehouses,
  warehouseColorDomain,
  weeks,
  warehouseReceipts,
  sortedReceipts,
  weeklyReceipts,
  itemReceipts,
  receiptComparison,
  stockMovements,
  receiptTotal,
  paretoReceipts,
  winLoss,
  pickRanges,
  type Receipt,
  type WarehouseReceipt,
  type WeeklyReceipt,
  type ItemReceipt,
  type ParetoReceipt,
} from './operations-data'

const color = { domain: warehouseColorDomain }
const warehouseItems = seriesLegendItems(warehouseColorDomain)
const warehouseLegend = () => (
  <ChartLegend label="Warehouses" items={warehouseItems} />
)
const siteBand = {
  scale: scaleBand().domain(warehouseReceipts.map((row) => row.site)),
}
const unitsAxis = { scale: scaleLinear, nice: true, axis: { label: 'Units' } }
const fractionAxis = {
  scale: scaleLinear().domain([0, 1]),
  axis: { ticks: { format: formatChartPercent } },
}

const receiptColumns: ChartExampleColumn<WarehouseReceipt>[] = [
  { label: 'Warehouse', value: (row) => row.warehouse },
  { label: 'Receipts (units)', value: (row) => row.units, align: 'end' },
]
const comparisonColumns: ChartExampleColumn<WarehouseReceipt>[] = [
  ...receiptColumns,
  { label: 'Plan (units)', value: (row) => row.planned, align: 'end' },
  { label: 'Difference (units)', value: (row) => row.variance, align: 'end' },
]
const monthColumns: ChartExampleColumn<WarehouseReceipt>[] = [
  { label: 'Warehouse', value: (row) => row.warehouse },
  { label: 'September (units)', value: (row) => row.previous, align: 'end' },
  { label: 'October (units)', value: (row) => row.units, align: 'end' },
]
const weeklyColumns: ChartExampleColumn<WeeklyReceipt>[] = [
  { label: 'Week', value: (row) => row.week },
  { label: 'Warehouse', value: (row) => row.warehouse },
  { label: 'Receipts (units)', value: (row) => row.units, align: 'end' },
]
const itemColumns: ChartExampleColumn<ItemReceipt>[] = [
  { label: 'Item', value: (row) => row.item },
  { label: 'Warehouse', value: (row) => row.warehouse },
  { label: 'Receipts (units)', value: (row) => row.units, align: 'end' },
  {
    label: 'Item share',
    value: (row) => formatChartPercent(row.itemShare),
    align: 'end',
  },
]

const receiptPopup = recordTooltip(
  (row: WarehouseReceipt) => row.warehouse,
  [
    { label: 'Receipts', value: (row) => row.units, unit: 'units' },
    {
      label: 'Share',
      value: (row) => row.share,
      numberFormat: chartPercentFormat,
    },
  ],
)
const comparisonPopup = recordTooltip(
  (row: WarehouseReceipt) => row.warehouse,
  [
    { label: 'Actual', value: (row) => row.units, unit: 'units' },
    { label: 'Plan', value: (row) => row.planned, unit: 'units' },
    { label: 'Difference', value: (row) => row.variance, unit: 'units' },
  ],
)
const monthPopup = recordTooltip(
  (row: WarehouseReceipt) => row.warehouse,
  [
    { label: 'September', value: (row) => row.previous, unit: 'units' },
    { label: 'October', value: (row) => row.units, unit: 'units' },
  ],
)
const itemPopup = recordTooltip(
  (row: ItemReceipt) => row.item,
  [
    { label: (row) => row.warehouse, value: (row) => row.units, unit: 'units' },
    {
      label: 'Item share',
      value: (row) => row.itemShare,
      numberFormat: chartPercentFormat,
    },
  ],
)

function ReceiptSources(props: { rows: readonly Receipt[] }) {
  return (
    <div>
      <strong>Receipt records</strong>
      <ul>
        <For each={props.rows}>
          {(row) => (
            <li>
              {row.id} · {row.item} · {formatChartNumber(row.units)} units
            </li>
          )}
        </For>
      </ul>
    </div>
  )
}

const columns = defineChart({
  marks: [
    valueLabels(
      barY(warehouseReceipts, {
        x: 'site',
        y: 'units',
        z: 'warehouse',
        key: 'id',
      }),
    ),
  ],
  scales: { x: siteBand, y: unitsAxis },
  color,
  tooltip: receiptPopup,
})
const horizontal = defineChart({
  marks: [
    valueLabels(
      barX(sortedReceipts, {
        x: 'units',
        y: 'site',
        z: 'warehouse',
        key: 'id',
      }),
    ),
  ],
  scales: {
    x: unitsAxis,
    y: { scale: scaleBand().domain(sortedReceipts.map((row) => row.site)) },
  },
  color,
  tooltip: receiptPopup,
})
const grouped = defineChart({
  marks: [
    barY(weeklyReceipts, {
      x: 'week',
      y: 'units',
      z: 'warehouse',
      key: 'id',
      layout: group(),
    }),
  ],
  scales: { x: { scale: scaleBand().domain(weeks) }, y: unitsAxis },
  color,
  focus: 'group-x',
  tooltip: recordTooltip(
    (row: WeeklyReceipt) => row.week,
    [
      {
        label: (row) => row.warehouse,
        value: (row) => row.units,
        unit: 'units',
      },
    ],
  ),
})
const stacked = defineChart({
  marks: [
    valueLabels(
      barY(itemReceipts, {
        x: 'item',
        y: 'units',
        z: 'warehouse',
        key: 'id',
        layout: stack({ order: warehouses }),
      }),
      { placement: 'inside' },
    ),
  ],
  scales: { x: { scale: scaleBand().domain(items) }, y: unitsAxis },
  color,
  tooltip: itemPopup,
})
const normalized = defineChart({
  marks: [
    valueLabels(
      barY(itemReceipts, {
        x: 'item',
        y: 'itemShare',
        z: 'warehouse',
        key: 'id',
        layout: stack({ order: warehouses }),
      }),
      { placement: 'inside', numberFormat: chartPercentFormat },
    ),
  ],
  scales: { x: { scale: scaleBand().domain(items) }, y: fractionAxis },
  color,
  tooltip: itemPopup,
})
const overlapped = defineChart({
  marks: [
    overlapBarY(warehouseReceipts, {
      category: 'site',
      actual: 'units',
      target: 'planned',
      z: 'warehouse',
      key: 'id',
    }),
  ],
  scales: { x: siteBand, y: unitsAxis },
  color,
  tooltip: comparisonPopup,
})
const bullets = defineChart({
  marks: [
    bulletX(warehouseReceipts, {
      category: 'site',
      actual: 'units',
      target: 'planned',
      ranges: ['lowRange', 'middleRange', 'highRange'],
      z: 'warehouse',
      key: 'id',
    }),
  ],
  scales: { x: unitsAxis, y: siteBand },
  color,
  tooltip: comparisonPopup,
})
const lollipop = defineChart({
  marks: [
    decorative(
      link(warehouseReceipts, {
        x1: () => 0,
        x2: 'units',
        y1: 'site',
        y2: 'site',
        z: 'warehouse',
        key: 'id',
      }),
    ),
    valueLabels(
      dot(warehouseReceipts, {
        x: 'units',
        y: 'site',
        z: 'warehouse',
        key: 'id',
      }),
      { axis: 'x', placement: 'end' },
    ),
  ],
  scales: { x: unitsAxis, y: siteBand },
  color,
  tooltip: receiptPopup,
})
const dumbbell = defineChart({
  marks: [
    decorative(
      link(warehouseReceipts, {
        x1: 'previous',
        x2: 'units',
        y1: 'site',
        y2: 'site',
        z: 'warehouse',
        key: 'id',
      }),
    ),
    symbolDots(
      dot(warehouseReceipts, {
        id: 'september',
        x: 'previous',
        y: 'site',
        z: 'warehouse',
        key: 'id',
      }),
      () => 'square',
    ),
    dot(warehouseReceipts, {
      id: 'october',
      x: 'units',
      y: 'site',
      z: 'warehouse',
      key: 'id',
    }),
  ],
  scales: { x: unitsAxis, y: siteBand },
  color,
  tooltip: monthPopup,
})
const slope = defineChart({
  marks: [
    seriesLabels(
      lineY(receiptComparison, {
        x: 'period',
        y: 'count',
        z: 'warehouse',
        key: (row) => `${row.id}-${row.period}`,
        points: true,
      }),
      { format: (point) => point.datum.site },
    ),
  ],
  scales: {
    x: { scale: scalePoint().domain(['September', 'October']).padding(0.4) },
    y: unitsAxis,
  },
  color,
  tooltip: monthPopup,
})
const diverging = defineChart({
  marks: [
    valueLabels(
      barX(warehouseReceipts, {
        x: 'variance',
        y: 'site',
        z: 'warehouse',
        key: 'id',
      }),
      { axis: 'x' },
    ),
  ],
  scales: { x: unitsAxis, y: siteBand },
  color,
  tooltip: comparisonPopup,
})

const waterfallRows = waterfall(stockMovements, {
  value: 'change',
  total: true,
}).map((row) => ({
  ...row,
  id: row.kind === 'total' ? 'change' : row.id,
  label: row.kind === 'total' ? 'Net change' : row.label,
}))
const movements = ['increase', 'decrease', 'total'] as const
const waterfallDef = defineChart({
  marks: [
    valueLabels(
      waterfallConnectors(
        barY(waterfallRows, {
          x: 'label',
          y: 'delta',
          y1: 'start',
          y2: 'end',
          z: 'kind',
          key: 'id',
        }),
      ),
      {
        value: (point) => point.datum.delta,
        which: (point) => point.datum.kind === 'total',
        placement: 'end',
      },
    ),
  ],
  scales: { x: { scale: scaleBand }, y: unitsAxis },
  color: {
    domain: movements,
    range: [chartColors.series(1), chartColors.series(2), chartColors.axis],
  },
  tooltip: recordTooltip(
    (row: (typeof waterfallRows)[number]) => row.label,
    [
      { label: 'Change', value: (row) => row.delta, unit: 'units' },
      { label: 'Running change', value: (row) => row.end, unit: 'units' },
    ],
  ),
})
const paretoDomain = [...warehouseColorDomain, 'Cumulative share']
const pareto = defineChart({
  marks: [
    barY(paretoReceipts, { x: 'site', y: 'units', z: 'warehouse', key: 'id' }),
    lineY(paretoReceipts, {
      id: 'cumulative',
      x: 'site',
      y: 'cumulativeShare',
      yScale: 'share',
      z: () => 'Cumulative share',
      key: 'id',
      points: true,
    }),
  ],
  scales: {
    x: { scale: scaleBand().domain(paretoReceipts.map((row) => row.site)) },
    y: {
      scale: scaleLinear().domain([0, receiptTotal]),
      axis: { label: 'Units' },
    },
    share: { ...fractionAxis, channel: 'y', side: 'right', grid: false },
  },
  color: { domain: paretoDomain },
  tooltip: recordTooltip(
    (row: ParetoReceipt) => row.warehouse,
    [
      { label: 'Receipts', value: (row) => row.units, unit: 'units' },
      {
        label: 'Cumulative share',
        value: (row) => row.cumulativeShare,
        numberFormat: chartPercentFormat,
      },
    ],
  ),
})
const mosaic = mosaicY(itemReceipts, {
  x: 'item',
  y: 'warehouse',
  value: 'units',
  xOrder: items,
  yOrder: warehouses,
})
const itemCenters = items.map((item) =>
  mosaic.find((row) => row.item === item)!,
)
const mosaicDef = defineChart({
  marks: [
    valueLabels(
      rect(mosaic, {
        x1: 'x1',
        x2: 'x2',
        y1: 'y1',
        y2: 'y2',
        color: 'warehouse',
        key: 'id',
      }),
      { value: (point) => point.datum.units, placement: 'inside' },
    ),
  ],
  scales: {
    x: {
      scale: scaleLinear().domain([0, 1]),
      grid: false,
      axis: {
        ticks: {
          values: itemCenters.map((row) => row.x),
          format: (x) => itemCenters.find((row) => row.x === x)?.item ?? '',
        },
      },
    },
    y: { ...fractionAxis, grid: false },
  },
  color,
  tooltip: recordTooltip(
    (row: (typeof mosaic)[number]) => row.item,
    [
      {
        label: (row) => row.warehouse,
        value: (row) => row.units,
        unit: 'units',
      },
      {
        label: 'Item share',
        value: (row) => row.itemShare,
        numberFormat: chartPercentFormat,
      },
    ],
  ),
})
const outcomes = ['Met plan', 'Below plan']
const outcomeColors = [chartColors.diverging[4]!, chartColors.diverging[0]!]
const winLossDef = defineChart({
  marks: [barY(winLoss, { x: 'day', y: 'result', z: 'outcome', key: 'id' })],
  scales: {
    x: { scale: scaleBand, axis: { label: 'Reporting day' } },
    y: {
      scale: scaleLinear().domain([-1, 1]),
      axis: {
        ticks: {
          values: [-1, 0, 1],
          format: (value) => (value > 0 ? 'Met' : value < 0 ? 'Below' : ''),
        },
      },
    },
  },
  color: { domain: outcomes, range: outcomeColors },
  tooltip: recordTooltip(
    (row: (typeof winLoss)[number]) => row.date,
    [
      { label: 'Picks', value: (row) => row.picks, unit: 'units' },
      { label: 'Plan', value: (row) => row.plan, unit: 'units' },
      { label: 'Difference', value: (row) => row.variance, unit: 'units' },
    ],
  ),
})
const errorBars = defineChart({
  marks: [
    valueLabels(
      barY(pickRanges, { x: 'site', y: 'mean', z: 'warehouse', key: 'id' }),
      { placement: 'inside' },
    ),
    decorative(
      intervalY(pickRanges, { x: 'site', low: 'low', high: 'high', key: 'id' }),
    ),
  ],
  scales: { x: siteBand, y: unitsAxis },
  color,
  tooltip: recordTooltip(
    (row: (typeof pickRanges)[number]) => row.warehouse,
    [
      { label: 'Daily mean', value: (row) => row.mean, unit: 'picks' },
      { label: 'Minimum', value: (row) => row.low, unit: 'picks' },
      { label: 'Maximum', value: (row) => row.high, unit: 'picks' },
    ],
  ),
})
const horizontalStacked = defineChart({
  marks: [
    valueLabels(
      barX(itemReceipts, {
        y: 'item',
        x: 'units',
        z: 'warehouse',
        key: 'id',
        layout: stack({ order: warehouses }),
      }),
      { axis: 'x', placement: 'inside' },
    ),
  ],
  scales: { x: unitsAxis, y: { scale: scaleBand().domain(items) } },
  color,
  tooltip: itemPopup,
})

export function BarCharts() {
  return (
    <ChartExamples>
      <ChartExample
        title="Receipts by warehouse"
        description="Column chart comparing October receipts across warehouses."
        rows={warehouseReceipts}
        columns={receiptColumns}
      >
        <Chart
          definition={columns}
          ariaLabel="October receipts by warehouse in units"
          height={280}
          renderTooltipDetails={(context) => (
            <ReceiptSources rows={context.primaryPoint?.datum.source ?? []} />
          )}
        />
      </ChartExample>
      <ChartExample
        title="Largest receiving warehouses"
        description="Sorted horizontal bars show where the most units arrive."
        rows={sortedReceipts}
        columns={receiptColumns}
      >
        <Chart
          definition={horizontal}
          ariaLabel="Warehouse receipts in descending order"
          height={280}
        />
      </ChartExample>
      <ChartExample
        title="Weekly receipts by warehouse"
        description="Grouped columns compare the warehouses in each week."
        wide
        rows={weeklyReceipts}
        columns={weeklyColumns}
        legend={warehouseLegend()}
      >
        <Chart
          definition={grouped}
          ariaLabel="Weekly units received by warehouse"
          height={320}
          renderTooltipDetails={(context) => (
            <ReceiptSources rows={context.primaryPoint?.datum.source ?? []} />
          )}
        />
      </ChartExample>
      <ChartExample
        title="Receipts by item and warehouse"
        description="Stacked columns show each item total and its warehouse contributions."
        rows={itemReceipts}
        columns={itemColumns}
        legend={warehouseLegend()}
      >
        <Chart
          definition={stacked}
          ariaLabel="Units received by item and warehouse"
          height={280}
        />
      </ChartExample>
      <ChartExample
        title="Warehouse share of each item"
        description="100% stacked columns compare the receiving mix across items."
        rows={itemReceipts}
        columns={itemColumns}
        legend={warehouseLegend()}
      >
        <Chart
          definition={normalized}
          ariaLabel="Percentage of item receipts by warehouse"
          height={280}
        />
      </ChartExample>
      <ChartExample
        title="Receipts against plan"
        description="Overlapped columns compare actual receipts with planned units."
        rows={warehouseReceipts}
        columns={comparisonColumns}
        legend={
          <ChartLegend
            label="Actual by warehouse and plan"
            items={[
              { id: 'actual', label: 'Actual', color: chartColors.label },
              { id: 'plan', label: 'Plan', color: chartColors.grid },
            ]}
          />
        }
      >
        <Chart
          definition={overlapped}
          ariaLabel="Actual receipts over planned receipts by warehouse"
          height={280}
        />
      </ChartExample>
      <ChartExample
        title="Receipt target attainment"
        description="Bullet bars compare actual units, targets and performance ranges."
        rows={warehouseReceipts}
        columns={[
          ...comparisonColumns,
          { label: '80% of plan', value: (row) => row.lowRange },
          { label: '95% of plan', value: (row) => row.middleRange },
          { label: 'Upper range', value: (row) => row.highRange },
        ]}
        legend={
          <ChartLegend
            label="Warehouse, qualitative ranges and target"
            items={[
              ...['Below 80%', '80–95%', '95% and above'].map(
                (label, index) => ({
                  id: label,
                  label,
                  color: chartColors.comparisonRanges[index]!,
                }),
              ),
              {
                id: 'target',
                label: 'Target',
                color: chartColors.label,
                shape: 'line',
              },
            ]}
          />
        }
      >
        <Chart
          definition={bullets}
          ariaLabel="Bullet comparison of warehouse receipts with planned units"
          height={280}
        />
      </ChartExample>
      <ChartExample
        title="Volume received by location"
        description="Lollipop chart compares the receipt totals on a common baseline."
        rows={warehouseReceipts}
        columns={receiptColumns}
      >
        <Chart
          definition={lollipop}
          ariaLabel="Receipts by warehouse on a common zero baseline"
          height={280}
        />
      </ChartExample>
      <ChartExample
        title="Change in monthly receipts"
        description="Dumbbell chart connects September squares to October dots."
        rows={warehouseReceipts}
        columns={monthColumns}
        legend={
          <ChartLegend
            label="Receipt month"
            items={[
              {
                id: 'september',
                label: 'September',
                color: chartColors.label,
                shape: 'square',
              },
              {
                id: 'october',
                label: 'October',
                color: chartColors.label,
                shape: 'dot',
              },
            ]}
          />
        }
      >
        <Chart
          definition={dumbbell}
          ariaLabel="September and October receipts by warehouse"
          height={280}
        />
      </ChartExample>
      <ChartExample
        title="Month-to-month receipt trends"
        description="Slope chart shows which warehouses gained or lost receiving volume."
        rows={warehouseReceipts}
        columns={monthColumns}
      >
        <Chart
          definition={slope}
          ariaLabel="Change in receipts from September to October by warehouse"
          height={280}
        />
      </ChartExample>
      <ChartExample
        title="Receipt variance by warehouse"
        description="Diverging bars show actual units above or below plan."
        rows={warehouseReceipts}
        columns={comparisonColumns}
      >
        <Chart
          definition={diverging}
          ariaLabel="Positive and negative receipt variance in units"
          height={280}
        />
      </ChartExample>
      <ChartExample
        title="Net inventory change"
        description="Waterfall chart connects receipts and dispatches to the net change in stock."
        wide
        rows={waterfallRows}
        columns={[
          { label: 'Movement', value: (row) => row.label },
          { label: 'Change (units)', value: (row) => row.delta, align: 'end' },
          { label: 'Running change', value: (row) => row.end, align: 'end' },
        ]}
        legend={
          <ChartLegend
            label="Inventory movement"
            items={seriesLegendItems(movements).map((item, index) => ({
              ...item,
              label: ['Receipts', 'Dispatches', 'Total'][index]!,
              color: index === 2 ? chartColors.axis : item.color,
            }))}
          />
        }
      >
        <Chart
          definition={waterfallDef}
          ariaLabel="October inventory stock changes from receipts and dispatches"
          height={320}
        />
      </ChartExample>
      <ChartExample
        title="Concentration of receiving volume"
        description="Pareto chart shows the cumulative share of all received units."
        rows={paretoReceipts}
        columns={[
          ...receiptColumns,
          {
            label: 'Cumulative share',
            value: (row) => formatChartPercent(row.cumulativeShare),
            align: 'end',
          },
        ]}
        legend={
          <ChartLegend
            label="Warehouse and cumulative share"
            items={[
              { id: 'receipts', label: 'Receipts', color: chartColors.label },
              {
                id: 'Cumulative share',
                label: 'Cumulative share',
                color: chartColors.series(5),
                shape: 'line',
              },
            ]}
          />
        }
      >
        <Chart
          definition={pareto}
          ariaLabel="Receipt counts and cumulative percent of the same total"
          height={280}
        />
      </ChartExample>
      <ChartExample
        title="Receiving mix by item volume"
        description="Marimekko chart uses item totals as widths and warehouse shares as heights."
        wide
        rows={itemReceipts}
        columns={itemColumns}
        legend={warehouseLegend()}
      >
        <Chart
          definition={mosaicDef}
          ariaLabel="Proportional item volumes subdivided by warehouse receipts"
          height={320}
        />
      </ChartExample>
      <ChartExample
        title="Daily picking target results"
        description="Win/loss bars show which days met the planned picking volume."
        rows={winLoss}
        columns={[
          { label: 'Day', value: (row) => row.day },
          { label: 'Picks', value: (row) => row.picks },
          { label: 'Plan', value: (row) => row.plan },
          { label: 'Result', value: (row) => row.outcome },
        ]}
        legend={
          <ChartLegend
            label="Picking results"
            items={outcomes.map((id, index) => ({
              id,
              label: id,
              color: outcomeColors[index]!,
            }))}
          />
        }
      >
        <Chart
          definition={winLossDef}
          ariaLabel="Daily picks met or missed plan during the first two weeks"
          height={280}
        />
      </ChartExample>
      <ChartExample
        title="Daily picking volume and range"
        description="Error bars compare mean daily picks with their observed minimum and maximum."
        rows={pickRanges}
        columns={[
          { label: 'Warehouse', value: (row) => row.warehouse },
          {
            label: 'Mean',
            value: (row) => formatChartNumber(row.mean),
            align: 'end',
          },
          { label: 'Minimum', value: (row) => row.low, align: 'end' },
          { label: 'Maximum', value: (row) => row.high, align: 'end' },
        ]}
        legend={
          <ChartLegend
            label="Warehouse means and observed ranges"
            items={[
              { id: 'mean', label: 'Mean picks', color: chartColors.label },
              {
                id: 'range',
                label: 'Observed range',
                color: chartColors.reference,
                shape: 'line',
              },
            ]}
          />
        }
      >
        <Chart
          definition={errorBars}
          ariaLabel="Mean daily picks and observed range by warehouse"
          height={280}
        />
      </ChartExample>
      <ChartExample
        title="Item receipts across warehouses"
        description="Labeled horizontal stacks show each warehouse's contribution to item receipts."
        rows={itemReceipts}
        columns={itemColumns}
        legend={warehouseLegend()}
      >
        <Chart
          definition={horizontalStacked}
          ariaLabel="Horizontal stacked bars of received units by item and warehouse"
          height={280}
        />
      </ChartExample>
    </ChartExamples>
  )
}
