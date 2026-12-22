import { lazy } from 'solid-js'

const TreeExample = lazy(() =>
  import('../../shared/controls/TreeExample').then(({ TreeExample }) => ({
    default: TreeExample,
  })),
)

const WorkflowExample = lazy(() =>
  import('../../shared/diagrams/DiagramExamples').then(
    ({ WorkflowExample }) => ({
      default: WorkflowExample,
    }),
  ),
)
const ErdExample = lazy(() =>
  import('../../shared/diagrams/DiagramExamples').then(({ ErdExample }) => ({
    default: ErdExample,
  })),
)

const EventCalendarExample = lazy(() =>
  import('./EventCalendarExample').then(({ EventCalendarExample }) => ({
    default: EventCalendarExample,
  })),
)

const WeekSchedulerExample = lazy(() =>
  import('./WeekSchedulerExample').then(({ WeekSchedulerExample }) => ({
    default: WeekSchedulerExample,
  })),
)

const MarkdownExample = lazy(() =>
  import('./MarkdownExample').then(({ MarkdownExample }) => ({
    default: MarkdownExample,
  })),
)

const MarkdownEditorExample = lazy(() =>
  import('./MarkdownEditorExample').then(({ MarkdownEditorExample }) => ({
    default: MarkdownEditorExample,
  })),
)

const GanttExample = lazy(() =>
  import('./GanttExample').then(({ GanttExample }) => ({
    default: GanttExample,
  })),
)

const DragExample = lazy(() =>
  import('../../shared/drag-and-drop/DragExample').then(({ DragExample }) => ({
    default: DragExample,
  })),
)

const BoardExample = lazy(() =>
  import('../../shared/drag-and-drop/BoardExample').then(
    ({ BoardExample }) => ({
      default: BoardExample,
    }),
  ),
)

const TaskBoardExample = lazy(() =>
  import('./TaskBoardExample').then(({ TaskBoardExample }) => ({
    default: TaskBoardExample,
  })),
)

const SpreadsheetExample = lazy(() =>
  import('./SpreadsheetExample').then(({ SpreadsheetExample }) => ({
    default: SpreadsheetExample,
  })),
)

const ThemeReview = lazy(() =>
  import('./ThemeReview').then(({ ThemeReview }) => ({ default: ThemeReview })),
)

const IconsExample = lazy(() =>
  import('./IconsExample').then((module) => ({ default: module.IconsExample })),
)
const DescriptionExample = lazy(() =>
  import('../../shared/charts/DescriptionExample').then((module) => ({
    default: module.ChartDescriptions,
  })),
)
const LargeDataExample = lazy(() =>
  import('../../shared/charts/LargeData').then((module) => ({
    default: module.LargeData,
  })),
)

const DistributionChartsExample = lazy(() =>
  import('../../shared/charts/DistributionCharts').then((module) => ({
    default: module.DistributionCharts,
  })),
)
const BarChartsExample = lazy(() =>
  import('../../shared/charts/BarCharts').then((module) => ({
    default: module.BarCharts,
  })),
)
const LineChartsExample = lazy(() =>
  import('../../shared/charts/LineCharts').then((module) => ({
    default: module.LineCharts,
  })),
)
const PartChartsExample = lazy(() =>
  import('../../shared/charts/PartCharts').then((module) => ({
    default: module.PartCharts,
  })),
)
const RelationChartsExample = lazy(() =>
  import('../../shared/charts/RelationCharts').then((module) => ({
    default: module.RelationCharts,
  })),
)
const PolarChartsExample = lazy(() =>
  import('../../shared/charts/PolarCharts').then((module) => ({
    default: module.PolarCharts,
  })),
)
const FlowChartsExample = lazy(() =>
  import('../../shared/charts/FlowCharts').then((module) => ({
    default: module.FlowCharts,
  })),
)
const MapChartsExample = lazy(() =>
  import('../../shared/charts/MapCharts').then((module) => ({
    default: module.MapCharts,
  })),
)

export const lazyComponentViews = {
  tree: TreeExample,
  workflow: WorkflowExample,
  erd: ErdExample,
  'chart-bars': BarChartsExample,
  'chart-lines': LineChartsExample,
  'chart-parts': PartChartsExample,
  'chart-distribution': DistributionChartsExample,
  'chart-relation': RelationChartsExample,
  'chart-radial': PolarChartsExample,
  'chart-flow': FlowChartsExample,
  'chart-maps': MapChartsExample,
  'chart-large-data': LargeDataExample,
  'chart-descriptions': DescriptionExample,
  'event-calendar': EventCalendarExample,
  'week-scheduler': WeekSchedulerExample,
  markdown: MarkdownExample,
  'markdown-editor': MarkdownEditorExample,
  'drag-and-drop': DragExample,
  gantt: GanttExample,
  kanban: BoardExample,
  'task-board': TaskBoardExample,
  spreadsheet: SpreadsheetExample,
  themes: ThemeReview,
  icons: IconsExample,
}

export function preloadComponentView(id: string) {
  if (!Object.hasOwn(lazyComponentViews, id)) return
  // Rendering the same lazy view reports any import error through Solid.
  void lazyComponentViews[id as keyof typeof lazyComponentViews]
    .preload()
    .catch(() => {})
}
