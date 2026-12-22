import {
  boxX as engineBoxX,
  boxY as engineBoxY,
} from '../vendor/charts/charts-core/src/box'
import {
  violinX as engineViolinX,
  violinY as engineViolinY,
} from '../vendor/charts/charts-core/src/violin'
import {
  ridgelineX as engineRidgelineX,
  ridgelineY as engineRidgelineY,
} from '../vendor/charts/charts-core/src/ridgeline'
import {
  linearRegressionX as engineRegressionX,
  linearRegressionY as engineRegressionY,
} from '../vendor/charts/charts-core/src/regression'
import { chartShape, markDefaults } from './defaults'
import { chartColors } from './theme'
import { mapMarkScene, mapSceneNodes, type AnyMark } from './sceneMark'
import type { ChartPoint } from '../vendor/charts/charts-core/src/types'

export type * from '../vendor/charts/charts-core/src/box'
export type * from '../vendor/charts/charts-core/src/violin'
export type * from '../vendor/charts/charts-core/src/ridgeline'
export type * from '../vendor/charts/charts-core/src/regression'
export * from '../vendor/charts/charts-core/src/dodge'
export { boxRows } from '../vendor/charts/charts-core/src/box'
export {
  linearRegressionRowsX,
  linearRegressionRowsY,
} from '../vendor/charts/charts-core/src/regression'

const line = { strokeWidth: chartShape.lineWidth }
const box = {
  ...line,
  r: chartShape.scatterRadius,
  inset: chartShape.barWidth / 2,
  fill: chartColors.series(1),
  fillOpacity: 0.45,
  stroke: chartColors.label,
}
function boxMark<T extends (...args: never[]) => unknown>(builder: T): T {
  const build = markDefaults(builder, box) as unknown as (
    source: unknown,
    options: { fill?: string },
  ) => AnyMark
  return ((source: unknown, options: { fill?: string } = {}) => {
    const color = options.fill ?? box.fill
    const recolor = (point: ChartPoint): ChartPoint =>
      point.datum &&
      typeof point.datum === 'object' &&
      'kind' in point.datum &&
      point.datum.kind === 'outlier'
        ? { ...point, color }
        : point
    return mapMarkScene(build(source, options), (scene) => ({
      ...scene,
      points: scene.points?.map(recolor),
      nodes: mapSceneNodes(scene.nodes, (node) => {
        if (node.kind !== 'dot') return node
        return {
          ...node,
          style: {
            ...node.style,
            fill: color,
            fillOpacity: 1,
            stroke: 'none',
            strokeWidth: 0,
          },
          interaction: node.interaction?.point
            ? { ...node.interaction, point: recolor(node.interaction.point) }
            : node.interaction,
        }
      }),
    }))
  }) as unknown as T
}
export const boxX = boxMark(engineBoxX)
export const boxY = boxMark(engineBoxY)
export const violinX = markDefaults(engineViolinX, line)
export const violinY = markDefaults(engineViolinY, line)
export const ridgelineX = markDefaults(engineRidgelineX, {
  ...line,
  overlap: 0.45,
})
export const ridgelineY = markDefaults(engineRidgelineY, {
  ...line,
  overlap: 0.45,
})
export const linearRegressionX = markDefaults(engineRegressionX, {
  ...line,
  fillOpacity: chartShape.intervalOpacity,
})
export const linearRegressionY = markDefaults(engineRegressionY, {
  ...line,
  fillOpacity: chartShape.intervalOpacity,
})
export { densityRows } from './distributionRows'
