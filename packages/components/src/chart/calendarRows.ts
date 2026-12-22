import { dateFormatter } from '../utils/intlFormat'

const day = 86_400_000

/** Derive UTC calendar coordinates and readable week and weekday categories. */
export function calendarRows<T>(
  source: Iterable<T>,
  date: (row: T) => Date,
  locale = 'en-US',
) {
  const weekday = dateFormatter(locale, { weekday: 'short', timeZone: 'UTC' })
  const weekLabel = dateFormatter(locale, {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  })
  return Array.from(source).flatMap((row) => {
    const value = date(row)
    if (!Number.isFinite(+value)) return []
    const midnight = Math.floor(+value / day) * day
    const monday = new Date(midnight - ((value.getUTCDay() + 6) % 7) * day)
    return [
      {
        source: row,
        date: value,
        weekStart: monday,
        week: weekLabel.format(monday),
        weekday: weekday.format(value),
      },
    ]
  })
}
