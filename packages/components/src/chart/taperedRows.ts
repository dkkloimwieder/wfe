import {
  channelValues,
  inferredKeyValues,
  isChartKey,
  isChartValue,
  isFiniteNumber,
} from '../vendor/charts/charts-core/src/mark'
import { createMarkWithScaleValues } from '../vendor/charts/charts-core/src/mark-with-scale-values'
import { valueKey } from '../vendor/charts/charts-core/src/scales'
import type {
  Channel,
  ChartKey,
  ChartPoint,
  ChartValue,
  SceneNode,
} from '../vendor/charts/charts-core/src/types'
import { chartShape, fillSceneStates } from './defaults'
import { valueLabels } from './labels'
import {
  formatChartNumber,
  formatChartPercent,
  formatChartValue,
} from './format'

export interface TaperedRowsOptions<T> {
  value: Channel<T, number | null | undefined>
  label: Channel<T, ChartValue | null | undefined>
  key?: Channel<T, ChartKey>
  color?: Channel<T, ChartKey | null | undefined>
  /** Funnel widths represent step counts. Pyramid tier areas represent shares. */
  direction?: 'funnel' | 'pyramid'
  /** Label each tier with its name, count and share, when those fit. */
  labels?: boolean | { shortLabel: Channel<T, ChartValue | null | undefined> }
}

/** Center tapered funnel steps or proportional pyramid tiers. */
export function taperedRows<T>(
  source: Iterable<T>,
  options: TaperedRowsOptions<T>,
) {
  const data = Array.from(source)
  const values = channelValues(data, options.value, () => undefined)
  const labels = channelValues(data, options.label, () => undefined)
  const colors = channelValues(data, options.color, () => null)
  const keys = inferredKeyValues(data, options.key)
  const rows = data.flatMap((datum, index) => {
    const value = values[index]
    const label = labels[index]
    return isFiniteNumber(value) && value >= 0 && isChartValue(label)
      ? [{ datum, index, value, label, group: colors[index] ?? null }]
      : []
  })
  const maximum = Math.max(0, ...rows.map((row) => row.value))
  const total = rows.reduce((sum, row) => sum + row.value, 0)
  const pyramid = options.direction === 'pyramid'
  const mark = createMarkWithScaleValues<T, ChartValue, number, never, never>(
    ({ markIndex }) => {
      const id = `tapered-rows-${markIndex}`
      return {
        id,
        channels: {
          color: { scale: 'color', values: colors.filter(isChartKey) },
        },
        render({ chart, color }) {
          if (!maximum) return { nodes: [] }
          const x = chart.x + chart.width / 2
          const width = (value: number) => (chart.width * value) / (2 * maximum)
          let cumulative = 0
          const nodes: SceneNode[] = rows.map((row, index) => {
            const startFraction = pyramid
              ? Math.sqrt(cumulative / total)
              : index / rows.length
            cumulative += row.value
            const endFraction = pyramid
              ? Math.sqrt(cumulative / total)
              : (index + 1) / rows.length
            const rowHeight = chart.height * (endFraction - startFraction)
            const halfGap = Math.min(chartShape.gap / 2, rowHeight / 4)
            const topWidth = pyramid
              ? (chart.width * startFraction) / 2
              : width(row.value)
            const bottomWidth = pyramid
              ? (chart.width * endFraction) / 2
              : width(rows[index + 1]?.value ?? row.value)
            const top = chart.y + startFraction * chart.height + halfGap
            const bottom = chart.y + endFraction * chart.height - halfGap
            const interpolate = (fraction: number) =>
              topWidth + fraction * (bottomWidth - topWidth)
            const topEdge = interpolate(rowHeight ? halfGap / rowHeight : 0)
            const bottomEdge = interpolate(
              rowHeight ? 1 - halfGap / rowHeight : 1,
            )
            const fill = color(row.group)
            const key = `${id}:${valueKey(keys[row.index])}`
            const point: ChartPoint<T, ChartValue, number> = {
              key,
              markId: id,
              group: row.group,
              groupLabel:
                row.group == null ? String(row.label) : String(row.group),
              datum: row.datum,
              datumIndex: row.index,
              xValue: row.label,
              yValue: row.value,
              x,
              y: (top + bottom) / 2,
              color: fill,
            }
            return {
              kind: 'area',
              key,
              points: [
                [x - topEdge, top],
                [x + topEdge, top],
                [x + bottomEdge, bottom],
                [x - bottomEdge, bottom],
              ],
              style: { fill },
              interaction: { point, affinity: 'y' },
            }
          })
          return fillSceneStates<T, ChartValue, number>({ nodes })
        },
      }
    },
  )
  if (!options.labels) return mark
  const shortLabels =
    typeof options.labels === 'object'
      ? channelValues(data, options.labels.shortLabel, () => undefined)
      : []
  const shares = new Map(
    rows.map((row, index) => {
      const denominator = pyramid
        ? total
        : (rows[index - 1]?.value ?? row.value)
      return [row.index, denominator > 0 ? row.value / denominator : 0]
    }),
  )
  return valueLabels(mark, {
    placement: 'inside',
    format: (_value, point, locale) => {
      const name = formatChartValue(point.xValue, locale)
      const short = shortLabels[point.datumIndex]
      const abbreviation = isChartValue(short)
        ? formatChartValue(short, locale)
        : name
      const count = formatChartNumber(Number(point.yValue), locale)
      const percent = formatChartPercent(
        shares.get(point.datumIndex) ?? 0,
        locale,
      )
      return [
        `${name} · ${count} · ${percent}`,
        `${abbreviation} · ${count} · ${percent}`,
        `${abbreviation} ${count} (${percent})`,
        `${name} · ${count}`,
        `${abbreviation} · ${count}`,
        abbreviation,
      ]
    },
  })
}
