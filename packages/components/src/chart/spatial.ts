import { hexbin as engineHexbin } from '../vendor/charts/charts-core/src/spatial-hexbin'
import {
  densityContour as engineDensityContour,
  type DensityContourDatum,
} from '../vendor/charts/charts-core/src/spatial-density'
import { contour as engineContour } from '../vendor/charts/charts-core/src/spatial-contour'
import { filledMark, markDefaults } from './defaults'
import { chartColors } from './theme'
import type { ChannelAccessor } from '../vendor/charts/charts-core/src/types'

export type * from '../vendor/charts/charts-core/src/spatial-hexbin'
export type * from '../vendor/charts/charts-core/src/spatial-density'
export type * from '../vendor/charts/charts-core/src/spatial-contour'

export const hexbin = filledMark(engineHexbin)
const densityFill: ChannelAccessor<DensityContourDatum<unknown>, string> = (
  row,
  { data },
) => {
  const maximum = data.reduce((peak, entry) => Math.max(peak, entry.density), 0)
  const ramp = chartColors.sequential
  const slot =
    maximum > 0
      ? Math.min(
          ramp.length - 1,
          Math.floor((row.density / maximum) * ramp.length),
        )
      : 0
  return ramp[slot]!
}
/** A single density field uses the sequential ramp without cycling through its stops. */
export const densityContour = markDefaults(
  filledMark(engineDensityContour),
  (options) => ({
    ...(options.color === undefined &&
      options.fill === undefined &&
      options.z === undefined && { fill: densityFill }),
  }),
)
export const contour = filledMark(engineContour)
