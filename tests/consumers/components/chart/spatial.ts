// Generated from built declarations by tests/consumers/generate.mjs.
// Resolve only public package exports through the workspace node_modules links.
import type {
  contour,
  ContourDatum,
  ContourOptions,
  densityContour,
  DensityContourDatum,
  DensityContourOptions,
  hexbin,
  HexbinDatum,
  HexbinOptions,
} from '@wfe/components/chart/spatial'
import type { AllTyped, Assert } from '../../assertions.js'

export type ExportedTypes = Assert<
  AllTyped<{
    contour: typeof contour
    ContourDatum: ContourDatum<unknown>
    ContourOptions: ContourOptions<unknown>
    densityContour: typeof densityContour
    DensityContourDatum: DensityContourDatum<unknown>
    DensityContourOptions: DensityContourOptions<unknown>
    hexbin: typeof hexbin
    HexbinDatum: HexbinDatum<unknown>
    HexbinOptions: HexbinOptions<unknown>
  }>
>
