import { For } from '@solidjs/web'
import {
  Chart,
  ChartLegend,
  barX,
  centerLabel,
  chartShape,
  defineChart,
  formatChartNumber,
  formatChartPercent,
  chartPercentFormat,
  pie,
  polar,
  radialArc,
  recordTooltip,
  scaleBand,
  scaleLinear,
  seriesLegendItems,
  stack,
  taperedRows,
  valueLabels,
  waffleY,
} from '@wfe/components/chart'
import {
  sunburst,
  treemap,
  type SunburstNode,
  type TreemapNode,
} from '@wfe/components/chart/hierarchy'
import {
  ChartExample,
  ChartExamples,
  type ChartExampleColumn,
} from './ChartExample'
import {
  warehouses,
  warehouseColorDomain,
  warehouseReceipts,
  itemReceipts,
  receiptTotal,
  orderStages,
  stockClasses,
  type WarehouseReceipt,
  type ItemReceipt,
  type OrderStage,
  type StockClass,
  type Receipt,
} from './operations-data'

const noAxes = { x: null, y: null }
const color = { domain: warehouseColorDomain }
const receiptColumns: ChartExampleColumn<WarehouseReceipt>[] = [
  { label: 'Warehouse', value: (row) => row.warehouse },
  { label: 'Receipts (units)', value: (row) => row.units, align: 'end' },
  {
    label: 'Share',
    value: (row) => formatChartPercent(row.share),
    align: 'end',
  },
]
const hierarchyColumns: ChartExampleColumn<ItemReceipt>[] = [
  { label: 'Warehouse', value: (row) => row.warehouse },
  { label: 'Item', value: (row) => row.item },
  { label: 'Receipts (units)', value: (row) => row.units, align: 'end' },
  {
    label: 'Share of all receipts',
    value: (row) => formatChartPercent(row.share),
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
const legend = () => (
  <ChartLegend
    label="Warehouses"
    items={seriesLegendItems(warehouseColorDomain)}
  />
)
const slices = pie(warehouseReceipts, { value: 'units' })
const slicePopup = recordTooltip(
  (row: (typeof slices)[number]) => row.warehouse,
  [
    { label: 'Receipts', value: (row) => row.value, unit: 'units' },
    {
      label: 'Share',
      value: (row) => row.fraction,
      numberFormat: chartPercentFormat,
    },
  ],
)
function ReceiptDetails(props: { rows: readonly Receipt[] }) {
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

const pieDef = defineChart({
  marks: [
    valueLabels(
      polar({
        scales: { angle: null, radius: null },
        marks: [radialArc(slices, { key: 'id', z: 'warehouse' })],
      }),
      {
        value: (point) => point.datum.fraction,
        numberFormat: chartPercentFormat,
        placement: 'inside',
      },
    ),
  ],
  scales: noAxes,
  guides: false,
  color,
  tooltip: slicePopup,
})
const donutDef = defineChart({
  marks: [
    centerLabel(
      valueLabels(
        polar({
          scales: { angle: null, radius: null },
          marks: [
            radialArc(slices, {
              key: 'id',
              z: 'warehouse',
              innerRadius: ({ radius }) => radius * chartShape.donutHoleRatio,
            }),
          ],
        }),
        {
          value: (point) => point.datum.fraction,
          numberFormat: chartPercentFormat,
          placement: 'inside',
        },
      ),
      receiptTotal,
      { unit: 'units' },
    ),
  ],
  scales: noAxes,
  guides: false,
  color,
  tooltip: slicePopup,
})
const hierarchyPath = (row: ItemReceipt) => `${row.warehouse}/${row.item}`
const treeDef = defineChart({
  marks: [
    valueLabels(
      treemap(itemReceipts, {
        path: hierarchyPath,
        value: 'units',
        color: (node) => node.data?.warehouse ?? null,
      }),
      { value: (point) => point.datum.name, placement: 'inside' },
    ),
  ],
  scales: noAxes,
  guides: false,
  color,
  tooltip: recordTooltip(
    (node: TreemapNode<ItemReceipt>) =>
      `${node.data?.warehouse ?? ''} · ${node.name}`,
    [
      { label: 'Receipts', value: (node) => node.value, unit: 'units' },
      {
        label: 'Share',
        value: (node) => node.data?.share,
        numberFormat: chartPercentFormat,
      },
    ],
  ),
})
const hierarchyWarehouse = (node: SunburstNode<ItemReceipt>) =>
  node.data?.warehouse ?? node.name
const sunburstDef = defineChart({
  marks: [
    valueLabels(
      polar({
        scales: { angle: null, radius: null },
        marks: [
          sunburst(itemReceipts, {
            path: hierarchyPath,
            value: 'units',
            z: hierarchyWarehouse,
            color: hierarchyWarehouse,
          }),
        ],
      }),
      {
        value: (point) =>
          point.datum.data?.item ??
          warehouseReceipts.find((row) => row.warehouse === point.datum.name)
            ?.site ??
          point.datum.name,
        placement: 'inside',
      },
    ),
  ],
  scales: noAxes,
  guides: false,
  color,
  tooltip: recordTooltip(
    (node: SunburstNode<ItemReceipt>) => node.name,
    [
      { label: 'Warehouse', value: hierarchyWarehouse },
      { label: 'Receipts', value: (node) => node.value, unit: 'units' },
      {
        label: 'Share',
        value: (node) =>
          node.data?.share ??
          warehouseReceipts.find((row) => row.warehouse === node.name)?.share,
        numberFormat: chartPercentFormat,
      },
    ],
  ),
})
const waffleDef = defineChart({
  marks: [
    waffleY(warehouseReceipts, {
      y: 'units',
      z: 'warehouse',
      key: 'id',
      unit: receiptTotal / 100,
      columns: 10,
    }),
  ],
  scales: noAxes,
  guides: false,
  color,
  tooltip: receiptPopup,
})
const stageDomain = orderStages.map((row) => row.stage)
const funnel = defineChart({
  marks: [
    taperedRows(orderStages, {
      label: 'stage',
      value: 'value',
      color: 'stage',
      key: 'id',
      labels: true,
    }),
  ],
  scales: noAxes,
  guides: false,
  color: { domain: stageDomain },
  tooltip: recordTooltip(
    (row: OrderStage) => row.stage,
    [
      { label: 'Orders', value: (row) => row.value, unit: 'orders' },
      {
        label: 'Share of previous step',
        value: (row) => row.stepShare,
        numberFormat: chartPercentFormat,
      },
    ],
  ),
})
const stockDomain = stockClasses.map((row) => row.band)
const pyramid = defineChart({
  marks: [
    taperedRows(stockClasses, {
      label: 'band',
      value: 'value',
      color: 'band',
      key: 'id',
      direction: 'pyramid',
      labels: { shortLabel: 'className' },
    }),
  ],
  scales: noAxes,
  guides: false,
  color: { domain: stockDomain },
  tooltip: recordTooltip(
    (row: StockClass) => row.band,
    [
      { label: 'Stock items', value: (row) => row.value, unit: 'items' },
      {
        label: 'Share',
        value: (row) => row.share,
        numberFormat: chartPercentFormat,
      },
    ],
  ),
})
const compositionBar = defineChart({
  marks: [
    valueLabels(
      barX(warehouseReceipts, {
        x: 'share',
        y: () => 'All receipts',
        z: 'warehouse',
        key: 'id',
        layout: stack({ order: warehouses }),
      }),
      { axis: 'x', placement: 'inside', numberFormat: chartPercentFormat },
    ),
  ],
  scales: {
    x: {
      scale: scaleLinear().domain([0, 1]),
      axis: { ticks: { format: formatChartPercent } },
      grid: false,
    },
    y: { scale: scaleBand, axis: false },
  },
  color,
  tooltip: receiptPopup,
})

export function PartCharts() {
  return (
    <ChartExamples>
      <ChartExample
        title="Share of October receipts"
        description="Pie chart shows how the receipt total is divided among warehouses."
        rows={warehouseReceipts}
        columns={receiptColumns}
        legend={legend()}
      >
        <Chart
          definition={pieDef}
          ariaLabel="Warehouse shares of all October receipt units"
          height={280}
          renderTooltipDetails={(context) => (
            <ReceiptDetails
              rows={
                context.primaryPoint?.datum.source.flatMap(
                  (row) => row.source,
                ) ?? []
              }
            />
          )}
        />
      </ChartExample>
      <ChartExample
        title="Total and warehouse receipt shares"
        description="Donut chart shows warehouse shares around the total number of units."
        rows={warehouseReceipts}
        columns={receiptColumns}
        legend={legend()}
      >
        <Chart
          definition={donutDef}
          ariaLabel="Total received units and their warehouse shares"
          height={280}
          renderTooltipDetails={(context) => (
            <ReceiptDetails
              rows={
                context.primaryPoint?.datum.source.flatMap(
                  (row) => row.source,
                ) ?? []
              }
            />
          )}
        />
      </ChartExample>
      <ChartExample
        title="Receipt volume by warehouse and item"
        description="Two-level treemap compares the volume of items arriving at each warehouse."
        rows={itemReceipts}
        columns={hierarchyColumns}
        legend={legend()}
      >
        <Chart
          definition={treeDef}
          ariaLabel="Treemap of warehouse receipts divided into item families"
          height={280}
          renderTooltipDetails={(context) => (
            <ReceiptDetails
              rows={context.primaryPoint?.datum.data?.source ?? []}
            />
          )}
        />
      </ChartExample>
      <ChartExample
        title="Warehouse receipt hierarchy"
        description="Sunburst chart shows warehouse volumes in the inner ring and item volumes outside."
        rows={itemReceipts}
        columns={hierarchyColumns}
        legend={legend()}
      >
        <Chart
          definition={sunburstDef}
          ariaLabel="Two-level hierarchy of warehouse and item receipt volumes"
          height={280}
        />
      </ChartExample>
      <ChartExample
        title="Receipt shares in one hundred cells"
        description="Waffle chart shows how many of every hundred received units belong to each warehouse."
        rows={warehouseReceipts}
        columns={receiptColumns}
        legend={legend()}
      >
        <Chart
          definition={waffleDef}
          ariaLabel="One hundred cells representing the percentage of receipts at each warehouse"
          height={280}
        />
      </ChartExample>
      <ChartExample
        title="Orders through fulfilment"
        description="Funnel shows order counts and the percentage retained at each step."
        rows={orderStages}
        columns={[
          { label: 'Step', value: (row) => row.stage },
          { label: 'Orders', value: (row) => row.value, align: 'end' },
          {
            label: 'Share of previous step',
            value: (row) => formatChartPercent(row.stepShare),
            align: 'end',
          },
        ]}
      >
        <Chart
          definition={funnel}
          ariaLabel="Orders progressing from receipt through release, pick and shipment"
          height={280}
        />
      </ChartExample>
      <ChartExample
        title="Stock items by ABC class"
        description="Pyramid chart shows the shares of stock items in the three priority classes."
        rows={stockClasses}
        columns={[
          { label: 'Priority class', value: (row) => row.band },
          { label: 'Items', value: (row) => row.value, align: 'end' },
          {
            label: 'Share',
            value: (row) => formatChartPercent(row.share),
            align: 'end',
          },
        ]}
      >
        <Chart
          definition={pyramid}
          ariaLabel="Shares of inventory items in ABC priority classes"
          height={280}
        />
      </ChartExample>
      <ChartExample
        wide
        title="Warehouse receipt composition"
        description="One 100% bar compares warehouse shares on a common scale."
        rows={warehouseReceipts}
        columns={receiptColumns}
        legend={legend()}
      >
        <Chart
          definition={compositionBar}
          ariaLabel="One horizontal bar showing the warehouse shares of October receipts"
          height={chartShape.compactBarHeight}
        />
      </ChartExample>
    </ChartExamples>
  )
}
