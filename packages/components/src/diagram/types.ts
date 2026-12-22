import type { JSX } from '@solidjs/web'
import type { ClassValue } from '../internal/classes'

export type DiagramPort = Readonly<{
  id: string
  label: string
  side: 'left' | 'right' | 'top' | 'bottom'
  /** Distance from the top or left edge, in graph units. */
  offset: number
  /** Enable connection gestures for this port when Diagram is editable. */
  direction?: 'input' | 'output'
  /** Show the port label inside the node beside its connection point. */
  showLabel?: boolean
}>
export type DiagramNode<T = unknown> = Readonly<{
  id: string
  label: string
  x: number
  y: number
  width: number
  height: number
  /** Use intrinsic content height; height remains the server-rendering fallback. */
  fitContent?: boolean
  /** Display a small, non-interactive junction for branches. */
  junction?: boolean
  ports?: readonly DiagramPort[]
  data: T
}>
export type DiagramLayoutOptions = Readonly<{
  /** Space between nodes in the same column, in graph units. Default: 48. */
  nodeGap?: number
  /** Space between columns, in graph units. Default: 120. */
  rankGap?: number
}>
/** Input coordinates can be omitted when automatic layout is enabled. */
export type DiagramInputNode<T = unknown> = Omit<DiagramNode<T>, 'x' | 'y'> &
  Readonly<{ x?: number; y?: number }>
export type DiagramEndpoint = Readonly<{ node: string; port?: string }>
export type DiagramPortEndpoint = Readonly<{ node: string; port: string }>
export type DiagramConnection = Readonly<{
  source: DiagramPortEndpoint
  target: DiagramPortEndpoint
}>
export type DiagramNodeMove = Readonly<{ nodeId: string; x: number; y: number }>
export type DiagramEdge<T = unknown> = Readonly<{
  id: string
  label: string
  source: DiagramEndpoint
  target: DiagramEndpoint
  type?: 'bezier' | 'straight' | 'step'
  data: T
}>
export type DiagramSelection = Readonly<{
  kind: 'node' | 'edge'
  id: string
}>
export type DiagramViewport = Readonly<{ x: number; y: number; zoom: number }>
export type DiagramNodeContext<N = unknown> = { readonly node: DiagramNode<N> }
export type DiagramProps<N = unknown, E = unknown> = {
  label: string
  /** Omit a dimension to measure it from the rendered content. */
  nodes: readonly (Omit<DiagramInputNode<N>, 'width' | 'height'> &
    Partial<Pick<DiagramInputNode<N>, 'width' | 'height'>>)[]
  edges: readonly DiagramEdge<E>[]
  /** Manual placement is the default. Automatic layout never changes source records. */
  layout?: 'manual' | 'auto' | DiagramLayoutOptions
  /** Fit the measured graph again when this value changes. */
  fitKey?: unknown
  /** Accepted selection. The application can accept or reject each request. */
  selection?: DiagramSelection | null
  onSelectionChange?: (selection: DiagramSelection | null) => void
  /** Request a manual-layout node position after a completed drag. */
  onNodeMove?: (move: DiagramNodeMove) => void
  /** Opt into wire gestures and accept or reject a connection request. */
  onConnect?: (connection: DiagramConnection) => void
  canConnect?: (connection: DiagramConnection) => boolean
  /** Request removal of the selected edge or all links of the selected node. */
  onDisconnect?: (selection: DiagramSelection) => void
  /** Hide visible connection labels while preserving accessible descriptions. */
  showEdgeLabels?: boolean
  /** Hide arrowheads while keeping edges selectable. */
  showArrowheads?: boolean
  /** Place navigation and keyboard help below the canvas. */
  controlsPosition?: 'before' | 'after'
  /** Optional compact label above the node title. */
  nodeCaption?: (node: DiagramNode<N>) => string | undefined
  /** Presentation of an externally controlled activity state. */
  nodeStatus?: (node: DiagramNode<N>) => 'active' | 'complete' | undefined
  /** Mark the node with a semantic kind for application styling. */
  nodeKind?: (node: DiagramNode<N>) => string | undefined
  renderNode?: (context: DiagramNodeContext<N>) => JSX.Element
  /** Custom content for the node title. */
  renderNodeTitle?: (context: DiagramNodeContext<N>) => JSX.Element
  /** Additional non-interactive content inside a node's button. */
  renderNodeSummary?: (context: DiagramNodeContext<N>) => JSX.Element
  /** Details for a summary node on hover and keyboard focus. */
  renderNodeTooltip?: (context: DiagramNodeContext<N>) => JSX.Element
  /** Details on hover and keyboard focus of a labeled connection. */
  renderEdgeTooltip?: (context: {
    readonly edge: DiagramEdge<E>
  }) => JSX.Element
  height?: number
  /** Initial viewport width for server rendering, before browser measurement. */
  initialWidth?: number
  class?: ClassValue
}
