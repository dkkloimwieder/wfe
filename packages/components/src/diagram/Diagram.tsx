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
import { styledClasses } from '../internal/classes'
import { layoutDiagram } from './layout'
import { prepareDiagram, fitDiagram, zoomDiagram } from './geometry'
import type {
  DiagramNode,
  DiagramProps,
  DiagramSelection,
  DiagramViewport,
} from './types'

type NodeSize = Pick<DiagramNode, 'width' | 'height'>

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

/** Read-only graph presentation. Navigation never changes application records. */
export function Diagram<N, E>(props: DiagramProps<N, E>) {
  const id = createUniqueId()
  let surface: HTMLDivElement | undefined
  let radiusProbe: HTMLSpanElement | undefined
  const [cornerRadius, setCornerRadius] = createSignal(0)
  const [width, setWidth] = createSignal<number>()
  const [manualView, setManualView] = createSignal<DiagramViewport>()
  createEffect(
    () => props.layout,
    () => {
      setManualView(undefined)
    },
    { defer: true },
  )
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
  const positionedNodes = createMemo(() =>
    props.layout && props.layout !== 'manual'
      ? layoutDiagram(
          measuredNodes(),
          props.edges,
          props.layout === 'auto' ? {} : props.layout,
        )
      : measuredNodes(),
  )
  const graph = createMemo(() => prepareDiagram(positionedNodes(), props.edges))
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
  const view = createMemo(
    () => manualView() ?? fitDiagram(graph().bounds, measuredWidth(), height()),
  )
  const selected = (kind: DiagramSelection['kind'], key: string) =>
    props.selection?.kind === kind && props.selection.id === key
  const select = (kind: DiagramSelection['kind'], key: string) =>
    props.onSelectionChange?.({ kind, id: key })
  const zoom = (factor: number) =>
    setManualView(
      zoomDiagram(
        view(),
        view().zoom * factor,
        measuredWidth() / 2,
        height() / 2,
      ),
    )
  const pan = (x: number, y: number) =>
    setManualView({ ...view(), x: view().x + x, y: view().y + y })
  const reveal = (x: number, y: number, w: number, h: number) => {
    const current = view()
    const left = x * current.zoom + current.x
    const top = y * current.zoom + current.y
    const right = left + w * current.zoom
    const bottom = top + h * current.zoom
    const dx =
      left < 8
        ? 8 - left
        : right > measuredWidth() - 8
          ? measuredWidth() - 8 - right
          : 0
    const dy =
      top < 8 ? 8 - top : bottom > height() - 8 ? height() - 8 - bottom : 0
    if (dx || dy)
      setManualView({ ...current, x: current.x + dx, y: current.y + dy })
  }
  let drag:
    { id: number; x: number; y: number; view: DiagramViewport } | undefined
  onSettled(() => {
    if (!surface) return
    const element = surface
    const measure = () => {
      if (element.clientWidth > 0) setWidth(element.clientWidth)
      if (radiusProbe)
        setCornerRadius(radiusProbe.getBoundingClientRect().width)
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    if (radiusProbe) observer.observe(radiusProbe)
    const wheel = (event: WheelEvent) => {
      if (!event.ctrlKey && !event.metaKey) return
      event.preventDefault()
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
    element.addEventListener('wheel', wheel, { passive: false })
    return () => {
      observer.disconnect()
      element.removeEventListener('wheel', wheel)
      if (drag && element.hasPointerCapture?.(drag.id))
        element.releasePointerCapture(drag.id)
      drag = undefined
    }
  })
  return (
    <section
      data-ui=""
      class={styledClasses('ui-diagram', props.class)}
      aria-label={props.label}
    >
      <div
        class="ui-diagram-controls"
        role="group"
        aria-label={`${props.label} navigation`}
      >
        <Button onClick={() => zoom(1.25)} aria-label="Zoom in">
          +
        </Button>
        <Button onClick={() => zoom(0.8)} aria-label="Zoom out">
          −
        </Button>
        <Button onClick={() => setManualView(undefined)}>Fit diagram</Button>
        <Button onClick={() => pan(60, 0)} aria-label="Pan left">
          ←
        </Button>
        <Button onClick={() => pan(-60, 0)} aria-label="Pan right">
          →
        </Button>
        <Button onClick={() => pan(0, 60)} aria-label="Pan up">
          ↑
        </Button>
        <Button onClick={() => pan(0, -60)} aria-label="Pan down">
          ↓
        </Button>
        <output aria-label="Diagram zoom">
          {Math.round(view().zoom * 100)}%
        </output>
      </div>
      <p id={`${id}-help`} class="ui-diagram-help">
        Drag the background to pan. Use Ctrl + wheel to zoom. Focus the canvas
        and use arrow keys to pan, + or − to zoom, and Home to fit.
      </p>
      <div
        ref={(element) => {
          surface = element
        }}
        class="ui-diagram-surface"
        role="group"
        aria-label={`${props.label} canvas`}
        aria-describedby={`${id}-help`}
        tabindex={0}
        style={{ height: `${height()}px` }}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            props.onSelectionChange?.(null)
            return
          }
          if (event.target !== event.currentTarget) return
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
            setManualView(undefined)
          }
        }}
        onPointerDown={(event) => {
          if (
            event.button !== 0 ||
            event.target.closest('[data-diagram-node], [data-diagram-edge]')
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
                return (
                  <svg
                    class="ui-diagram-edges"
                    data-diagram-edge={row().edge.id}
                    data-selected={
                      selected('edge', row().edge.id) ? '' : undefined
                    }
                    role="button"
                    onFocus={() =>
                      reveal(row().labelX - 60, row().labelY - 20, 120, 40)
                    }
                    tabindex={0}
                    aria-label={row().description}
                    aria-pressed={
                      selected('edge', row().edge.id) ? 'true' : 'false'
                    }
                    onClick={() => select('edge', row().edge.id)}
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
                        marker-end={`url(#${id}-arrow)`}
                        aria-hidden="true"
                      />
                      <path
                        class="ui-diagram-edge-halo ui-diagram-edge-halo-core"
                        d={path()}
                        marker-end={`url(#${id}-arrow)`}
                        aria-hidden="true"
                      />
                    </Show>
                    <path
                      class="ui-diagram-edge-line"
                      d={path()}
                      marker-end={`url(#${id}-arrow)`}
                    />
                    <Show
                      when={
                        props.showEdgeLabels !== false && row().labelVisible
                      }
                    >
                      <rect
                        class="ui-diagram-edge-label-background"
                        x={row().labelX - row().labelWidth / 2}
                        y={row().labelY - 22}
                        width={row().labelWidth}
                        height={20}
                      />
                      <text
                        class="ui-diagram-edge-label"
                        x={row().labelX}
                        y={row().labelY - 8}
                        text-anchor="middle"
                      >
                        {row().edge.label}
                      </text>
                    </Show>
                  </svg>
                )
              }}
            </For>
            <For each={nodes()} keyed={({ node }) => node.id}>
              {(row) => {
                const positioned = () => graph().byId.get(row().node.id)!
                return (
                  <DiagramNodeBox
                    node={positioned()}
                    minimum={row().minimum}
                    measureWidth={row().measureWidth}
                    measureHeight={row().measureHeight}
                    selected={selected('node', row().node.id)}
                    render={props.renderNode}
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
      <Collapsible
        class="ui-diagram-description"
        summary="Diagram records and relationships"
      >
        <ul>
          <For each={props.nodes} keyed={(node) => node.id}>
            {(node) => (
              <li>
                <Button
                  variant="ghost"
                  aria-pressed={selected('node', node().id) ? 'true' : 'false'}
                  onClick={() => select('node', node().id)}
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

function DiagramNodeBox<N>(props: {
  node: DiagramNode<N>
  minimum: NodeSize
  render: DiagramProps<N>['renderNode']
  selected: boolean
  measureWidth: boolean
  measureHeight: boolean
  onMeasure: (size: NodeSize) => void
  onFocus: () => void
  onSelect: () => void
}) {
  const [element, setElement] = createSignal<HTMLElement>()
  createEffect(
    () => (props.measureWidth || props.measureHeight) && element(),
    (node) => {
      if (!node) return
      const observer = new ResizeObserver(([entry]) => {
        const box = entry?.borderBoxSize[0]
        if (box)
          props.onMeasure({ width: box.inlineSize, height: box.blockSize })
      })
      observer.observe(node, { box: 'border-box' })
      return () => observer.disconnect()
    },
  )
  const label = () => `Inspect ${props.node.label}`
  const pressed = () => (props.selected ? 'true' : 'false')
  return (
    <Dynamic
      component={props.render ? 'div' : 'button'}
      ref={setElement}
      type={props.render ? undefined : 'button'}
      class="ui-diagram-node"
      data-ui-action="diagram-node"
      data-diagram-node={props.node.id}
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
      <Show
        when={props.render}
        keyed
        fallback={<span class="ui-diagram-node-label">{props.node.label}</span>}
      >
        {(render) => (
          <>
            <button
              type="button"
              class="ui-diagram-node-title"
              aria-label={label()}
              aria-pressed={pressed()}
              onFocus={props.onFocus}
              onClick={props.onSelect}
            >
              <span class="ui-diagram-node-label">{props.node.label}</span>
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
            <span
              class="ui-diagram-port"
              aria-hidden="true"
              title={port.label}
              style={{
                left:
                  port.side === 'left'
                    ? '0'
                    : port.side === 'right'
                      ? '100%'
                      : `${port.offset}px`,
                top:
                  port.side === 'top'
                    ? '0'
                    : port.side === 'bottom'
                      ? '100%'
                      : `${port.offset}px`,
              }}
            />
          </>
        )}
      </For>
    </Dynamic>
  )
}
