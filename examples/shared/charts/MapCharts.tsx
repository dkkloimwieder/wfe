import { createMemo } from 'solid-js'
import {
  Chart,
  ChartColorLegend,
  ChartSizeLegend,
  ChartLegend,
  ChartZoomControls,
  chartColors,
  chartShape,
  formatChartPercent,
  bubbleSize,
  createChartZoom,
  defineChart,
  decorative,
  recordTooltip,
  symbolDots,
} from '@wfe/components/chart'
import {
  geoShape,
  geoIdentity,
  geoMercator,
  geoViewport,
  geoExtent,
  geoLabels,
  geoTooltipAnchor,
} from '@wfe/components/chart/geo'
import { ChartExample, ChartExamples } from './ChartExample'
import {
  readMapRegions,
  sites,
  routes,
  floorGeometry,
  zones,
  racks,
  holds,
  moves,
  type MapFeature,
} from './operations-data'
import regionSource from './sample-regions.geojson?raw'

const mapGeometry = readMapRegions(regionSource)
const regions = mapGeometry.features

const noAxes = { x: null, y: null }
const regionColor = { domain: [0, 1, 2, 3, 4], range: chartColors.sequential }
const siteDomain = ['North', 'East', 'West', 'South']
const colorLegend = () => (
  <ChartColorLegend
    label="Receipts (units)"
    colors={chartColors.sequential}
    min={0}
    max={1200}
    mode="stepped"
  />
)
const mapTooltip = {
  ...recordTooltip(
    (row: MapFeature) => row.properties.name,
    [
      {
        label: 'Receipts (units)',
        value: (row) =>
          row.properties.kind === 'region' || row.properties.kind === 'site'
            ? row.properties.value
            : undefined,
      },
      {
        label: 'Shipment (units)',
        value: (row) =>
          row.properties.kind === 'route' ? row.properties.value : undefined,
      },
    ],
  ),
  anchor: geoTooltipAnchor<MapFeature>,
}
const planTooltip = {
  ...recordTooltip(
    (row: MapFeature) => row.properties.name,
    [
      {
        label: 'Occupancy (%)',
        value: (row) =>
          row.properties.kind === 'rack' ? row.properties.value : undefined,
      },
      {
        label: 'Pallets',
        value: (row) =>
          row.properties.kind === 'hold' || row.properties.kind === 'move'
            ? row.properties.value
            : undefined,
      },
    ],
  ),
  anchor: geoTooltipAnchor<MapFeature>,
}
const details = (row: MapFeature | undefined) => (
  <p>
    {row?.properties.id} · {row?.properties.detail}
  </p>
)
const columns = [
  { label: 'Site or region', value: (row: MapFeature) => row.properties.name },
  { label: 'Units', value: (row: MapFeature) => row.properties.value },
  { label: 'Records', value: (row: MapFeature) => row.properties.detail },
]
const size = bubbleSize(1200, [300, 600, 1200])
function RegionsMap() {
  const zoom = createChartZoom<number, number>({
    extent: geoExtent,
    axes: 'both',
    projection: true,
    maxZoom: 8,
  })
  const definition = createMemo(() => {
    const projection = geoViewport<MapFeature>(
      { type: geoMercator, fit: mapGeometry },
      zoom.window(),
    )
    return defineChart({
      marks: [
        geoLabels(
          geoShape(regions, {
            projection,
            key: (row) => row.properties.id,
            color: (row) => Math.min(4, Math.floor(row.properties.value / 240)),
          }),
          (row) => row.properties.name,
        ),
      ],
      scales: noAxes,
      guides: false,
      color: regionColor,
      controls: [zoom.control()],
      tooltip: mapTooltip,
    })
  })
  return (
    <ChartExample
      title="Receipt volume by region"
      description="Choropleth map showing receipt volumes across sample regions."
      rows={regions}
      columns={columns}
      legend={colorLegend()}
      actions={<ChartZoomControls zoom={zoom} />}
    >
      <Chart
        definition={definition()}
        ariaLabel="Map of receipt volumes by region"
        height={280}
        renderTooltipDetails={(context) => details(context.primaryPoint?.datum)}
      />
    </ChartExample>
  )
}
function SitesMap() {
  const zoom = createChartZoom<number, number>({
    extent: geoExtent,
    axes: 'both',
    projection: true,
    maxZoom: 8,
  })
  const definition = createMemo(() => {
    const projection = geoViewport<MapFeature>(
      { type: geoMercator, fit: mapGeometry },
      zoom.window(),
    )
    return defineChart({
      marks: [
        decorative(
          geoShape(regions, {
            projection,
            fill: chartColors.sequential[0],
            stroke: chartColors.grid,
          }),
        ),
        geoShape(sites, {
          projection,
          key: (row) => row.properties.id,
          color: (row) => row.properties.name,
          r: (row) => row.properties.value,
          rScale: size.radius,
        }),
      ],
      scales: noAxes,
      guides: false,
      color: { domain: siteDomain },
      controls: [zoom.control()],
      tooltip: mapTooltip,
    })
  })
  return (
    <ChartExample
      title="Warehouse receipt volumes"
      description="Bubble map showing relative receipt volumes at sample sites."
      rows={sites}
      columns={columns}
      legend={
        <>
          <ChartLegend
            label="Warehouses"
            items={siteDomain.map((id, index) => ({
              id,
              label: id,
              color: chartColors.series(index + 1),
              shape: 'dot',
            }))}
          />
          <ChartSizeLegend label="Receipts (units)" items={size.items} />
        </>
      }
      actions={<ChartZoomControls zoom={zoom} />}
    >
      <Chart
        definition={definition()}
        ariaLabel="Warehouse receipt bubble map"
        height={280}
        renderTooltipDetails={(context) => details(context.primaryPoint?.datum)}
      />
    </ChartExample>
  )
}
function RoutesMap() {
  const zoom = createChartZoom<number, number>({
    extent: geoExtent,
    axes: 'both',
    projection: true,
    maxZoom: 8,
  })
  const definition = createMemo(() => {
    const projection = geoViewport<MapFeature>(
      { type: geoMercator, fit: mapGeometry },
      zoom.window(),
    )
    return defineChart({
      marks: [
        decorative(
          geoShape(regions, {
            projection,
            fill: chartColors.sequential[0],
            stroke: chartColors.grid,
          }),
        ),
        geoShape(routes, {
          projection,
          key: (row) => row.properties.id,
          color: (row) => row.properties.name,
        }),
        geoLabels(
          geoShape(sites, {
            projection,
            key: (row) => row.properties.id,
            color: (row) => row.properties.name,
          }),
          (row) => row.properties.name,
          'end',
        ),
      ],
      scales: noAxes,
      guides: false,
      color: {
        domain: [...siteDomain, ...routes.map((row) => row.properties.name)],
      },
      controls: [zoom.control()],
      tooltip: mapTooltip,
    })
  })
  return (
    <ChartExample
      title="Transfers between warehouses"
      description="Route map showing shipments between sample sites."
      rows={routes}
      columns={columns}
      actions={<ChartZoomControls zoom={zoom} />}
      legend={
        <ChartLegend
          label="Transfer routes"
          items={routes.map((row, index) => ({
            id: row.properties.id,
            label: row.properties.name,
            color: chartColors.series(index + 5),
            shape: 'line',
          }))}
        />
      }
    >
      <Chart
        definition={definition()}
        ariaLabel="Shipment routes between warehouses"
        height={280}
        renderTooltipDetails={(context) => details(context.primaryPoint?.datum)}
      />
    </ChartExample>
  )
}
function FloorPlan() {
  const zoom = createChartZoom<number, number>({
    extent: geoExtent,
    axes: 'both',
    projection: true,
    maxZoom: 12,
  })
  const definition = createMemo(() => {
    const projection = geoViewport<MapFeature>(
      { type: geoIdentity, fit: floorGeometry },
      zoom.window(),
    )
    return defineChart({
      marks: [
        // The floor is background. Only racks, holds and moves respond.
        decorative(
          geoLabels(
            geoShape(zones, {
              projection,
              key: (row) => row.properties.id,
              fill: chartColors.sequential[0],
              stroke: chartColors.grid,
            }),
            (row) =>
              row.properties.id === 'Z3'
                ? ''
                : [row.properties.name, row.properties.name.split(' ')[0]!],
          ),
        ),
        geoLabels(
          geoShape(racks, {
            projection,
            key: (row) => row.properties.id,
            color: (row) => Math.min(4, Math.floor(row.properties.value / 20)),
          }),
          (row) => [
            `${row.properties.name} ${formatChartPercent(row.properties.value / 100)}`,
            row.properties.name,
          ],
        ),
        geoShape(moves, {
          projection,
          key: (row) => row.properties.id,
          stroke: chartColors.series(2),
        }),
        symbolDots(
          geoShape(holds, {
            projection,
            key: (row) => row.properties.id,
            fill: chartColors.status.warning,
            r: chartShape.focusRadius,
          }),
          () => 'triangle',
        ),
      ],
      scales: noAxes,
      guides: false,
      color: regionColor,
      controls: [zoom.control()],
      tooltip: planTooltip,
    })
  })
  return (
    <ChartExample
      wide
      title="Warehouse rack occupancy"
      description="Sample floor plan in metres showing occupied racks, quality holds and a pallet move path."
      rows={[...racks, ...holds, ...moves, ...zones]}
      columns={[
        { label: 'Location', value: (row) => row.properties.name },
        { label: 'Details', value: (row) => row.properties.detail },
      ]}
      actions={<ChartZoomControls zoom={zoom} />}
      legend={
        <>
          <ChartColorLegend
            label="Occupancy (%)"
            colors={chartColors.sequential}
            min={0}
            max={100}
            mode="stepped"
          />
          <ChartLegend
            label="Floor markers"
            items={[
              {
                id: 'hold',
                label: 'On hold',
                color: chartColors.status.warning,
                shape: 'triangle',
              },
              {
                id: 'move',
                label: 'Move path',
                color: chartColors.series(2),
                shape: 'line',
              },
            ]}
          />
        </>
      }
    >
      <Chart
        definition={definition()}
        ariaLabel="Warehouse floor plan with occupancy, holds and move path"
        height={480}
        renderTooltipDetails={(context) => details(context.primaryPoint?.datum)}
      />
    </ChartExample>
  )
}
export function MapCharts() {
  return (
    <ChartExamples>
      <RegionsMap />
      <SitesMap />
      <RoutesMap />
      <FloorPlan />
    </ChartExamples>
  )
}
