import {
  getBezierPath,
  getSmoothStepPath,
  getStraightPath,
  getViewportForBounds,
  Position,
} from './paths'
import {
  compact,
  createRouter,
  crosses,
  distance,
  overlaps,
  pointBounds,
  routeClearance,
} from './routing'
import type { Point, Port, Rectangle } from './routing'
import type {
  DiagramEdge,
  DiagramEndpoint,
  DiagramNode,
  DiagramInputNode,
  DiagramViewport,
} from './types'

export function resolveDiagram<N, E>(
  nodes: readonly DiagramInputNode<N>[],
  edges: readonly DiagramEdge<E>[],
) {
  const byId = new Map<string, DiagramNode<N>>()
  for (const node of nodes) {
    if (!node.id || byId.has(node.id))
      throw new Error('Diagram requires unique nonempty node IDs')
    if (
      ![node.x, node.y, node.width, node.height].every(Number.isFinite) ||
      node.width <= 0 ||
      node.height <= 0
    )
      throw new Error(
        `Diagram node ${node.id} requires finite coordinates and positive dimensions`,
      )
    const ports = new Set<string>()
    for (const port of node.ports ?? []) {
      if (!port.id || ports.has(port.id))
        throw new Error(
          `Diagram node ${node.id} requires unique nonempty port IDs`,
        )
      const limit =
        port.side === 'left' || port.side === 'right' ? node.height : node.width
      if (
        !['left', 'right', 'top', 'bottom'].includes(port.side) ||
        !Number.isFinite(port.offset) ||
        port.offset < 0 ||
        port.offset > limit
      )
        throw new Error(`Diagram port ${port.id} must lie on its node boundary`)
      ports.add(port.id)
    }
    byId.set(node.id, { ...node, x: node.x!, y: node.y! })
  }
  const edgeIds = new Set<string>()
  const connections = edges.map((edge) => {
    if (!edge.id || edgeIds.has(edge.id))
      throw new Error('Diagram requires unique nonempty edge IDs')
    edgeIds.add(edge.id)
    const source = endpoint(edge.source, 'right', byId)
    const target = endpoint(edge.target, 'left', byId)
    return {
      edge,
      source,
      target,
      description: `${source.label} → ${target.label}: ${edge.label}`,
    }
  })
  return { byId, connections }
}

export function prepareDiagram<N, E>(
  nodes: readonly DiagramInputNode<N>[],
  edges: readonly DiagramEdge<E>[],
) {
  const { byId, connections } = resolveDiagram(nodes, edges)
  const positioned = [...byId.values()]
  const indices = new Map(positioned.map((node, i) => [node.id, i]))
  const boxes = positioned.map((node) => ({
    left: node.x,
    right: node.x + node.width,
    top: node.y,
    bottom: node.y + node.height,
  }))
  const router = createRouter(
    boxes,
    connections.flatMap(({ source, target }) => [source, target]),
  )
  const usedPaths = new Set<string>()
  const armJoins = new Set<string>()
  const bounds = boxes.length
    ? {
        left: Math.min(...boxes.map((box) => box.left)),
        right: Math.max(...boxes.map((box) => box.right)),
        top: Math.min(...boxes.map((box) => box.top)),
        bottom: Math.max(...boxes.map((box) => box.bottom)),
      }
    : { left: 0, right: 1, top: 0, bottom: 1 }
  const paths = connections.map(({ edge, source, target, description }) => {
    const sourceIndex = indices.get(edge.source.node)!
    const targetIndex = indices.get(edge.target.node)!
    const obstacles = router.padded.map((box, i) =>
      i === sourceIndex || i === targetIndex ? boxes[i]! : box,
    )
    const options = {
      sourceX: source.x,
      sourceY: source.y,
      targetX: target.x,
      targetY: target.y,
      sourcePosition: source.position,
      targetPosition: target.position,
    }
    const [path, labelX, labelY] =
      edge.type === 'straight'
        ? getStraightPath(options)
        : edge.type === 'step'
          ? getSmoothStepPath(options)
          : getBezierPath(options)
    const native = pathPoints(path)
    const linear = edge.type === 'step' || edge.type === 'straight'
    const clear = linear
      ? native.every(
          (point, i) =>
            !i ||
            obstacles.every((box) => !crosses(native[i - 1]!, point, box)),
        )
      : bezierClear(native, obstacles)
    const join = JSON.stringify([
      edge.source.node,
      edge.target.node,
      edge.target.port,
    ])
    // Distinct named arms from one node can merge on a clear approach to
    // their common target port. Identical connections still seek a new lane.
    const mergesArms =
      edge.type === 'step' &&
      edge.source.port !== undefined &&
      armJoins.has(join)
    const useNative =
      clear &&
      !usedPaths.has(path) &&
      (!linear || mergesArms || router.available(native))
    const detour = useNative
      ? undefined
      : router.route(source, target, sourceIndex, targetIndex)
    const points =
      detour ?? (edge.type === 'step' ? compact(native) : undefined)
    if (points || linear) router.reserve(points ?? native)
    usedPaths.add(path)
    if (useNative && edge.source.port !== undefined) armJoins.add(join)
    if (detour) {
      const extent = pointBounds(detour)
      bounds.left = Math.min(bounds.left, extent.left)
      bounds.right = Math.max(bounds.right, extent.right)
      bounds.top = Math.min(bounds.top, extent.top)
      bounds.bottom = Math.max(bounds.bottom, extent.bottom)
    }
    const label = placeLabel(
      detour,
      { x: labelX, y: labelY },
      edge.label,
      boxes,
    )
    return {
      edge,
      description,
      labelX: label.x,
      labelY: label.y,
      labelWidth: label.width,
      labelVisible: label.visible,
      path: (cornerRadius: number) =>
        points && points.length >= 2
          ? edge.type === 'step' || edge.type === 'straight'
            ? drawRoute(points, edge.type, cornerRadius, boxes)
            : drawCurve(points, boxes)
          : path,
    }
  })
  return {
    byId,
    paths,
    bounds: {
      x: bounds.left,
      y: bounds.top,
      width: bounds.right - bounds.left,
      height: bounds.bottom - bounds.top,
    },
  }
}

export function diagramGraph<N, E>(
  nodes: readonly DiagramInputNode<N>[],
  edges: readonly DiagramEdge<E>[],
  cornerRadius = 0,
) {
  const graph = prepareDiagram(nodes, edges)
  return {
    ...graph,
    paths: graph.paths.map((row) => ({ ...row, path: row.path(cornerRadius) })),
  }
}

function pathPoints(path: string) {
  // The zero-radius step path repeats corner points. The Bézier supplies
  // two control points whose bounding box conservatively encloses the curve.
  const numbers = path.match(/-?\d+(?:\.\d+)?(?:e[+-]?\d+)?/gi)!.map(Number)
  const points: Point[] = []
  for (let i = 0; i < numbers.length; i += 2)
    points.push({ x: numbers[i]!, y: numbers[i + 1]! })
  return points
}

// Curved connectors stay curved unless the drawn curve itself enters a node.
// The control-point box is far larger than the curve, so sample the curve.
function bezierClear(
  points: readonly Point[],
  obstacles: readonly Rectangle[],
) {
  if (points.length !== 4) return false
  const [a, b, c, d] = points as [Point, Point, Point, Point]
  const samples = 32
  for (let i = 1; i < samples; i++) {
    const t = i / samples
    const u = 1 - t
    const x =
      u * u * u * a.x +
      3 * u * u * t * b.x +
      3 * u * t * t * c.x +
      t * t * t * d.x
    const y =
      u * u * u * a.y +
      3 * u * u * t * b.y +
      3 * u * t * t * c.y +
      t * t * t * d.y
    if (
      obstacles.some(
        (box) => x > box.left && x < box.right && y > box.top && y < box.bottom,
      )
    )
      return false
  }
  return true
}

// A curved detour keeps the route's straight runs and turns each corner with
// a quarter curve. Splines through the corners cut across node corners. The
// end arms reach farther along the port direction, so the curve leaves and
// enters ports horizontally instead of hooking at the routing clearance.
const curvedArmReach = 6 * routeClearance
const curvedCornerRadius = 6 * routeClearance
// Lane changes leave short steps inside a straight run. A step corner cannot
// take the full curve, so flatten it into the earlier run when that run does
// not start at a port.
function flattenSteps(route: readonly Point[]) {
  let points = compact(route).map((point) => ({ ...point }))
  for (let i = 2; i < points.length - 2; i++) {
    const [a, b, c, d] = [
      points[i - 1]!,
      points[i]!,
      points[i + 1]!,
      points[i + 2]!,
    ]
    if (distance(b, c) >= 2 * routeClearance) continue
    const horizontal = a.y === b.y && c.y === d.y && b.x === c.x
    const vertical = a.x === b.x && c.x === d.x && b.y === c.y
    const ahead = horizontal
      ? (b.x - a.x) * (d.x - c.x) > 0
      : vertical && (b.y - a.y) * (d.y - c.y) > 0
    if (!ahead) continue
    if (horizontal) a.y = b.y = c.y
    else a.x = b.x = c.x
    points = compact(points)
    i = 1
  }
  return points
}

function drawCurve(route: readonly Point[], obstacles: readonly Rectangle[]) {
  const points = flattenSteps(route)
  // Move the arm corner and the next corner together, so the leg between
  // them stays straight and the spline does not fold back under the node.
  const reach = (port: Point, arm: Point, next: Point) => {
    const length = distance(port, arm)
    if (!length || length >= curvedArmReach) return
    const dx = ((arm.x - port.x) / length) * (curvedArmReach - length)
    const dy = ((arm.y - port.y) / length) * (curvedArmReach - length)
    for (const point of [arm, next]) {
      point.x += dx
      point.y += dy
    }
  }
  if (points.length >= 5) {
    reach(points[0]!, points[1]!, points[2]!)
    reach(points.at(-1)!, points.at(-2)!, points.at(-3)!)
  }
  return drawRoute(points, 'bezier', curvedCornerRadius, obstacles)
}

function drawRoute(
  points: readonly Point[],
  type: DiagramEdge['type'],
  cornerRadius: number,
  obstacles: readonly Rectangle[],
) {
  const coordinate = (point: Point) => `${point.x},${point.y}`
  let path = `M${coordinate(points[0]!)}`
  for (let i = 1; i < points.length - 1; i++) {
    const a = points[i - 1]!
    const b = points[i]!
    const c = points[i + 1]!
    const bend = a.x !== c.x && a.y !== c.y
    const extent = !bend || type === 'straight' ? 0 : cornerRadius
    const limit = Math.min(distance(a, b) / 2, distance(b, c) / 2, extent)
    const toward = (point: Point, amount: number) => ({
      x: b.x + Math.sign(point.x - b.x) * amount,
      y: b.y + Math.sign(point.y - b.y) * amount,
    })
    let rounded = false
    for (
      let size = limit, attempt = 0;
      size > 0 && attempt < 5;
      size /= 2, attempt++
    ) {
      const entry = toward(a, size)
      const exit = toward(c, size)
      // Sample the drawn corner against real node edges. A padded-box test
      // shrinks corners near nodes and makes corner sizes uneven.
      const control = (from: Point) => ({
        x: from.x + ((b.x - from.x) * 2) / 3,
        y: from.y + ((b.y - from.y) * 2) / 3,
      })
      const fits = bezierClear(
        type === 'step'
          ? [entry, control(entry), control(exit), exit]
          : [entry, b, b, exit],
        obstacles,
      )
      if (fits) {
        path +=
          type === 'step'
            ? `L${coordinate(entry)}Q${coordinate(b)} ${coordinate(exit)}`
            : `L${coordinate(entry)}C${coordinate(b)} ${coordinate(b)} ${coordinate(exit)}`
        rounded = true
        break
      }
    }
    if (!rounded) path += `L${coordinate(b)}`
  }
  return path + `L${coordinate(points.at(-1)!)}`
}

function placeLabel(
  detour: readonly Point[] | undefined,
  preferred: Point,
  text: string,
  boxes: readonly Rectangle[],
) {
  const width = text.length * 7 + 12
  const fits = ({ x, y }: Point) =>
    boxes.every(
      (box) =>
        !overlaps(
          {
            left: x - width / 2 - 1,
            right: x + width / 2 + 1,
            top: y - 23,
            bottom: y - 1,
          },
          box,
        ),
    )
  const candidates: Point[] = []
  if (detour) {
    const segments = detour.slice(1).map((b, i) => ({ a: detour[i]!, b }))
    segments.sort((a, b) => distance(b.a, b.b) - distance(a.a, a.b))
    for (const { a, b } of segments)
      candidates.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 })
  }
  candidates.push(preferred)
  const match = candidates.find(fits)
  return { ...(match ?? candidates[0]!), width, visible: match !== undefined }
}

export function endpoint<N>(
  end: DiagramEndpoint,
  fallback: 'left' | 'right',
  nodes: ReadonlyMap<string, DiagramNode<N>>,
) {
  const node = nodes.get(end.node)
  if (!node)
    throw new Error(`Diagram endpoint references missing node ${end.node}`)
  const port =
    end.port === undefined
      ? undefined
      : node.ports?.find((p) => p.id === end.port)
  if (end.port !== undefined && !port)
    throw new Error(`Diagram endpoint references missing port ${end.port}`)
  const side = port?.side ?? fallback
  const offset = port?.offset ?? node.height / 2
  return {
    x: node.x + (side === 'right' ? node.width : side === 'left' ? 0 : offset),
    y: node.y + (side === 'bottom' ? node.height : side === 'top' ? 0 : offset),
    side,
    position: {
      left: Position.Left,
      right: Position.Right,
      top: Position.Top,
      bottom: Position.Bottom,
    }[side],
    label: `${node.label}${port ? ` / ${port.label}` : ''}`,
  }
}
export function fitDiagram(
  bounds: { x: number; y: number; width: number; height: number },
  width: number,
  height: number,
  inset = 0,
): DiagramViewport {
  // Retain the proportional room in larger viewports and honor the theme inset.
  const padding = (size: number) =>
    Math.min(
      Math.floor((size - 1) / 2),
      Math.max(Math.ceil(inset), Math.floor((size - size / 1.15) * 0.5)),
    )
  return getViewportForBounds(bounds, width, height, 0, 1, {
    x: padding(width),
    y: padding(height),
  })
}
export function zoomDiagram(
  view: DiagramViewport,
  zoom: number,
  x: number,
  y: number,
): DiagramViewport {
  const next = Math.max(Math.min(0.05, view.zoom), Math.min(3, zoom))
  return {
    x: x - ((x - view.x) * next) / view.zoom,
    y: y - ((y - view.y) * next) / view.zoom,
    zoom: next,
  }
}

export function connectionPreviewPath(
  source: Port,
  target: Point & { side?: Port['side'] },
) {
  const positions = {
    left: Position.Left,
    right: Position.Right,
    top: Position.Top,
    bottom: Position.Bottom,
  }
  const opposite = {
    left: Position.Right,
    right: Position.Left,
    top: Position.Bottom,
    bottom: Position.Top,
  }
  return getBezierPath({
    sourceX: source.x,
    sourceY: source.y,
    sourcePosition: positions[source.side],
    targetX: target.x,
    targetY: target.y,
    targetPosition: target.side
      ? positions[target.side]
      : opposite[source.side],
  })[0]
}
