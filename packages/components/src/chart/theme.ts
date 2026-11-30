import type { ChartTheme } from '../vendor/charts/charts-core/src/types'
/** Paint uses inherited roles. Applications can provide a series palette in the definition. */
export const chartTheme: ChartTheme = {
  foreground: 'var(--ui-text, currentColor)',
  muted: 'var(--ui-chart-muted-text, var(--ui-muted-text, currentColor))',
  grid: 'var(--ui-border, currentColor)',
  background: 'var(--ui-surface, Canvas)',
  palette: [
    'var(--ui-primary, currentColor)',
    'var(--ui-chart-series-2, var(--ui-primary, currentColor))',
    'var(--ui-chart-series-3, var(--ui-primary, currentColor))',
    'var(--ui-chart-series-4, var(--ui-primary, currentColor))',
    'var(--ui-chart-series-5, var(--ui-primary, currentColor))',
  ],
}
