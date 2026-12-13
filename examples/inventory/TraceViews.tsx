import {
  createEffect,
  createMemo,
  createSignal,
  createUniqueId,
  For,
  Match,
  Show,
  Switch,
} from 'solid-js'
import { Diagram } from '@wfe/components/diagram'
import type { DiagramEdge, DiagramProps } from '@wfe/components/diagram'
import { ButtonLink } from '@wfe/components/fields'
import { Tree } from '@wfe/components/tree'
import type { TreeNode } from '@wfe/components/tree'
import { formatDate } from '../shared/issue-workflow/formatDate'
import { RecordLink } from '../shared/issue-workflow/RecordLink'
import type { Navigate } from './routes'
import type { Direction, TraceEffect, Transaction } from './store'
import './TraceViews.css'

export type TraceView = 'tree' | 'timeline' | 'graph'

type TraceEvent = Pick<Transaction, 'id' | 'action' | 'businessTime'> & {
  time: number
  links: readonly Transaction['links'][number][]
}
type TraceRecord = { id: string; depth: number; events: TraceEvent[] }
type TraceConnection = { from: string; to: string; event: TraceEvent }

function traceModel(
  effects: readonly TraceEffect[],
  transactions: readonly Transaction[],
) {
  const records = new Map<string, TraceRecord>()
  const events = new Map<string, TraceEvent>()
  const recordEvents = new Map<string, Set<string>>()
  const linksByTransaction = new Map(
    transactions.map(({ id, links }) => [id, links]),
  )
  for (const effect of effects) {
    const { inventory, depth, transaction, action, businessTime } = effect
    const event = events.get(transaction) ?? {
      id: transaction,
      action,
      businessTime,
      time: Date.parse(businessTime),
      links: linksByTransaction.get(transaction) ?? [],
    }
    events.set(transaction, event)
    const record = records.get(inventory) ?? {
      id: inventory,
      depth,
      events: [],
    }
    records.set(inventory, record)
    const ids = recordEvents.get(inventory) ?? new Set<string>()
    recordEvents.set(inventory, ids)
    if (!ids.has(transaction)) {
      ids.add(transaction)
      record.events.push(event)
    }
  }
  for (const record of records.values()) {
    record.events.sort(
      (left, right) =>
        left.time - right.time ||
        left.id.localeCompare(right.id, undefined, { numeric: true }),
    )
  }

  const connections: TraceConnection[] = []
  const references: TraceConnection[] = []
  for (const [id, links] of linksByTransaction) {
    const event = events.get(id)
    if (!event) continue
    for (const { from, to } of links) {
      if (
        recordEvents.get(from)?.has(event.id) &&
        recordEvents.get(to)?.has(event.id)
      )
        connections.push({ from, to, event })
      else if (!records.has(from) || !records.has(to))
        references.push({ from, to, event })
    }
  }
  return { records, events: [...events.values()], connections, references }
}

type TraceModel = ReturnType<typeof traceModel>
const eventLabel = (event: TraceEvent) => `${event.action} · ${event.id}`

function TraceTree(props: {
  model: TraceModel
  root: string
  direction: Direction
  navigate: Navigate
}) {
  const tree = createMemo(() => {
    const { records, connections } = props.model
    const direction = props.direction
    const seen = new Set<string>()
    const routes = new Map<string, string>()
    const neighbors = new Map<string, string[]>()
    for (const { from, to, event } of connections) {
      const add = (record: string, related: string) => {
        if (
          direction === 'Between records' &&
          records.get(related)!.depth <= records.get(record)!.depth
        )
          return
        const key = `${record}/${event.id}`
        const group = neighbors.get(key) ?? []
        group.push(related)
        neighbors.set(key, group)
      }
      if (direction !== 'Backward') add(from, to)
      if (direction !== 'Forward') add(to, from)
    }

    function visit(record: TraceRecord, id: string): TreeNode {
      routes.set(id, `/inventory/${record.id}`)
      if (seen.has(record.id))
        return { id, label: `${record.id} (shared record)` }
      seen.add(record.id)
      return {
        id,
        label: record.id,
        children: record.events.map((event) => {
          const branch = `${id}/${event.id}`
          routes.set(branch, `/transaction/${event.id}`)
          return {
            id: branch,
            label: eventLabel(event),
            children: neighbors
              .get(`${record.id}/${event.id}`)
              ?.map((related) =>
                visit(records.get(related)!, `${branch}/${related}`),
              ),
          }
        }),
      }
    }

    const root = records.get(props.root)
    if (!root) return { nodes: [], expanded: [], routes }
    const node = visit(root, root.id)
    const expanded = [
      node.id,
      ...(node.children ?? [])
        .filter((child) => child.children?.length)
        .map((child) => child.id),
    ]
    return { nodes: [node], expanded, routes }
  })
  const [expanded, setExpanded] = createSignal<readonly string[]>()
  return (
    <div class="inventory-trace-tree">
      <Tree
        label="Trace records and transactions"
        nodes={tree().nodes}
        selected={[]}
        expanded={expanded() ?? tree().expanded}
        onExpandedChange={setExpanded}
        onSelectionChange={([id]) => {
          const path = id && tree().routes.get(id)
          if (path) props.navigate(path)
        }}
      />
    </div>
  )
}

type TimelineChange = { field: string; before?: string; after: string }
type TimelineCard = {
  event: TraceEvent
  column: number
  opening: boolean
  changes: TimelineChange[]
}

function timelineHistory(effects: readonly TraceEffect[]) {
  const histories = new Map<string, TraceEffect[]>()
  for (const effect of effects) {
    const history = histories.get(effect.inventory) ?? []
    history.push(effect)
    histories.set(effect.inventory, history)
  }

  const changes = new Map<string, Pick<TimelineCard, 'opening' | 'changes'>>()
  const product = (effect: TraceEffect) => `${effect.item} · ${effect.itemName}`
  for (const history of histories.values()) {
    let previous: TraceEffect | undefined
    // Trace effects for a record arrive in reverse posting order. A
    // backdated transaction still follows its predecessor in the ledger.
    for (const effect of history.reverse()) {
      const opening = effect.actionCode === 'create'
      const fields: TimelineChange[] = [
        {
          field: 'Product',
          before: previous && product(previous),
          after: product(effect),
        },
        {
          field: 'Quantity',
          before: effect.quantityBefore,
          after: effect.quantityAfter,
        },
        {
          field: 'Location',
          before: effect.locationBefore,
          after: effect.locationAfter,
        },
        {
          field: 'Status',
          before: effect.statusBefore,
          after: effect.statusAfter,
        },
      ]
      changes.set(`${effect.inventory}/${effect.transaction}`, {
        opening,
        changes: opening
          ? fields
          : fields.filter(({ before, after }) => before !== after),
      })
      previous = effect
    }
  }
  return changes
}

function layoutTimeline(model: TraceModel, effects: readonly TraceEffect[]) {
  const events = [...model.events].sort(
    (a, b) =>
      a.time - b.time || a.id.localeCompare(b.id, undefined, { numeric: true }),
  )
  const connections = model.connections.filter(({ from, to }) => from !== to)
  const destinations = new Map<string, Set<string>>()
  for (const { to, event } of connections) {
    const records = destinations.get(event.id) ?? new Set<string>()
    records.add(to)
    destinations.set(event.id, records)
  }

  const columns = new Map<string, number>()
  const ticks: { iso: string; time: number; start: number; end: number }[] = []
  // Column one holds the inventory record labels.
  let nextColumn = 2
  for (const event of events) {
    const start = nextColumn
    columns.set(event.id, start)
    // Split, merge, and build put inputs and outputs in adjacent columns of
    // the same time slot. The space between those columns is clear on every row.
    nextColumn += destinations.has(event.id) ? 2 : 1
    const tick = ticks.at(-1)
    if (tick?.time === event.time) tick.end = nextColumn
    else
      ticks.push({
        iso: event.businessTime,
        time: event.time,
        start,
        end: nextColumn,
      })
  }

  const history = timelineHistory(effects)
  const rows = [...model.records.values()]
    .sort(
      (a, b) =>
        a.events[0]!.time - b.events[0]!.time ||
        a.id.localeCompare(b.id, undefined, { numeric: true }),
    )
    .map((record) => ({
      id: record.id,
      cards: record.events.map((event): TimelineCard => ({
        event,
        column:
          columns.get(event.id)! +
          (destinations.get(event.id)?.has(record.id) ? 1 : 0),
        ...history.get(`${record.id}/${event.id}`)!,
      })),
    }))

  return { ticks, rows, columns: Math.max(1, nextColumn - 2), connections }
}

type TimelineGeometry = {
  guides: number[]
  transfers: (TraceConnection & { path: string })[]
}

function TimelineEventCard(props: {
  card: TimelineCard
  record: string
  navigate: Navigate
}) {
  const path = () => `/transaction/${props.card.event.id}`
  const label = () => {
    const { event, changes, opening } = props.card
    return [
      `Open transaction ${eventLabel(event)} for inventory record ${props.record}`,
      formatDate(event.businessTime),
      ...changes.map(({ field, before, after }) =>
        opening
          ? `${field} ${after}`
          : `${field} from ${before ?? 'no value'} to ${after}`,
      ),
      ...event.links
        .filter(({ from, to }) => from === props.record || to === props.record)
        .map(({ from, to }) => `Source ${from}, destination ${to}`),
    ].join('. ')
  }

  return (
    <ButtonLink
      class="ui-card inventory-trace-event"
      href={path()}
      aria-label={label()}
      data-transaction={props.card.event.id}
      style={{ 'grid-column': String(props.card.column) }}
      onClick={(event) => {
        if (
          event.button ||
          event.metaKey ||
          event.ctrlKey ||
          event.shiftKey ||
          event.altKey
        )
          return
        event.preventDefault()
        props.navigate(path())
      }}
    >
      <span class="inventory-trace-event-title">
        {eventLabel(props.card.event)}
      </span>
      <For each={props.card.changes}>
        {({ field, before, after }) => (
          <span class="inventory-trace-event-change" data-field={field}>
            {field} {props.card.opening ? after : `${before ?? '—'} → ${after}`}
          </span>
        )}
      </For>
    </ButtonLink>
  )
}

function TraceTimeline(props: {
  model: TraceModel
  effects: readonly TraceEffect[]
  navigate: Navigate
}) {
  const layout = createMemo(() => layoutTimeline(props.model, props.effects))
  const [lanes, setLanes] = createSignal<HTMLDivElement>()
  const [geometry, setGeometry] = createSignal<TimelineGeometry>({
    guides: [],
    transfers: [],
  })
  const arrow = createUniqueId()

  createEffect(
    () => ({ lanes: lanes(), connections: layout().connections }),
    ({ lanes, connections }) => {
      if (!lanes) return
      const timeline = lanes.parentElement!
      const cards = lanes.querySelectorAll<HTMLAnchorElement>(
        '.inventory-trace-event',
      )
      const times = timeline.querySelectorAll('.inventory-trace-axis time')
      const measure = () => {
        const plot = lanes.getBoundingClientRect()
        const gap = Number.parseFloat(getComputedStyle(timeline).columnGap)
        const bounds = new Map<string, DOMRect>()
        for (const card of cards) {
          const record = card.closest<HTMLElement>('.inventory-trace-lane')!
          bounds.set(
            `${record.dataset.inventory}/${card.dataset.transaction}`,
            card.getBoundingClientRect(),
          )
        }
        const transfers = connections.flatMap((connection) => {
          const { from, to, event } = connection
          const source = bounds.get(`${from}/${event.id}`)
          const target = bounds.get(`${to}/${event.id}`)
          if (!source || !target) return []
          const start = source.right - plot.left
          const end = target.left - plot.left
          const startY = source.top + source.height / 2 - plot.top
          const endY = target.top + target.height / 2 - plot.top
          const bend = end - gap / 2
          return [
            {
              ...connection,
              path: `M ${start} ${startY} H ${bend} V ${endY} H ${end}`,
            },
          ]
        })
        setGeometry({
          guides: [...times].map(
            (time) => time.getBoundingClientRect().left - plot.left,
          ),
          transfers,
        })
      }
      const observer = new ResizeObserver(measure)
      for (const element of [lanes, ...cards, ...times])
        observer.observe(element, { box: 'border-box' })
      measure()
      return () => observer.disconnect()
    },
  )

  return (
    <div
      class="inventory-trace-timeline"
      style={{ '--trace-event-columns': layout().columns }}
    >
      <div class="inventory-trace-axis">
        <span class="inventory-trace-row-label">Inventory record</span>
        <div class="inventory-trace-axis-title">Business time</div>
        <For each={layout().ticks}>
          {(tick) => (
            <time
              datetime={tick.iso}
              style={{ 'grid-column': `${tick.start} / ${tick.end}` }}
            >
              {formatDate(tick.iso)}
            </time>
          )}
        </For>
      </div>
      <div class="inventory-trace-lanes" ref={setLanes}>
        <svg class="inventory-trace-connectors" aria-hidden="true">
          <defs>
            <marker
              id={arrow}
              viewBox="0 0 7 8"
              refX="7"
              refY="4"
              markerWidth="7"
              markerHeight="8"
              markerUnits="userSpaceOnUse"
              orient="auto"
            >
              <path d="M 0 0 L 7 4 L 0 8 Z" fill="context-stroke" />
            </marker>
          </defs>
          <For each={geometry().guides}>
            {(x) => (
              <line
                class="inventory-trace-time-guide"
                x1={x}
                x2={x}
                y1="0"
                y2="100%"
              />
            )}
          </For>
          <For each={geometry().transfers}>
            {(transfer) => (
              <path
                class="inventory-trace-transfer"
                data-from={transfer.from}
                data-to={transfer.to}
                data-transaction={transfer.event.id}
                d={transfer.path}
                marker-end={`url(#${arrow})`}
              />
            )}
          </For>
        </svg>
        <For each={layout().rows}>
          {(row) => (
            <div class="inventory-trace-lane" data-inventory={row.id}>
              <div class="inventory-trace-row-label">
                <RecordLink
                  path="inventory"
                  id={row.id}
                  label={row.id}
                  text={row.id}
                  onOpen={(id) => props.navigate(`/inventory/${id}`)}
                />
              </div>
              <For each={row.cards}>
                {(card) => (
                  <TimelineEventCard
                    card={card}
                    record={row.id}
                    navigate={props.navigate}
                  />
                )}
              </For>
            </div>
          )}
        </For>
      </div>
    </div>
  )
}

const traceGraphLayout = { nodeGap: 44, rankGap: 80 }

function TraceGraph(props: { model: TraceModel; navigate: Navigate }) {
  const graph = createMemo(() => {
    const nodes = new Map<string, DiagramProps['nodes'][number]>()
    const edges = new Map<string, DiagramEdge<string>>()
    for (const record of props.model.records.keys()) {
      const id = `/inventory/${record}`
      nodes.set(id, { id, label: record, data: null })
    }
    for (const { from, to, event } of props.model.connections) {
      const transaction = `/transaction/${event.id}`
      if (!nodes.has(transaction))
        nodes.set(transaction, {
          id: transaction,
          label: `${event.action} ${event.id}`,
          data: null,
        })

      const addEdge = (source: string, target: string, label: string) => {
        const id = `${source}:${target}`
        edges.set(id, {
          id,
          source: { node: source },
          target: { node: target },
          label,
          data: transaction,
        })
      }
      addEdge(`/inventory/${from}`, transaction, 'Source record')
      addEdge(transaction, `/inventory/${to}`, 'Destination record')
    }
    return {
      nodes: [...nodes.values()],
      edges: [...edges.values()],
      byEdge: edges,
    }
  })
  const unlinkedEvents = createMemo(() =>
    props.model.events.filter(({ links }) => links.length === 0),
  )
  function recordReference(id: string) {
    const label = () =>
      props.model.records.has(id) ? id : `${id} (outside trace)`
    return (
      <RecordLink
        path="inventory"
        id={id}
        label={label()}
        text={label()}
        onOpen={(id) => props.navigate(`/inventory/${id}`)}
      />
    )
  }
  return (
    <div class="inventory-trace-graph">
      <Diagram
        label="Record connections"
        nodes={graph().nodes}
        edges={graph().edges}
        layout={traceGraphLayout}
        showEdgeLabels={false}
        height={320}
        onSelectionChange={(selection) => {
          if (!selection) return
          const path =
            selection.kind === 'node'
              ? selection.id
              : graph().byEdge.get(selection.id)?.data
          if (path) props.navigate(path)
        }}
      />
      <Show when={props.model.references.length}>
        <div
          class="inventory-trace-other"
          role="group"
          aria-label="Record references outside this trace"
        >
          <span>Record references outside this trace</span>
          <ul>
            <For each={props.model.references}>
              {({ from, to, event }) => (
                <li>
                  <RecordLink
                    path="transaction"
                    id={event.id}
                    label={eventLabel(event)}
                    text={eventLabel(event)}
                    onOpen={(id) => props.navigate(`/transaction/${id}`)}
                  />{' '}
                  from {recordReference(from)} to {recordReference(to)}
                </li>
              )}
            </For>
          </ul>
        </div>
      </Show>
      <Show when={unlinkedEvents().length}>
        <div
          class="inventory-trace-other"
          role="group"
          aria-label="Transactions without record links"
        >
          <span>Transactions without record links</span>
          <For each={unlinkedEvents()}>
            {(event) => (
              <RecordLink
                path="transaction"
                id={event.id}
                label={eventLabel(event)}
                text={eventLabel(event)}
                onOpen={(id) => props.navigate(`/transaction/${id}`)}
              />
            )}
          </For>
        </div>
      </Show>
    </div>
  )
}

export function TraceViews(props: {
  view: TraceView
  root: string
  direction: Direction
  effects: readonly TraceEffect[]
  transactions: readonly Transaction[]
  navigate: Navigate
}) {
  const model = createMemo(() => traceModel(props.effects, props.transactions))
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
          <TraceTree
            model={model()}
            root={props.root}
            direction={props.direction}
            navigate={props.navigate}
          />
        </Match>
        <Match when={props.view === 'timeline'}>
          <TraceTimeline
            model={model()}
            effects={props.effects}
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
