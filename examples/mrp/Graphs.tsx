import { createMemo, createSignal, For, Show } from 'solid-js'
import {
  Diagram,
  type DiagramSelection,
  type DiagramEdge,
  type DiagramNode,
  type DiagramNodeContext,
} from '@wfe/components/diagram'
import { FormGrid, FormSection } from '@wfe/components/form-layout'
import { SelectField } from '@wfe/components/select'
import {
  createTraceToolbar,
  type TraceDirection,
} from '../shared/workspace/TraceToolbar'
import { HelpLink, type HelpTarget } from '../shared/workspace/Help'
import { DetailLabel } from '../shared/workspace/DetailList'
import {
  Detail,
  PlanningPane,
  PlanningTable,
} from '../shared/planning/Presentation'
import { display, reference, type ColumnValue } from '../shared/planning/fields'
import {
  billComponents,
  componentRow,
  revisionRow,
} from '../shared/planning/catalogRows'
import { quantityText } from '../shared/planning/format'
import {
  groupBy,
  bomItem,
  catalog,
  itemTarget,
  items,
  revisionTarget,
  unit,
} from '../shared/planning/references'
import type { BomRevision } from '../shared/planning/types'
import type { DocumentRef, Plan } from './plan'
import { trace, type Card } from './trace'
import { pegRow } from './rows'

type Graph = {
  nodes: { id: string; label: string; data: Card }[]
  edges: DiagramEdge<ColumnValue[][]>[]
}
function GraphView(props: {
  graph: Graph
  traced?: string
  label: string
  detailsHelp: HelpTarget
}) {
  const [selection, setSelection] = createSignal<DiagramSelection | null>(null)
  const selected = createMemo(() => {
    const key = selection()
    if (!key) return undefined
    if (key.kind === 'edge')
      return props.graph.edges.find((e) => e.id === key.id)?.data
    const node = props.graph.nodes.find((n) => n.id === key.id)
    return node
      ? [[reference('Record', node.data.to), ...node.data.fields]]
      : undefined
  })
  return (
    <div
      class="table-scroll inventory-trace-scroll"
      role="region"
      aria-label={props.label}
      tabindex={0}
    >
      <FormGrid class="inventory-trace-graph" spacing="sections">
        <Diagram
          label={props.label}
          controlsPosition="after"
          layout="auto"
          nodes={props.graph.nodes}
          edges={props.graph.edges}
          fitKey={props.graph}
          nodeKind={() => 'inventory'}
          nodeCaption={(node: DiagramNode<Card>) =>
            node.id === props.traced ? 'Traced record' : undefined
          }
          nodeStatus={(node: DiagramNode<Card>) =>
            node.id === props.traced ? 'active' : undefined
          }
          selection={selection()}
          onSelectionChange={setSelection}
          renderNodeSummary={(context: DiagramNodeContext<Card>) => (
            <span class="inventory-trace-leg">
              <For each={context.node.data.summary}>
                {(field) => (
                  <span>
                    <DetailLabel field={field.label} />
                    <span data-ui-text="value">{display(field)}</span>
                  </span>
                )}
              </For>
            </span>
          )}
          renderNodeTooltip={(context: DiagramNodeContext<Card>) => (
            <Detail fields={context.node.data.fields} />
          )}
          renderEdgeTooltip={(context: {
            edge: DiagramEdge<ColumnValue[][]>
          }) => (
            <div class="inventory-trace-detail">
              <For each={context.edge.data}>
                {(fields) => <Detail fields={fields} />}
              </For>
            </div>
          )}
        />
        <Show when={selected()}>
          {(fields) => (
            <FormSection
              framed
              label="Details"
              headerAction={<HelpLink title="Details" to={props.detailsHelp} />}
            >
              <div class="inventory-trace-detail" role="status">
                <For each={fields()}>
                  {(group) => <Detail fields={group} links />}
                </For>
              </div>
            </FormSection>
          )}
        </Show>
      </FormGrid>
    </div>
  )
}

export function Pegging(props: { plan: Plan; roots: DocumentRef[] }) {
  const [direction, setDirection] = createSignal<TraceDirection>('All')
  const [view, setView] = createSignal<'graph' | 'table'>('graph')
  const [line, setLine] = createSignal<string>()
  const root = () => props.roots.find((r) => r.id === line()) ?? props.roots[0]!
  const result = createMemo(() => trace(props.plan, root(), direction()))
  const graph = createMemo(() => ({
    nodes: result().nodes,
    edges: result().edges.map((edge) => ({
      ...edge,
      data: edge.data.map((link) => pegRow(link, 'both').fields),
    })),
  }))
  const Controls = createTraceToolbar({
    direction,
    onDirection: setDirection,
    view,
    onView: setView,
    views: [
      { value: 'graph', label: 'Graph' },
      { value: 'table', label: 'Table' },
    ],
  })
  function Toolbar() {
    return (
      <>
        <Controls />
        <Show when={props.roots.length > 1}>
          <SelectField
            label="Order line"
            value={root().id}
            choices={props.roots.map((r) => ({
              value: r.id,
              label: r.to.label,
            }))}
            onValueChange={(value) => setLine(value)}
          />
        </Show>
      </>
    )
  }
  return (
    <Show
      when={view() === 'graph'}
      fallback={
        <PlanningTable
          help="pegging#pegging-table"
          title="Pegging"
          schema={props.plan.links.map((l) => pegRow(l, 'both'))}
          rows={result().links.map((l) => pegRow(l, 'both'))}
          toolbar={<Toolbar />}
        />
      }
    >
      <PlanningPane
        help="pegging#pegging-graph"
        title="Pegging"
        toolbar={<Toolbar />}
      >
        <GraphView
          label="Pegging"
          graph={graph()}
          traced={root().id}
          detailsHelp="pegging#pegging-details"
        />
      </PlanningPane>
    </Show>
  )
}

const revisionsByItem = groupBy(
  catalog.bom_revision,
  (r) => r.site_location_id + '/' + bomItem(r.bom_id),
)
function structure(root: BomRevision) {
  const nodes = new Map<string, Graph['nodes'][number]>()
  const edges: Graph['edges'] = []
  function visit(itemId: string, revision?: BomRevision) {
    if (nodes.has(itemId)) return
    const item = items.get(itemId)!
    const title = item.number
    const summary = [reference('Name', item.name)]
    if (revision)
      summary.push(reference('Revision', revisionTarget(revision.id)))
    nodes.set(itemId, {
      id: itemId,
      label: title,
      data: {
        title,
        to: itemTarget(itemId),
        summary,
        fields: revision ? revisionRow(revision).fields : summary,
      },
    })
    if (!revision) return
    for (const line of billComponents(revision.id)) {
      if (!line.item_id) continue
      const child = revisionsByItem.get(
        root.site_location_id + '/' + line.item_id,
      )?.[0]
      visit(line.item_id, child)
      edges.push({
        id: line.id,
        label: line.quantity_per_unit
          ? quantityText(line.quantity_per_unit, unit(line.uom_id))
          : '',
        source: { node: itemId },
        target: { node: line.item_id },
        data: [componentRow(line).fields],
      })
    }
  }
  visit(bomItem(root.bom_id), root)
  return { nodes: [...nodes.values()], edges }
}
export function Structure(props: { revision: BomRevision }) {
  const graph = createMemo(() => structure(props.revision))
  return (
    <PlanningPane title="Structure" help="setup#structure">
      <GraphView
        label="Bill of materials structure"
        graph={graph()}
        detailsHelp="setup#structure-details"
      />
    </PlanningPane>
  )
}
