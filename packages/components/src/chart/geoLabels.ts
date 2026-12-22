import type { GeoPermissibleObjects } from 'd3-geo'
import type { ChartMark } from '../vendor/charts/charts-core/src/types'
import { valueLabels } from './labels'

/** Label projected features using the common measured value-label rule. */
export function geoLabels<T extends GeoPermissibleObjects>(
  mark: ChartMark<T, number, number, never, never>,
  label: (row: T) => string | readonly string[],
  placement: 'center' | 'end' = 'center',
) {
  return valueLabels(mark, {
    format: (_value, point) => label(point.datum),
    placement,
    ink: placement === 'center' ? 'fill' : 'text',
    axis: 'y',
  })
}
