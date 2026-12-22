// Generated from built declarations by tests/consumers/generate.mjs.
// Resolve only public package exports through the workspace node_modules links.
import type {
  geoAlbersUsa,
  geoEqualEarth,
  geoExtent,
  geoIdentity,
  geoLabels,
  geoMercator,
  GeoProjectionContext,
  GeoProjectionDescriptor,
  GeoProjectionInput,
  geoShape,
  GeoShapeOptions,
  geoTooltipAnchor,
  geoViewport,
} from '@wfe/components/chart/geo'
import type { AllTyped, Assert } from '../../assertions.js'

export type ExportedTypes = Assert<
  AllTyped<{
    geoAlbersUsa: typeof geoAlbersUsa
    geoEqualEarth: typeof geoEqualEarth
    geoExtent: typeof geoExtent
    geoIdentity: typeof geoIdentity
    geoLabels: typeof geoLabels
    geoMercator: typeof geoMercator
    GeoProjectionContext: GeoProjectionContext<unknown>
    GeoProjectionDescriptor: GeoProjectionDescriptor
    GeoProjectionInput: GeoProjectionInput<unknown>
    geoShape: typeof geoShape
    GeoShapeOptions: GeoShapeOptions<{
      type: 'Point'
      coordinates: [number, number]
    }>
    geoTooltipAnchor: typeof geoTooltipAnchor
    geoViewport: typeof geoViewport
  }>
>
