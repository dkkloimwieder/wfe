import { treemap as engineTreemap } from '../vendor/charts/charts-core/src/hierarchy-treemap'
import { sunburst as engineSunburst } from '../vendor/charts/charts-core/src/hierarchy-sunburst'
import { resolvePolarSector } from '../vendor/charts/charts-core/src/polar-sector-internal'
import {
  sceneMotionNode,
  type SceneMotionNode,
} from '../vendor/charts/charts-core/src/scene-motion-internal'
import {
  chartShape,
  filledStates,
  fillSceneStates,
  markDefaults,
} from './defaults'
import { mapPolarScene, mapSceneNodes, type AnyPolarMark } from './sceneMark'

export type * from '../vendor/charts/charts-core/src/hierarchy-treemap'
export type * from '../vendor/charts/charts-core/src/hierarchy-sunburst'

export const treemap = markDefaults(engineTreemap, {
  paddingInner: chartShape.gap,
  inset: 0,
  states: filledStates,
})
const buildSunburst = markDefaults(engineSunburst, {
  ringPadding: chartShape.gap,
})
export const sunburst = ((source: unknown, options: object) =>
  mapPolarScene(
    (
      buildSunburst as unknown as (
        source: unknown,
        options: object,
      ) => AnyPolarMark
    )(source, options),
    (scene) => {
      const nodes = mapSceneNodes(scene.nodes, (node) => {
        if (node.kind !== 'area') return node
        const motion = (node as SceneMotionNode)[sceneMotionNode]
        const values = motion?.path?.values
        if (!values || values.length !== 4) return node
        const [start, end, inner, outer] = values as readonly [
          number,
          number,
          number,
          number,
        ]
        const span = end - start
        if (Math.abs(span) >= Math.PI * 2 - 1e-8) return node
        const half = Math.min(
          Math.abs(span) / 4,
          chartShape.gap / Math.max(1, inner + outer),
        )
        const direction = Math.sign(span)
        const startAngle = start + direction * half
        const endAngle = end - direction * half
        const sector = resolvePolarSector({
          startAngle,
          endAngle,
          innerRadius: inner,
          outerRadius: outer,
          cornerRadius: 0,
        })
        if (!sector || !motion?.path) return node
        return {
          ...node,
          ...sector,
          [sceneMotionNode]: {
            ...motion,
            path: {
              ...motion.path,
              values: [startAngle, endAngle, inner, outer],
            },
          },
        } as SceneMotionNode
      })
      return fillSceneStates({ ...scene, nodes })
    },
  )) as unknown as typeof engineSunburst
