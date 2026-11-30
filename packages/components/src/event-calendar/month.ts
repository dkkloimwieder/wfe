import { fromDate, toCalendarDate } from '@internationalized/date'
import { calendarWeeks, dateValue, parseDate } from '../utils/date'
import { dateFormatter } from '../utils/intlFormat'
import { modifyDate } from '../vendor/corvu-calendar/utils'
import type { EventCalendarEvent, EventCalendarVisibleRange } from './types'

export function civilDate(instant: Date, timeZone: string) {
  return toCalendarDate(fromDate(instant, timeZone)).toString()
}

export function monthLabel(day: Date, locale: string) {
  return dateFormatter(locale, {
    calendar: 'gregory',
    timeZone: 'UTC',
    month: 'long',
    year: 'numeric',
  }).format(day)
}

/** Represent a civil day by a Date at UTC midnight for date-picker arithmetic. */
export function calendarMonth(
  anchor: Date,
  firstDayOfWeek: number,
  timeZone: string,
) {
  const start = modifyDate(anchor, { day: 1 - anchor.getUTCDate() })
  const end = modifyDate(start, { month: 1 })
  const weeks = calendarWeeks(start, firstDayOfWeek)
  const days = weeks.flat()
  const visibleEnd = modifyDate(days[days.length - 1]!, { day: 1 })
  const boundaries = [...days, visibleEnd].map((day) =>
    toCalendarDate(fromDate(day, 'UTC')).toDate(timeZone).getTime(),
  )

  const range: Omit<EventCalendarVisibleRange, 'date'> = {
    view: 'month',
    timeZone,
    active: { start: dateValue(start), end: dateValue(end) },
    visible: { start: dateValue(days[0]!), end: dateValue(visibleEnd) },
    timed: {
      start: new Date(boundaries[0]!),
      end: new Date(boundaries.at(-1)!),
    },
  }
  return { start, end, weeks, boundaries, range }
}

export type RecordInterval<TData> = {
  event: EventCalendarEvent<TData>
  start: number
  end: number
}

export function normalizeCalendarEvents<TData>(
  events: readonly EventCalendarEvent<TData>[],
) {
  const intervals: RecordInterval<TData>[] = []
  const issues: string[] = []
  const ids = new Set<string>()
  for (const event of events) {
    const { id } = event
    const isCivil = typeof event.start === 'string'
    if (
      isCivil !== (typeof event.end === 'string') ||
      event.allDay !== isCivil
    ) {
      issues.push(`Event "${id}" must use matching endpoints and allDay.`)
      continue
    }
    const start = endpoint(event.start)
    const end = endpoint(event.end)
    if (start === undefined || end === undefined || end <= start) {
      issues.push(
        `Event "${id}" must have valid endpoints and end after start.`,
      )
      continue
    }
    if (ids.has(id)) {
      issues.push(`Duplicate event id "${id}".`)
      continue
    }
    ids.add(id)
    intervals.push({ event, start, end })
  }
  intervals.sort(
    (a, b) =>
      Number(b.event.allDay) - Number(a.event.allDay) ||
      a.start - b.start ||
      b.end - b.start - (a.end - a.start) ||
      (a.event.id < b.event.id ? -1 : Number(a.event.id > b.event.id)),
  )
  return { intervals, issues }
}

function endpoint(value: Date | string) {
  const timestamp =
    typeof value === 'string'
      ? parseDate(value)?.getTime()
      : value instanceof Date
        ? value.getTime()
        : undefined
  return timestamp !== undefined && Number.isFinite(timestamp)
    ? timestamp
    : undefined
}

export interface CalendarPlacement<TData> {
  event: EventCalendarEvent<TData>
  continuesBefore: boolean
  continuesAfter: boolean
}

interface MonthChip<TData> extends CalendarPlacement<TData> {
  lane: number
  span: number
}

interface MonthDay<TData> {
  date: Date
  key: string
  events: CalendarPlacement<TData>[]
  chips: MonthChip<TData>[]
  hidden: number
}

/** Pack bars over a week. Keep only displayable lanes and count the rest by day. */
export function layoutCalendarMonth<TData>(
  month: ReturnType<typeof calendarMonth>,
  intervals: readonly RecordInterval<TData>[],
  cap: number,
): MonthDay<TData>[][] {
  const continuing = new Map<string, number>()
  return month.weeks.map((week, row) => {
    const days = week.map((date): MonthDay<TData> => ({
      date,
      key: dateValue(date),
      events: [],
      chips: [],
      hidden: 0,
    }))
    const civil = [...week, modifyDate(week[6]!, { day: 1 })].map(Number)
    const activeStart = +month.start
    const activeEnd = +month.end
    const timed = month.boundaries.slice(row * 7, row * 7 + 8)
    const visible = new Array<number>(7).fill(0)
    const timedLane = new Array<number>(7).fill(0)
    const lanes = new Array<number>(cap).fill(0)
    const bars: {
      placement: CalendarPlacement<TData>
      interval: RecordInterval<TData>
      bounds: number[]
      mask: number
    }[] = []
    const chips: typeof bars = []
    for (const interval of intervals) {
      const bounds = interval.event.allDay ? civil : timed
      if (interval.end <= bounds[0]! || interval.start >= bounds[7]!) continue
      let mask = 0
      for (const [column, day] of days.entries()) {
        const from = bounds[column]!
        const to = bounds[column + 1]!
        if (from === to || interval.start >= to || interval.end <= from)
          continue
        mask |= 1 << column
        day.events.push({
          event: interval.event,
          continuesBefore: interval.start < from,
          continuesAfter: interval.end > to,
        })
      }
      if (!mask) continue
      const placement = {
        event: interval.event,
        continuesBefore: interval.start < bounds[0]!,
        continuesAfter: interval.end > bounds[7]!,
      }
      const list =
        interval.event.allDay ||
        mask !== (mask & -mask) ||
        placement.continuesBefore ||
        placement.continuesAfter
          ? bars
          : chips
      list.push({ placement, interval, bounds, mask })
    }

    const nextContinuing = new Map<string, number>()
    for (const { placement, interval, bounds, mask } of bars) {
      const prior = continuing.get(placement.event.id)
      const lane =
        prior !== undefined && (lanes[prior]! & mask) === 0
          ? prior
          : lanes.findIndex((used) => (used & mask) === 0)
      if (lane === -1) continue
      lanes[lane] = lanes[lane]! | mask
      if (placement.continuesAfter) nextContinuing.set(placement.event.id, lane)
      // Split at the named month boundaries, and at any skipped timed days.
      for (let column = 0; column < 7;) {
        if (!(mask & (1 << column))) {
          column++
          continue
        }
        let end = column + 1
        while (
          end < 7 &&
          mask & (1 << end) &&
          civil[end] !== activeStart &&
          civil[end] !== activeEnd
        )
          end++
        const startDay = days[column]!
        startDay.chips.push({
          event: placement.event,
          lane,
          span: end - column,
          continuesBefore: interval.start < bounds[column]!,
          continuesAfter: interval.end > bounds[end]!,
        })
        for (; column < end; column++) {
          visible[column]!++
          timedLane[column] = Math.max(timedLane[column]!, lane + 1)
        }
      }
    }
    continuing.clear()
    for (const [id, lane] of nextContinuing) continuing.set(id, lane)
    for (const { placement, mask } of chips) {
      const column = Math.log2(mask)
      const lane = timedLane[column]!
      if (lane >= cap) continue
      days[column]!.chips.push({ ...placement, lane, span: 1 })
      timedLane[column] = lane + 1
      visible[column]!++
    }
    days.forEach((day, column) => {
      day.chips.sort((a, b) => a.lane - b.lane)
      day.hidden = day.events.length - visible[column]!
    })
    return days
  })
}
