import { initializeCompositeMark } from '../vendor/charts/charts-core/src/mark-composite-internal'
import {
  channelValues,
  createMark,
} from '../vendor/charts/charts-core/src/mark'
import type {
  Channel,
  ChartKey,
  ChartValue,
  SceneRect,
  SceneNode,
} from '../vendor/charts/charts-core/src/types'
import { barX, barY, chartShape, tickX } from './defaults'
import { chartColors } from './theme'
import { mapMarkScene, mapSceneNodes, type AnyMark } from './sceneMark'

export interface ComparisonOptions<T> {
  category: Channel<T, ChartValue | null | undefined>
  actual: Channel<T, number | null | undefined>
  target: Channel<T, number | null | undefined>
  key?: Channel<T, ChartKey>
  z?: Channel<T, ChartKey | null | undefined>
}

/** Center a narrower actual column over its planned column. */
export function overlapBarY<T>(
  source: Iterable<T>,
  options: ComparisonOptions<T>,
) {
  const data = Array.from(source)
  const common = { x: options.category, key: options.key, z: options.z }
  const marks = [
    barY(data, {
      ...common,
      y: options.target,
      fill: chartColors.grid,
      id: 'plan',
    }),
    barY(data, {
      ...common,
      y: options.actual,
      maxThickness: chartShape.barWidth / 2,
      id: 'actual',
    }),
  ] as const
  return createMark(({ markIndex }) =>
    initializeCompositeMark(`overlap-y-${markIndex}`, marks, {
      interactiveChildren: new Set(['actual']),
    }),
  )
}

export interface BulletXOptions<T> extends ComparisonOptions<T> {
  /** Endpoints of the ascending qualitative ranges, from zero. */
  ranges: readonly Channel<T, number | null | undefined>[]
}

/** Compare actual values to target ticks within qualitative background ranges. */
export function bulletX<T>(source: Iterable<T>, options: BulletXOptions<T>) {
  const data = Array.from(source)
  const targets = channelValues(data, options.target, () => undefined)
  const common = { y: options.category, key: options.key, z: options.z }
  const marks = [
    ...options.ranges.map((endpoint, index) =>
      barX(data, {
        ...common,
        id: `range-${index}`,
        x1: index === 0 ? 0 : options.ranges[index - 1],
        x2: endpoint,
        x: endpoint,
        radius: 0,
        fill:
          chartColors.comparisonRanges[index] ??
          chartColors.comparisonRanges.at(-1)!,
      }),
    ),
    barX(data, {
      ...common,
      id: 'actual',
      x: options.actual,
      maxThickness: chartShape.barWidth / 2,
    }),
    tickX(data, {
      ...common,
      id: 'target',
      x: (_row, { index }) => targets[index],
      stroke: chartColors.label,
      length: chartShape.barWidth,
    }),
  ]
  return createMark(({ markIndex }) =>
    initializeCompositeMark(`bullet-x-${markIndex}`, marks, {
      interactiveChildren: new Set(['actual']),
    }),
  )
}

/** Join consecutive cumulative columns at the previous column's data end. */
export function waterfallConnectors<T extends AnyMark>(mark: T): T {
  return mapMarkScene(mark, (scene) => {
    const bars: SceneRect[] = []
    mapSceneNodes(scene.nodes, (node) => {
      if (node.kind === 'rect' && node.interaction?.point) bars.push(node)
      return node
    })
    const connectors: SceneNode[] = []
    for (let index = 1; index < bars.length; index++) {
      const previous = bars[index - 1]!
      const next = bars[index]!
      const end = previous.interaction?.point?.y
      if (end === undefined) continue
      const direction = Math.sign(next.x - previous.x)
      connectors.push({
        kind: 'rule',
        key: `connector:${previous.key}:${next.key}`,
        x1: previous.x + (direction > 0 ? previous.width : 0),
        x2: next.x + (direction > 0 ? 0 : next.width),
        y1: end,
        y2: end,
        style: {
          stroke: chartColors.reference,
          strokeWidth: chartShape.gridWidth,
        },
        ariaHidden: true,
      })
    }
    return { ...scene, nodes: [...connectors, ...scene.nodes] }
  })
}
