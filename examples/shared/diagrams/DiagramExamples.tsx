import {
  createEffect,
  createMemo,
  createSignal,
  For,
  Show,
  untrack,
} from 'solid-js'
import { Button, Checkbox, Input, ToggleGroup } from '@wfe/components'
import { Diagram } from '@wfe/components/diagram'
import type {
  DiagramEdge,
  DiagramNode,
  DiagramSelection,
} from '@wfe/components/diagram'
import {
  largeWorkflow,
  largeWorkflowEdges,
  workflowScenarios,
  withWorkflowOutputs,
} from './workflow-data'
import type { WorkflowScenario } from './workflow-data'
import './diagrams.css'
import { WorkflowEditorExample } from './WorkflowEditorExample'

type RecordData = {
  description: string
  fields?: readonly EntityField[]
  status?: string
  caption?: string
}
type EntityField = {
  name: string
  type: string
  port?: 'left' | 'right'
}
const workflowStages: readonly DiagramNode<RecordData>[] = [
  {
    id: 'request',
    label: 'Request received',
    x: 0,
    y: 150,
    width: 200,
    height: 112,
    data: {
      description: 'Validate the submitted request.',
      status: 'Complete',
    },
  },
  {
    id: 'review',
    label: 'Review request',
    x: 320,
    y: 150,
    width: 200,
    height: 112,
    data: {
      description: 'Check eligibility and required evidence.',
      status: 'In progress',
    },
  },
  {
    id: 'approve',
    label: 'Approve request',
    x: 640,
    y: 30,
    width: 200,
    height: 112,
    data: { description: 'Record the approval decision.', status: 'Waiting' },
  },
  {
    id: 'revise',
    label: 'Request changes',
    x: 640,
    y: 300,
    width: 200,
    height: 112,
    data: {
      description: 'Ask the submitter for missing details.',
      status: 'Waiting',
    },
  },
  {
    id: 'complete',
    label: 'Complete request',
    x: 960,
    y: 30,
    width: 200,
    height: 112,
    data: {
      description: 'Publish the result and notify the submitter.',
      status: 'Waiting',
    },
  },
]
const workflowEdges: readonly DiagramEdge<string>[] = [
  {
    id: 'submitted',
    label: 'Submitted',
    source: { node: 'request' },
    target: { node: 'review' },
    data: 'A valid submission starts review.',
  },
  {
    id: 'accepted',
    label: 'Eligible',
    source: { node: 'review' },
    target: { node: 'approve' },
    data: 'The reviewer accepts the request.',
  },
  {
    id: 'changes',
    label: 'More evidence',
    source: { node: 'review' },
    target: { node: 'revise' },
    data: 'The reviewer requests supporting information.',
  },
  {
    id: 'approved',
    label: 'Approved',
    source: { node: 'approve' },
    target: { node: 'complete' },
    data: 'The approval permits completion.',
  },
]
const workflow = withWorkflowOutputs(workflowStages, workflowEdges)
const entity = (
  id: string,
  label: string,
  x: number,
  y: number,
  fields: readonly EntityField[],
): DiagramNode<RecordData> => ({
  id,
  label,
  x,
  y,
  width: 230,
  height: 32 + fields.length * 24 + 10,
  fitContent: true,
  ports: fields.flatMap((field, index) =>
    field.port
      ? [
          {
            id: `${field.name}-${field.port}`,
            label: field.name,
            side: field.port,
            offset: 48 + index * 24,
            direction:
              field.port === 'left' ? ('input' as const) : ('output' as const),
          },
        ]
      : [],
  ),
  data: { description: `${label} records in the order service.`, fields },
})
const erd = [
  entity('accounts', 'Accounts', 0, 40, [
    { name: 'id', type: 'PK · UUID', port: 'right' },
    { name: 'name', type: 'text' },
    { name: 'email', type: 'text' },
  ]),
  entity('orders', 'Orders', 400, 40, [
    { name: 'id', type: 'PK · UUID', port: 'right' },
    { name: 'account_id', type: 'FK · UUID', port: 'left' },
    { name: 'placed_at', type: 'timestamp' },
  ]),
  entity('items', 'Order items', 800, 40, [
    { name: 'id', type: 'PK · UUID' },
    { name: 'order_id', type: 'FK · UUID', port: 'left' },
    { name: 'product_id', type: 'FK · UUID', port: 'left' },
    { name: 'quantity', type: 'integer' },
  ]),
  entity('products', 'Products', 400, 330, [
    { name: 'id', type: 'PK · UUID', port: 'right' },
    { name: 'name', type: 'text' },
    { name: 'price', type: 'decimal' },
  ]),
]
const erdEdges: readonly DiagramEdge<string>[] = [
  {
    id: 'account-orders',
    label: '1 → many',
    type: 'step',
    source: { node: 'accounts', port: 'id-right' },
    target: { node: 'orders', port: 'account_id-left' },
    data: 'An account can place many orders. Each order belongs to one account.',
  },
  {
    id: 'order-items',
    label: '1 → many',
    type: 'step',
    source: { node: 'orders', port: 'id-right' },
    target: { node: 'items', port: 'order_id-left' },
    data: 'An order contains order items. Each item belongs to one order.',
  },
  {
    id: 'product-items',
    label: '1 → many',
    type: 'step',
    source: { node: 'products', port: 'id-right' },
    target: { node: 'items', port: 'product_id-left' },
    data: 'A product can occur in many order items.',
  },
]
export function WorkflowExample() {
  const [scenario, setScenario] = createSignal('edit')
  const additional = () =>
    workflowScenarios.find((example) => example.id === scenario())
  const inspection = () => (scenario() === 'large' ? 'large' : 'simple')
  return (
    <section class="diagram-example" data-diagram-example="workflow">
      <ToggleGroup
        aria-label="Workflow example"
        value={scenario()}
        allowEmpty={false}
        items={[
          { value: 'edit', label: 'Editable workflow' },
          { value: 'simple', label: 'Simple workflow' },
          { value: 'large', label: 'Large workflow' },
          ...workflowScenarios.map((example) => ({
            value: example.id,
            label: example.label,
          })),
        ]}
        onValueChange={(value) => {
          if (value !== undefined) setScenario(value)
        }}
      />
      <Show
        when={scenario() === 'edit'}
        fallback={
          <Show
            when={additional()}
            keyed
            fallback={
              <DiagramExample kind="workflow" scenario={inspection()} />
            }
          >
            {(example) => <DiagramExample kind="workflow" example={example} />}
          </Show>
        }
      >
        <WorkflowEditorExample />
      </Show>
    </section>
  )
}
export function ErdExample() {
  return <DiagramExample kind="erd" />
}
function DiagramExample(props: {
  kind: 'workflow' | 'erd'
  scenario?: 'simple' | 'large'
  example?: WorkflowScenario
}) {
  const scenario = () => props.scenario ?? 'simple'
  const autoLayout = createMemo(() => ({
    nodeGap: scenario() === 'large' ? 64 : 48,
  }))
  const templates = (): readonly DiagramNode<RecordData>[] =>
    props.example?.nodes ??
    (props.kind === 'workflow'
      ? scenario() === 'large'
        ? largeWorkflow
        : workflow
      : erd)
  const relationships = () =>
    props.example?.edges ??
    (props.kind === 'workflow'
      ? scenario() === 'large'
        ? largeWorkflowEdges
        : workflowEdges
      : erdEdges)
  const [selection, setSelection] = createSignal<DiagramSelection | null>(null)
  const startLayout = (): 'auto' | 'manual' =>
    props.example || scenario() === 'large' ? 'manual' : 'auto'
  const [layout, setLayout] = createSignal<'auto' | 'manual'>(
    untrack(startLayout),
  )
  const [positions, setPositions] = createSignal<
    Readonly<Record<string, { x: number; y: number }>>
  >({})
  const [locked, setLocked] = createSignal(false)
  const [empty, setEmpty] = createSignal(false)
  const [showLabels, setShowLabels] = createSignal(props.kind === 'erd')
  const [edgeType, setEdgeType] = createSignal<'bezier' | 'straight' | 'step'>(
    'step',
  )
  const [revision, setRevision] = createSignal(0)
  const [note, setNote] = createSignal('')
  const [request, setRequest] = createSignal('No selection requested')
  createEffect(
    scenario,
    () => {
      setLayout(startLayout())
      setPositions({})
      setSelection(null)
      setRequest('No selection requested')
    },
    { defer: true },
  )
  const title = () =>
    props.example?.title ??
    (props.kind === 'workflow'
      ? scenario() === 'large'
        ? 'Order fulfillment workflow'
        : 'Request workflow'
      : 'Order entity relationships')
  const nodes = createMemo(() =>
    empty()
      ? []
      : templates().map((node) => ({
          ...node,
          x:
            layout() === 'auto'
              ? undefined
              : (positions()[node.id]?.x ?? node.x),
          y:
            layout() === 'auto'
              ? undefined
              : (positions()[node.id]?.y ?? node.y),
          data: {
            ...node.data,
            description: `${node.data.description} Revision ${revision() + 1}.`,
          },
        })),
  )
  const edges = createMemo(() =>
    empty()
      ? []
      : relationships().map((edge) => ({
          ...edge,
          type: edgeType(),
          source:
            props.kind === 'workflow' && !props.example
              ? { ...edge.source, port: edge.id }
              : edge.source,
        })),
  )
  const detail = createMemo(() => {
    const value = selection()
    if (!value)
      return 'Select a node or relationship to inspect its source record.'
    if (value.kind === 'node')
      return (
        nodes().find((node) => node.id === value.id)?.data.description ??
        'The selected record is no longer present.'
      )
    return (
      edges().find((edge) => edge.id === value.id)?.data ??
      'The selected relationship is no longer present.'
    )
  })
  return (
    <section
      class="diagram-example ui-stack"
      data-diagram-example={props.kind === 'erd' ? 'erd' : undefined}
    >
      <header class="ui-action-bar">
        <h2 class="ui-action-bar-text ui-metric">{title()}</h2>
        <output
          class="ui-system-label"
          data-workflow-summary={props.kind === 'workflow' ? '' : undefined}
        >
          {templates().length} {props.kind === 'erd' ? 'entities' : 'stages'} ·{' '}
          {relationships().length} connections
        </output>
      </header>
      <p>
        {props.example?.description ??
          (props.kind === 'workflow'
            ? 'Inspect the stages and decisions in a request process.'
            : 'Inspect entity fields and their named relationships. PK means primary key. FK means foreign key.')}
      </p>
      <Show when={props.kind === 'workflow' && !props.example}>
        <p>
          {scenario() === 'large'
            ? 'Parallel checks, multi-arm decisions, joins, and retry loops. Zoom in or use the record list to inspect individual stages.'
            : 'A short request review process.'}
        </p>
      </Show>
      <div class="ui-action-bar">
        <Button onClick={() => setRevision((value) => value + 1)}>
          Refresh diagram records
        </Button>
        <Checkbox checked={locked()} onCheckedChange={setLocked}>
          <Checkbox.Input />
          <Checkbox.Control>
            <Checkbox.Indicator />
          </Checkbox.Control>
          <Checkbox.Label>Reject selection changes</Checkbox.Label>
        </Checkbox>
        <Checkbox checked={empty()} onCheckedChange={setEmpty}>
          <Checkbox.Input />
          <Checkbox.Control>
            <Checkbox.Indicator />
          </Checkbox.Control>
          <Checkbox.Label>Empty diagram</Checkbox.Label>
        </Checkbox>
        <Show when={props.kind === 'erd' || props.example}>
          <Checkbox checked={showLabels()} onCheckedChange={setShowLabels}>
            <Checkbox.Input />
            <Checkbox.Control>
              <Checkbox.Indicator />
            </Checkbox.Control>
            <Checkbox.Label>Show connection labels</Checkbox.Label>
          </Checkbox>
        </Show>
        <ToggleGroup
          aria-label="Node layout"
          value={layout()}
          allowEmpty={false}
          items={[
            { value: 'auto', label: 'Automatic layout' },
            { value: 'manual', label: 'Manual layout' },
          ]}
          onValueChange={(value) => {
            if (value === 'auto' || value === 'manual') setLayout(value)
          }}
        />
        <ToggleGroup
          aria-label="Connection style"
          value={edgeType()}
          allowEmpty={false}
          items={[
            { value: 'bezier', label: 'Curved' },
            { value: 'straight', label: 'Straight' },
            { value: 'step', label: 'Elbow' },
          ]}
          onValueChange={(value) => {
            if (value === 'bezier' || value === 'straight' || value === 'step')
              setEdgeType(value)
          }}
        />
        <Input
          aria-label="Diagram analysis note"
          value={note()}
          onInput={(event) => setNote(event.currentTarget.value)}
          placeholder="Analysis note"
        />
      </div>
      <Diagram
        label={title()}
        layout={layout() === 'auto' ? autoLayout() : 'manual'}
        height={
          scenario() === 'large' || props.example?.id === 'receiving'
            ? 640
            : 420
        }
        nodes={nodes()}
        edges={edges()}
        showEdgeLabels={showLabels()}
        showArrowheads={props.kind === 'workflow'}
        controlsPosition="after"
        nodeCaption={props.example ? (node) => node.data.caption : undefined}
        selection={selection()}
        onNodeMove={(move) => {
          if (locked()) {
            setRequest(`Rejected move ${move.nodeId}`)
            return
          }
          setPositions((current) => ({
            ...current,
            [move.nodeId]: { x: move.x, y: move.y },
          }))
          setSelection({ kind: 'node', id: move.nodeId })
          setRequest(`Accepted move ${move.nodeId}`)
        }}
        onSelectionChange={(value) => {
          setRequest(
            `${locked() ? 'Rejected' : 'Accepted'} ${value ? `${value.kind} ${value.id}` : 'clear selection'}`,
          )
          if (!locked()) setSelection(value)
        }}
        renderNode={
          props.example
            ? undefined
            : (context) => (
                <>
                  <For each={context.node.data.fields}>
                    {(field) => (
                      <div class="diagram-entity-field">
                        <span>{field.name}</span>
                        <span class="ui-system-label">{field.type}</span>
                      </div>
                    )}
                  </For>
                  {context.node.data.status ? (
                    <>
                      <p class="diagram-stage-status">
                        {context.node.data.status}
                      </p>
                      <p>
                        {context.node.data.description.split(' Revision')[0]}
                      </p>
                    </>
                  ) : null}
                </>
              )
        }
      />
      <aside
        class="ui-action-bar diagram-inspection"
        aria-label="Selected diagram record"
      >
        <h3 class="ui-system-label">Inspection</h3>
        <p class="ui-action-bar-text" data-diagram-detail>
          {detail()}
        </p>
        <p class="ui-system-label" role="status">
          {request()}
        </p>
      </aside>
    </section>
  )
}
