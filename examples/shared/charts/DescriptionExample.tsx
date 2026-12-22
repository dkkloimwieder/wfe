import { For, Show } from '@solidjs/web'
import { chartShape, formatChartPercent } from '@wfe/components/chart'
import {
  ChartView,
  type ChartDescription,
  type ChartViewBindings,
} from '@wfe/generator/chart'
import { ChartExample, ChartExamples } from './ChartExample'
import { warehouseReceipts, type WarehouseReceipt } from './operations-data'

const layered: ChartDescription<WarehouseReceipt> = {
  id: 'description-layers',
  kind: 'layers',
  ariaLabel: 'Actual and planned receipts by warehouse',
  key: 'id',
  x: { field: 'site', scale: 'band' },
  y: { label: 'Units' },
  height: 280,
  layers: [
    {
      id: 'actual',
      kind: 'bar',
      y: { field: 'units', label: 'Received (units)' },
    },
    {
      id: 'plan',
      kind: 'line',
      y: { field: 'planned', label: 'Planned (units)' },
    },
    {
      id: 'plan-points',
      kind: 'scatter',
      y: { field: 'planned', label: 'Planned (units)' },
    },
  ],
}
const composition: ChartDescription<WarehouseReceipt> = {
  id: 'description-pie',
  kind: 'pie',
  ariaLabel: 'Share of receipts by warehouse',
  key: 'id',
  value: { field: 'units', label: 'Receipts (units)' },
  innerRadius: chartShape.donutHoleRatio,
  height: 280,
}
const columns = [
  { label: 'Warehouse', value: (row: WarehouseReceipt) => row.warehouse },
  {
    label: 'Received (units)',
    value: (row: WarehouseReceipt) => row.units,
    align: 'end' as const,
  },
  {
    label: 'Planned (units)',
    value: (row: WarehouseReceipt) => row.planned,
    align: 'end' as const,
  },
]
const bindings: ChartViewBindings<WarehouseReceipt> = {
  rows: () => warehouseReceipts,
  renderTooltipDetails: (context) => (
    <Show when={context.primaryPoint?.datum}>
      {(row) => (
        <>
          <p>{row().warehouse} receipt lots</p>
          <ul>
            <For each={row().source}>
              {(receipt) => (
                <li>
                  {receipt.id} · {receipt.item} · {receipt.units} units
                </li>
              )}
            </For>
          </ul>
        </>
      )}
    </Show>
  ),
}

export function ChartDescriptions() {
  return (
    <ChartExamples>
      <ChartExample
        title="Receipts and plan by warehouse"
        description="Generated column and line chart comparing receipts with the plan."
        rows={warehouseReceipts}
        columns={columns}
      >
        <ChartView description={layered} bindings={bindings} />
      </ChartExample>
      <ChartExample
        title="Receipts by warehouse"
        description="Generated donut chart showing each warehouse's share of receipts."
        rows={warehouseReceipts}
        columns={[
          ...columns.slice(0, 2),
          {
            label: 'Share',
            value: (row) => formatChartPercent(row.share),
            align: 'end',
          },
        ]}
      >
        <ChartView description={composition} bindings={bindings} />
      </ChartExample>
    </ChartExamples>
  )
}
