import { fromDate, toCalendarDate } from '@internationalized/date'
import { dateValue } from '../utils/date'
import { dateFormatter } from '../utils/intlFormat'
import { modifyDate } from '../vendor/corvu-calendar/utils'
import { monthLabel } from './month'
import type { EventCalendarView, EventCalendarVisibleRange } from './types'

export function zonedBoundary(day: Date, zone: string) {
  return toCalendarDate(fromDate(day, 'UTC')).toDate(zone).getTime()
}

export function dayLabel(day: Date, locale: string) {
  return dateFormatter(locale, {
    calendar: 'gregory',
    timeZone: 'UTC',
    dateStyle: 'full',
  }).format(day)
}

export function periodStart(
  anchor: Date,
  view: EventCalendarView,
  firstDay: number,
) {
  if (view === 'day') return anchor
  const offset =
    view === 'week'
      ? (anchor.getUTCDay() - firstDay + 7) % 7
      : anchor.getUTCDate() - 1
  return modifyDate(anchor, { day: -offset })
}

export function stepPeriod(
  anchor: Date,
  view: EventCalendarView,
  delta: number,
) {
  switch (view) {
    case 'day':
      return modifyDate(anchor, { day: delta })
    case 'week':
      return modifyDate(anchor, { day: 7 * delta })
    default:
      return modifyDate(anchor, { month: delta })
  }
}

export function calendarPeriod(
  start: Date,
  view: Exclude<EventCalendarView, 'month'>,
  timeZone: string,
  weekLength = 7,
) {
  const end =
    view === 'week'
      ? modifyDate(start, { day: weekLength })
      : stepPeriod(start, view, 1)
  const days: CalendarDay[] = []
  let instant = zonedBoundary(start, timeZone)
  for (let date = start; date < end;) {
    const next = modifyDate(date, { day: 1 })
    const boundary = zonedBoundary(next, timeZone)
    days.push({ date, key: dateValue(date), start: instant, end: boundary })
    date = next
    instant = boundary
  }
  const bounds = { start: dateValue(start), end: dateValue(end) }
  const range: Omit<EventCalendarVisibleRange, 'date'> = {
    view,
    timeZone,
    active: bounds,
    visible: { ...bounds },
    timed: { start: new Date(days[0]!.start), end: new Date(instant) },
  }
  return { start, end, days, range }
}

export interface CalendarDay {
  date: Date
  key: string
  start: number
  end: number
}

export function periodLabel(
  view: EventCalendarView,
  start: Date,
  end: Date,
  locale: string,
  compact = false,
) {
  if (view === 'day')
    return compact ? shortDayLabel(start, locale) : dayLabel(start, locale)
  if (view !== 'week') return monthLabel(start, locale)
  return dateFormatter(locale, {
    calendar: 'gregory',
    timeZone: 'UTC',
    ...(compact ? { month: 'short', day: 'numeric' } : { dateStyle: 'medium' }),
  }).formatRange(start, modifyDate(end, { day: -1 }))
}

export function shortDayLabel(day: Date, locale: string) {
  return dateFormatter(locale, {
    calendar: 'gregory',
    timeZone: 'UTC',
    weekday: 'short',
    month: 'numeric',
    day: 'numeric',
  }).format(day)
}

export function formatZonedRange(
  formatter: Intl.DateTimeFormat,
  start: Date | number,
  end: Date | number,
) {
  const offset = (value: Date | number) =>
    formatter.formatToParts(value).find((part) => part.type === 'timeZoneName')
      ?.value
  // Intl can collapse a range whose wall times match across a clock change.
  return offset(start) === offset(end)
    ? formatter.formatRange(start, end)
    : `${formatter.format(start)} – ${formatter.format(end)}`
}
