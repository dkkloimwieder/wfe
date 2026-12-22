import {
  geoStream,
  type GeoPermissibleObjects,
  type GeoStream,
  type GeoStreamWrapper,
} from 'd3-geo'
import type {
  ScenePolygon,
  ScenePolygonRing,
} from '../vendor/charts/charts-core/src/types'

type Position = readonly [number, number]

/** Collect the same projected rings, segments and sites that D3 streams to its path generator. */
export function projectedGeoGeometry(
  datum: GeoPermissibleObjects,
  projection: GeoStreamWrapper | null,
) {
  const polygons: ScenePolygon[] = []
  const lines: ScenePolygonRing[] = []
  const points: Position[] = []
  let polygon: ScenePolygonRing[] | undefined
  let line: Position[] | undefined
  const sink: GeoStream = {
    point(x, y) {
      if (line) line.push([x, y])
      else points.push([x, y])
    },
    lineStart() {
      line = []
    },
    lineEnd() {
      if (line?.length) (polygon ?? lines).push(line)
      line = undefined
    },
    polygonStart() {
      polygon = []
    },
    polygonEnd() {
      if (polygon?.length) polygons.push(polygon)
      polygon = undefined
    },
    sphere() {},
  }
  geoStream(datum, projection ? projection.stream(sink) : sink)
  return { polygons, lines, points }
}
