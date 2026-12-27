# Chart components

## Charts

`Chart` renders application records as responsive plots. Compose marks, scales, transforms, labels and controls with `defineChart`. A mark describes how records map to visible shapes. The mark order is the paint order. Each mark can have its own data. SVG is the default renderer.

## Choose a chart

Open the listed gallery ID with `?gallery=<id>` to see an example using WAMN Industries records.

| Question                                                      | Marks and transforms                                                                                               | Gallery                                |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ | -------------------------------------- |
| How do categories compare?                                    | `barY`, `barX`, `group`, `stack`, `normalize`                                                                      | `chart-bars`                           |
| How do actual and planned values compare?                     | `overlapBarY`, `bulletX`, `dot`, `link`, `ruleX/Y`                                                                 | `chart-bars`                           |
| How has a value changed between two periods?                  | Dumbbell, slope and diverging bars with `dot`, `lineY`, `link`, `barX/Y`                                           | `chart-bars`                           |
| What contributes to a total or change?                        | `waterfall`, `waterfallConnectors`, `cumulative`, `mosaicX/Y`                                                      | `chart-bars`                           |
| How does a measure change over time?                          | `lineY` with straight, step or smooth curves, `areaY`, `stack`, `seriesLabels`                                     | `chart-lines`                          |
| What is the observed variation over time?                     | `bandY`, `lineY`, `referenceLabel`, `intervalY` for caps, candlestick and OHLC                                     | `chart-lines`                          |
| Where are gaps, unusual values or good days?                  | `calendarRows`, `cell`, `ruleY`, `symbolDots` and sparklines                                                       | `chart-lines`                          |
| What fraction of the whole does each category represent?      | `pie` with `radialArc`, `centerLabel`, `waffleY`, 100% stacked bars                                                | `chart-parts`                          |
| How is a hierarchy or process divided?                        | `treemap`, `sunburst`, `taperedRows` for funnel and pyramid                                                        | `chart-parts`                          |
| How are observations distributed?                             | `binX/Y`, `rect`, `boxX/Y`, `violinX/Y`, `ridgelineX/Y`, `dodgeX/Y`, `lineY` for empirical CDF                     | `chart-distribution`                   |
| How dense are observations in two dimensions?                 | `binXY`, `rect`, `cell`, `hexbin`, `densityContour`                                                                | `chart-distribution`, `chart-relation` |
| How do two or more measurements relate?                       | `dot`, `bubbleSize`, `symbolDots`, `linearRegressionX/Y`, `facet`, `facetChart`, connected scatter                 | `chart-relation`                       |
| What varies with angle, direction or time of day?             | `polar`, `radialLine`, `radialArea`, `radialDot`, `radialBarRadius/Angle`, `radialSector`, radial and angle guides | `chart-radial`                         |
| Where do materials or records flow?                           | `sankeyFlow`, `sankeyDiagram`                                                                                      | `chart-flow`                           |
| Where do quantities, points or routes occur on a map or plan? | `geoShape`, `geoLabels`, `geoViewport`                                                                             | `chart-maps`                           |
| What changes in a large or live data set?                     | `reduceSeries`, `pointIndex`, `canvasRenderer`, `chartZoom`                                                        | `chart-large-data`                     |
| Can a description define the chart?                           | `ChartView`                                                                                                        | `chart-descriptions`                   |

## Import entries

| Entry                              | Public parts                                                                                                      |
| ---------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `@wfe/components/chart`            | `Chart`, `defineChart`, Cartesian and polar marks, scales, transforms, labels, legends, focus, selection and zoom |
| `@wfe/components/chart/canvas`     | `canvasRenderer`                                                                                                  |
| `@wfe/components/chart/statistics` | Box, violin, ridgeline, regression, dodge layouts and `densityRows`                                               |
| `@wfe/components/chart/hierarchy`  | `treemap`, `sunburst`                                                                                             |
| `@wfe/components/chart/flow`       | `sankeyFlow`, `sankeyDiagram`                                                                                     |
| `@wfe/components/chart/spatial`    | `hexbin`, `densityContour`, `contour`                                                                             |
| `@wfe/components/chart/geo`        | Geographic marks, labels, projections and viewport helpers                                                        |
| `@wfe/generator/chart`             | `ChartView`, `ChartDescription`, `ChartViewBindings`                                                              |

Import `@wfe/components/styles.css` once in the application. Import only the chart entries you need.
The core chart entry exports `ChartProps`, `ChartSpec`, `ChartMark`, `ChartPoint`, `ChartValue` and `ChartTooltipContext`. Type your input records and let the mark builders infer their channels.

```tsx
import { createMemo } from 'solid-js'
import {
  Chart,
  defineChart,
  lineY,
  recordTooltip,
  scaleUtc,
  scaleLinear,
} from '@wfe/components/chart'
import '@wfe/components/styles.css'

type Receipt = { id: string; date: Date; units: number | null }

export function Receipts(props: { rows: readonly Receipt[] }) {
  const definition = createMemo(() =>
    defineChart({
      marks: [
        lineY(props.rows, { id: 'receipts', key: 'id', x: 'date', y: 'units' }),
      ],
      scales: { x: { scale: scaleUtc }, y: { scale: scaleLinear } },
      tooltip: recordTooltip(
        (row: Receipt) => row.date,
        [{ label: 'Received', value: (row) => row.units, unit: 'units' }],
      ),
    }),
  )
  return (
    <Chart definition={definition()} ariaLabel="Daily receipts" height={280} />
  )
}
```

A chart fills its container width unless `width` is supplied. Set `height` or a positive `aspectRatio` for responsive height. The default height is 320 pixels. Margins account for guide text. Stable mark IDs and record keys preserve matching SVG nodes across accepted changes.

## Colors and tokens

Each preset defines eight categorical colors. Vanilla Alt uses blue and neutral grays. Keep an explicit `color.domain` and set the mark's `z` or `color` channel to an entity key. This keeps the entity's color when row order or visibility changes. Group the rest as Other when a chart has more than eight categories.

| `chartColors`                                      | Theme roles                                                                      |
| -------------------------------------------------- | -------------------------------------------------------------------------------- |
| `series(n)`                                        | `--ui-chart-series-1` through `-8`, one-based slots                              |
| `onSeries(n)`                                      | `--ui-chart-on-series-1` through `-8`, ink for text inside filled marks          |
| `sequential`                                       | `--ui-chart-sequential-1` through `-5`, light-to-strong primary ramp             |
| `diverging`                                        | `--ui-chart-diverging-1` through `-5`, red through neutral to blue               |
| `status.success`, `status.warning`, `status.error` | Existing success, warning and error roles for meaning such as passing or failing |
| `grid`, `axis`, `label`, `reference`, `band`       | Grid, axis text, label ink, reference line and focus band paint                  |

`chartTheme.palette` uses the eight slots. Slot one follows the primary role in color modes. Except in Vanilla Alt, slots two through eight use orange, teal, yellow, pink, green, violet and red in both color modes. When the primary choice shares a palette hue, the conflicting slot becomes blue. Monochrome uses gray steps and line dash patterns. Use the status roles for status values.

Sequential ramps encode ordered magnitude. Diverging ramps encode departure from a midpoint. Use the CSS variable ramps as discrete color ranges. Scales that interpolate color values require concrete color stops. Authored `theme.palette`, `color.range`, `fill` and `stroke` take precedence. See [theme tokens](theme.md). Legend and popup swatch geometry uses `--ui-chart-swatch-size`, `--ui-chart-swatch-line-size`, and `--ui-chart-swatch-line-width`. The color legend uses `--ui-chart-color-legend-width`.

## Shape and state defaults

`chartShape` holds shared numeric defaults in CSS pixels. SVG and Canvas use the same mark geometry.

| Mark                                                  | Default                                                                         |
| ----------------------------------------------------- | ------------------------------------------------------------------------------- |
| Line                                                  | 2 px, round joins and caps                                                      |
| Line point, scatter dot                               | Radius 4 px and 3.5 px respectively                                             |
| Area                                                  | 12% opacity. Stacked areas use 85%.                                             |
| Cartesian bar                                         | At most 24 px thick, with a 3 px radius at the data end and square baseline     |
| Grouped and stacked bars, arc slices, tiles and cells | Shared 2 px separation where parts meet                                         |
| Grid                                                  | 1 px solid on the value axis by default. The zero baseline uses the axis color. |
| Reference rule                                        | 1.5 px and a `6 4` dash pattern                                                 |

Radial bars cap categorical thickness and retain square sector ends by default. Intervals such as histogram bins keep their authored extent. Authored options take precedence.

Filled marks shade their series color with 18% of the text color on focus. A focused line or scatter point has a solid dot of radius 5 px. A group-x rule or selection band uses a neutral shade of 8% of the text color. The built-in mark focus ring is off. Legend highlighting fades other series to 25% opacity.

## Labels and values

Axis text uses the muted chart role and shared time typography. Numeric axes use `formatChartNumber`. Time scales use their scale-based ticks. Add an axis title where the unit needs clarification.

`formatChartNumber(value, locale?, options?)` groups full numbers below 10,000 and uses compact values at 10,000 and above. Supply Intl number options for percent, currency or a recognized unit. `formatChartValue` also formats dates. `formatChartMeasure(value, locale?, unit?, options?)` adds a semantic unit. `formatChartPercent` formats fractions as percentages. The chart uses the owning scope's locale and reading direction. The `locale` and `dir` props override them.

- `valueLabels(mark, options?)` places measured labels on bars, stacked segments, arcs, tiles, cells and line ends. `placement` accepts `auto`, `inside`, `end` or `center`. `which` accepts `all`, `last`, `extremes` or a predicate. Use a `value` accessor, `unit`, `numberFormat` or `format` callback to describe the value. Use `axis: 'x'` for horizontal values as needed. Labels inside a series use contrast ink. Labels outside it use the text role. Labels that cannot fit or would collide are hidden. Wrap the composed `polar` mark for polar labels.
- `seriesLabels(mark, options?)` places series names at line ends, spreads them apart and draws leaders.
- `referenceLabel(ruleY([value]), name)` adds the name and value to a reference rule. The optional third argument accepts a formatter or unit and number format options.
- `centerLabel(mark, value, options?)` adds a measured center label such as a donut total.
- `guides: false` hides axes and grids for compact charts such as sparklines.

## Legends

`ChartLegend` is the shared HTML legend. It displays when there are at least two items. Each item has an ID, label, color and optional visibility, shape and line style. Use `seriesLegendItems(domain, shape?)` for categorical swatches. Shapes include square, line, dot, triangle and diamond. Lines support solid, dashed and dotted styles.

Static legends display the series. Supply `onVisibilityChange(id, visible)` for toggle mode. The application accepts the request and filters chart data. Rejected requests leave visibility unchanged. A hidden item has muted text and a hollow swatch. `createSeriesVisibility(domain, initialHidden?)` supplies visibility requests, the complete domain and a highlighted key. Pass `onHighlightChange` to the legend and `highlightSeries` to the chart for shared pointer and keyboard highlighting.

`ChartColorLegend` displays a continuous gradient or stepped range. Pass `colors`, `min`, `max`, `label` and optional `mode` and `format`. `ChartSizeLegend` accepts items with `value`, pixel `radius` and optional `label`. `bubbleSize(maximum, samples)` supplies proportional-area radii and legend samples.

## Popups and pinned details

Chart uses the shared tooltip and portal by default. Hover and keyboard focus show a title and rows of swatches, names and values. Use `focus: 'group-x'` to compare series at an x value. Static time charts default to this focus mode and share a vertical rule. In this mode, the popup opens anywhere in the plot for the nearest x value. Set `maxFocusDistance` to limit the distance. Click, tap or Enter pins the popup. The pinned popup offers a Close button. Escape and outside click dismiss it and return focus to the chart.

Use `recordTooltip(title, fields)` in a definition for semantic record values. Each field has a label or label accessor and a value accessor, with optional `unit` and `numberFormat`. Group focus shows the fields of the focused records. Custom engine `tooltip` options also accept `items` and `content`. Set `tooltip: false` to disable the popup.

Pass `renderTooltipDetails(context)` to Chart to show more content while pinned. The context exposes reactive `primaryPoint`, `points`, `content`, `pinned`, `dismiss` and `defaultBody` properties. Read the properties in JSX. The application may show source records, related fields or a link. `renderTooltipBody(context)` replaces the body. The shared placement engine fits the popup in the viewport and supports larger contents. A custom portal mount must inherit the owning UI scope and tokens.

## Coordinates and scales

Use `scaleBand` and `scalePoint` for categories. Charts round inferred numeric domains to guide boundaries. Supply a scale instance to keep explicit domain bounds. Use `scaleLinear`, `scaleLog`, `scaleSymlog`, `scaleSqrt`, `scalePow`, `scaleTime` and `scaleUtc` for continuous coordinates. Log values must be on one side of zero. `scaleUtc` uses UTC and `scaleTime` uses the host timezone. Numbers and valid `Date` objects are scale inputs.

Flip Cartesian axes with horizontal mark builders. Add named second value axes only for the same measure in another unit, such as count and cumulative percent of that total. The Pareto example uses this policy.

The D3 curve factories include `curveMonotoneX`, `curveStep`, `curveStepAfter`, `curveStepBefore`, `curveLinear` and `curveLinearClosed`. Wrap a factory with `d3Curve` for lines and vertical areas, or `d3AreaXCurve` for horizontal areas.

For polar coordinates, place radial marks and guides within `polar`. Angle intervals use radians. `pie` allocates nonnegative values into angle intervals and keeps source lineage and fractions. Pass its rows to `radialArc`. Set the inner radius for a donut. Use `curveLinearClosed` for radar paths. `radialSector` fills angular bands. `polar({ centerFirst: true, ... })` centers the first configured band at north. Use `radialGrid` and `angleGrid` to label polar scales.

For maps, use `geoShape` with imported GeoJSON and a projection such as `geoMercator`, `geoEqualEarth` or `geoAlbersUsa`. Use `geoIdentity` for flat floor-plan coordinates with y increasing downwards. `geoLabels` measures labels on projected features. Wrap background areas in `decorative` so that they do not react to the pointer. Set the tooltip `anchor` to `geoTooltipAnchor` to open a route's popup at the pointer. All layers of a map or plan use the same `geoViewport({ type, fit }, window)` so they stay aligned. To zoom a projection, use `createChartZoom({ extent: geoExtent, axes: 'both', projection: true })`, its control in the definition and its window in `geoViewport`.

## Transforms and source records

Channels map source fields to positions and appearance. Transforms prepare records before marks render. `groupBy`, `binX/Y`, `binXY`, `binTimeX/Y`, `stackRowsX/Y`, `rollingWindow`, `normalize`, `select`, `mosaicX/Y`, `waterfall`, `cumulative`, `fold` and `rank` are available through the core chart entry. Derived rows expose `source` and `sourceIndexes` for their immediate input. Composed transforms can contain nested lineage. `select` returns original records.

Numeric bins omit missing values and include the final upper endpoint. Box summaries interpolate quartiles at `(n - 1) * p`. Whiskers end at observed values within 1.5 interquartile ranges of the box. Outlier dots retain their records. `densityRows` samples Gaussian densities for envelopes. An empirical CDF displays the fraction at or below a measurement. Equal measurements share one jump. Observed minimum and maximum values describe the supplied records. Regression intervals and other uncertainty estimates use their own statistical assumptions.

`intervalY` accepts `x`, `low`, `high` and optional `open` and `close` with `mode: 'candle'` or `'ohlc'`. `taperedRows` uses proportional widths for a funnel and proportional areas for a pyramid. `calendarRows` derives UTC Monday week and weekday categories with source references. `sankeyFlow(nodes, links, options)` draws proportional filled ribbons and adjacent node labels. Supply node keys, labels, link endpoints and quantities.

Use `decorative(mark)` for annotations that should paint and contribute to scales without adding keyboard or pointer targets.

## Zoom, pan and select

`chartZoom` controls a continuous x axis, y axis or both. Use invertible scale instances for linear, log, symlog, time and UTC coordinates. The application owns the accepted window and full extent. Each range contains two numbers or two Dates. Use the same full extent for the scale domain and the control. Set `viewport.domain` on the scale to the accepted window. Marks clip to the plot while axis labels remain visible. `maxZoom` defaults to 1,000.

`createChartZoom` owns the window and supplies its control and navigation commands. `ChartZoomControls` uses the shared Zoom in, Zoom out and Reset buttons.

```tsx
import { createMemo } from 'solid-js'
import {
  Chart,
  ChartZoomControls,
  createChartZoom,
  defineChart,
  lineY,
  scaleLinear,
  scaleUtc,
} from '@wfe/components/chart'

type Reading = { time: Date; value: number }

export function History(props: { rows: readonly Reading[] }) {
  const extent = {
    x: [new Date('2026-01-01'), new Date('2026-02-01')] as const,
  }
  const zoom = createChartZoom<Date, number>({ extent, axes: 'x' })
  const definition = createMemo(() =>
    defineChart({
      marks: [
        lineY(props.rows, { key: (row) => +row.time, x: 'time', y: 'value' }),
      ],
      scales: {
        x: {
          scale: scaleUtc().domain(extent.x),
          viewport: { domain: zoom.window().x ?? extent.x },
        },
        y: { scale: scaleLinear },
      },
      controls: [zoom.control()],
    }),
  )
  return (
    <>
      <ChartZoomControls zoom={zoom} />
      <Chart definition={definition()} ariaLabel="Sensor history" />
    </>
  )
}
```

Hold Ctrl or Command and turn the wheel to zoom at the pointer. The plain wheel scrolls the page. Drag to pan. Pinch with two fingers. One finger scrolls the page at the full extent and pans a zoomed plot. With chart focus, press `+` or `-` to zoom, `0` to reset and Shift + arrows to pan. Plain arrows move between points. Motion shorter than four pixels is a click and can pin a popup. Escape or pointer cancellation abandons an active gesture.

`zoom.control({ mode: 'select', onSelect })` reports a dragged range or box in data values. Count selected source rows or pass the accepted range to `zoom.setWindow`. For drag-to-zoom, pass `onSelect: zoom.setWindow` and no `selection`. The large scatter example uses Zoom by default, enables Pan only on a zoomed view and keeps Select for actions on the marked readings. Set `selection` and `handles: true` on an x-axis `chartZoom` in an overview. Its start and end handles accept arrows, Page Up, Page Down, Home and End. Drag inside the range to move it.

## Large data

Use `reduceSeries(rows, { x, y, window, width, series?, mapX? })` for sorted time series. It binary-searches the visible window and keeps the first, minimum, maximum and last records per CSS pixel column. Null gaps and rows immediately outside each edge are retained. Use `series` to reduce groups independently and `mapX` for a nonlinear scale. Keyboard navigation visits the retained points.

The large-data gallery switches between scatter points and aggregated spatial marks at 20,000 visible rows. Use `hexbin` or `densityContour` to aggregate points, and filter records to the visible window.

Pass `pointIndex` as `spatialIndex` for nearest-point scatter focus. Its spatial index checks the requested distance and uses source order to resolve ties.

Canvas is opt-in. It reads theme paint from the owning scope and repaints when the theme changes.

```tsx
import {
  Chart,
  defineChart,
  dot,
  pointIndex,
  scaleLinear,
} from '@wfe/components/chart'
import { canvasRenderer } from '@wfe/components/chart/canvas'

type Reading = { id: string; temperature: number; power: number }

export function CoolingLoad(props: { rows: readonly Reading[] }) {
  const definition = () =>
    defineChart({
      marks: [dot(props.rows, { key: 'id', x: 'temperature', y: 'power' })],
      scales: { x: { scale: scaleLinear }, y: { scale: scaleLinear } },
      spatialIndex: pointIndex,
    })
  return (
    <Chart
      definition={definition()}
      renderer={canvasRenderer}
      ariaLabel="Cooling load by temperature"
    />
  )
}
```

## Accessibility and rendering

Give every chart an `ariaLabel`. Use `ariaDescription` for useful context. The chart surface accepts keyboard focus and arrows. Enter selects a point and pins the popup. Escape dismisses it. Callbacks receive source records through `point.datum`, or derived records with lineage. `onSelect` and `onFocusChange` expose those events to the application.

Provide an accessible data table, clear units and named series. Use shape or line patterns as second cues when needed. Supply the same initial records and dimensions for server rendering and hydration. The host measures its available width after attachment. Use UTC and explicit locales for deterministic date formatting. The [vendor record](../packages/components/src/vendor/charts/README.md) lists the owned engine capture, license and repairs.

## Generated views

`ChartDescription` describes single line, area, bar and scatter marks, ordered Cartesian layers, and pie or donut charts. Cartesian descriptions use a numeric y axis and a linear, band, point or UTC x axis. Bars require a band x scale. `ChartViewBindings` supplies records, named formatter functions, status, theme and callbacks. ChartView uses shared chart marks, the default popup portal, palette and static legend. Multiple shapes of the same field share a series color. Pie slices use the record key, or their row position when no key is supplied. Pinned details receive the original records through `renderTooltipDetails`.

```tsx
import { ChartView, type ChartDescription } from '@wfe/generator/chart'

type Receipt = { id: string; warehouse: string; units: number }
const description = {
  id: 'receipts',
  ariaLabel: 'Receipts by warehouse',
  kind: 'bar',
  key: 'id',
  x: { field: 'warehouse', scale: 'band' },
  y: { field: 'units', label: 'Units' },
  height: 280,
} satisfies ChartDescription<Receipt>

export function Receipts(props: { rows: readonly Receipt[] }) {
  return (
    <ChartView
      description={description}
      bindings={{ rows: () => props.rows }}
    />
  )
}
```

Formatter IDs resolve own callable properties of the binding map. The view validates metadata, scales, dimensions, values, referenced fields and unique record keys. Sparse records may omit values. Empty records cannot prove field names. Keep the view ID stable and remount for a new ID. Status updates retain the chart. See [generator descriptions](generator.md#chart-formatter-bindings).

## Application ownership

Applications own records, stable identity, queries, aggregation policy, permissions, validation, loading, empty and failure messages, and persistence. Supply valid numbers or dates and use null or undefined channel values for missing observations. Choose bin boundaries, thresholds, normalization and meaningful units. Keep source lineage for drilldown. Accept or reject visibility, zoom and selection requests in the application. Chart primitives own the visual and interaction behavior.
