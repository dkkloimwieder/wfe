import type { GeoPermissibleObjects } from 'd3-geo'
import {
  geoShape as engineGeoShape,
  type GeoShapeOptions,
} from '../vendor/charts/charts-core/src/geo'
import type {
  ChartMarkStateContext,
  ChartPoint,
  ChartTooltipAnchorContext,
  ChartTooltipPosition,
} from '../vendor/charts/charts-core/src/types'
import { channelValues } from '../vendor/charts/charts-core/src/mark'
import { resolveNumericScale } from '../vendor/charts/charts-core/src/scale-input'
import { chartShape, filledStates, markDefaults } from './defaults'
import { mapMarkScene, mapSceneNodes } from './sceneMark'
import { projectedGeoGeometry } from './geoInteraction'

export type * from '../vendor/charts/charts-core/src/geo'
export { geoIdentity, geoMercator, geoEqualEarth, geoAlbersUsa } from 'd3-geo'
function isGeoLine(datum: unknown) {
  if (!datum || typeof datum !== 'object') return false
  const geometry =
    'geometry' in datum ? (datum.geometry as { type?: string } | null) : datum
  const type = geometry && 'type' in geometry ? geometry.type : undefined
  return type === 'LineString' || type === 'MultiLineString'
}
// The focus fill is for areas and dots. A filled route closes into a polygon.
const geoStates = filledStates.map((state) => ({
  ...state,
  when: (context: ChartMarkStateContext) =>
    context.matches('group') && !isGeoLine(context.datum),
}))
const buildGeoShape = markDefaults(engineGeoShape, {
  r: chartShape.scatterRadius,
  strokeWidth: chartShape.lineWidth,
  states: geoStates,
})

/** Project features and retain their painted geometry for pointer hit testing. */
export function geoShape<T extends GeoPermissibleObjects>(
  source: Iterable<T>,
  options: GeoShapeOptions<NoInfer<T>>,
) {
  const data = Array.from(source)
  const mark = buildGeoShape(data, options)
  const project = options.projection
  if (typeof project !== 'function') return mark
  const raw =
    typeof options.r === 'number'
      ? data.map(() => options.r as number)
      : channelValues(data, options.r, () => chartShape.scatterRadius)
  const radius = resolveNumericScale(options.rScale, raw)
  return mapMarkScene(mark, (scene, context) => {
    const projection = project({ chart: context.chart, data })
    const points = new Map(scene.points?.map((point) => [point.key, point]))
    return {
      ...scene,
      nodes: mapSceneNodes(scene.nodes, (node) => {
        if (node.kind !== 'area') return node
        const point = points.get(node.key)
        if (!point) return node
        const geometry = projectedGeoGeometry(point.datum as T, projection)
        const interaction = { point }
        if (
          geometry.polygons.length &&
          !geometry.lines.length &&
          !geometry.points.length
        )
          return { ...node, polygons: geometry.polygons, interaction }
        if (
          geometry.lines.length === 1 &&
          !geometry.polygons.length &&
          !geometry.points.length
        )
          return {
            ...node,
            kind: 'polyline',
            points: geometry.lines[0]!,
            interaction,
          }
        if (
          geometry.points.length === 1 &&
          !geometry.polygons.length &&
          !geometry.lines.length
        ) {
          const value = raw[point.datumIndex]
          if (typeof value !== 'number') return node
          const [x, y] = geometry.points[0]!
          const pointNode = { ...node }
          delete pointNode.path
          delete pointNode.polygons
          return {
            ...pointNode,
            kind: 'dot',
            x,
            y,
            radius: radius?.(value) ?? value,
            interaction,
          }
        }
        return node
      }),
    }
  })
}
/** Open a route's tooltip where the pointer meets the line, not at its middle. */
export function geoTooltipAnchor<T extends GeoPermissibleObjects>(
  points: readonly ChartPoint<T>[],
  context: ChartTooltipAnchorContext<T>,
): ChartTooltipPosition | undefined {
  return isGeoLine(points[0]?.datum)
    ? (context.pointer ?? undefined)
    : undefined
}
export { geoExtent, geoViewport } from './geoViewport'
export { geoLabels } from './geoLabels'
