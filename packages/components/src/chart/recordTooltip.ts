import { tooltip } from '../vendor/charts/charts-core/src/tooltip'
import type {
  ChartTooltipOptions,
  ChartPoint,
  ChartValue,
} from '../vendor/charts/charts-core/src/types'
import { formatChartMeasure, type ChartNumberFormat } from './format'

export interface RecordTooltipField<T> {
  label: string | ((row: T, point: ChartPoint<T>) => string)
  value: (row: T, point: ChartPoint<T>) => ChartValue | null | undefined
  unit?: string
  numberFormat?: ChartNumberFormat
}

/** Display semantic record fields using the chart's existing tooltip and locale. */
export function recordTooltip<T>(
  title: (row: T) => ChartValue,
  fields: readonly RecordTooltipField<T>[],
): Required<Pick<ChartTooltipOptions<T>, 'content'>> & { use: typeof tooltip } {
  return {
    use: tooltip,
    content(points, context) {
      const primary =
        points.find((point) => point === context.primaryPoint) ?? points[0]
      if (!primary) return { rows: [] }
      return {
        title: formatChartMeasure(title(primary.datum), context.locale),
        rows: points.flatMap((point) =>
          fields.flatMap((field) => {
            const value = field.value(point.datum, point)
            return value == null
              ? []
              : [
                  {
                    label:
                      typeof field.label === 'function'
                        ? field.label(point.datum, point)
                        : field.label,
                    value: formatChartMeasure(
                      value,
                      context.locale,
                      field.unit,
                      field.numberFormat,
                    ),
                    color: point.color,
                    active: points.length > 1 && point === primary,
                  },
                ]
          }),
        ),
      }
    },
  }
}
