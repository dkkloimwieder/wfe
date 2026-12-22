import { createEffect, createSignal } from 'solid-js'
import { Button, Icon, IconButton, createUndoStack } from '@wfe/components'
import { iconRedo2, iconUndo2 } from '@wfe/components/icons'
import { nativeEvents } from '@wfe/components/events'
import { Diagram } from '@wfe/components/diagram'
import type {
  DiagramConnection,
  DiagramEdge,
  DiagramNode,
  DiagramNodeMove,
  DiagramPort,
  DiagramSelection,
} from '@wfe/components/diagram'

const nodeWidth = 150
const nodeHeight = 56
const portOffset = nodeHeight / 2
const inputPort: DiagramPort = {
  id: 'in',
  label: 'Input',
  direction: 'input',
  side: 'left',
  offset: portOffset,
}
const outputPort: DiagramPort = {
  id: 'out',
  label: 'Output',
  direction: 'output',
  side: 'right',
  offset: portOffset,
}
const step = (
  id: string,
  label: string,
  kind: string,
  x: number,
  y: number,
  ports: readonly DiagramPort[],
): DiagramNode<string> => ({
  id,
  label,
  x,
  y,
  width: nodeWidth,
  height: nodeHeight,
  data: kind,
  ports,
})
const steps = [
  step('request', 'New email', 'Trigger', 24, 64, [outputPort]),
  step('reference', 'Fetch docs', 'Tool', 24, 280, [outputPort]),
  step('prepare', 'Summarize', 'Model', 252, 172, [inputPort, outputPort]),
  step('publish', 'Send to Slack', 'Action', 466, 172, [inputPort]),
]
const edge = (from: string, to: string): DiagramEdge<null> => ({
  id: `${from}-${to}`,
  label: 'Continue',
  source: { node: from, port: 'out' },
  target: { node: to, port: 'in' },
  data: null,
})
const planned = [
  edge('request', 'prepare'),
  edge('reference', 'prepare'),
  edge('prepare', 'publish'),
]
const initial = { nodes: steps, edges: planned.slice(0, -1) }
type Workflow = typeof initial
const tickInterval = 550

/** The application owns all graph records, prerequisites, and execution. */
export function WorkflowEditorExample() {
  const [workflow, setWorkflow] = createSignal<Workflow>(initial)
  const [selection, setSelection] = createSignal<DiagramSelection | null>(null)
  const [finished, setFinished] = createSignal<readonly string[]>([])
  const [running, setRunning] = createSignal(false)
  const [message, setMessage] = createSignal('')
  const history = createUndoStack<Workflow>({
    get disabled() {
      return running()
    },
    apply(next, previous, direction) {
      if (workflow() !== previous) return false
      setWorkflow(next)
      setSelection(null)
      setFinished([])
      setMessage(direction === 'undo' ? 'Change undone.' : 'Change redone.')
      return true
    },
  })
  function accept(next: Workflow, announcement: string) {
    const before = workflow()
    setWorkflow(next)
    setFinished([])
    history.record(before, next)
    setMessage(announcement)
  }
  function canConnect(connection: DiagramConnection) {
    const expected = planned.find(
      (candidate) =>
        candidate.source.node === connection.source.node &&
        candidate.source.port === connection.source.port &&
        candidate.target.node === connection.target.node &&
        candidate.target.port === connection.target.port,
    )
    return (
      !running() &&
      !!expected &&
      !workflow().edges.some((candidate) => candidate.id === expected.id)
    )
  }
  function connect(connection: DiagramConnection) {
    if (!canConnect(connection)) return
    const wire = edge(connection.source.node, connection.target.node)
    accept(
      { ...workflow(), edges: [...workflow().edges, wire] },
      'Connection added.',
    )
    setSelection({ kind: 'edge', id: wire.id })
  }
  function move(request: DiagramNodeMove) {
    if (running()) return
    const current = workflow()
    accept(
      {
        ...current,
        nodes: current.nodes.map((node) =>
          node.id === request.nodeId
            ? { ...node, x: request.x, y: request.y }
            : node,
        ),
      },
      'Step moved.',
    )
    setSelection({ kind: 'node', id: request.nodeId })
  }
  function disconnect(selected: DiagramSelection) {
    if (running()) return
    const current = workflow()
    const edges = current.edges.filter((wire) =>
      selected.kind === 'edge'
        ? wire.id !== selected.id
        : wire.source.node !== selected.id && wire.target.node !== selected.id,
    )
    if (edges.length === current.edges.length) return
    accept({ ...current, edges }, 'Connection removed.')
    if (selected.kind === 'edge') setSelection(null)
  }
  function ready(id: string) {
    return planned
      .filter((wire) => wire.target.node === id)
      .every(
        (wire) =>
          workflow().edges.some((accepted) => accepted.id === wire.id) &&
          finished().includes(wire.source.node),
      )
  }
  function tick() {
    const done = finished()
    const next = steps.find((node) => !done.includes(node.id) && ready(node.id))
    if (next) setFinished([...done, next.id])
    if (!next || done.length + 1 === steps.length) {
      setRunning(false)
      setMessage(
        next
          ? 'Workflow finished.'
          : 'Workflow stopped at a missing connection.',
      )
    }
  }
  createEffect(running, (active) => {
    if (!active) return
    const timer = setInterval(tick, tickInterval)
    return () => clearInterval(timer)
  })
  const missing = () => planned.length - workflow().edges.length
  return (
    <section
      class="diagram-example ui-stack"
      ref={nativeEvents({ keydown: history.onKeyDown })}
    >
      <header class="ui-action-bar">
        <h1 class="ui-action-bar-text ui-metric">Workflow</h1>
        <output aria-live="polite">
          <span class="ui-metric">
            {finished().length}/{steps.length}
          </span>{' '}
          <span class="ui-system-label">steps run</span>
        </output>
      </header>
      <div class="ui-action-bar">
        <Button
          tone="primary"
          variant="filled"
          disabled={running()}
          onClick={() => {
            setFinished([])
            setMessage('')
            setRunning(true)
          }}
        >
          {running() ? 'Running…' : 'Run'}
        </Button>
        <output class="ui-action-bar-text ui-system-label" aria-live="polite">
          {message() ||
            (missing() ? 'Drag from Summarize to Send to Slack' : 'Ready')}
        </output>
        <IconButton
          aria-label="Undo"
          title="Undo"
          disabled={!history.canUndo()}
          onClick={history.undo}
        >
          <Icon glyph={iconUndo2} />
        </IconButton>
        <IconButton
          aria-label="Redo"
          title="Redo"
          disabled={!history.canRedo()}
          onClick={history.redo}
        >
          <Icon glyph={iconRedo2} />
        </IconButton>
        <Button
          onClick={() => {
            setRunning(false)
            setWorkflow(initial)
            setSelection(null)
            setFinished([])
            history.clear()
            setMessage('Workflow reset.')
          }}
        >
          Reset
        </Button>
      </div>
      <Diagram
        label="Response workflow"
        nodes={workflow().nodes}
        edges={workflow().edges}
        showEdgeLabels={false}
        showArrowheads={false}
        controlsPosition="after"
        height={400}
        nodeCaption={(node) => node.data}
        nodeStatus={(node) =>
          finished().includes(node.id)
            ? 'complete'
            : running() && ready(node.id)
              ? 'active'
              : undefined
        }
        selection={selection()}
        onSelectionChange={setSelection}
        onNodeMove={running() ? undefined : move}
        canConnect={canConnect}
        onConnect={running() ? undefined : connect}
        onDisconnect={running() ? undefined : disconnect}
      />
      <footer class="ui-action-bar">
        <output class="ui-system-label" aria-live="polite">
          {missing()} missing {missing() === 1 ? 'connection' : 'connections'}
        </output>
        <p class="ui-action-bar-text ui-help">
          Each step finishes when its required inputs arrive.
        </p>
      </footer>
    </section>
  )
}
