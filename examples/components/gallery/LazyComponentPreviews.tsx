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

const ThemeReview = lazy(() =>
  import('./ThemeReview').then(({ ThemeReview }) => ({ default: ThemeReview })),
)

const IconsExample = lazy(() =>
  import('./IconsExample').then((module) => ({ default: module.IconsExample })),
)
const FinancialExample = lazy(() =>
  import('../../shared/charts/Financial').then((module) => ({
    default: module.FinancialCharts,
  })),
)
const StatisticsExample = lazy(() =>
  import('../../shared/charts/Statistics').then((module) => ({
    default: module.Statistics,
  })),
)
const DescriptionExample = lazy(() =>
  import('../../shared/charts/DescriptionExample').then((module) => ({
    default: module.ChartDescriptions,
  })),
)
const FocusContextExample = lazy(() =>
  import('../../shared/charts/FocusContext').then((module) => ({
    default: module.FocusContext,
  })),
)
const TimeSeriesExample = lazy(() =>
  import('../../shared/charts/TimeSeries').then((module) => ({
    default: module.TimeSeries,
  })),
)
const ChartLayersExample = lazy(() =>
  import('../../shared/charts/Grammar').then((module) => ({
    default: () => <module.ChartGrammar family="layers" />,
  })),
)
const ChartDataExample = lazy(() =>
  import('../../shared/charts/Grammar').then((module) => ({
    default: () => <module.ChartGrammar family="data" />,
  })),
)
const ChartPolarExample = lazy(() =>
  import('../../shared/charts/Grammar').then((module) => ({
    default: () => <module.ChartGrammar family="polar" />,
  })),
)

export const lazyComponentViews = {
  tree: TreeExample,
  workflow: WorkflowExample,
  erd: ErdExample,
  'chart-financial': FinancialExample,
  'chart-statistics': StatisticsExample,
  'chart-descriptions': DescriptionExample,
  'chart-focus-context': FocusContextExample,
  'chart-time-series': TimeSeriesExample,
  'chart-layers': ChartLayersExample,
  'chart-data': ChartDataExample,
  'chart-polar': ChartPolarExample,
  'event-calendar': EventCalendarExample,
  markdown: MarkdownExample,
  'markdown-editor': MarkdownEditorExample,
  'drag-and-drop': DragExample,
  gantt: GanttExample,
  kanban: BoardExample,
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
