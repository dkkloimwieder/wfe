import {
  scaleBand,
  type BandScale,
} from '../vendor/charts/charts-scales/src/band'
import { collectMarkScenePoints } from '../vendor/charts/charts-core/src/mark-scene-filter-internal'
import { minimumMappedSpacing } from '../vendor/charts/charts-core/src/mapped-spacing-internal'
import { valueKey } from '../vendor/charts/charts-core/src/scales'
import type {
  ChartKey,
  ChartPoint,
  MarkRenderContext,
  MarkScene,
  SceneRule,
} from '../vendor/charts/charts-core/src/types'

/** Pack a group's sub-bands around the center of its full categorical band. */
export function groupedBand(maximum: number, gap: number): BandScale<ChartKey> {
  const scale = scaleBand<ChartKey>()
  const setRange = scale.range.bind(scale)
  const fullRange = [0, 1] as [number, number]
  scale.range = ((values?: Iterable<number>) => {
    if (values === undefined) return [...fullRange]
    const [start, end] = Array.from(values)
    fullRange[0] = start!
    fullRange[1] = end!
    const count = Math.max(1, scale.domain().length)
    const spanAvailable = Math.abs(end! - start!)
    // Leave a visible boundary between adjacent categorical groups even when
    // every inner bar must shrink to fit.
    const available = spanAvailable - Math.min(gap * 2, spanAvailable / 2)
    const spacing = Math.min(gap, available / (count * 2))
    const width = Math.min(maximum, (available - (count - 1) * spacing) / count)
    const span = count * width + (count - 1) * spacing
    const center = (start! + end!) / 2
    const direction = Math.sign(end! - start!)
    scale.paddingInner(width + spacing > 0 ? spacing / (width + spacing) : 0)
    return setRange([
      center - (direction * span) / 2,
      center + (direction * span) / 2,
    ])
  }) as BandScale<ChartKey>['range']
  scale.copy = () =>
    groupedBand(maximum, gap).domain(scale.domain()).range(fullRange)
  return scale
}

/** Keep the parent categorical band available to focus after bars are packed. */
export function groupedBandTargets(
  scene: MarkScene,
  context: MarkRenderContext,
  axis: 'x' | 'y',
  scaleId: string,
): MarkScene {
  const scale = context.scales[scaleId]
  if (!scale) return scene
  const groups = new Map<string, ChartPoint[]>()
  const points = collectMarkScenePoints(scene)
  for (const point of points) {
    const key = valueKey(axis === 'x' ? point.xValue : point.yValue)
    const group = groups.get(key)
    if (group) group.push(point)
    else groups.set(key, [point])
  }
  const span = axis === 'x' ? context.chart.width : context.chart.height
  const bandwidth =
    scale.bandwidth ||
    minimumMappedSpacing(
      scale,
      points.map((point) => (axis === 'x' ? point.xValue : point.yValue)),
    ) ||
    span
  const other =
    axis === 'x'
      ? context.chart.y + context.chart.height / 2
      : context.chart.x + context.chart.width / 2
  const targets: SceneRule[] = []
  for (const group of groups.values()) {
    const first = group[0]!
    const center = scale.map(axis === 'x' ? first.xValue : first.yValue)
    if (!Number.isFinite(center)) continue
    const start = center - bandwidth / 2
    const end = center + bandwidth / 2
    targets.push({
      kind: 'rule',
      key: `${first.markId}:band-target:${first.key}`,
      x1: axis === 'x' ? start : other,
      x2: axis === 'x' ? end : other,
      y1: axis === 'y' ? start : other,
      y2: axis === 'y' ? end : other,
      style: { stroke: 'none', strokeWidth: 0, opacity: 0 },
      ariaHidden: true,
      interaction: { points: group, affinity: axis },
    })
  }
  return { ...scene, nodes: [...targets, ...scene.nodes] }
}
