import { dateFormatter, numberFormatter } from '../utils/intlFormat'
import type { ChartValue } from '../vendor/charts/charts-core/src/types'

export type ChartNumberFormat = Pick<
  Intl.NumberFormatOptions,
  'style' | 'unit' | 'unitDisplay' | 'currency' | 'maximumFractionDigits'
>

/** Format full values below 10,000 and compact larger values in the chart locale. */
export function formatChartNumber(
  value: number,
  locale?: string,
  options: ChartNumberFormat = {},
) {
  return numberFormatter(locale, {
    maximumFractionDigits: 3,
    ...(Math.abs(value) >= 10_000 && options.style !== 'percent'
      ? { notation: 'compact', maximumFractionDigits: 1 }
      : {}),
    ...options,
  }).format(value)
}

export function formatChartValue(value: ChartValue, locale?: string) {
  if (typeof value === 'number') return formatChartNumber(value, locale)
  if (value instanceof Date) {
    if (!Number.isFinite(+value)) return 'Invalid Date'
    const dateOnly = +value % 86_400_000 === 0
    return dateFormatter(locale, {
      dateStyle: 'medium',
      ...(dateOnly ? {} : { timeStyle: 'short' }),
      timeZone: 'UTC',
    }).format(value)
  }
  return value
}

/** Format a chart measure with its semantic unit or an Intl number style. */
export function formatChartMeasure(
  value: ChartValue,
  locale?: string,
  unit?: string,
  options?: ChartNumberFormat,
) {
  const text =
    typeof value === 'number'
      ? formatChartNumber(value, locale, options)
      : formatChartValue(value, locale)
  return unit ? `${text} ${unit}` : text
}

export const chartPercentFormat = {
  style: 'percent',
  maximumFractionDigits: 1,
} as const

/** Format a fraction as a percentage. */
export function formatChartPercent(value: number, locale?: string) {
  return formatChartNumber(value, locale, chartPercentFormat)
}
