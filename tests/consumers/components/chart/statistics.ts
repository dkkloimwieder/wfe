// Generated from built declarations by tests/consumers/generate.mjs.
// Resolve only public package exports through the workspace node_modules links.
import type {
  BoxDatum,
  BoxOutlierDatum,
  boxRows,
  BoxRowsOptions,
  BoxSummaryDatum,
  boxX,
  BoxXDatum,
  BoxXOptions,
  boxY,
  BoxYDatum,
  BoxYOptions,
  createDotLayout,
  CreateDotLayoutOptions,
  densityRows,
  DodgeOptions,
  dodgeX,
  DodgeXAnchor,
  DodgeXLayout,
  DodgeXOptions,
  dodgeY,
  DodgeYAnchor,
  DodgeYLayout,
  DodgeYOptions,
  DotLayout,
  DotLayoutResolveContext,
  linearRegressionRowsX,
  LinearRegressionRowsXOptions,
  linearRegressionRowsY,
  LinearRegressionRowsYOptions,
  linearRegressionX,
  LinearRegressionXDatum,
  LinearRegressionXOptions,
  linearRegressionY,
  LinearRegressionYDatum,
  LinearRegressionYOptions,
  RidgelineCurve,
  RidgelinePosition,
  RidgelineStateStyle,
  ridgelineX,
  RidgelineXOptions,
  ridgelineY,
  RidgelineYOptions,
  ViolinPosition,
  violinX,
  ViolinXCurve,
  ViolinXOptions,
  violinY,
  ViolinYCurve,
  ViolinYOptions,
} from '@wfe/components/chart/statistics'
import type { AllTyped, Assert } from '../../assertions.js'

export type ExportedTypes = Assert<
  AllTyped<{
    BoxDatum: BoxDatum<unknown>
    BoxOutlierDatum: BoxOutlierDatum<unknown>
    boxRows: typeof boxRows
    BoxRowsOptions: BoxRowsOptions<unknown>
    BoxSummaryDatum: BoxSummaryDatum<unknown>
    boxX: typeof boxX
    BoxXDatum: BoxXDatum<{ id: string; value: number }, { y: 'id' }>
    BoxXOptions: BoxXOptions<unknown>
    boxY: typeof boxY
    BoxYDatum: BoxYDatum<{ id: string; value: number }, { x: 'id' }>
    BoxYOptions: BoxYOptions<unknown>
    createDotLayout: typeof createDotLayout
    CreateDotLayoutOptions: CreateDotLayoutOptions<'x', 'middle'>
    densityRows: typeof densityRows
    DodgeOptions: DodgeOptions<'middle'>
    dodgeX: typeof dodgeX
    DodgeXAnchor: DodgeXAnchor
    DodgeXLayout: DodgeXLayout
    DodgeXOptions: DodgeXOptions
    dodgeY: typeof dodgeY
    DodgeYAnchor: DodgeYAnchor
    DodgeYLayout: DodgeYLayout
    DodgeYOptions: DodgeYOptions
    DotLayout: DotLayout
    DotLayoutResolveContext: DotLayoutResolveContext
    linearRegressionRowsX: typeof linearRegressionRowsX
    LinearRegressionRowsXOptions: LinearRegressionRowsXOptions<unknown>
    linearRegressionRowsY: typeof linearRegressionRowsY
    LinearRegressionRowsYOptions: LinearRegressionRowsYOptions<unknown>
    linearRegressionX: typeof linearRegressionX
    LinearRegressionXDatum: LinearRegressionXDatum<unknown>
    LinearRegressionXOptions: LinearRegressionXOptions<unknown>
    linearRegressionY: typeof linearRegressionY
    LinearRegressionYDatum: LinearRegressionYDatum<unknown>
    LinearRegressionYOptions: LinearRegressionYOptions<unknown>
    RidgelineCurve: RidgelineCurve
    RidgelinePosition: RidgelinePosition
    RidgelineStateStyle: RidgelineStateStyle
    ridgelineX: typeof ridgelineX
    RidgelineXOptions: RidgelineXOptions<unknown>
    ridgelineY: typeof ridgelineY
    RidgelineYOptions: RidgelineYOptions<unknown>
    ViolinPosition: ViolinPosition
    violinX: typeof violinX
    ViolinXCurve: ViolinXCurve
    ViolinXOptions: ViolinXOptions<unknown>
    violinY: typeof violinY
    ViolinYCurve: ViolinYCurve
    ViolinYOptions: ViolinYOptions<unknown>
  }>
>
