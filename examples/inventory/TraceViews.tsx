import { createMemo, For, Match, Show, Switch } from 'solid-js'
import { Diagram } from '@wfe/components/diagram'
import type {
  DiagramEdge,
  DiagramNodeContext,
  DiagramProps,
} from '@wfe/components/diagram'
import { Collapsible } from '@wfe/components/collapsible'
import { FormGrid } from '@wfe/components/form-layout'
import { Gantt } from '@wfe/components/gantt'
import type {
  GanttDependency,
  GanttInterval,
  GanttRow,
} from '@wfe/components/gantt'
import { createTimelineRange } from '../shared/workspace/timeline'
import { formatDate } from '../shared/issue-workflow/formatDate'
import { RecordLink } from '../shared/issue-workflow/RecordLink'
import {
  TraceDetail,
  TraceGraphRecordDetail,
  TraceGraphRecordTitle,
  TraceTimelineRecordDetail,
} from './TraceDetail'
import type { Navigate } from './routes'
import type {
  Effect,
  TraceTransaction,
  Transaction,
} from '../shared/inventory/store'
import './TraceViews.css'

export type TraceView = 'tree' | 'timeline' | 'graph'
export type TraceTimelineScale = 'sequential' | 'actual'

type Connection = { from: string; to: string; inventory: string }
const transactionLabel = (transaction: TraceTransaction) =>
  `${transaction.action} · ${transaction.id}`

function traceModel(transactions: readonly TraceTransaction[]) {
  const histories = new Map<string, TraceTransaction[]>()
  for (const transaction of transactions) {
    for (const { inventory } of transaction.effects) {
      const history = histories.get(inventory) ?? []
      history.push(transaction)
      histories.set(inventory, history)
    }
  }
  const connections: Connection[] = []
  for (const [inventory, history] of histories) {
    history.sort(
      (left, right) =>
        left.recordedTime.localeCompare(right.recordedTime) ||
        left.id.localeCompare(right.id),
    )
    for (let index = 1; index < history.length; index++) {
      connections.push({
        from: history[index - 1]!.id,
        to: history[index]!.id,
        inventory,
      })
    }
  }
  return { transactions, connections }
}

type TraceModel = ReturnType<typeof traceModel>
type TreeBranch = {
  transaction: TraceTransaction
  connection?: Connection
  children: TreeBranch[]
}

function traceTree(model: TraceModel) {
  const byId = new Map(
    model.transactions.map((transaction) => [transaction.id, transaction]),
  )
  const neighbors = new Map<string, Connection[]>()
  for (const connection of model.connections) {
    if (!byId.has(connection.to)) continue
    for (const id of [connection.from, connection.to]) {
      const links = neighbors.get(id) ?? []
      links.push(connection)
      neighbors.set(id, links)
    }
  }
  const seen = new Set<string>()
  function visit(
    transaction: TraceTransaction,
    connection?: Connection,
  ): TreeBranch {
    seen.add(transaction.id)
    const children: TreeBranch[] = []
    for (const link of neighbors.get(transaction.id) ?? []) {
      const neighbor = link.from === transaction.id ? link.to : link.from
      if (!seen.has(neighbor)) children.push(visit(byId.get(neighbor)!, link))
    }
    return { transaction, connection, children }
  }
  const root = model.transactions[0]
  return root ? visit(root) : undefined
}

function TransactionLink(props: {
  transaction: TraceTransaction
  navigate: Navigate
}) {
  return (
    <RecordLink
      path="transaction"
      id={props.transaction.id}
      label={transactionLabel(props.transaction)}
      text={transactionLabel(props.transaction)}
      onOpen={(id) => props.navigate(`/transaction/${id}`)}
    />
  )
}

function TraceTreeBranch(props: { branch: TreeBranch; navigate: Navigate }) {
  return (
    <li>
      <Collapsible
        defaultOpen={
          !props.branch.connection ||
          props.branch.transaction.effects.length > 1
        }
        summary={
          <>
            <Show when={props.branch.connection}>
              {(connection) => (
                <span data-ui-text="value">
                  {connection().inventory}{' '}
                  {connection().to === props.branch.transaction.id
                    ? '→'
                    : '←'}{' '}
                </span>
              )}
            </Show>
            <TransactionLink
              transaction={props.branch.transaction}
              navigate={props.navigate}
            />
          </>
        }
      >
        <TraceDetail transaction={props.branch.transaction} />
      </Collapsible>
      <Show when={props.branch.children.length}>
        <ul class="inventory-trace-branches">
          <For each={props.branch.children}>
            {(branch) => (
              <TraceTreeBranch branch={branch} navigate={props.navigate} />
            )}
          </For>
        </ul>
      </Show>
    </li>
  )
}

function TraceTree(props: { model: TraceModel; navigate: Navigate }) {
  const tree = createMemo(() => traceTree(props.model))
  return (
    <ul class="inventory-trace-tree" aria-label="Trace transactions">
      <Show when={tree()} keyed>
        {(branch) => (
          <TraceTreeBranch branch={branch} navigate={props.navigate} />
        )}
      </Show>
    </ul>
  )
}

function timelineModel(
  transactions: readonly TraceTransaction[],
  sourceTransactions: readonly Transaction[],
) {
  const rows = new Map<string, GanttRow>()
  const intervals: GanttInterval[] = []
  const cards = new Map<
    string,
    { transaction: TraceTransaction; effect: Effect }
  >()
  const dependencies = new Map<string, GanttDependency>()
  const links = new Map(
    sourceTransactions.map((transaction) => [
      transaction.id,
      transaction.links,
    ]),
  )
  const latest = new Map<string, string>()
  const ordered = [...transactions].sort(
    (left, right) =>
      left.recordedTime.localeCompare(right.recordedTime) ||
      left.id.localeCompare(right.id),
  )
  const connect = (from: string | undefined, to: string | undefined) => {
    if (!from || !to) return
    const id = `${from}/${to}`
    dependencies.set(id, { id, from, to })
  }
  for (const transaction of ordered) {
    const current = new Map<string, string>()
    const date = new Date(transaction.businessTime)
    for (const effect of transaction.effects) {
      const id = `${transaction.id}/${effect.inventory}`
      rows.set(effect.inventory, {
        id: effect.inventory,
        label: effect.inventory,
      })
      intervals.push({
        id,
        rowId: effect.inventory,
        label: transactionLabel(transaction).toUpperCase(),
        start: date,
        end: date,
      })
      cards.set(id, { transaction, effect })
      current.set(effect.inventory, id)
      connect(latest.get(effect.inventory), id)
    }
    for (const { from, to } of links.get(transaction.id) ?? []) {
      if (current.has(from)) connect(latest.get(from), current.get(to))
    }
    for (const [inventory, id] of current) latest.set(inventory, id)
  }
  const times = intervals.map((interval) => interval.start.getTime())
  const start = Math.min(...times)
  const end = Math.max(...times)
  const range = {
    start: new Date(start),
    end: new Date(end + (start === end ? 60_000 : 1)),
  }
  return {
    rows: [...rows.values()],
    intervals,
    cards,
    dependencies: [...dependencies.values()],
    range,
  }
}

function TraceTimeline(props: {
  transactions: readonly TraceTransaction[]
  sourceTransactions: readonly Transaction[]
  scale: TraceTimelineScale
  navigate: Navigate
}) {
  const model = createMemo(() =>
    timelineModel(props.transactions, props.sourceTransactions),
  )
  const time = createTimelineRange(model, () => props.scale === 'actual')
  return (
    <Gantt
      label="Inventory trace timeline"
      rowHeading="Inventory number"
      rows={model().rows}
      intervals={model().intervals}
      dependencies={model().dependencies}
      cardScale={props.scale}
      range={time.range()}
      onRangeChange={props.scale === 'actual' ? time.change : undefined}
      toolbar={props.scale === 'actual' ? <time.Fit /> : undefined}
      height="42rem"
      timeZone={Intl.DateTimeFormat().resolvedOptions().timeZone}
      formatTime={(date: Date) => formatDate(date.toISOString())}
      renderInterval={(interval) => (
        <TraceTimelineRecordDetail
          effect={model().cards.get(interval.id)!.effect}
        />
      )}
      renderIntervalTooltip={(interval: GanttInterval) => (
        <TraceDetail
          transaction={model().cards.get(interval.id)!.transaction}
        />
      )}
      onActivate={(interval) =>
        props.navigate(
          `/transaction/${model().cards.get(interval.id)!.transaction.id}`,
        )
      }
    />
  )
}

type GraphNode = { effect: Effect; root: boolean } | null

function inventoryGraph(transactions: readonly TraceTransaction[]) {
  const nodes: DiagramProps<GraphNode>['nodes'][number][] = []
  const edges: DiagramEdge<TraceTransaction | null>[] = []
  const latest = new Map<string, string>()
  const ordered = [...transactions].sort(
    (left, right) =>
      left.recordedTime.localeCompare(right.recordedTime) ||
      left.id.localeCompare(right.id),
  )
  for (const transaction of ordered) {
    const sources = transaction.effects.flatMap(({ inventory }) => {
      const previous = latest.get(inventory)
      return previous ? [previous] : []
    })
    const targets = transaction.effects.map((effect) => {
      const id = `${transaction.id}/${effect.inventory}`
      const root = sources.length === 0
      nodes.push({
        id,
        label: root
          ? transactionLabel(transaction).toUpperCase()
          : effect.inventory,
        data: { effect, root },
      })
      latest.set(effect.inventory, id)
      return id
    })
    if (!sources.length) continue
    const connect = (source: string, target: string, labeled = false) => {
      edges.push({
        id: `${source}/${target}`,
        source: { node: source },
        target: { node: target },
        label: labeled ? transactionLabel(transaction).toUpperCase() : '',
        data: labeled ? transaction : null,
      })
    }
    const junction = (kind: 'join' | 'split') => {
      const id = `${transaction.id}/${kind}`
      nodes.push({
        id,
        label: kind === 'join' ? 'Join' : 'Split point',
        junction: true,
        data: null,
      })
      return id
    }
    let source = sources[0]!
    if (sources.length > 1) {
      source = junction('join')
      for (const previous of sources) connect(previous, source)
    }
    const mergeTarget =
      transaction.action === 'Merge'
        ? transaction.effects.findIndex(
            (effect) =>
              effect.quantityDelta !== '0' &&
              !effect.quantityDelta.startsWith('-'),
          )
        : -1
    if (mergeTarget >= 0 && sources.length > 1) {
      // The merge continues to the receiving record. Its other branches show
      // the resulting changes to the source records.
      targets.forEach((target, index) =>
        connect(source, target, index === mergeTarget),
      )
    } else if (targets.length > 1) {
      const split = junction('split')
      connect(source, split, true)
      for (const target of targets) connect(split, target)
    } else if (targets.length) {
      connect(source, targets[0]!, true)
    }
  }
  return {
    nodes,
    edges,
    byNode: new Map(nodes.map((node) => [node.id, node])),
    byEdge: new Map(edges.map((edge) => [edge.id, edge])),
  }
}

function TraceGraph(props: { model: TraceModel; navigate: Navigate }) {
  const graph = createMemo(() => inventoryGraph(props.model.transactions))
  return (
    <FormGrid class="inventory-trace-graph" spacing="sections">
      <Diagram
        label="Inventory trace"
        controlsPosition="after"
        nodes={graph().nodes}
        edges={graph().edges}
        layout="auto"
        fitKey={props.model.transactions}
        nodeKind={(node) => (node.data ? 'inventory' : undefined)}
        renderNodeTitle={(context: DiagramNodeContext<GraphNode>) => (
          <Show
            when={
              context.node.data &&
              !context.node.data.root &&
              context.node.data.effect
            }
            fallback={context.node.label}
          >
            {(effect) => <TraceGraphRecordTitle effect={effect()} />}
          </Show>
        )}
        renderNode={(context) => (
          <Show when={context.node.data}>
            {(data) => (
              <TraceGraphRecordDetail
                effect={data().effect}
                root={data().root}
              />
            )}
          </Show>
        )}
        renderEdgeTooltip={(context: {
          edge: DiagramEdge<TraceTransaction | null>
        }) => (
          <Show when={context.edge.data}>
            {(transaction) => <TraceDetail transaction={transaction()} />}
          </Show>
        )}
        onSelectionChange={(selection) => {
          if (!selection) return
          if (selection.kind === 'edge') {
            const transaction = graph().byEdge.get(selection.id)?.data
            if (transaction) props.navigate(`/transaction/${transaction.id}`)
          } else {
            const data = graph().byNode.get(selection.id)?.data
            if (data) props.navigate(`/inventory/${data.effect.inventory}`)
          }
        }}
      />
    </FormGrid>
  )
}

export function TraceViews(props: {
  view: TraceView
  transactions: readonly TraceTransaction[]
  sourceTransactions: readonly Transaction[]
  timelineScale: TraceTimelineScale
  navigate: Navigate
}) {
  const model = createMemo(() => traceModel(props.transactions))
  return (
    <div
      class="table-scroll inventory-trace-scroll"
      data-trace-view={props.view}
      role="region"
      aria-label={`Inventory trace ${props.view}`}
      tabindex={0}
    >
      <Switch>
        <Match when={props.view === 'tree'}>
          <TraceTree model={model()} navigate={props.navigate} />
        </Match>
        <Match when={props.view === 'timeline'}>
          <TraceTimeline
            transactions={props.transactions}
            sourceTransactions={props.sourceTransactions}
            scale={props.timelineScale}
            navigate={props.navigate}
          />
        </Match>
        <Match when={props.view === 'graph'}>
          <TraceGraph model={model()} navigate={props.navigate} />
        </Match>
      </Switch>
    </div>
  )
}
