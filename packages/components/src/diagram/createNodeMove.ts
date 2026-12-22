import { dragActivationDistance } from '../dnd/internal'
import { createMemo, createSignal, latest } from 'solid-js'
import type { Accessor } from 'solid-js'
import { createDragDrop } from '../dnd/createDragDrop'
import {
  createDraggableRegistration,
  createDroppableRegistration,
} from '../dnd/registrations'
import type {
  DragOperation,
  DragDropScope,
  DraggableRegistration,
} from '../dnd'
import type { DiagramNode, DiagramNodeMove } from './types'
import type { Point } from './routing'

export interface NodeMoveOptions {
  nodes: readonly DiagramNode[]
  disabled?: boolean
  revision?: unknown
  /** Map client coordinates through the current viewport transform. */
  toGraphPoint(point: Point): Point
  onStart?: () => void
  onMove(request: DiagramNodeMove): void
}

export interface NodeMove {
  preview: Accessor<DiagramNodeMove | null>
  scope: DragDropScope<string | null>
  surfaceRef(element: HTMLElement | undefined): void
  cancel(): void
  register(
    node: Accessor<DiagramNode>,
    allowPointer?: (event: PointerEvent) => boolean,
  ): DraggableRegistration
}

type Pickup = DiagramNodeMove & { point: Point }

/** Preview a node's position and report a single completed pointer move. */
export function createNodeMove(options: NodeMoveOptions): NodeMove {
  const [pickup, setPickup] = createSignal<Pickup | null>(null, {
    ownedWrite: true,
  })
  function proposal(
    operation: DragOperation<string | null>,
    start: Pickup | null,
  ): DiagramNodeMove | null {
    if (!start || !operation.point) return null
    const point = options.toGraphPoint(operation.point)
    return {
      nodeId: start.nodeId,
      x: start.x + point.x - start.point.x,
      y: start.y + point.y - start.point.y,
    }
  }
  const scope = createDragDrop<string | null>({
    autoScroll: false,
    get disabled() {
      return options.disabled
    },
    get revision() {
      return options.revision
    },
    onStart(operation) {
      const node = options.nodes.find(
        (item) => item.id === operation.source.data,
      )
      if (!node || !operation.point) {
        scope.cancel()
        return
      }
      options.onStart?.()
      setPickup({
        nodeId: node.id,
        x: node.x,
        y: node.y,
        point: options.toGraphPoint(operation.point),
      })
    },
    onDrop(operation) {
      const start = latest(pickup)
      const move = proposal(operation, start)
      setPickup(null)
      if (!start || !move) return
      const node = options.nodes.find((item) => item.id === start.nodeId)
      if (
        node &&
        node.x === start.x &&
        node.y === start.y &&
        (move.x !== start.x || move.y !== start.y)
      )
        options.onMove(move)
    },
    onCancel() {
      setPickup(null)
    },
  })
  const surface = createDroppableRegistration(
    scope,
    { id: 'surface', label: 'Diagram canvas', data: null },
    'pointer',
  )
  const preview = createMemo(() => {
    const operation = scope.operation()
    return operation ? proposal(operation, pickup()) : null
  })
  return {
    preview,
    scope,
    surfaceRef: (element: HTMLElement | undefined) => surface.ref(element),
    cancel: scope.cancel,
    register(node, allowPointer) {
      return createDraggableRegistration(
        scope,
        {
          get id() {
            return node().id
          },
          get label() {
            return node().label
          },
          get data() {
            return node().id
          },
          get disabled() {
            return options.disabled
          },
          keyboard: false,
          activation: { distance: dragActivationDistance },
        },
        { allowPointer },
      )
    },
  }
}
