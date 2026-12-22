import type { GeoPermissibleObjects } from 'd3-geo'
import type {
  GeoProjectionDescriptor,
  GeoProjectionInput,
} from '../vendor/charts/charts-core/src/geo'
import type { ChartZoomWindow } from './zoom'
import { chartShape } from './defaults'

export const geoExtent = { x: [0, 1], y: [0, 1] } as const

/** Fit one projection to all map layers, then apply the normalized zoom window. */
export function geoViewport<T extends GeoPermissibleObjects>(
  descriptor: Omit<GeoProjectionDescriptor, 'fit'> & {
    fit: GeoPermissibleObjects
  },
  window: ChartZoomWindow<number, number> = geoExtent,
): GeoProjectionInput<T> {
  return ({ chart }) => {
    const inset = Math.min(
      Math.max(0, descriptor.inset ?? chartShape.labelGap * 2),
      Math.max(0, (Math.min(chart.width, chart.height) - 1) / 2),
    )
    const projection = descriptor.type().fitExtent(
      [
        [chart.x + inset, chart.y + inset],
        [chart.x + chart.width - inset, chart.y + chart.height - inset],
      ],
      descriptor.fit,
    )
    const x = window.x ?? geoExtent.x
    const y = window.y ?? geoExtent.y
    if (![...x, ...y].every(Number.isFinite) || x[1] <= x[0] || y[1] <= y[0])
      throw new RangeError(
        'Projection windows require increasing finite endpoints',
      )
    const zoom = 1 / Math.max(x[1] - x[0], y[1] - y[0])
    const [tx, ty] = projection.translate()
    projection.scale(projection.scale() * zoom)
    projection.translate([
      chart.x +
        chart.width / 2 +
        (tx - chart.x - (chart.width * (x[0] + x[1])) / 2) * zoom,
      chart.y +
        chart.height / 2 +
        (ty - chart.y - (chart.height * (y[0] + y[1])) / 2) * zoom,
    ])
    return projection.clipExtent([
      [chart.x, chart.y],
      [chart.x + chart.width, chart.y + chart.height],
    ])
  }
}
