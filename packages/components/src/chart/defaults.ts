import {
  lineX as engineLineX,
  lineY as engineLineY,
  type LineXOptions,
} from '../vendor/charts/charts-core/src/line'
import {
  barX as engineBarX,
  barY as engineBarY,
  type BarXOptions,
  type BarYOptions,
} from '../vendor/charts/charts-core/src/bar'
import {
  areaY as engineAreaY,
  type AreaYOptions,
} from '../vendor/charts/charts-core/src/area'
import { areaX as engineAreaX } from '../vendor/charts/charts-core/src/area-x'
import {
  dot as engineDot,
  type DotOptions,
} from '../vendor/charts/charts-core/src/dot'
import {
  rect as engineRect,
  cell as engineCell,
} from '../vendor/charts/charts-core/src/rect'
import {
  ruleX as engineRuleX,
  ruleY as engineRuleY,
  type RuleXOptions,
} from '../vendor/charts/charts-core/src/rule'
import {
  radialArc as engineRadialArc,
  radialLine as engineRadialLine,
  radialArea as engineRadialArea,
  radialDot as engineRadialDot,
  radialBarRadius as engineRadialBarRadius,
  radialBarAngle as engineRadialBarAngle,
  radialGrid as engineRadialGrid,
  angleGrid as engineAngleGrid,
} from '../vendor/charts/charts-core/src/polar'
import {
  crosshair as engineCrosshair,
  type CrosshairAxisOptions,
} from '../vendor/charts/charts-core/src/crosshair'
import {
  waffleX as engineWaffleX,
  waffleY as engineWaffleY,
} from '../vendor/charts/charts-core/src/waffle'
import { link as engineLink } from '../vendor/charts/charts-core/src/link'
import { arrow as engineArrow } from '../vendor/charts/charts-core/src/arrow'
import {
  tickX as engineTickX,
  tickY as engineTickY,
} from '../vendor/charts/charts-core/src/tick'
import {
  bandX as engineBandX,
  bandY as engineBandY,
} from '../vendor/charts/charts-core/src/band'
import { resolvePolarSector } from '../vendor/charts/charts-core/src/polar-sector-internal'
import { collectMarkScenePoints } from '../vendor/charts/charts-core/src/mark-scene-filter-internal'
import { chartColors } from './theme'
import { groupedBand, groupedBandTargets } from './groupedBand'
import type { GroupLayout } from '../vendor/charts/charts-core/src/group'
import {
  mapMarkScene,
  mapSceneNodes,
  mapPolarScene,
  type AnyMark,
  type AnyPolarMark,
} from './sceneMark'
import type {
  ChartMarkState,
  ChartBarStateStyle,
  ChartValue,
  MarkScene,
} from '../vendor/charts/charts-core/src/types'

/** Shared renderer-neutral geometry in CSS pixels. */
export const chartShape = {
  lineWidth: 2,
  pointRadius: 4,
  scatterRadius: 3.5,
  focusRadius: 5,
  areaOpacity: 0.12,
  stackedAreaOpacity: 0.85,
  barWidth: 24,
  barRadius: 3,
  gap: 2,
  gridWidth: 1,
  referenceWidth: 1.5,
  referenceDash: '6 4',
  monochromeDashes: [
    '',
    '6 4',
    '2 3',
    '8 3 2 3',
    '12 4',
    '4 3 1 3',
    '10 3 2 3 2 3',
    '3 3',
  ],
  slicePadAngle: 0.02,
  labelSize: 12,
  labelGap: 4,
  tickCount: 4,
  compactBarHeight: 72,
  intervalOpacity: 0.35,
  facetMinimumWidth: 220,
  facetCompactGap: 8,
  radialBandInnerRatio: 0.2,
  leaderWidth: 1,
  fadedOpacity: 0.25,
  sparklineHeight: 48,
  donutHoleRatio: 0.55,
} as const

export const filledStates: readonly ChartMarkState<
  unknown,
  ChartBarStateStyle
>[] = [
  {
    when: { focus: 'group' },
    style: {
      fill: ({ point }) =>
        `color-mix(in srgb, ${point.color}, var(--ui-text) 18%)`,
    },
  },
]
/** Attach the shared filled-mark focus state to marks without a states option. */
export function fillSceneStates<
  T = unknown,
  X extends ChartValue = ChartValue,
  Y extends ChartValue = ChartValue,
>(scene: MarkScene<T, X, Y>): MarkScene<T, X, Y> {
  const points = collectMarkScenePoints(scene)
  if (!points.length) return scene
  const data: unknown[] = []
  for (const point of points) data[point.datumIndex] = point.datum
  return {
    ...scene,
    nodes: [
      {
        kind: 'group',
        key: `ui-filled-state:${scene.nodes[0]?.key ?? points[0]!.markId}`,
        children: scene.nodes,
        states: { data, definitions: filledStates, points },
      },
    ],
  }
}

export function filledMark<T extends (...args: never[]) => unknown>(
  builder: T,
): T {
  const build = builder as unknown as (
    source: unknown,
    options: object,
  ) => AnyMark
  return ((source: unknown, options: object = {}) =>
    mapMarkScene(build(source, options), fillSceneStates)) as unknown as T
}

/**
 * The engine's overloaded builders infer datum, channels and named scales.
 * Preserve those signatures while supplying an options object at runtime.
 */
export function markDefaults<TBuilder extends (...args: never[]) => unknown>(
  builder: TBuilder,
  defaults:
    Record<string, unknown> | ((options: Record<string, unknown>) => object),
): TBuilder {
  const build = builder as unknown as (
    source: unknown,
    options: object,
  ) => unknown
  return ((source: unknown, options: Record<string, unknown> = {}) =>
    build(source, {
      ...(typeof defaults === 'function' ? defaults(options) : defaults),
      ...options,
    })) as unknown as TBuilder
}

const lineDefaults = {
  strokeWidth: chartShape.lineWidth,
  lineJoin: 'round',
  lineCap: 'round',
} satisfies Partial<LineXOptions<unknown>>
const areaDefaults = (options: Record<string, unknown>) => ({
  fillOpacity:
    options.layout ||
    (options.z !== undefined &&
      options.x1 === undefined &&
      options.x2 === undefined &&
      options.y1 === undefined &&
      options.y2 === undefined)
      ? chartShape.stackedAreaOpacity
      : chartShape.areaOpacity,
  strokeWidth: chartShape.lineWidth,
})
const barDefaults = {
  maxThickness: chartShape.barWidth,
  radius: { end: chartShape.barRadius },
  states: filledStates,
} satisfies Partial<BarXOptions<unknown> & BarYOptions<unknown>>
const referenceDefaults = {
  stroke: chartColors.reference,
  strokeWidth: chartShape.referenceWidth,
  strokeDasharray: chartShape.referenceDash,
} satisfies Partial<RuleXOptions<unknown>>

function lineMark<T extends (...args: never[]) => unknown>(builder: T): T {
  const build = markDefaults(builder, lineDefaults) as unknown as (
    source: unknown,
    options: object,
  ) => AnyMark
  return ((source: unknown, options: object = {}) =>
    mapMarkScene(build(source, options), (scene) => ({
      ...scene,
      nodes: mapSceneNodes(scene.nodes, (node) =>
        node.kind === 'dot'
          ? { ...node, radius: chartShape.pointRadius }
          : node,
      ),
    }))) as unknown as T
}

export const lineX = lineMark(engineLineX)
export const lineY = lineMark(engineLineY)
export const areaY = markDefaults(engineAreaY, areaDefaults)
export const areaX = markDefaults(engineAreaX, areaDefaults)
function barMark<T extends (...args: never[]) => unknown>(
  builder: T,
  axis: 'x' | 'y',
): T {
  const build = markDefaults(builder, (options) => ({
    ...barDefaults,
    inset:
      (options.layout as GroupLayout | undefined)?.type === 'group'
        ? 0
        : chartShape.gap / 2,
  })) as unknown as (source: unknown, options: object) => AnyMark
  return ((source: unknown, options: Record<string, unknown> = {}) => {
    const layout = options.layout as GroupLayout | undefined
    let markOptions = options
    if (
      layout?.type === 'group' &&
      layout.scale === undefined &&
      layout.padding === undefined
    ) {
      const maximum =
        typeof options.maxThickness === 'number'
          ? Number.isFinite(options.maxThickness)
            ? options.maxThickness
            : Infinity
          : chartShape.barWidth
      const inset =
        typeof options.inset === 'number' && Number.isFinite(options.inset)
          ? Math.max(0, options.inset)
          : 0
      markOptions = {
        ...options,
        layout: {
          ...layout,
          scale: () =>
            groupedBand(Math.max(0, maximum) + inset * 2, chartShape.gap),
        },
      }
    }
    const mark = build(source, markOptions)
    if (layout?.type === 'group') {
      const categoryAxis = axis === 'x' ? 'y' : 'x'
      const scaleId =
        (options[`${categoryAxis}Scale`] as string | undefined) ?? categoryAxis
      return mapMarkScene(mark, (scene, context) =>
        groupedBandTargets(scene, context, categoryAxis, scaleId),
      )
    }
    if (options[`${axis}1`] !== undefined || options[`${axis}2`] !== undefined)
      return mark
    // Implicit stacks share exact pixel boundaries. Remove half the gap at each
    // shared edge, keeping both outer ends and the zero baseline intact.
    return mapMarkScene(mark, (scene, context) => {
      const starts = new Set<string>()
      const ends = new Set<string>()
      const edge = (
        node: import('../vendor/charts/charts-core/src/types').SceneRect,
        end: boolean,
      ) =>
        axis === 'x'
          ? `${node.y}:${node.height}:${(node.x + (end ? node.width : 0)).toFixed(6)}`
          : `${node.x}:${node.width}:${(node.y + (end ? node.height : 0)).toFixed(6)}`
      mapSceneNodes(scene.nodes, (node) => {
        if (node.kind === 'rect') {
          starts.add(edge(node, false))
          ends.add(edge(node, true))
        }
        return node
      })
      const scale =
        context.scales[(options[`${axis}Scale`] as string | undefined) ?? axis]
      const baseline = scale?.map(0)
      return {
        ...scene,
        nodes: mapSceneNodes(scene.nodes, (node) => {
          if (node.kind !== 'rect') return node
          const start = axis === 'x' ? node.x : node.y
          const size = axis === 'x' ? node.width : node.height
          const half = Math.min(chartShape.gap / 2, size / 2)
          const before =
            ends.has(edge(node, false)) &&
            Math.abs(start - (baseline ?? NaN)) > 0.000001
              ? half
              : 0
          const after =
            starts.has(edge(node, true)) &&
            Math.abs(start + size - (baseline ?? NaN)) > 0.000001
              ? half
              : 0
          return axis === 'x'
            ? { ...node, x: start + before, width: size - before - after }
            : { ...node, y: start + before, height: size - before - after }
        }),
      }
    })
  }) as unknown as T
}

export const barX = barMark(engineBarX, 'x')
export const barY = barMark(engineBarY, 'y')
export const dot = markDefaults(engineDot, {
  r: chartShape.scatterRadius,
} satisfies Partial<DotOptions<unknown>>)
export const rect = markDefaults(engineRect, {
  inset: chartShape.gap / 2,
  states: filledStates,
})
export const cell = markDefaults(engineCell, {
  inset: chartShape.gap / 2,
  states: filledStates,
})
export const ruleX = markDefaults(engineRuleX, referenceDefaults)
export const ruleY = markDefaults(engineRuleY, referenceDefaults)
export const radialArc: typeof engineRadialArc = (source, options = {}) => {
  const data = Array.from(source)
  // pie() emits explicit angular intervals. Respect preallocated gaps.
  const intervals = data
    .flatMap((datum) => {
      if (
        !datum ||
        typeof datum !== 'object' ||
        !('startAngle' in datum) ||
        !('endAngle' in datum)
      )
        return []
      const { startAngle, endAngle } = datum
      return typeof startAngle === 'number' && typeof endAngle === 'number'
        ? [
            [
              Math.min(startAngle, endAngle),
              Math.max(startAngle, endAngle),
            ] as const,
          ]
        : []
    })
    .sort((a, b) => a[0] - b[0])
  const hasGap = intervals.some(
    (interval, index) =>
      index > 0 && interval[0] - intervals[index - 1]![1] > 0.000001,
  )
  const useGap =
    !hasGap && options.padAngle === undefined && options.generator === undefined
  return engineRadialArc(data, {
    states: filledStates,
    ...(useGap && {
      padAngle: () => chartShape.slicePadAngle,
      padRadius: chartShape.gap / (2 * Math.sin(chartShape.slicePadAngle / 2)),
    }),
    ...options,
  })
}
function radialBarMark<T extends (...args: never[]) => unknown>(
  builder: T,
  valueAxis: 'angle' | 'radius',
  fullSector = false,
): T {
  const build = markDefaults(builder, { states: filledStates }) as unknown as (
    source: unknown,
    options: object,
  ) => AnyPolarMark
  return ((source: unknown, options: Record<string, unknown> = {}) =>
    mapPolarScene(build(source, options), (scene, { layout }) => {
      const angle =
        layout.scales[(options.angleScale as string | undefined) ?? 'angle']
      const radius =
        layout.scales[(options.radiusScale as string | undefined) ?? 'radius']
      if (!angle || !radius) return scene
      return {
        ...scene,
        nodes: mapSceneNodes(scene.nodes, (node) => {
          if (node.kind !== 'area' || !node.interaction?.point) return node
          const point = node.interaction.point
          let startAngle: number
          let endAngle: number
          let innerRadius: number
          let outerRadius: number
          if (valueAxis === 'radius') {
            if (point.y1Value === undefined || point.y2Value === undefined)
              return node
            innerRadius =
              options.radius1 === undefined ? 0 : radius.map(point.y1Value)
            outerRadius = radius.map(point.y2Value)
            const center = angle.map(point.xValue)
            const radiusForGap = Math.max(1, innerRadius, outerRadius)
            const half = fullSector
              ? Math.max(
                  0,
                  angle.bandwidth / 2 - chartShape.gap / (2 * radiusForGap),
                )
              : Math.min(
                  angle.bandwidth / 2,
                  chartShape.barWidth / (2 * radiusForGap),
                )
            if (fullSector && options.radius1 !== undefined) {
              const gap = Math.min(
                chartShape.gap / 2,
                Math.abs(outerRadius - innerRadius) / 4,
              )
              if (innerRadius > 0) innerRadius += gap
              outerRadius -= gap
            }
            startAngle = center - half
            endAngle = center + half
          } else {
            if (point.x1Value === undefined || point.x2Value === undefined)
              return node
            startAngle = angle.map(point.x1Value)
            endAngle = angle.map(point.x2Value)
            const center = radius.map(point.yValue)
            const half = Math.min(radius.bandwidth / 2, chartShape.barWidth / 2)
            innerRadius = center - half
            outerRadius = center + half
          }
          const authored = options.cornerRadius
          const cornerRadius =
            authored === 'full'
              ? Math.abs(outerRadius - innerRadius) / 2
              : typeof authored === 'function'
                ? Number(Reflect.apply(authored, undefined, [layout]))
                : typeof authored === 'number'
                  ? authored
                  : 0
          const sector = resolvePolarSector({
            startAngle,
            endAngle,
            innerRadius,
            outerRadius,
            cornerRadius,
          })
          return sector ? { ...node, ...sector } : node
        }),
      }
    })) as unknown as T
}

export const radialBarRadius = radialBarMark(engineRadialBarRadius, 'radius')
export const radialSector = radialBarMark(engineRadialBarRadius, 'radius', true)
export const radialBarAngle = radialBarMark(engineRadialBarAngle, 'angle')
const buildRadialLine = markDefaults(engineRadialLine, {
  strokeWidth: chartShape.lineWidth,
})
export const radialLine = ((source: unknown, options = {}) =>
  mapPolarScene(
    (
      buildRadialLine as unknown as (
        source: unknown,
        options: object,
      ) => AnyPolarMark
    )(source, options),
    (scene) => ({
      ...scene,
      nodes: mapSceneNodes(scene.nodes, (node) =>
        node.kind === 'dot'
          ? { ...node, radius: chartShape.pointRadius }
          : node,
      ),
    }),
  )) as unknown as typeof engineRadialLine
export const radialArea = markDefaults(engineRadialArea, {
  fillOpacity: chartShape.areaOpacity,
  strokeWidth: chartShape.lineWidth,
})
export const radialDot = markDefaults(engineRadialDot, {
  r: chartShape.scatterRadius,
})
const polarGridDefaults = {
  strokeWidth: chartShape.gridWidth,
  strokeOpacity: 1,
}
export const radialGrid = markDefaults(engineRadialGrid, polarGridDefaults)
export const angleGrid = markDefaults(engineAngleGrid, polarGridDefaults)

export type { AreaYOptions, BarXOptions, BarYOptions, DotOptions, LineXOptions }

const crosshairMarks = new WeakSet<object>()
export const crosshair: typeof engineCrosshair = (options = {}) => {
  function axis<T extends ChartValue>(
    value: boolean | CrosshairAxisOptions<T> | undefined,
  ) {
    if (typeof value !== 'object' || !value.band) return value
    return {
      ...value,
      band: {
        fill: chartColors.band,
        fillOpacity: 1,
        ...(typeof value.band === 'object' ? value.band : {}),
      },
    }
  }
  const mark = engineCrosshair({
    stroke: chartColors.band,
    strokeOpacity: 1,
    strokeWidth: chartShape.gridWidth,
    ...options,
    x: axis(options.x),
    y: axis(options.y),
  })
  crosshairMarks.add(mark)
  return mark
}
export function hasCrosshair(mark: object) {
  return crosshairMarks.has(mark)
}
export const waffleX = markDefaults(engineWaffleX, {
  gap: chartShape.gap,
  states: filledStates,
})
export const waffleY = markDefaults(engineWaffleY, {
  gap: chartShape.gap,
  states: filledStates,
})

export const link = markDefaults(engineLink, lineDefaults)
export const arrow = markDefaults(engineArrow, {
  strokeWidth: chartShape.lineWidth,
})
export const tickX = markDefaults(engineTickX, {
  strokeWidth: chartShape.lineWidth,
})
export const tickY = markDefaults(engineTickY, {
  strokeWidth: chartShape.lineWidth,
})
export const bandX = markDefaults(engineBandX, {
  fill: chartColors.band,
  fillOpacity: 1,
})
export const bandY = markDefaults(engineBandY, {
  fill: chartColors.band,
  fillOpacity: 1,
})
