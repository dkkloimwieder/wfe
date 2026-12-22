import { nearestPoint } from '../vendor/charts/charts-core/src/nearest'
import type {
  ChartPoint,
  ChartSpatialIndex,
  ChartValue,
} from '../vendor/charts/charts-core/src/types'

interface Entry<P> {
  point: P
  order: number
}

interface Branch<P> extends Entry<P> {
  axis: 'x' | 'y'
  left?: Branch<P>
  right?: Branch<P>
}

/** A balanced point index with the engine's first-point tie ordering. */
export function pointIndex<T, X extends ChartValue, Y extends ChartValue>(
  points: readonly ChartPoint<T, X, Y>[],
): ChartSpatialIndex<T, X, Y> {
  type Point = ChartPoint<T, X, Y>
  const entries: Entry<Point>[] = []
  for (let order = 0; order < points.length; order++) {
    const point = points[order]!
    if (Number.isFinite(point.x) && Number.isFinite(point.y))
      entries.push({ point, order })
  }

  function build(
    entries: Entry<Point>[],
    axis: 'x' | 'y',
  ): Branch<Point> | undefined {
    if (!entries.length) return undefined
    entries.sort((a, b) => a.point[axis] - b.point[axis])
    const mid = Math.floor(entries.length / 2)
    const next = axis === 'x' ? 'y' : 'x'
    return {
      ...entries[mid]!,
      axis,
      left: build(entries.slice(0, mid), next),
      right: build(entries.slice(mid + 1), next),
    }
  }

  const root = build(entries, 'x')
  return {
    findNearest(x, y, maxDistance = Infinity) {
      if (
        entries.length !== points.length ||
        !Number.isFinite(x) ||
        !Number.isFinite(y)
      )
        return nearestPoint(points, x, y, maxDistance)
      if (Number.isNaN(maxDistance)) return null
      let best: Entry<Point> | undefined
      let distance = Math.max(0, maxDistance) ** 2

      function visit(branch: Branch<Point> | undefined) {
        if (!branch) return
        const dx = branch.point.x - x
        const dy = branch.point.y - y
        const squared = dx * dx + dy * dy
        if (
          squared < distance ||
          (squared === distance && (!best || branch.order < best.order))
        ) {
          best = branch
          distance = squared
        }
        const delta = branch.axis === 'x' ? dx : dy
        const first = delta > 0 ? branch.left : branch.right
        const second = delta > 0 ? branch.right : branch.left
        visit(first)
        if (delta * delta <= distance) visit(second)
      }

      visit(root)
      return best?.point ?? null
    },
  }
}
