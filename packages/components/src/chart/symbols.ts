import { chartShape } from './defaults'
import { mapMarkScene, mapSceneNodes, type AnyMark } from './sceneMark'
import { scaleSqrt } from 'd3-scale'
import type {
  ChartMarkDatum,
  ChartPoint,
} from '../vendor/charts/charts-core/src/types'

export type ChartSymbol = 'circle' | 'square' | 'triangle' | 'diamond'

/** Change dot geometry while retaining its semantic position and interaction point. */
export function symbolDots<T extends AnyMark>(
  mark: T,
  shape: (point: ChartPoint<ChartMarkDatum<T>>) => ChartSymbol,
): T {
  return mapMarkScene(mark, (scene) => ({
    ...scene,
    nodes: mapSceneNodes(scene.nodes, (node) => {
      if (node.kind !== 'dot' || !node.interaction?.point) return node
      const symbol = shape(
        node.interaction.point as ChartPoint<ChartMarkDatum<T>>,
      )
      if (symbol === 'circle') return node
      const { x, y, radius: r } = node
      const points =
        symbol === 'square'
          ? ([
              [x - r, y - r],
              [x + r, y - r],
              [x + r, y + r],
              [x - r, y + r],
            ] as const)
          : symbol === 'diamond'
            ? ([
                [x, y - r],
                [x + r, y],
                [x, y + r],
                [x - r, y],
              ] as const)
            : ([
                [x, y - r],
                [x + r, y + r],
                [x - r, y + r],
              ] as const)
      return {
        ...node,
        kind: 'area',
        className: 'ts-chart__point-symbol',
        points,
      }
    }),
  }))
}

/** A proportional-area scale with a shared maximum radius and legend samples. */
export function bubbleSize(maximum: number, samples: readonly number[]) {
  if (!Number.isFinite(maximum) || maximum < 0)
    throw new RangeError('Bubble maximum must be finite and nonnegative')
  const radius = scaleSqrt()
    .domain([0, maximum || 1])
    .range([0, chartShape.scatterRadius * 4])
    .clamp(true)
  return {
    radius,
    items: samples.map((value) => ({ value, radius: radius(value) })),
  }
}
