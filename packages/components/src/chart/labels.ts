import { measureSceneLabelBounds } from '../vendor/charts/charts-core/src/guide-layout'
import { collectMarkScenePoints } from '../vendor/charts/charts-core/src/mark-scene-filter-internal'
import type {
  ChartBounds,
  ChartMarkDatum,
  ChartPoint,
  ChartValue,
  MarkRenderContext,
  MarkScene,
  SceneLabel,
  SceneNode,
  ScenePolygonRing,
  SceneRect,
} from '../vendor/charts/charts-core/src/types'
import { chartColors } from './theme'
import { chartShape } from './defaults'
import { formatChartMeasure, type ChartNumberFormat } from './format'
import { mapMarkScene, type AnyMark } from './sceneMark'

export type ValueLabelPlacement = 'auto' | 'inside' | 'end' | 'center'
export interface ValueLabelsOptions<TDatum> {
  placement?: ValueLabelPlacement
  /** Choose contrast ink for a projected fill that has no structured bounds. */
  ink?: 'fill' | 'text'
  axis?: 'x' | 'y'
  value?: (point: ChartPoint<TDatum>) => ChartValue
  /** Return alternatives in order of preference when a shorter label may fit. */
  format?: (
    value: ChartValue,
    point: ChartPoint<TDatum>,
    locale?: string,
  ) => string | readonly string[]
  unit?: string
  numberFormat?: ChartNumberFormat
  which?: 'all' | 'last' | 'extremes' | ((point: ChartPoint<TDatum>) => boolean)
  fontSize?: number
}
export interface SeriesLabelsOptions<TDatum> {
  axis?: 'x' | 'y'
  format?: (point: ChartPoint<TDatum>) => string
  fontSize?: number
}

export interface CenterLabelOptions {
  unit?: string
  numberFormat?: ChartNumberFormat
  /** Largest fraction of the plot diameter the label can occupy. */
  diameterRatio?: number
}

type LabelPoint = ChartPoint
type AreaGeometry = {
  kind: 'area'
  rings: readonly (readonly ScenePolygonRing[])[]
  centerX: number
  centerY: number
}
type Geometry =
  { kind: 'rect'; bounds: ChartBounds; axis?: 'x' | 'y' } | AreaGeometry
type Candidate = { point: LabelPoint; geometry?: Geometry }

// The scene compiler supplies a fresh layout object for each scene. Share
// collision reservations across label primitives in that scene.
const reserved = new WeakMap<MarkRenderContext['layout'], ChartBounds[]>()
function reservedBounds(context: MarkRenderContext) {
  let boxes = reserved.get(context.layout)
  if (!boxes) {
    boxes = []
    reserved.set(context.layout, boxes)
  }
  return boxes
}

function rectBounds(
  node: SceneRect,
  offsetX: number,
  offsetY: number,
): ChartBounds {
  return {
    x: offsetX + node.x,
    y: offsetY + node.y,
    width: node.width,
    height: node.height,
  }
}

function geometryByPoint(scene: MarkScene): Map<string, Geometry> {
  const geometry = new Map<string, Geometry>()
  const walk = (nodes: readonly SceneNode[], x: number, y: number) => {
    for (const node of nodes) {
      if (node.kind === 'group') {
        walk(
          node.children,
          x + (node.translateX ?? 0),
          y + (node.translateY ?? 0),
        )
      } else if (node.kind === 'rect' && node.interaction?.point) {
        geometry.set(node.interaction.point.key, {
          kind: 'rect',
          bounds: rectBounds(node, x, y),
          axis:
            node.insetAxis === 'x'
              ? 'y'
              : node.insetAxis === 'y'
                ? 'x'
                : undefined,
        })
      } else if (node.kind === 'area' && node.interaction?.point) {
        const rings = (node.polygons ?? [[node.points]]).map((polygon) =>
          polygon.map((ring) =>
            ring.map(([px, py]) => [px + x, py + y] as const),
          ),
        )
        geometry.set(node.interaction.point.key, {
          kind: 'area',
          rings,
          centerX: x,
          centerY: y,
        })
      }
    }
  }
  walk(scene.nodes, 0, 0)
  return geometry
}

function insideRing(x: number, y: number, ring: ScenePolygonRing) {
  let inside = false
  for (
    let index = 0, previous = ring.length - 1;
    index < ring.length;
    previous = index++
  ) {
    const [ax, ay] = ring[index]!
    const [bx, by] = ring[previous]!
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax)
      inside = !inside
  }
  return inside
}

function contains(outer: ChartBounds, inner: ChartBounds, padding = 0) {
  return (
    inner.x >= outer.x + padding - 1e-6 &&
    inner.y >= outer.y + padding - 1e-6 &&
    inner.x + inner.width <= outer.x + outer.width - padding + 1e-6 &&
    inner.y + inner.height <= outer.y + outer.height - padding + 1e-6
  )
}

function fitsGeometry(geometry: Geometry, bounds: ChartBounds) {
  if (geometry.kind === 'rect')
    return contains(geometry.bounds, bounds, chartShape.labelGap / 2)
  const { x, y, width, height } = bounds
  // Corners and edge midpoints must be within the same painted polygon and
  // outside holes (including the center of a donut).
  return geometry.rings.some(
    ([outer, ...holes]) =>
      outer &&
      [x, x + width / 2, x + width].every((px) =>
        [y, y + height / 2, y + height].every(
          (py) =>
            insideRing(px, py, outer) &&
            !holes.some((hole) => insideRing(px, py, hole)),
        ),
      ),
  )
}

export function labelBoundsOverlap(
  a: ChartBounds,
  b: ChartBounds,
  gap = chartShape.labelGap / 2,
) {
  return (
    a.x < b.x + b.width + gap &&
    a.x + a.width + gap > b.x &&
    a.y < b.y + b.height + gap &&
    a.y + a.height + gap > b.y
  )
}

function valueAxis(point: LabelPoint, geometry?: Geometry, axis?: 'x' | 'y') {
  return (
    axis ??
    (geometry?.kind === 'rect' ? geometry.axis : undefined) ??
    (typeof point.xValue === 'number' && typeof point.yValue !== 'number'
      ? 'x'
      : 'y')
  )
}

function polygonCenter(geometry: AreaGeometry) {
  const ring = geometry.rings[0]?.[0]
  if (!ring?.length) return undefined
  let total = 0
  let cx = 0
  let cy = 0
  for (let index = 0; index < ring.length; index++) {
    const [x1, y1] = ring[index]!
    const [x2, y2] = ring[(index + 1) % ring.length]!
    const cross = x1 * y2 - x2 * y1
    total += cross
    cx += (x1 + x2) * cross
    cy += (y1 + y2) * cross
  }
  return Math.abs(total) > 1e-8
    ? ([cx / (3 * total), cy / (3 * total)] as const)
    : undefined
}

function valueFor(
  point: LabelPoint,
  geometry: Geometry | undefined,
  axis?: 'x' | 'y',
): ChartValue {
  const effectiveAxis = valueAxis(point, geometry, axis)
  if (
    !axis &&
    geometry?.kind === 'area' &&
    point.datum &&
    typeof point.datum === 'object' &&
    'value' in point.datum &&
    typeof point.datum.value === 'number'
  )
    return point.datum.value
  const start = effectiveAxis === 'x' ? point.x1Value : point.y1Value
  const end = effectiveAxis === 'x' ? point.x2Value : point.y2Value
  const interval = effectiveAxis === 'x' ? point.xInterval : point.yInterval
  const raw = effectiveAxis === 'x' ? point.xValue : point.yValue
  if (
    (interval === 'difference' ||
      (interval === 'range' && geometry?.kind === 'rect')) &&
    typeof start === 'number' &&
    typeof end === 'number'
  )
    return interval === 'difference' && typeof raw === 'number' && raw < 0
      ? -Math.abs(end - start)
      : end - start
  return raw
}

function groupPoints(points: readonly LabelPoint[]) {
  const groups = new Map<string, LabelPoint[]>()
  for (const point of points) {
    const key = JSON.stringify([point.markId, point.group])
    const group = groups.get(key)
    if (group) group.push(point)
    else groups.set(key, [point])
  }
  return groups
}

function lastPoint(points: readonly LabelPoint[]) {
  return points.reduce((last, point) =>
    point.datumIndex >= last.datumIndex ? point : last,
  )
}

function pickPoints(
  points: readonly LabelPoint[],
  which: ValueLabelsOptions<unknown>['which'],
  value: (point: LabelPoint) => ChartValue,
) {
  if (typeof which === 'function') return points.filter(which)
  if (!which || which === 'all') return points
  return [...groupPoints(points).values()].flatMap((group) => {
    if (which === 'last') return [lastPoint(group)]
    const numeric = group.filter((point) => typeof value(point) === 'number')
    if (!numeric.length) return []
    let min = numeric[0]!
    let max = min
    for (const point of numeric) {
      if (Number(value(point)) < Number(value(min))) min = point
      if (Number(value(point)) > Number(value(max))) max = point
    }
    return min === max ? [min] : [min, max]
  })
}

function labelNode(
  point: LabelPoint,
  text: string,
  x: number,
  y: number,
  ink: string,
  fontSize: number,
): SceneLabel {
  return {
    kind: 'label',
    key: `ui-value-label:${point.key}`,
    text,
    x,
    y,
    anchor: 'middle',
    baseline: 'middle',
    fontSize,
    style: { fill: ink },
    ariaHidden: true,
  }
}

function labelInk(point: LabelPoint, context: MarkRenderContext) {
  const slot = context.theme.palette.indexOf(point.color)
  if (slot >= 0) return chartColors.onSeries(slot + 1)
  // The status colors are readable on the surface, so its color is on them.
  if (Object.values(chartColors.status).includes(point.color))
    return context.theme.background
  return chartColors.sequential.indexOf(point.color) >= 3
    ? chartColors.onSeries(1)
    : chartColors.label
}

function endCenter(
  candidate: Candidate,
  width: number,
  height: number,
  axis: 'x' | 'y',
) {
  const { point, geometry } = candidate
  const gap = chartShape.labelGap
  if (geometry?.kind === 'rect') {
    const bounds = geometry.bounds
    const cx = bounds.x + bounds.width / 2
    const cy = bounds.y + bounds.height / 2
    if (axis === 'x') {
      const direction = point.x >= cx ? 1 : -1
      return [
        direction > 0
          ? bounds.x + bounds.width + gap + width / 2
          : bounds.x - gap - width / 2,
        cy,
      ] as const
    }
    const direction = point.y <= cy ? -1 : 1
    return [
      cx,
      direction < 0
        ? bounds.y - gap - height / 2
        : bounds.y + bounds.height + gap + height / 2,
    ] as const
  }
  if (geometry?.kind === 'area') {
    const dx = point.x - geometry.centerX
    const dy = point.y - geometry.centerY
    const length = Math.hypot(dx, dy) || 1
    // Find the outermost point along the centroid direction.
    const ux = dx / length
    const uy = dy / length
    const extent = Math.max(
      length,
      ...geometry.rings.flatMap((polygon) =>
        polygon.flatMap((ring) =>
          ring.map(
            ([x, y]) =>
              (x - geometry.centerX) * ux + (y - geometry.centerY) * uy,
          ),
        ),
      ),
    )
    const distance =
      extent + gap + (Math.abs(ux) * width) / 2 + (Math.abs(uy) * height) / 2
    return [
      geometry.centerX + ux * distance,
      geometry.centerY + uy * distance,
    ] as const
  }
  return axis === 'x'
    ? ([point.x + width / 2 + gap + chartShape.pointRadius, point.y] as const)
    : ([point.x, point.y - height / 2 - gap - chartShape.pointRadius] as const)
}

/** Decorate a Cartesian mark or a composed polar mark with measured value labels. */
export function valueLabels<T extends AnyMark>(
  mark: T,
  options: ValueLabelsOptions<ChartMarkDatum<T>> = {},
): T {
  return mapMarkScene(mark, (scene, context) => {
    const geometry = geometryByPoint(scene)
    const value = (point: LabelPoint) =>
      options.value?.(point as ChartPoint<ChartMarkDatum<T>>) ??
      valueFor(point, geometry.get(point.key), options.axis)
    const points = pickPoints(
      collectMarkScenePoints(scene),
      options.which as ValueLabelsOptions<unknown>['which'],
      value,
    )
    const boxes = reservedBounds(context)
    const labels: SceneLabel[] = []
    for (const point of points) {
      const shape = geometry.get(point.key)
      const formatted =
        options.format?.(
          value(point),
          point as ChartPoint<ChartMarkDatum<T>>,
          context.layout.locale,
        ) ??
        formatChartMeasure(
          value(point),
          context.layout.locale,
          options.unit,
          options.numberFormat,
        )
      for (const text of typeof formatted === 'string'
        ? [formatted]
        : formatted) {
        if (!text) continue
        const placement = options.placement ?? 'auto'
        const center =
          shape?.kind === 'rect'
            ? ([
                shape.bounds.x + shape.bounds.width / 2,
                shape.bounds.y + shape.bounds.height / 2,
              ] as const)
            : ([point.x, point.y] as const)
        const label = labelNode(
          point,
          text,
          ...center,
          options.ink === 'fill' || (shape && options.ink !== 'text')
            ? labelInk(point, context)
            : chartColors.label,
          options.fontSize ?? chartShape.labelSize,
        )
        let measured = measureSceneLabelBounds(
          label,
          context.layout.measureText,
        )
        if (shape?.kind === 'area' && !fitsGeometry(shape, measured)) {
          const centroid = polygonCenter(shape)
          if (centroid) {
            label.x = centroid[0]
            label.y = centroid[1]
            measured = measureSceneLabelBounds(
              label,
              context.layout.measureText,
            )
          }
        }
        const inside = shape && fitsGeometry(shape, measured)
        if (placement === 'inside' || placement === 'center') {
          if (shape && !inside) continue
        } else if (placement === 'end' || !inside) {
          const [x, y] = endCenter(
            { point, geometry: shape },
            measured.width,
            measured.height,
            valueAxis(point, shape, options.axis),
          )
          label.x = x
          label.y = y
          label.style = { fill: chartColors.label }
        }
        const bounds = measureSceneLabelBounds(
          label,
          context.layout.measureText,
        )
        if (
          !contains(context.chart, bounds) ||
          boxes.some((box) => labelBoundsOverlap(box, bounds))
        )
          continue
        boxes.push(bounds)
        labels.push(label)
        break
      }
    }
    // The labels keep their ink while the marks below them change on focus.
    const inks: SceneNode = {
      kind: 'group',
      key: 'ui-value-labels',
      children: labels,
      states: { data: [], definitions: [], points: [] },
    }
    return {
      ...scene,
      nodes: labels.length ? [...scene.nodes, inks] : scene.nodes,
    }
  })
}

/** Place a measured noninteractive label in the center of a donut or plot. */
export function centerLabel<T extends AnyMark>(
  mark: T,
  value: ChartValue,
  options: CenterLabelOptions = {},
): T {
  return mapMarkScene(mark, (scene, context) => {
    const label: SceneLabel = {
      kind: 'label',
      key: `ui-center-label-${context.markIndex}`,
      x: context.chart.x + context.chart.width / 2,
      y: context.chart.y + context.chart.height / 2,
      text: formatChartMeasure(
        value,
        context.layout.locale,
        options.unit,
        options.numberFormat,
      ),
      anchor: 'middle',
      baseline: 'middle',
      fontSize: chartShape.labelSize,
      style: { fill: chartColors.label },
      ariaHidden: true,
    }
    const bounds = measureSceneLabelBounds(label, context.layout.measureText)
    const diameter =
      Math.min(context.chart.width, context.chart.height) *
      (options.diameterRatio ?? chartShape.donutHoleRatio)
    if (
      Math.hypot(bounds.width, bounds.height) + chartShape.labelGap >
      diameter
    )
      return scene
    return { ...scene, nodes: [...scene.nodes, label] }
  })
}

/** Label line ends and spread adjacent names vertically with leader lines. */
export function seriesLabels<T extends AnyMark>(
  mark: T,
  options: SeriesLabelsOptions<ChartMarkDatum<T>> = {},
): T {
  const render = (
    scene: MarkScene,
    context: MarkRenderContext,
    measuring: boolean,
    outsideAllowed: boolean,
  ) => {
    const boxes = measuring ? [] : reservedBounds(context)
    const viewport = Object.values(context.scales).some(
      (scale) => scale.viewport !== undefined,
    )
    const available =
      viewport || !outsideAllowed ? context.chart : context.surface
    const labels = [...groupPoints(collectMarkScenePoints(scene)).values()]
      .map((points) => {
        const point = lastPoint(points)
        const label = labelNode(
          point,
          options.format?.(point as ChartPoint<ChartMarkDatum<T>>) ??
            point.groupLabel,
          point.x,
          point.y,
          chartColors.label,
          options.fontSize ?? chartShape.labelSize,
        )
        label.key = `ui-series-label:${point.key}`
        const bounds = measureSceneLabelBounds(
          label,
          context.layout.measureText,
        )
        return { point, label, bounds }
      })
      .filter(
        ({ bounds }) =>
          bounds.width <= context.chart.width &&
          bounds.height <= context.chart.height,
      )
    const flipped = options.axis === 'y'
    const dimension = flipped ? 'width' : 'height'
    const coordinate = flipped ? 'x' : 'y'
    const low = context.chart[coordinate]
    const high = low + context.chart[dimension]
    labels.sort((a, b) => a.point[coordinate] - b.point[coordinate])
    let remaining = high - low
    const chosen = labels.filter(({ bounds }) => {
      const needed = bounds[dimension] + chartShape.labelGap
      if (needed > remaining + chartShape.labelGap) return false
      remaining -= needed
      return true
    })
    let edge = low
    for (const { point, label, bounds } of chosen) {
      const offset = bounds[coordinate] - point[coordinate]
      label[coordinate] = Math.max(point[coordinate], edge - offset)
      edge =
        label[coordinate] + offset + bounds[dimension] + chartShape.labelGap
    }
    edge = high
    for (const { point, label, bounds } of [...chosen].reverse()) {
      const offset = bounds[coordinate] - point[coordinate]
      label[coordinate] = Math.min(
        label[coordinate],
        edge - offset - bounds[dimension],
      )
      edge = label[coordinate] + offset - chartShape.labelGap
    }
    const rendered: SceneNode[] = []
    for (const { point, label, bounds } of chosen) {
      const other = flipped ? 'y' : 'x'
      const otherSize = flipped ? 'height' : 'width'
      const offset = bounds[other] - point[other]
      const min = context.chart[other] - offset
      const max =
        context.chart[other] +
        context.chart[otherSize] -
        offset -
        bounds[otherSize]
      const gap = chartShape.labelGap + chartShape.pointRadius
      const after = point[other] + gap - offset
      const before = point[other] - gap - offset - bounds[otherSize]
      const towardEnd =
        point[other] >= context.chart[other] + context.chart[otherSize] / 2
      label[other] = towardEnd ? after : before
      let measured = measureSceneLabelBounds(label, context.layout.measureText)
      if (!measuring && !contains(available, measured)) {
        label[other] =
          after <= max
            ? Math.max(min, after)
            : Math.max(min, Math.min(max, before))
        measured = measureSceneLabelBounds(label, context.layout.measureText)
      }
      if (
        (!measuring && !contains(available, measured)) ||
        boxes.some((box) => labelBoundsOverlap(box, measured))
      )
        continue
      boxes.push(measured)
      rendered.push(
        {
          kind: 'rule',
          key: `${label.key}:leader`,
          x1: point.x,
          y1: point.y,
          x2: Math.max(
            measured.x,
            Math.min(point.x, measured.x + measured.width),
          ),
          y2: Math.max(
            measured.y,
            Math.min(point.y, measured.y + measured.height),
          ),
          style: {
            stroke: chartColors.reference,
            strokeWidth: chartShape.leaderWidth,
          },
        },
        label,
      )
    }
    return rendered
  }
  return mapMarkScene(
    mark,
    (scene, context, measured) => ({
      ...scene,
      nodes: [...scene.nodes, ...render(scene, context, false, measured)],
    }),
    (scene, context) =>
      render(scene, context, true, true).filter(
        (node): node is SceneLabel => node.kind === 'label',
      ),
  )
}

export interface ReferenceLabelOptions {
  unit?: string
  numberFormat?: ChartNumberFormat
}

/** Name and format a reference rule using its resolved position and value. */
export function referenceLabel<T extends AnyMark>(
  mark: T,
  name: string,
  format?: ((value: ChartValue) => string) | ReferenceLabelOptions,
): T {
  const render = (
    scene: MarkScene,
    context: MarkRenderContext,
    measuring: boolean,
    outsideAllowed: boolean,
  ) => {
    const labels: SceneLabel[] = []
    const boxes = measuring ? [] : reservedBounds(context)
    const viewport = Object.values(context.scales).some(
      (scale) => scale.viewport !== undefined,
    )
    const available =
      viewport || !outsideAllowed ? context.chart : context.surface
    const anchors = new Map(
      scene.focusAnchors?.map((anchor) => [anchor.key, anchor]),
    )
    const visit = (nodes: readonly SceneNode[]) => {
      for (const node of nodes) {
        if (node.kind === 'group') {
          visit(node.children)
        } else if (node.kind === 'rule') {
          const anchor = anchors.get(node.key)
          const value = anchor?.yValue ?? anchor?.xValue
          if (value === undefined) continue
          const horizontal = node.y1 === node.y2
          const formatted =
            typeof format === 'function'
              ? format(value)
              : formatChartMeasure(
                  value,
                  context.layout.locale,
                  format?.unit,
                  format?.numberFormat,
                )
          const label: SceneLabel = {
            kind: 'label',
            key: `ui-reference-label:${node.key}`,
            text: `${name} ${formatted}`,
            x: horizontal ? context.chart.x : node.x1,
            y: horizontal ? node.y1 : context.chart.y,
            anchor: 'middle',
            baseline: 'middle',
            fontSize: chartShape.labelSize,
            style: { fill: chartColors.label },
            ariaHidden: true,
          }
          const size = measureSceneLabelBounds(
            label,
            context.layout.measureText,
          )
          label.x = horizontal
            ? context.chart.x +
              context.chart.width +
              size.width / 2 +
              chartShape.labelGap
            : Math.max(
                context.chart.x + size.width / 2,
                Math.min(
                  context.chart.x + context.chart.width - size.width / 2,
                  node.x1,
                ),
              )
          label.y = horizontal
            ? Math.max(
                context.chart.y + size.height / 2,
                Math.min(
                  context.chart.y + context.chart.height - size.height / 2,
                  node.y1,
                ),
              )
            : context.chart.y - size.height / 2 - chartShape.labelGap
          let bounds = measureSceneLabelBounds(
            label,
            context.layout.measureText,
          )
          if (!measuring && !contains(available, bounds)) {
            if (horizontal) {
              label.x =
                context.chart.x +
                context.chart.width -
                size.width / 2 -
                chartShape.labelGap
              label.y = Math.max(
                context.chart.y + size.height / 2,
                node.y1 - size.height / 2 - chartShape.labelGap,
              )
            } else
              label.y = context.chart.y + size.height / 2 + chartShape.labelGap
            bounds = measureSceneLabelBounds(label, context.layout.measureText)
          }
          if (
            (measuring || contains(available, bounds)) &&
            !boxes.some((box) => labelBoundsOverlap(box, bounds))
          ) {
            boxes.push(bounds)
            labels.push(label)
          }
        }
      }
    }
    visit(scene.nodes)
    return labels
  }
  return mapMarkScene(
    mark,
    (scene, context, measured) => ({
      ...scene,
      nodes: [...scene.nodes, ...render(scene, context, false, measured)],
    }),
    (scene, context) => render(scene, context, true, true),
  )
}
