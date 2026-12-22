// Geometry adapted from @xyflow/system 1.0.1, src/utils/edges and
// src/utils/general.ts. MIT, copyright webkid GmbH (see ./LICENSE).
// Only the path variants and symmetric pixel padding used by Diagram are needed.
import type { Point } from './routing'

export const Position = {
  Left: 'left',
  Right: 'right',
  Top: 'top',
  Bottom: 'bottom',
} as const
type Side = (typeof Position)[keyof typeof Position]
type PathOptions = {
  sourceX: number
  sourceY: number
  targetX: number
  targetY: number
  sourcePosition: Side
  targetPosition: Side
}
type Path = [path: string, labelX: number, labelY: number]

const curvature = 0.25
const reverseCurveScale = 25
const stepOffset = 20

function controlOffset(distance: number) {
  return distance >= 0
    ? distance * 0.5
    : curvature * reverseCurveScale * Math.sqrt(-distance)
}

function control(from: Point, to: Point, side: Side): Point {
  switch (side) {
    case 'left':
      return { x: from.x - controlOffset(from.x - to.x), y: from.y }
    case 'right':
      return { x: from.x + controlOffset(to.x - from.x), y: from.y }
    case 'top':
      return { x: from.x, y: from.y - controlOffset(from.y - to.y) }
    case 'bottom':
      return { x: from.x, y: from.y + controlOffset(to.y - from.y) }
  }
}

export function getBezierPath(options: PathOptions): Path {
  const { sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition } =
    options
  const source = { x: sourceX, y: sourceY }
  const target = { x: targetX, y: targetY }
  const a = control(source, target, sourcePosition)
  const b = control(target, source, targetPosition)
  // Evaluate the cubic at t = 1/2, with the original arithmetic order.
  return [
    `M${sourceX},${sourceY} C${a.x},${a.y} ${b.x},${b.y} ${targetX},${targetY}`,
    sourceX * 0.125 + a.x * 0.375 + b.x * 0.375 + targetX * 0.125,
    sourceY * 0.125 + a.y * 0.375 + b.y * 0.375 + targetY * 0.125,
  ]
}

function midpoint(source: number, target: number) {
  const offset = Math.abs(target - source) / 2
  return target < source ? target + offset : target - offset
}

export function getStraightPath({
  sourceX,
  sourceY,
  targetX,
  targetY,
}: PathOptions): Path {
  return [
    `M ${sourceX},${sourceY}L ${targetX},${targetY}`,
    midpoint(sourceX, targetX),
    midpoint(sourceY, targetY),
  ]
}

const directions: Record<Side, Point> = {
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
  top: { x: 0, y: -1 },
  bottom: { x: 0, y: 1 },
}

function between(a: Point, b: Point, c: Point) {
  return (
    (a.x === b.x && b.x === c.x && (b.y - a.y) * (c.y - b.y) >= 0) ||
    (a.y === b.y && b.y === c.y && (b.x - a.x) * (c.x - b.x) >= 0)
  )
}

/** The zero-radius step route. Diagram rounds the resulting route itself. */
export function getSmoothStepPath({
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
}: PathOptions): Path {
  const source = { x: sourceX, y: sourceY }
  const target = { x: targetX, y: targetY }
  const from = directions[sourcePosition]
  const to = directions[targetPosition]
  const a = {
    x: source.x + from.x * stepOffset,
    y: source.y + from.y * stepOffset,
  }
  const b = { x: target.x + to.x * stepOffset, y: target.y + to.y * stepOffset }
  const axis = from.x ? 'x' : 'y'
  const cross = axis === 'x' ? 'y' : 'x'
  const forward = a[axis] < b[axis] ? 1 : -1
  let points: Point[]
  let labelX: number
  let labelY: number

  if (from[axis] * to[axis] === -1) {
    labelX = axis === 'x' ? a.x + (b.x - a.x) * 0.5 : (a.x + b.x) / 2
    labelY = axis === 'y' ? a.y + (b.y - a.y) * 0.5 : (a.y + b.y) / 2
    const vertical = [
      { x: labelX, y: a.y },
      { x: labelX, y: b.y },
    ]
    const horizontal = [
      { x: a.x, y: labelY },
      { x: b.x, y: labelY },
    ]
    points = (axis === 'x') === (from[axis] === forward) ? vertical : horizontal
  } else {
    const sourceTarget = { x: a.x, y: b.y }
    const targetSource = { x: b.x, y: a.y }
    let corner =
      (axis === 'x') === (from[axis] === forward) ? targetSource : sourceTarget
    if (sourcePosition === targetPosition) {
      const difference = Math.abs(source[axis] - target[axis])
      if (difference <= stepOffset) {
        const gap = Math.min(stepOffset - 1, stepOffset - difference)
        if (from[axis] === forward)
          a[axis] += (a[axis] > source[axis] ? -1 : 1) * gap
        else b[axis] += (b[axis] > target[axis] ? -1 : 1) * gap
      }
    } else {
      const sameDirection = from[axis] === to[cross]
      const greater = a[cross] > b[cross]
      const less = a[cross] < b[cross]
      if (
        from[axis] === 1
          ? (!sameDirection && greater) || (sameDirection && less)
          : (!sameDirection && less) || (sameDirection && greater)
      )
        corner = axis === 'x' ? sourceTarget : targetSource
    }
    points = [corner]
    const horizontal = Math.max(
      Math.abs(a.x - corner.x),
      Math.abs(b.x - corner.x),
    )
    const vertical = Math.max(
      Math.abs(a.y - corner.y),
      Math.abs(b.y - corner.y),
    )
    labelX = horizontal >= vertical ? (a.x + b.x) / 2 : corner.x
    labelY = horizontal >= vertical ? corner.y : (a.y + b.y) / 2
  }

  const route: Point[] = []
  for (const point of [source, a, ...points, b, target]) {
    if (route.length >= 2 && between(route.at(-2)!, route.at(-1)!, point))
      route.pop()
    route.push(point)
  }
  let path = `M${source.x} ${source.y}`
  for (let i = 1; i < route.length - 1; i++) {
    const previous = route[i - 1]!
    const { x, y } = route[i]!
    const next = route[i + 1]!
    path +=
      (previous.x === x && next.x === x) || (previous.y === y && next.y === y)
        ? `L${x} ${y}`
        : `L ${x},${y}Q ${x},${y} ${x},${y}`
  }
  return [path + `L${target.x} ${target.y}`, labelX, labelY]
}

export function getViewportForBounds(
  bounds: Point & { width: number; height: number },
  width: number,
  height: number,
  minZoom: number,
  maxZoom: number,
  padding: Point,
) {
  const px = Math.floor(padding.x)
  const py = Math.floor(padding.y)
  const zoom = Math.max(
    minZoom,
    Math.min(
      maxZoom,
      Math.min(
        (width - px * 2) / bounds.width,
        (height - py * 2) / bounds.height,
      ),
    ),
  )
  const x = width / 2 - (bounds.x + bounds.width / 2) * zoom
  const y = height / 2 - (bounds.y + bounds.height / 2) * zoom
  const left = Math.min(Math.floor(bounds.x * zoom + x) - px, 0)
  const right = Math.min(
    Math.floor(width - ((bounds.x + bounds.width) * zoom + x)) - px,
    0,
  )
  const top = Math.min(Math.floor(bounds.y * zoom + y) - py, 0)
  const bottom = Math.min(
    Math.floor(height - ((bounds.y + bounds.height) * zoom + y)) - py,
    0,
  )
  return { x: x - left + right, y: y - top + bottom, zoom }
}
