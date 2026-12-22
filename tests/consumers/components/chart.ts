// Generated from built declarations by tests/consumers/generate.mjs.
// Resolve only public package exports through the workspace node_modules links.
import type {
  alignX,
  alignY,
  angleGrid,
  AngleGridOptions,
  areaX,
  AreaXOptions,
  areaY,
  AreaYOptions,
  arrow,
  ArrowOptions,
  bandX,
  BandXOptions,
  bandY,
  BandYOptions,
  barX,
  BarXOptions,
  barY,
  BarYOptions,
  BinOptions,
  BinTimeDatum,
  BinTimeOptions,
  binTimeX,
  binTimeY,
  binX,
  BinXDatum,
  binXY,
  BinXYDatum,
  BinXYOptions,
  binY,
  BinYDatum,
  bubbleSize,
  bulletX,
  BulletXOptions,
  calendarRows,
  cell,
  CellOptions,
  centerLabel,
  CenterLabelOptions,
  Chart,
  ChartColorLegend,
  ChartColorLegendProps,
  chartColors,
  ChartContinuousValue,
  ChartControl,
  ChartDefinition,
  ChartFocusMode,
  ChartFocusStrategy,
  ChartKey,
  ChartLegend,
  ChartLegendItem,
  ChartLegendProps,
  ChartMark,
  ChartNumberFormat,
  chartPercentFormat,
  ChartPoint,
  ChartProps,
  ChartRenderer,
  ChartRendererHostOptions,
  ChartScene,
  chartShape,
  ChartSizeLegend,
  ChartSizeLegendProps,
  ChartSpatialIndex,
  ChartSpatialIndexFactory,
  ChartSpec,
  ChartSymbol,
  chartTheme,
  ChartTheme,
  ChartTooltipContent,
  ChartTooltipContentContext,
  ChartTooltipContext,
  ChartTooltipOptions,
  ChartTooltipRow,
  ChartValue,
  chartZoom,
  ChartZoomAxes,
  ChartZoomControls,
  ChartZoomControlsProps,
  ChartZoomOptions,
  ChartZoomRange,
  ChartZoomValue,
  ChartZoomWindow,
  colorLegend,
  colorLegendItems,
  ComparisonOptions,
  ComposableChartDefinition,
  ComposableResponsiveChartDefinition,
  ComposableStaticChartDefinition,
  composeViews,
  ComposeViewsOptions,
  controlledSignal,
  ControlledSignal,
  ControlledSignalChangeContext,
  createChartZoom,
  CreateChartZoomOptions,
  createSeriesVisibility,
  crosshair,
  CrosshairAxisOptions,
  CrosshairBandOptions,
  CrosshairLabelOptions,
  CrosshairMarkerOptions,
  CrosshairOptions,
  CrosshairRuleOptions,
  cumulative,
  CumulativeDatum,
  CumulativeOptions,
  curveLinear,
  curveLinearClosed,
  curveMonotoneX,
  curveStep,
  curveStepAfter,
  curveStepBefore,
  d3AreaXCurve,
  d3Curve,
  decorative,
  defineChart,
  DifferenceAreaDatum,
  DifferenceDatum,
  DifferenceIndependent,
  DifferenceSign,
  differenceX,
  DifferenceXOptions,
  differenceY,
  DifferenceYOptions,
  dot,
  DotOptions,
  facet,
  FacetAxes,
  facetChart,
  FacetChartContext,
  FacetOptions,
  fill,
  focusGroupAngle,
  FocusGuideLabelFormatContext,
  FocusGuideLabelOptions,
  FocusGuideMarkerOptions,
  FocusGuideOptions,
  FocusGuideRuleOptions,
  focusGuideX,
  focusGuideY,
  fold,
  FoldDatum,
  FoldField,
  FoldOptions,
  FoldOutputNames,
  formatChartMeasure,
  formatChartNumber,
  formatChartPercent,
  formatChartValue,
  grid,
  group,
  groupBy,
  GroupByDatum,
  GroupByOptions,
  GroupLayout,
  GroupOptions,
  inset,
  intervalY,
  IntervalYOptions,
  keyedSelection,
  KeyedSelection,
  KeyedSelectionChange,
  KeyedSelectionKeyContext,
  KeyedSelectionOptions,
  layer,
  lineX,
  LineXOptions,
  lineY,
  LineYOptions,
  link,
  LinkOptions,
  MosaicOptions,
  mosaicX,
  MosaicXDatum,
  mosaicY,
  MosaicYDatum,
  normalize,
  NormalizeDatum,
  NormalizeOptions,
  overlapBarY,
  pie,
  PieDatum,
  PieOptions,
  pointIndex,
  polar,
  PolarGuide,
  PolarLayoutContext,
  PolarMark,
  PolarOptions,
  radialArc,
  RadialArcOptions,
  radialArea,
  RadialAreaOptions,
  radialBarAngle,
  RadialBarAngleOptions,
  radialBarRadius,
  RadialBarRadiusOptions,
  radialDot,
  RadialDotOptions,
  radialGrid,
  RadialGridOptions,
  radialLine,
  RadialLineOptions,
  radialRule,
  RadialRuleOptions,
  radialSector,
  radialText,
  RadialTextOptions,
  rank,
  RankDatum,
  RankOptions,
  RankTies,
  recordTooltip,
  RecordTooltipField,
  rect,
  RectOptions,
  reduceSeries,
  ReduceSeriesOptions,
  referenceLabel,
  ReferenceLabelOptions,
  resolveCrosshairGuide,
  rollingWindow,
  RollingWindowDatum,
  RollingWindowOptions,
  ruleX,
  RuleXOptions,
  ruleY,
  RuleYOptions,
  scaleBand,
  scaleLinear,
  scaleLog,
  scaleOrdinal,
  scalePoint,
  scalePow,
  scaleQuantize,
  scaleSqrt,
  scaleSymlog,
  scaleTime,
  scaleUtc,
  select,
  SelectContext,
  SelectOptions,
  seriesLabels,
  SeriesLabelsOptions,
  seriesLegendItems,
  shareX,
  shareY,
  stack,
  StackAnchor,
  StackLayout,
  StackOffset,
  StackOptions,
  StackOrder,
  stackRowsX,
  StackRowsXDatum,
  StackRowsXOptions,
  stackRowsY,
  StackRowsYDatum,
  StackRowsYOptions,
  symbolDots,
  taperedRows,
  TaperedRowsOptions,
  text,
  TextOptions,
  tickX,
  TickXOptions,
  tickY,
  TickYOptions,
  TimeIntervalLike,
  tooltip,
  tooltipPortal,
  TransformGroupSpec,
  TransformLineage,
  TransformOutputs,
  TransformOutputSpec,
  TransformReduceContext,
  TransformReducer,
  TransformValue,
  ValueLabelPlacement,
  valueLabels,
  ValueLabelsOptions,
  ViewAnchor,
  ViewAxis,
  ViewDefinitions,
  viewGrid,
  ViewGridCell,
  ViewGridItem,
  ViewGridOptions,
  ViewInsetOptions,
  ViewLayout,
  ViewLink,
  ViewScaleLink,
  ViewScaleLinkMode,
  ViewTrack,
  WaffleOptions,
  waffleX,
  WaffleXOptions,
  waffleY,
  WaffleYOptions,
  waterfall,
  waterfallConnectors,
  WaterfallDatum,
  WaterfallKind,
  WaterfallOptions,
  WaterfallStepDatum,
  WaterfallTotalDatum,
  whenFocused,
  whenSelected,
} from '@wfe/components/chart'
import type { AllTyped, Assert } from '../assertions.js'

export type ExportedTypes = Assert<
  AllTyped<{
    alignX: typeof alignX
    alignY: typeof alignY
    angleGrid: typeof angleGrid
    AngleGridOptions: AngleGridOptions
    areaX: typeof areaX
    AreaXOptions: AreaXOptions<unknown>
    areaY: typeof areaY
    AreaYOptions: AreaYOptions<unknown>
    arrow: typeof arrow
    ArrowOptions: ArrowOptions<unknown>
    bandX: typeof bandX
    BandXOptions: BandXOptions<unknown>
    bandY: typeof bandY
    BandYOptions: BandYOptions<unknown>
    barX: typeof barX
    BarXOptions: BarXOptions<unknown>
    barY: typeof barY
    BarYOptions: BarYOptions<unknown>
    BinOptions: BinOptions<unknown>
    BinTimeDatum: BinTimeDatum<
      { id: string; value: number },
      undefined,
      { value: { reduce: 'count' } },
      'x'
    >
    BinTimeOptions: BinTimeOptions<unknown>
    binTimeX: typeof binTimeX
    binTimeY: typeof binTimeY
    binX: typeof binX
    BinXDatum: BinXDatum<unknown, unknown, unknown>
    binXY: typeof binXY
    BinXYDatum: BinXYDatum<
      { id: string; value: number },
      undefined,
      { value: { reduce: 'count' } }
    >
    BinXYOptions: BinXYOptions<unknown>
    binY: typeof binY
    BinYDatum: BinYDatum<unknown, unknown, unknown>
    bubbleSize: typeof bubbleSize
    bulletX: typeof bulletX
    BulletXOptions: BulletXOptions<unknown>
    calendarRows: typeof calendarRows
    cell: typeof cell
    CellOptions: CellOptions<unknown>
    centerLabel: typeof centerLabel
    CenterLabelOptions: CenterLabelOptions
    Chart: typeof Chart
    ChartColorLegend: typeof ChartColorLegend
    ChartColorLegendProps: ChartColorLegendProps
    chartColors: typeof chartColors
    ChartContinuousValue: ChartContinuousValue
    ChartControl: ChartControl
    ChartDefinition: ChartDefinition
    ChartFocusMode: ChartFocusMode
    ChartFocusStrategy: ChartFocusStrategy
    ChartKey: ChartKey
    ChartLegend: typeof ChartLegend
    ChartLegendItem: ChartLegendItem
    ChartLegendProps: ChartLegendProps
    ChartMark: ChartMark
    ChartNumberFormat: ChartNumberFormat
    chartPercentFormat: typeof chartPercentFormat
    ChartPoint: ChartPoint
    ChartProps: ChartProps
    ChartRenderer: ChartRenderer
    ChartRendererHostOptions: ChartRendererHostOptions
    ChartScene: ChartScene
    chartShape: typeof chartShape
    ChartSizeLegend: typeof ChartSizeLegend
    ChartSizeLegendProps: ChartSizeLegendProps
    ChartSpatialIndex: ChartSpatialIndex
    ChartSpatialIndexFactory: ChartSpatialIndexFactory
    ChartSpec: ChartSpec
    ChartSymbol: ChartSymbol
    chartTheme: typeof chartTheme
    ChartTheme: ChartTheme
    ChartTooltipContent: ChartTooltipContent
    ChartTooltipContentContext: ChartTooltipContentContext
    ChartTooltipContext: ChartTooltipContext
    ChartTooltipOptions: ChartTooltipOptions
    ChartTooltipRow: ChartTooltipRow
    ChartValue: ChartValue
    chartZoom: typeof chartZoom
    ChartZoomAxes: ChartZoomAxes
    ChartZoomControls: typeof ChartZoomControls
    ChartZoomControlsProps: ChartZoomControlsProps
    ChartZoomOptions: ChartZoomOptions
    ChartZoomRange: ChartZoomRange
    ChartZoomValue: ChartZoomValue
    ChartZoomWindow: ChartZoomWindow
    colorLegend: typeof colorLegend
    colorLegendItems: typeof colorLegendItems
    ComparisonOptions: ComparisonOptions<unknown>
    ComposableChartDefinition: ComposableChartDefinition
    ComposableResponsiveChartDefinition: ComposableResponsiveChartDefinition
    ComposableStaticChartDefinition: ComposableStaticChartDefinition
    composeViews: typeof composeViews
    ComposeViewsOptions: ComposeViewsOptions
    controlledSignal: typeof controlledSignal
    ControlledSignal: ControlledSignal<unknown>
    ControlledSignalChangeContext: ControlledSignalChangeContext<unknown>
    createChartZoom: typeof createChartZoom
    CreateChartZoomOptions: CreateChartZoomOptions<number, number>
    createSeriesVisibility: typeof createSeriesVisibility
    crosshair: typeof crosshair
    CrosshairAxisOptions: CrosshairAxisOptions
    CrosshairBandOptions: CrosshairBandOptions
    CrosshairLabelOptions: CrosshairLabelOptions
    CrosshairMarkerOptions: CrosshairMarkerOptions
    CrosshairOptions: CrosshairOptions
    CrosshairRuleOptions: CrosshairRuleOptions
    cumulative: typeof cumulative
    CumulativeDatum: CumulativeDatum<unknown, unknown>
    CumulativeOptions: CumulativeOptions<unknown>
    curveLinear: typeof curveLinear
    curveLinearClosed: typeof curveLinearClosed
    curveMonotoneX: typeof curveMonotoneX
    curveStep: typeof curveStep
    curveStepAfter: typeof curveStepAfter
    curveStepBefore: typeof curveStepBefore
    d3AreaXCurve: typeof d3AreaXCurve
    d3Curve: typeof d3Curve
    decorative: typeof decorative
    defineChart: typeof defineChart
    DifferenceAreaDatum: DifferenceAreaDatum<unknown>
    DifferenceDatum: DifferenceDatum<unknown>
    DifferenceIndependent: DifferenceIndependent
    DifferenceSign: DifferenceSign
    differenceX: typeof differenceX
    DifferenceXOptions: DifferenceXOptions<unknown>
    differenceY: typeof differenceY
    DifferenceYOptions: DifferenceYOptions<unknown>
    dot: typeof dot
    DotOptions: DotOptions<unknown>
    facet: typeof facet
    FacetAxes: FacetAxes
    facetChart: typeof facetChart
    FacetChartContext: FacetChartContext
    FacetOptions: FacetOptions<unknown>
    fill: typeof fill
    focusGroupAngle: typeof focusGroupAngle
    FocusGuideLabelFormatContext: FocusGuideLabelFormatContext<
      { id: string; value: number },
      string,
      number
    >
    FocusGuideLabelOptions: FocusGuideLabelOptions<
      { id: string; value: number },
      number,
      string,
      number
    >
    FocusGuideMarkerOptions: FocusGuideMarkerOptions<unknown>
    FocusGuideOptions: FocusGuideOptions<
      { id: string; value: number },
      'id',
      'value'
    >
    FocusGuideRuleOptions: FocusGuideRuleOptions<unknown>
    focusGuideX: typeof focusGuideX
    focusGuideY: typeof focusGuideY
    fold: typeof fold
    FoldDatum: FoldDatum<{ id: string; value: number }, readonly ['value']>
    FoldField: FoldField<unknown>
    FoldOptions: FoldOptions<unknown>
    FoldOutputNames: FoldOutputNames
    formatChartMeasure: typeof formatChartMeasure
    formatChartNumber: typeof formatChartNumber
    formatChartPercent: typeof formatChartPercent
    formatChartValue: typeof formatChartValue
    grid: typeof grid
    group: typeof group
    groupBy: typeof groupBy
    GroupByDatum: GroupByDatum<unknown, unknown, unknown>
    GroupByOptions: GroupByOptions<unknown>
    GroupLayout: GroupLayout
    GroupOptions: GroupOptions
    inset: typeof inset
    intervalY: typeof intervalY
    IntervalYOptions: IntervalYOptions<unknown>
    keyedSelection: typeof keyedSelection
    KeyedSelection: KeyedSelection<{ id: string; value: number }, string>
    KeyedSelectionChange: KeyedSelectionChange<
      { id: string; value: number },
      string
    >
    KeyedSelectionKeyContext: KeyedSelectionKeyContext<unknown>
    KeyedSelectionOptions: KeyedSelectionOptions<
      { id: string; value: number },
      string
    >
    layer: typeof layer
    lineX: typeof lineX
    LineXOptions: LineXOptions<unknown>
    lineY: typeof lineY
    LineYOptions: LineYOptions<unknown>
    link: typeof link
    LinkOptions: LinkOptions<unknown>
    MosaicOptions: MosaicOptions<unknown>
    mosaicX: typeof mosaicX
    MosaicXDatum: MosaicXDatum<{ id: string; value: number }>
    mosaicY: typeof mosaicY
    MosaicYDatum: MosaicYDatum<{ id: string; value: number }>
    normalize: typeof normalize
    NormalizeDatum: NormalizeDatum<{ id: string; value: number }, 'fraction'>
    NormalizeOptions: NormalizeOptions<unknown>
    overlapBarY: typeof overlapBarY
    pie: typeof pie
    PieDatum: PieDatum<{ id: string; value: number }>
    PieOptions: PieOptions<unknown>
    pointIndex: typeof pointIndex
    polar: typeof polar
    PolarGuide: PolarGuide
    PolarLayoutContext: PolarLayoutContext
    PolarMark: PolarMark
    PolarOptions: PolarOptions
    radialArc: typeof radialArc
    RadialArcOptions: RadialArcOptions<unknown>
    radialArea: typeof radialArea
    RadialAreaOptions: RadialAreaOptions<unknown>
    radialBarAngle: typeof radialBarAngle
    RadialBarAngleOptions: RadialBarAngleOptions<unknown>
    radialBarRadius: typeof radialBarRadius
    RadialBarRadiusOptions: RadialBarRadiusOptions<unknown>
    radialDot: typeof radialDot
    RadialDotOptions: RadialDotOptions<unknown>
    radialGrid: typeof radialGrid
    RadialGridOptions: RadialGridOptions
    radialLine: typeof radialLine
    RadialLineOptions: RadialLineOptions<unknown>
    radialRule: typeof radialRule
    RadialRuleOptions: RadialRuleOptions<unknown>
    radialSector: typeof radialSector
    radialText: typeof radialText
    RadialTextOptions: RadialTextOptions<unknown>
    rank: typeof rank
    RankDatum: RankDatum<{ id: string; value: number }, 'rank'>
    RankOptions: RankOptions<unknown>
    RankTies: RankTies
    recordTooltip: typeof recordTooltip
    RecordTooltipField: RecordTooltipField<unknown>
    rect: typeof rect
    RectOptions: RectOptions<unknown>
    reduceSeries: typeof reduceSeries
    ReduceSeriesOptions: ReduceSeriesOptions<unknown>
    referenceLabel: typeof referenceLabel
    ReferenceLabelOptions: ReferenceLabelOptions
    resolveCrosshairGuide: typeof resolveCrosshairGuide
    rollingWindow: typeof rollingWindow
    RollingWindowDatum: RollingWindowDatum<unknown, unknown>
    RollingWindowOptions: RollingWindowOptions<unknown>
    ruleX: typeof ruleX
    RuleXOptions: RuleXOptions<unknown>
    ruleY: typeof ruleY
    RuleYOptions: RuleYOptions<unknown>
    scaleBand: typeof scaleBand
    scaleLinear: typeof scaleLinear
    scaleLog: typeof scaleLog
    scaleOrdinal: typeof scaleOrdinal
    scalePoint: typeof scalePoint
    scalePow: typeof scalePow
    scaleQuantize: typeof scaleQuantize
    scaleSqrt: typeof scaleSqrt
    scaleSymlog: typeof scaleSymlog
    scaleTime: typeof scaleTime
    scaleUtc: typeof scaleUtc
    select: typeof select
    SelectContext: SelectContext<unknown>
    SelectOptions: SelectOptions<unknown>
    seriesLabels: typeof seriesLabels
    SeriesLabelsOptions: SeriesLabelsOptions<unknown>
    seriesLegendItems: typeof seriesLegendItems
    shareX: typeof shareX
    shareY: typeof shareY
    stack: typeof stack
    StackAnchor: StackAnchor
    StackLayout: StackLayout
    StackOffset: StackOffset
    StackOptions: StackOptions
    StackOrder: StackOrder
    stackRowsX: typeof stackRowsX
    StackRowsXDatum: StackRowsXDatum<
      { id: string; value: number },
      string,
      'series'
    >
    StackRowsXOptions: StackRowsXOptions<unknown>
    stackRowsY: typeof stackRowsY
    StackRowsYDatum: StackRowsYDatum<
      { id: string; value: number },
      string,
      'series'
    >
    StackRowsYOptions: StackRowsYOptions<unknown>
    symbolDots: typeof symbolDots
    taperedRows: typeof taperedRows
    TaperedRowsOptions: TaperedRowsOptions<unknown>
    text: typeof text
    TextOptions: TextOptions<unknown>
    tickX: typeof tickX
    TickXOptions: TickXOptions<unknown>
    tickY: typeof tickY
    TickYOptions: TickYOptions<unknown>
    TimeIntervalLike: TimeIntervalLike
    tooltip: typeof tooltip
    tooltipPortal: typeof tooltipPortal
    TransformGroupSpec: TransformGroupSpec<unknown>
    TransformLineage: TransformLineage<unknown>
    TransformOutputs: TransformOutputs<unknown>
    TransformOutputSpec: TransformOutputSpec<unknown>
    TransformReduceContext: TransformReduceContext<unknown>
    TransformReducer: TransformReducer<unknown>
    TransformValue: TransformValue<unknown, unknown>
    ValueLabelPlacement: ValueLabelPlacement
    valueLabels: typeof valueLabels
    ValueLabelsOptions: ValueLabelsOptions<unknown>
    ViewAnchor: ViewAnchor
    ViewAxis: ViewAxis
    ViewDefinitions: ViewDefinitions
    viewGrid: typeof viewGrid
    ViewGridCell: ViewGridCell
    ViewGridItem: ViewGridItem
    ViewGridOptions: ViewGridOptions
    ViewInsetOptions: ViewInsetOptions
    ViewLayout: ViewLayout
    ViewLink: ViewLink
    ViewScaleLink: ViewScaleLink
    ViewScaleLinkMode: ViewScaleLinkMode
    ViewTrack: ViewTrack
    WaffleOptions: WaffleOptions<unknown>
    waffleX: typeof waffleX
    WaffleXOptions: WaffleXOptions<unknown>
    waffleY: typeof waffleY
    WaffleYOptions: WaffleYOptions<unknown>
    waterfall: typeof waterfall
    waterfallConnectors: typeof waterfallConnectors
    WaterfallDatum: WaterfallDatum<{ id: string; value: number }>
    WaterfallKind: WaterfallKind
    WaterfallOptions: WaterfallOptions<unknown>
    WaterfallStepDatum: WaterfallStepDatum<{ id: string; value: number }>
    WaterfallTotalDatum: WaterfallTotalDatum<{ id: string; value: number }>
    whenFocused: typeof whenFocused
    whenSelected: typeof whenSelected
  }>
>
