import type { ChartTheme } from '../vendor/charts/charts-core/src/types'

function slots(role: string, count: number) {
  return Array.from(
    { length: count },
    (_, index) => `var(--ui-chart-${role}-${index + 1})`,
  )
}

const series = slots('series', 8)
series[0] = 'var(--ui-chart-series-1, var(--ui-primary, currentColor))'
const onSeries = slots('on-series', 8)

/** The eight categorical slots and the shared chart paint roles. Slots are one-based. */
export const chartColors = {
  series: (slot: number) => series[slot - 1] ?? 'var(--ui-chart-series-8)',
  onSeries: (slot: number) =>
    onSeries[slot - 1] ?? 'var(--ui-chart-on-series-8)',
  sequential: slots('sequential', 5),
  diverging: slots('diverging', 5),
  status: {
    success: 'var(--ui-success)',
    warning: 'var(--ui-warning-text)',
    error: 'var(--ui-error)',
  },
  grid: 'var(--ui-chart-grid, var(--ui-border, currentColor))',
  axis: 'var(--ui-chart-axis, var(--ui-muted-text, currentColor))',
  label: 'var(--ui-chart-label, var(--ui-text, currentColor))',
  reference: 'var(--ui-chart-reference, var(--ui-muted-text, currentColor))',
  band: 'var(--ui-chart-focus-band)',
  comparisonRanges: [
    'var(--ui-chart-grid)',
    'color-mix(in srgb, var(--ui-chart-grid) 80%, var(--ui-chart-axis))',
    'color-mix(in srgb, var(--ui-chart-grid) 55%, var(--ui-chart-axis))',
  ],
}

/** Applications can provide a series palette in the definition. */
export const chartTheme: ChartTheme = {
  foreground: chartColors.label,
  muted: chartColors.axis,
  grid: chartColors.grid,
  background: 'var(--ui-panel-surface, var(--ui-surface, Canvas))',
  palette: series,
  focusRing: false,
}
