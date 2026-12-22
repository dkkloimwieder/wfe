import { CalendarDate, getDayOfWeek } from '@internationalized/date'
import { dateFormatter } from '../utils/intlFormat'
import type { TimeInputFormat } from '../utils/dateTime'

const sunday = new CalendarDate(2024, 1, 7)

export function formatCalendarDay(day: Date, locale = 'en-US'): string {
  return dateFormatter(locale, {
    calendar: 'gregory',
    dateStyle: 'full',
    timeZone: 'UTC',
  }).format(day)
}

export function localeWeekStart(locale: string): number {
  return (7 - getDayOfWeek(sunday, locale)) % 7
}

export function localeTimeFormat(locale: string): TimeInputFormat {
  return dateFormatter(locale, {
    hour: 'numeric',
    timeZone: 'UTC',
  }).resolvedOptions().hour12
    ? 'hh:mm a'
    : 'HH:mm'
}
