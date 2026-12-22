import {
  createEffect,
  createMemo,
  createSignal,
  createUniqueId,
  For,
  onSettled,
  Show,
} from 'solid-js'
import { Dynamic } from '@solidjs/web'
import { Collapsible } from '../components/Collapsible'
import { Button } from '../components/NativeFields'
import { Tooltip } from '../components/Tooltip'
import { styledClasses } from '../internal/classes'
import { defaultRankGap, layoutDiagram } from './layout'
import {
  prepareDiagram,
  fitDiagram,
  zoomDiagram,
  endpoint,
  connectionPreviewPath,
} from './geometry'
import { createSpatialFocus } from '../createSpatialFocus'
import { isCompositionKey } from '../internal/textComposition'
import { createNodeMove } from './createNodeMove'
import { createPortConnection } from './createPortConnection'
import type { DiagramConnectionPort } from './createPortConnection'
import type { Point } from './routing'
import type {
  DiagramNode,
  DiagramPort,
  DiagramProps,
  DiagramSelection,
  DiagramViewport,
} from './types'

type NodeSize = Pick<DiagramNode, 'width' | 'height'>

function observeDiagramSize(
  node: HTMLElement | undefined,
  onMeasure: (size: NodeSize) => void,
) {
  if (!node) return undefined
  const observer = new ResizeObserver(([entry]) => {
    const box = entry?.borderBoxSize[0]
    if (box) onMeasure({ width: box.inlineSize, height: box.blockSize })
  })
  observer.observe(node, { box: 'border-box' })
  return () => observer.disconnect()
}

function portClearance(ports: DiagramNode['ports']) {
  let width = 0
  let height = 0
  for (const { side, offset } of ports ?? []) {
    if (!Number.isFinite(offset)) continue
    if (side === 'left' || side === 'right') height = Math.max(height, offset)
    else width = Math.max(width, offset)
  }
  return { width, height }
}

/** Controlled graph presentation and optional editing gestures. */
export function Diagram<N, E>(props: DiagramProps<N, E>) {
  const id = createUniqueId()
  let surface: HTMLDivElement | undefined
  let radiusProbe: HTMLSpanElement | undefined
  const [cornerRadius, setCornerRadius] = createSignal(0)
  const [width, setWidth] = createSignal<number>()
  const [canvasHeight, setCanvasHeight] = createSignal<number>()
  const [inset, setInset] = createSignal(0)
  const [manualView, setManualView] = createSignal<DiagramViewport>()
  const resetScroll = () => {
    if (!surface) return
    surface.scrollLeft = 0
    surface.scrollTop = 0
  }
  const fit = () => {
    setManualView(undefined)
    resetScroll()
  }
  createEffect(() => [props.layout, props.fitKey] as const, fit, {
    defer: true,
  })
  const [nodeSizes, setNodeSizes] = createSignal<ReadonlyMap<string, NodeSize>>(
    new Map(),
  )
  const nodes = createMemo(() =>
    props.nodes.map((node) => ({
      node,
      minimum: portClearance(node.ports),
      measureWidth: node.width === undefined,
      measureHeight: node.height === undefined || !!node.fitContent,
    })),
  )
  const measuredNodes = createMemo(() =>
    nodes().map(({ node, minimum, measureHeight }) => {
      const size = nodeSizes().get(node.id)
      return {
        ...node,
        width: node.width ?? Math.max(size?.width ?? 160, minimum.width),
        height:
          measureHeight && size
            ? Math.max(size.height, minimum.height)
            : (node.height ?? Math.max(32, minimum.height)),
      }
    }),
  )
  const [edgeLabelSizes, setEdgeLabelSizes] = createSignal<
    ReadonlyMap<string, NodeSize>
  >(new Map())
  const layoutOptions = () => {
    const options = typeof props.layout === 'object' ? props.layout : {}
    if (!props.renderEdgeTooltip) return options
    return {
      ...options,
      rankGap: Math.max(
        options.rankGap ?? defaultRankGap,
        ...props.edges.map(
          (edge) => (edgeLabelSizes().get(edge.id)?.width ?? 0) + 2 * inset(),
        ),
      ),
    }
  }
  const positionedNodes = createMemo(() =>
    props.layout && props.layout !== 'manual'
      ? layoutDiagram(measuredNodes(), props.edges, layoutOptions())
      : measuredNodes(),
  )
  const acceptedGraph = createMemo(() =>
    prepareDiagram(positionedNodes(), props.edges),
  )
  const measureNode = (id: string, size: NodeSize) => {
    if (size.width <= 0 || size.height <= 0) return
    setNodeSizes((previous) => {
      const current = previous.get(id)
      return current?.width === size.width && current.height === size.height
        ? previous
        : new Map(previous).set(id, size)
    })
  }
  const height = () => Math.max(160, props.height ?? 420)
  const measuredWidth = () =>
    width() ?? Math.max(160, props.initialWidth ?? 640)
  const measuredHeight = () => canvasHeight() ?? height()
  const fittedView = createMemo(() =>
    fitDiagram(
      acceptedGraph().bounds,
      measuredWidth(),
      measuredHeight(),
      inset(),
    ),
  )
  const view = createMemo(() => manualView() ?? fittedView())
  createEffect(
    () => (manualView() ? undefined : fittedView()),
    (fitted) => {
      if (fitted) resetScroll()
    },
  )
  const selected = (kind: DiagramSelection['kind'], key: string) =>
    props.selection?.kind === kind && props.selection.id === key
  const select = (kind: DiagramSelection['kind'], key: string) =>
    props.onSelectionChange?.({ kind, id: key })
  const disconnectSelection = (event: KeyboardEvent) => {
    if (
      event.key !== 'Delete' ||
      event.defaultPrevented ||
      isCompositionKey(event) ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey ||
      !props.onDisconnect ||
      !props.selection
    )
      return
    event.preventDefault()
    if (event.repeat) return
    if (props.selection.kind === 'edge') surface?.focus({ preventScroll: true })
    props.onDisconnect(props.selection)
  }
  const zoom = (factor: number) =>
    setManualView(
      zoomDiagram(
        view(),
        view().zoom * factor,
        measuredWidth() / 2,
        measuredHeight() / 2,
      ),
    )
  const pan = (x: number, y: number) =>
    setManualView({ ...view(), x: view().x + x, y: view().y + y })
  const reveal = (x: number, y: number, w: number, h: number) => {
    // Measurement can finish after focus moves to a node. Keep automatic fit
    // active until the user pans or zooms.
    if (!manualView()) {
      resetScroll()
      return
    }
    const current = view()
    const left = x * current.zoom + current.x - (surface?.scrollLeft ?? 0)
    const top = y * current.zoom + current.y - (surface?.scrollTop ?? 0)
    const right = left + w * current.zoom
    const bottom = top + h * current.zoom
    const dx =
      left < 8
        ? 8 - left
        : right > measuredWidth() - 8
          ? measuredWidth() - 8 - right
          : 0
    const dy =
      top < 8
        ? 8 - top
        : bottom > measuredHeight() - 8
          ? measuredHeight() - 8 - bottom
          : 0
    if (dx || dy)
      setManualView({ ...current, x: current.x + dx, y: current.y + dy })
  }
  const toGraphPoint = (point: Point): Point => {
    const bounds = surface?.getBoundingClientRect()
    const current = view()
    return {
      x:
        (point.x -
          (bounds?.left ?? 0) -
          (surface?.clientLeft ?? 0) -
          current.x +
          (surface?.scrollLeft ?? 0)) /
        current.zoom,
      y:
        (point.y -
          (bounds?.top ?? 0) -
          (surface?.clientTop ?? 0) -
          current.y +
          (surface?.scrollTop ?? 0)) /
        current.zoom,
    }
  }
  const revision = createMemo(() => ({
    nodes: positionedNodes(),
    edges: props.edges,
    layout: props.layout,
  }))
  const pinView = () => setManualView(view())
  const movable = () =>
    !!props.onNodeMove && (!props.layout || props.layout === 'manual')
  const nodeMove = createNodeMove({
    get nodes() {
      return [...acceptedGraph().byId.values()]
    },
    get disabled() {
      return !movable()
    },
    get revision() {
      return revision()
    },
    toGraphPoint,
    onStart: pinView,
    onMove: (move) => props.onNodeMove?.(move),
  })
  const graph = createMemo(() => {
    const move = nodeMove.preview()
    return move
      ? prepareDiagram(
          positionedNodes().map((node) =>
            node.id === move.nodeId ? { ...node, x: move.x, y: move.y } : node,
          ),
          props.edges,
        )
      : acceptedGraph()
  })
  const ports = createMemo<DiagramConnectionPort[]>(() => {
    if (!props.onConnect) return []
    const byId = acceptedGraph().byId
    return [...byId.values()].flatMap((node) =>
      (node.ports ?? []).flatMap((port) =>
        port.direction
          ? [
              {
                ...endpoint({ node: node.id, port: port.id }, 'right', byId),
                node: node.id,
                port: port.id,
                direction: port.direction,
              },
            ]
          : [],
      ),
    )
  })
  const connection = createPortConnection({
    get ports() {
      return ports()
    },
    get disabled() {
      return !props.onConnect
    },
    get revision() {
      return revision()
    },
    toGraphPoint,
    canConnect: (request) => props.canConnect?.(request) ?? true,
    onConnect: (request) => props.onConnect?.(request),
    containsPoint: (point) => {
      const bounds = surface?.getBoundingClientRect()
      return (
        !!bounds &&
        point.x >= bounds.left &&
        point.x <= bounds.right &&
        point.y >= bounds.top &&
        point.y <= bounds.bottom
      )
    },
    onStart: pinView,
    reveal: (port) => {
      const node = acceptedGraph().byId.get(port.node)
      if (node) reveal(node.x, node.y, node.width, node.height)
    },
  })
  const spatial = createSpatialFocus({
    items: () =>
      surface
        ? [...surface.querySelectorAll<HTMLElement>('[data-diagram-focus]')]
        : [],
    get disabled() {
      return !!nodeMove.scope.operation() || !!connection.preview()
    },
    focus: (element) => element.focus({ preventScroll: true }),
  })
  const status = () => {
    const draft = connection.preview()
    if (!draft) return ''
    return draft.target
      ? `${draft.source.label} to ${draft.target.label}`
      : `Connecting from ${draft.source.label}. Choose an input port.`
  }
  let drag:
    { id: number; x: number; y: number; view: DiagramViewport } | undefined
  onSettled(() => {
    if (!surface) return
    const element = surface
    const measure = () => {
      if (element.clientWidth > 0) setWidth(element.clientWidth)
      if (element.clientHeight > 0) setCanvasHeight(element.clientHeight)
      if (radiusProbe) {
        const bounds = radiusProbe.getBoundingClientRect()
        setCornerRadius(bounds.width)
        setInset(bounds.height)
      }
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    if (radiusProbe) observer.observe(radiusProbe)
    const wheel = (event: WheelEvent) => {
      if (!event.ctrlKey && !event.metaKey) return
      event.preventDefault()
      if (nodeMove.scope.operation() || connection.scope.operation()) return
      const bounds = element.getBoundingClientRect()
      setManualView(
        zoomDiagram(
          view(),
          view().zoom * Math.exp(-event.deltaY * 0.002),
          event.clientX - bounds.left,
          event.clientY - bounds.top,
        ),
      )
    }
    const pointerdown = () => {
      if (connection.keyboardActive()) connection.cancel()
    }
    element.addEventListener('pointerdown', pointerdown, true)
    element.addEventListener('wheel', wheel, { passive: false })
    return () => {
      observer.disconnect()
      element.removeEventListener('pointerdown', pointerdown, true)
      element.removeEventListener('wheel', wheel)
      if (drag && element.hasPointerCapture?.(drag.id))
        element.releasePointerCapture(drag.id)
      drag = undefined
    }
  })
  function Navigation() {
    return (
      <>
        <div
          class="ui-diagram-controls ui-action-bar"
          data-size="normal"
          role="group"
          aria-label={`${props.label} navigation`}
        >
          <Button kind="icon" onClick={() => zoom(1.25)} aria-label="Zoom in">
            +
          </Button>
          <Button kind="icon" onClick={() => zoom(0.8)} aria-label="Zoom out">
            −
          </Button>
          <Button onClick={fit}>Fit diagram</Button>
          <Button kind="icon" onClick={() => pan(60, 0)} aria-label="Pan left">
            ←
          </Button>
          <Button
            kind="icon"
            onClick={() => pan(-60, 0)}
            aria-label="Pan right"
          >
            →
          </Button>
          <Button kind="icon" onClick={() => pan(0, 60)} aria-label="Pan up">
            ↑
          </Button>
          <Button kind="icon" onClick={() => pan(0, -60)} aria-label="Pan down">
            ↓
          </Button>
          <output class="ui-system-label" aria-label="Diagram zoom">
            {Math.round(view().zoom * 100)}%
          </output>
        </div>
        <p id={`${id}-help`} class="ui-diagram-help">
          Drag the background to pan. Use Ctrl + wheel to zoom. Focus the canvas
          and use arrow keys to pan, + or − to zoom, and Home to fit. Focus a
          node and use arrows to move to nearby nodes.
          <Show when={movable()}> Drag a node to move it.</Show>
          <Show when={props.onConnect}>
            {' '}
            Drag an output port to an input port, or focus a node, press C, use
            arrows to choose an input, and press Enter.
          </Show>
          <Show when={movable() || props.onConnect}>
            {' '}
            Escape cancels a preview.
          </Show>
          <Show when={props.onDisconnect}>
            {' '}
            Select a node or edge and press Delete to remove links.
          </Show>
        </p>
      </>
    )
  }
  return (
    <section
      data-ui=""
      class={styledClasses('ui-diagram', props.class)}
      aria-label={props.label}
    >
      <Show when={props.controlsPosition !== 'after'}>
        <Navigation />
      </Show>
      <div
        ref={(element) => {
          surface = element
          nodeMove.surfaceRef(element)
        }}
        class="ui-diagram-surface"
        role="group"
        aria-label={`${props.label} canvas`}
        aria-describedby={`${id}-help`}
        tabindex={0}
        style={{ height: `${height()}px` }}
        onKeyDown={(event) => {
          const target = event.target
          const node = target.matches('[data-diagram-focus]')
            ? target.closest<HTMLElement>('[data-diagram-node]')
            : undefined
          const canvasAction =
            target === event.currentTarget ||
            !!node ||
            target.matches('[data-diagram-edge], [data-diagram-edge-label]')
          if (event.defaultPrevented || isCompositionKey(event)) return
          if (!canvasAction) {
            if (event.key === 'Escape') props.onSelectionChange?.(null)
            return
          }
          if (connection.onKeyDown(event, node?.dataset.diagramNode)) return
          if (event.key === 'Escape') {
            if (nodeMove.scope.operation()) {
              event.preventDefault()
              nodeMove.cancel()
            } else props.onSelectionChange?.(null)
            return
          }
          if (connection.keyboardActive()) {
            if (
              event.key === 'Delete' ||
              ((event.ctrlKey || event.metaKey) &&
                ['z', 'y'].includes(event.key.toLowerCase()))
            )
              event.preventDefault()
            return
          }
          disconnectSelection(event)
          if (event.defaultPrevented) return
          if (spatial.onKeyDown(event)) return
          if (target !== event.currentTarget) return
          const directions: Record<string, [number, number]> = {
            ArrowLeft: [60, 0],
            ArrowRight: [-60, 0],
            ArrowUp: [0, 60],
            ArrowDown: [0, -60],
          }
          const move = directions[event.key]
          if (move) {
            event.preventDefault()
            pan(...move)
          } else if (event.key === '+' || event.key === '=') {
            event.preventDefault()
            zoom(1.25)
          } else if (event.key === '-') {
            event.preventDefault()
            zoom(0.8)
          } else if (event.key === 'Home') {
            event.preventDefault()
            fit()
          }
        }}
        onFocusOut={(event) => {
          if (
            connection.keyboardActive() &&
            !(
              event.relatedTarget instanceof Node &&
              event.currentTarget.contains(event.relatedTarget)
            )
          )
            connection.cancel()
        }}
        onPointerDown={(event) => {
          if (
            event.button !== 0 ||
            event.target.closest(
              '[data-diagram-node], [data-diagram-edge], [data-diagram-edge-label]',
            )
          )
            return
          drag = {
            id: event.pointerId,
            x: event.clientX,
            y: event.clientY,
            view: view(),
          }
          event.currentTarget.setPointerCapture(event.pointerId)
          event.currentTarget.focus()
        }}
        onPointerMove={(event) => {
          if (!drag || drag.id !== event.pointerId) return
          setManualView({
            ...drag.view,
            x: drag.view.x + event.clientX - drag.x,
            y: drag.view.y + event.clientY - drag.y,
          })
        }}
        onPointerUp={(event) => {
          if (drag?.id !== event.pointerId) return
          if (event.currentTarget.hasPointerCapture(event.pointerId))
            event.currentTarget.releasePointerCapture(event.pointerId)
          drag = undefined
        }}
        onPointerCancel={() => {
          drag = undefined
        }}
        onLostPointerCapture={() => {
          drag = undefined
        }}
      >
        <span
          class="ui-diagram-radius-probe"
          aria-hidden="true"
          ref={(element) => {
            radiusProbe = element
          }}
        />
        <Show
          when={props.nodes.length}
          fallback={<p class="ui-diagram-empty">No diagram records</p>}
        >
          <div
            class="ui-diagram-world"
            style={{
              transform: `translate(${view().x}px, ${view().y}px) scale(${view().zoom})`,
            }}
          >
            <svg
              class="ui-diagram-edges ui-diagram-definitions"
              aria-hidden="true"
            >
              <defs>
                <marker
                  id={`${id}-arrow`}
                  viewBox="0 0 10 10"
                  refX="9"
                  refY="5"
                  markerUnits="userSpaceOnUse"
                  markerWidth="10"
                  markerHeight="10"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 0 L 10 5 L 0 10 z" fill="context-stroke" />
                </marker>
              </defs>
            </svg>
            <For each={graph().paths} keyed={(row) => row.edge.id}>
              {(row) => {
                const path = createMemo(() => row().path(cornerRadius()))
                const hasLabel = () =>
                  props.showEdgeLabels !== false && !!row().edge.label
                const tooltip = () => hasLabel() && props.renderEdgeTooltip
                const focus = () =>
                  reveal(row().labelX - 60, row().labelY - 20, 120, 40)
                const activate = () => select('edge', row().edge.id)
                const arrow = () =>
                  props.showArrowheads === false ||
                  graph().byId.get(row().edge.target.node)?.junction
                    ? undefined
                    : `url(#${id}-arrow)`
                return (
                  <>
                    <svg
                      class="ui-diagram-edges"
                      data-diagram-edge={row().edge.id}
                      data-selected={
                        selected('edge', row().edge.id) ? '' : undefined
                      }
                      role={tooltip() ? undefined : 'button'}
                      aria-hidden={tooltip() ? 'true' : undefined}
                      onFocus={focus}
                      tabindex={tooltip() ? -1 : 0}
                      aria-label={tooltip() ? undefined : row().description}
                      aria-pressed={
                        tooltip()
                          ? undefined
                          : selected('edge', row().edge.id)
                            ? 'true'
                            : 'false'
                      }
                      onClick={activate}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter' || event.key === ' ') {
                          event.preventDefault()
                          select('edge', row().edge.id)
                        }
                      }}
                    >
                      <path class="ui-diagram-edge-hit" d={path()} />
                      <Show when={selected('edge', row().edge.id)}>
                        <path
                          class="ui-diagram-edge-halo ui-diagram-edge-halo-blur"
                          d={path()}
                          marker-end={arrow()}
                          aria-hidden="true"
                        />
                        <path
                          class="ui-diagram-edge-halo ui-diagram-edge-halo-core"
                          d={path()}
                          marker-end={arrow()}
                          aria-hidden="true"
                        />
                      </Show>
                      <path
                        class="ui-diagram-edge-line"
                        d={path()}
                        marker-end={arrow()}
                      />
                      <Show
                        when={hasLabel() && !tooltip() && row().labelVisible}
                      >
                        <rect
                          class="ui-diagram-edge-label-background"
                          x={row().labelX - row().labelWidth / 2}
                          y={row().labelY - 22}
                          width={row().labelWidth}
                          height={20}
                        />
                        <text
                          class="ui-diagram-edge-label ui-system-label"
                          x={row().labelX}
                          y={row().labelY - 8}
                          text-anchor="middle"
                        >
                          {row().edge.label}
                        </text>
                      </Show>
                    </svg>
                    <Show when={tooltip()} keyed>
                      {(render) => (
                        <DiagramEdgeLabel
                          id={row().edge.id}
                          label={row().edge.label}
                          description={row().description}
                          x={row().labelX}
                          y={row().labelY}
                          selected={selected('edge', row().edge.id)}
                          onFocus={focus}
                          onSelect={activate}
                          onMeasure={(size) =>
                            setEdgeLabelSizes((previous) => {
                              const current = previous.get(row().edge.id)
                              return current?.width === size.width &&
                                current.height === size.height
                                ? previous
                                : new Map(previous).set(row().edge.id, size)
                            })
                          }
                          details={() =>
                            render({
                              get edge() {
                                return row().edge
                              },
                            })
                          }
                        />
                      )}
                    </Show>
                  </>
                )
              }}
            </For>
            <Show when={connection.preview()}>
              {(draft) => (
                <svg
                  class="ui-diagram-edges ui-diagram-wire-preview"
                  aria-hidden="true"
                >
                  <path
                    class="ui-diagram-edge-line"
                    d={connectionPreviewPath(
                      draft().source,
                      draft().target ?? draft().point,
                    )}
                  />
                </svg>
              )}
            </Show>
            <For each={nodes()} keyed={({ node }) => node.id}>
              {(row) => {
                const positioned = () => graph().byId.get(row().node.id)!
                return (
                  <DiagramNodeBox
                    node={positioned()}
                    move={nodeMove}
                    movable={movable()}
                    connection={connection}
                    portFor={(port) =>
                      ports().find(
                        (value) =>
                          value.node === positioned().id &&
                          value.port === port.id,
                      )
                    }
                    minimum={row().minimum}
                    measureWidth={row().measureWidth}
                    measureHeight={row().measureHeight}
                    selected={selected('node', row().node.id)}
                    kind={props.nodeKind?.(positioned())}
                    caption={props.nodeCaption?.(positioned())}
                    status={props.nodeStatus?.(positioned())}
                    render={props.renderNode}
                    title={props.renderNodeTitle}
                    summary={props.renderNodeSummary}
                    tooltip={props.renderNodeTooltip}
                    onMeasure={(size) => measureNode(row().node.id, size)}
                    onFocus={() => {
                      const { x, y, width, height } = positioned()
                      reveal(x, y, width, height)
                    }}
                    onSelect={() => select('node', row().node.id)}
                  />
                )
              }}
            </For>
          </div>
        </Show>
      </div>
      <Show when={props.controlsPosition === 'after'}>
        <Navigation />
      </Show>
      <Show when={props.onConnect}>
        <span role="status" class="ui-diagram-help">
          {status()}
        </span>
      </Show>
      <Collapsible
        class="ui-diagram-description"
        summary="Diagram records and relationships"
      >
        <ul>
          <For
            each={props.nodes.filter((node) => !node.junction)}
            keyed={(node) => node.id}
          >
            {(node) => (
              <li>
                <Button
                  variant="ghost"
                  aria-pressed={selected('node', node().id) ? 'true' : 'false'}
                  onClick={() => select('node', node().id)}
                  onKeyDown={disconnectSelection}
                >
                  {node().label}
                </Button>
                <Show when={node().ports?.length}>
                  <span>
                    Connection points:{' '}
                    {node()
                      .ports?.map((port) => port.label)
                      .join(', ')}
                  </span>
                </Show>
              </li>
            )}
          </For>
        </ul>
        <ul>
          <For each={graph().paths} keyed={(row) => row.edge.id}>
            {(row) => (
              <li>
                <Button
                  variant="ghost"
                  aria-pressed={
                    selected('edge', row().edge.id) ? 'true' : 'false'
                  }
                  onClick={() => select('edge', row().edge.id)}
                  onKeyDown={disconnectSelection}
                >
                  {row().description}
                </Button>
              </li>
            )}
          </For>
        </ul>
      </Collapsible>
    </section>
  )
}

function DiagramEdgeLabel(props: {
  id: string
  label: string
  description: string
  x: number
  y: number
  selected: boolean
  onFocus: () => void
  onSelect: () => void
  onMeasure: (size: NodeSize) => void
  details: () => ReturnType<NonNullable<DiagramProps['renderEdgeTooltip']>>
}) {
  const [element, setElement] = createSignal<HTMLElement>()
  createEffect(element, (node) => observeDiagramSize(node, props.onMeasure))
  return (
    <Tooltip.Root placement="right-start">
      <Tooltip.Trigger
        ref={setElement}
        kind="embedded"
        class="ui-diagram-edge-tooltip-label"
        data-diagram-edge-label={props.id}
        aria-label={props.description}
        aria-pressed={props.selected ? 'true' : 'false'}
        style={{ left: `${props.x}px`, top: `${props.y}px` }}
        onFocus={props.onFocus}
        onClick={props.onSelect}
      >
        <span class="ui-system-label">{props.label}</span>
      </Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content>{props.details()}</Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  )
}

function DiagramNodeBox<N>(props: {
  node: DiagramNode<N>
  move: ReturnType<typeof createNodeMove>
  movable: boolean
  connection: ReturnType<typeof createPortConnection>
  portFor: (port: DiagramPort) => DiagramConnectionPort | undefined
  minimum: NodeSize
  render: DiagramProps<N>['renderNode']
  title: DiagramProps<N>['renderNodeTitle']
  summary: DiagramProps<N>['renderNodeSummary']
  tooltip: DiagramProps<N>['renderNodeTooltip']
  kind?: string
  caption?: string
  status?: 'active' | 'complete'
  selected: boolean
  measureWidth: boolean
  measureHeight: boolean
  onMeasure: (size: NodeSize) => void
  onFocus: () => void
  onSelect: () => void
}) {
  const [element, setElement] = createSignal<HTMLElement>()
  const move = props.move.register(
    () => props.node,
    (event) => {
      const target = event.target
      if (!(target instanceof Element)) return false
      const root = element()
      const control = target.closest(
        'button, a[href], input, textarea, select, [contenteditable], [tabindex], [role="button"], [data-diagram-port]',
      )
      return (
        !control ||
        !root?.contains(control) ||
        control === root ||
        control.matches('.ui-diagram-node-title')
      )
    },
  )
  createEffect(
    () => props.movable && !props.node.junction && element(),
    (node) => {
      move.ref(node || undefined)
    },
  )
  createEffect(
    () => (props.measureWidth || props.measureHeight) && element(),
    (node) => observeDiagramSize(node || undefined, props.onMeasure),
  )
  const label = () =>
    [`Inspect ${props.node.label}`, props.caption, props.status]
      .filter(Boolean)
      .join(', ')
  const title = () => (
    <>
      <Show when={props.caption}>
        <span class="ui-diagram-node-caption ui-system-label">
          {props.caption}
        </span>
      </Show>
      <span class="ui-diagram-node-label">
        {props.title
          ? props.title({
              get node() {
                return props.node
              },
            })
          : props.node.label}
      </span>
      {props.summary?.({
        get node() {
          return props.node
        },
      })}
    </>
  )
  const pressed = () => (props.selected ? 'true' : 'false')
  const nodeElement = (withTooltip: boolean) => (
    <Dynamic
      component={
        withTooltip ? Tooltip.Trigger : props.render ? 'div' : 'button'
      }
      ref={setElement}
      type={props.render ? undefined : 'button'}
      class="ui-diagram-node"
      data-ui-action="diagram-node"
      data-diagram-node={props.node.id}
      data-diagram-focus={props.render ? undefined : ''}
      data-movable={props.movable || undefined}
      data-dragging={move.dragging() || undefined}
      data-diagram-node-kind={props.kind}
      data-captioned={props.caption || props.summary ? '' : undefined}
      data-node-status={props.status}
      data-fit-content={props.measureHeight ? '' : undefined}
      data-selected={props.selected ? '' : undefined}
      aria-label={props.render ? undefined : label()}
      aria-pressed={props.render ? undefined : pressed()}
      onFocus={props.render ? undefined : props.onFocus}
      onClick={props.render ? undefined : props.onSelect}
      style={{
        left: `${props.node.x}px`,
        top: `${props.node.y}px`,
        width: props.measureWidth ? 'max-content' : `${props.node.width}px`,
        height: props.measureHeight ? 'auto' : `${props.node.height}px`,
        'min-width': props.measureWidth
          ? `${props.minimum.width}px`
          : undefined,
        'min-height': props.measureHeight
          ? `${props.minimum.height}px`
          : undefined,
      }}
    >
      <Show when={props.render} keyed fallback={title()}>
        {(render) => (
          <>
            <button
              type="button"
              class="ui-diagram-node-title"
              data-diagram-focus=""
              aria-label={label()}
              aria-pressed={pressed()}
              onFocus={props.onFocus}
              onClick={props.onSelect}
            >
              {title()}
            </button>
            <div class="ui-diagram-node-content">
              {render({
                get node() {
                  return props.node
                },
              })}
            </div>
          </>
        )}
      </Show>
      <For each={props.node.ports ?? []}>
        {(port) => (
          <>
            <Show when={port.showLabel}>
              <span
                class="ui-diagram-port-label"
                data-diagram-port-label={port.id}
                data-side={port.side}
                style={{
                  left:
                    port.side === 'left'
                      ? '12px'
                      : port.side === 'right'
                        ? undefined
                        : `${port.offset}px`,
                  right: port.side === 'right' ? '12px' : undefined,
                  top:
                    port.side === 'top'
                      ? '8px'
                      : port.side === 'bottom'
                        ? undefined
                        : `${port.offset}px`,
                  bottom: port.side === 'bottom' ? '8px' : undefined,
                }}
              >
                {port.label}
              </span>
            </Show>
            <DiagramPortDot
              port={port}
              connection={props.connection}
              value={() => props.portFor(port)}
            />
          </>
        )}
      </For>
    </Dynamic>
  )
  return (
    <Show
      when={!props.node.junction}
      fallback={
        <span
          ref={setElement}
          class="ui-diagram-junction"
          data-diagram-node={props.node.id}
          aria-hidden="true"
          style={{
            left: `${props.node.x}px`,
            top: `${props.node.y}px`,
            width: props.measureWidth ? undefined : `${props.node.width}px`,
            height: props.measureHeight ? undefined : `${props.node.height}px`,
          }}
        />
      }
    >
      <Show
        when={!props.render && props.tooltip}
        keyed
        fallback={nodeElement(false)}
      >
        {(tooltip) => (
          <Tooltip.Root placement="right-start">
            {nodeElement(true)}
            <Tooltip.Portal>
              <Tooltip.Content>
                {tooltip({
                  get node() {
                    return props.node
                  },
                })}
              </Tooltip.Content>
            </Tooltip.Portal>
          </Tooltip.Root>
        )}
      </Show>
    </Show>
  )
}

function DiagramPortDot(props: {
  port: DiagramPort
  connection: ReturnType<typeof createPortConnection>
  value: () => DiagramConnectionPort | undefined
}) {
  const registration = props.connection.register(props.value)
  return (
    <span
      ref={registration.ref}
      class="ui-diagram-port"
      aria-hidden="true"
      title={props.port.label}
      data-diagram-port={props.port.id}
      data-port-direction={props.port.direction}
      data-connectable={props.value() ? '' : undefined}
      data-connect={registration.role()}
      style={{
        left:
          props.port.side === 'left'
            ? '0'
            : props.port.side === 'right'
              ? '100%'
              : `${props.port.offset}px`,
        top:
          props.port.side === 'top'
            ? '0'
            : props.port.side === 'bottom'
              ? '100%'
              : `${props.port.offset}px`,
      }}
    />
  )
}
