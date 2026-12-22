import { For } from '@solidjs/web'
import { Chart, defineChart, recordTooltip } from '@wfe/components/chart'
import {
  sankeyFlow,
  type SankeyLink,
  type SankeyNode,
} from '@wfe/components/chart/flow'
import { ChartExample, ChartExamples } from './ChartExample'
import {
  materialLinks,
  flowNodes,
  traceLinks,
  traceNodes,
  sensorWarehouses as warehouses,
  type FlowLink,
} from './operations-data'

type Node = { id: string; label: string }
type FlowDatum = SankeyNode<Node, FlowLink> | SankeyLink<Node, FlowLink>
const columns = [
  { label: 'Record', value: (row: FlowLink) => row.id },
  { label: 'From', value: (row: FlowLink) => row.source },
  { label: 'To', value: (row: FlowLink) => row.target },
  { label: 'Units', value: (row: FlowLink) => row.quantity },
]
const flowTooltip = recordTooltip(
  (row: FlowDatum) =>
    row.kind === 'node' ? row.data.label : `${row.source} → ${row.target}`,
  [
    { label: 'Units', value: (row) => row.value },
    {
      label: 'Incoming units',
      value: (row) =>
        row.kind === 'node'
          ? row.incomingLinks.reduce((total, link) => total + link.value, 0)
          : undefined,
    },
    {
      label: 'Outgoing units',
      value: (row) =>
        row.kind === 'node'
          ? row.outgoingLinks.reduce((total, link) => total + link.value, 0)
          : undefined,
    },
    {
      label: 'Record',
      value: (row) => (row.kind === 'link' ? row.data.id : undefined),
    },
  ],
)
const flowMark = (nodes: readonly Node[], links: readonly FlowLink[]) =>
  sankeyFlow(nodes, links, {
    nodeKey: (row) => row.id,
    label: (row) => row.label,
    source: (row) => row.source,
    target: (row) => row.target,
    value: (row) => row.quantity,
  })
const material = defineChart({
  marks: [flowMark(flowNodes, materialLinks)],
  scales: { x: null, y: null },
  guides: false,
  color: { domain: [...warehouses, 'Forge', 'Alloy', 'OEM', 'Repair'] },
  tooltip: flowTooltip,
})
const trace = defineChart({
  marks: [flowMark(traceNodes, traceLinks)],
  scales: { x: null, y: null },
  guides: false,
  color: { domain: traceNodes.map((row) => row.id) },
  tooltip: flowTooltip,
})
function FlowDetails(props: { datum?: FlowDatum }) {
  const records = () =>
    props.datum?.kind === 'node'
      ? [...props.datum.incomingLinks, ...props.datum.outgoingLinks].map(
          (link) => link.data,
        )
      : props.datum?.kind === 'link'
        ? [props.datum.data]
        : []
  return (
    <ul>
      <For each={records()}>
        {(row) => (
          <li>
            {row.id} · {row.source} → {row.target} · {row.quantity} units
          </li>
        )}
      </For>
    </ul>
  )
}
export function FlowCharts() {
  return (
    <ChartExamples>
      <ChartExample
        wide
        title="Material from suppliers to customers"
        description="Sankey diagram showing how 200 units pass through three warehouses."
        rows={materialLinks}
        columns={columns}
      >
        <Chart
          definition={material}
          ariaLabel="Material flow from suppliers to warehouses to customers"
          height={320}
          renderTooltipDetails={(context) => (
            <FlowDetails datum={context.primaryPoint?.datum} />
          )}
        />
      </ChartExample>
      <ChartExample
        wide
        title="Inventory lot split and merge"
        description="Sankey diagram tracing 100 units through two heat treatments into one dispatch lot."
        rows={traceLinks}
        columns={columns}
      >
        <Chart
          definition={trace}
          ariaLabel="Inventory lot trace from split to merge and dispatch"
          height={320}
          renderTooltipDetails={(context) => (
            <FlowDetails datum={context.primaryPoint?.datum} />
          )}
        />
      </ChartExample>
    </ChartExamples>
  )
}
