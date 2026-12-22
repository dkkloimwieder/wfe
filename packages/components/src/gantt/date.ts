import { fromDate, toCalendarDate } from '@internationalized/date'
import type { CalendarDate } from '@internationalized/date'
import type { GanttTimeScale } from './timeScale'
import { editSpanEndpoints } from '../createSpanEdit'
import type { GanttChange, GanttInterval, GanttRange } from './types'

function instant(value: number): Date {
  const date = new Date(value)
  if (!Number.isFinite(date.getTime()))
    throw new RangeError('Gantt date must be finite')
  return date
}

/** The closest actual zoned midnight, with ties resolved toward the later date. */
function nearestDay(
  value: number,
  timeZone: string,
  scale?: GanttTimeScale,
): CalendarDate {
  const day = toCalendarDate(fromDate(instant(value), timeZone))
  const next = day.add({ days: 1 })
  const before = day.toDate(timeZone).getTime()
  const after = next.toDate(timeZone).getTime()
  if (scale) {
    const left = scale.project(before)
    const right = scale.project(after)
    return scale.project(value) - left < right - scale.project(value)
      ? day
      : next
  }
  return value - before < after - value ? day : next
}

/**
 * Timed edits preserve visible milliseconds. Date-only edits preserve calendar days
 * in the supplied zone. A keyboard can supply calendarDays instead of guessing a
 * day's elapsed duration. No dependency, working-calendar or resource policy runs.
 */
export function shiftGanttInterval(
  interval: GanttInterval,
  kind: GanttChange['kind'],
  deltaMilliseconds: number,
  timeZone: string,
  calendarDays?: number,
  scale?: GanttTimeScale,
): GanttRange {
  const start = interval.start.getTime()
  const end = interval.end.getTime()
  if (
    !Number.isFinite(start) ||
    !Number.isFinite(end) ||
    end < start ||
    !Number.isFinite(deltaMilliseconds)
  )
    throw new RangeError(
      'Gantt dates and edit offset must be finite and ordered',
    )
  // Also validate the zone for timed edits, so one API has one zone contract.
  const first = toCalendarDate(fromDate(interval.start, timeZone))
  if (!interval.dateOnly) {
    if (scale && !deltaMilliseconds)
      return { start: instant(start), end: instant(end) }
    const next = editSpanEndpoints(
      scale ? scale.project(start) : start,
      scale ? scale.project(end) : end,
      kind,
      deltaMilliseconds,
    )
    if (scale) {
      next.start = kind === 'resize-end' ? start : scale.restore(next.start)
      next.end =
        kind === 'resize-start'
          ? end
          : scale.restore(next.end, kind === 'resize-end' || end > start)
    }
    return {
      start: instant(
        kind === 'resize-start' ? Math.min(end, next.start) : next.start,
      ),
      end: instant(
        kind === 'resize-end' ? Math.max(start, next.end) : next.end,
      ),
    }
  }
  if (calendarDays !== undefined && !Number.isSafeInteger(calendarDays))
    throw new RangeError('Gantt calendar offset must be an integer')
  const last = toCalendarDate(fromDate(interval.end, timeZone))
  const originalEdge = kind === 'resize-end' ? last : first
  const origin = +originalEdge.toDate(timeZone)
  let proposed = originalEdge
  if (calendarDays === undefined) {
    const time = scale
      ? scale.restore(
          scale.project(origin) + deltaMilliseconds,
          kind === 'resize-end',
        )
      : origin + deltaMilliseconds
    proposed = nearestDay(time, timeZone, scale)
    if (scale && !deltaMilliseconds) proposed = originalEdge
  } else if (!scale) {
    proposed = originalEdge.add({ days: calendarDays })
  } else {
    const direction = Math.sign(calendarDays)
    for (let remaining = Math.abs(calendarDays); remaining > 0;) {
      proposed = proposed.add({ days: direction })
      const day =
        kind === 'resize-end' ? proposed.subtract({ days: 1 }) : proposed
      if (
        scale.project(+day.toDate(timeZone)) <
        scale.project(+day.add({ days: 1 }).toDate(timeZone))
      )
        remaining--
    }
  }
  if (kind === 'move') {
    const span =
      last.calendar.toJulianDay(last) - first.calendar.toJulianDay(first)
    return {
      start: proposed.toDate(timeZone),
      end: proposed.add({ days: span }).toDate(timeZone),
    }
  }
  if (kind === 'resize-start') {
    return {
      start: (proposed.compare(last) > 0 ? last : proposed).toDate(timeZone),
      end: last.toDate(timeZone),
    }
  }
  return {
    start: first.toDate(timeZone),
    end: (proposed.compare(first) < 0 ? first : proposed).toDate(timeZone),
  }
}
