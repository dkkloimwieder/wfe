import {
  fromDate,
  toCalendarDate,
  toCalendarDateTime,
  toZoned,
} from '@internationalized/date'
import { dateValue, isSupportedDateYear, parseDate } from '../utils/date'
import { editSpanEndpoints } from '../createSpanEdit'
import { civilDate } from './month'
import { usesAllDayStrip } from './time'
import type { TimeSlot } from './time'
import type {
  EventCalendarEvent,
  EventCalendarEdit,
  EventCalendarSpan,
  EventCalendarView,
} from './types'

export type EditKind = EventCalendarEdit['kind']
export type EditPoint = { day: string; slot?: Pick<TimeSlot, 'start' | 'end'> }

export function addCivilDays(day: string, count: number) {
  const date = parseDate(day)
  if (!date) return
  date.setUTCDate(date.getUTCDate() + count)
  if (isSupportedDateYear(date.getUTCFullYear())) return dateValue(date)
  return undefined
}

function civilDistance(start: string, end: string) {
  return (Number(parseDate(end)) - Number(parseDate(start))) / 86_400_000
}

export function samePoint(a: EditPoint, b: EditPoint) {
  return a.day === b.day && a.slot?.start === b.slot?.start
}

export function sameSpan(a: EventCalendarSpan, b: EventCalendarSpan) {
  return (
    a.allDay === b.allDay &&
    (a.allDay
      ? a.start === b.start && a.end === b.end
      : +a.start === +b.start && +a.end === +b.end)
  )
}

export function selectionBetween(
  a: EditPoint,
  b: EditPoint,
): EventCalendarSpan | undefined {
  if (a.slot && b.slot) {
    return {
      allDay: false,
      start: new Date(Math.min(a.slot.start, b.slot.start)),
      end: new Date(Math.max(a.slot.end, b.slot.end)),
    }
  }
  if (a.slot || b.slot) return
  const [start, last] = a.day <= b.day ? [a.day, b.day] : [b.day, a.day]
  const end = addCivilDays(last, 1)
  if (end && parseDate(start)) return { allDay: true, start, end }
  return undefined
}

export function spanIntersects(
  span: EventCalendarSpan | null | undefined,
  point: EditPoint,
  zone: string,
  byDate: boolean,
) {
  if (!span) return false
  if (span.allDay)
    return !point.slot && span.start <= point.day && point.day < span.end
  if (point.slot)
    return +span.start < point.slot.end && +span.end > point.slot.start
  return (
    byDate &&
    civilDate(span.start, zone) <= point.day &&
    point.day <= civilDate(new Date(+span.end - 1), zone)
  )
}

export type ResizeKind = Exclude<EditKind, 'move'>

export function eventResizeKinds(
  event: EventCalendarEvent,
  view: EventCalendarView,
  before: boolean,
  after: boolean,
): ResizeKind[] {
  if (event.readOnly) return []
  const kinds: ResizeKind[] = []
  if (event.resizable !== false && (view !== 'month' || event.allDay)) {
    if (!before) kinds.push('resize-start')
    if (!after) kinds.push('resize-end')
  }
  return kinds
}

export function isTimedStrip(
  event: EventCalendarEvent,
  view: EventCalendarView,
) {
  return (
    !event.allDay &&
    (view === 'week' || view === 'day') &&
    usesAllDayStrip(event)
  )
}

function moveLocalStart(start: Date, days: number, zone: string) {
  const local = fromDate(start, zone)
  const wall = toCalendarDateTime(local).add({ days })
  const candidates = [
    toZoned(wall, zone, 'earlier'),
    toZoned(wall, zone, 'later'),
  ].filter((candidate) => toCalendarDateTime(candidate).compare(wall) === 0)
  return (
    candidates.find(({ offset }) => offset === local.offset) ?? candidates[0]
  )
    ?.toDate()
    .getTime()
}

/** Build a proposal from a picked-up point and the destination cell. */
export function proposeCalendarSpan(
  event: EventCalendarEvent,
  kind: EditKind,
  view: EventCalendarView,
  zone: string,
  anchor: EditPoint,
  destination: EditPoint,
  startSlot?: number,
): EventCalendarSpan | undefined {
  if (
    event.readOnly ||
    (kind !== 'move' &&
      (event.resizable === false || (view === 'month' && !event.allDay)))
  )
    return
  if (event.allDay) {
    if (destination.slot) return
    const delta = civilDistance(anchor.day, destination.day)
    const start =
      kind === 'resize-start'
        ? destination.day
        : kind === 'move'
          ? addCivilDays(event.start, delta)
          : event.start
    const end =
      kind === 'resize-end'
        ? addCivilDays(destination.day, 1)
        : kind === 'move'
          ? addCivilDays(event.end, delta)
          : event.end
    if (start && end && parseDate(start) && parseDate(end) && start < end)
      return { allDay: true, start, end }
    return
  }
  let target: number
  const stripDate = !destination.slot && isTimedStrip(event, view)
  if (view === 'month' || stripDate) {
    if (destination.slot) return
    const delta = civilDistance(anchor.day, destination.day)
    if (!Number.isFinite(delta)) return
    const endpoint = kind === 'resize-end' ? event.end : event.start
    const moved = moveLocalStart(endpoint, delta, zone)
    if (moved === undefined) return
    target = moved
  } else {
    const slot = destination.slot
    if (!slot) return
    if (kind === 'resize-start') target = slot.start
    else if (kind === 'resize-end') target = slot.end
    else {
      if (!anchor.slot || startSlot === undefined) return
      target = slot.start - (anchor.slot.start - startSlot)
    }
  }
  const { start, end } = editSpanEndpoints(
    +event.start,
    +event.end,
    kind,
    target - (kind === 'resize-end' ? +event.end : +event.start),
  )
  const first = new Date(start)
  const last = new Date(end)
  if (
    end > start &&
    isSupportedDateYear(first.getUTCFullYear()) &&
    isSupportedDateYear(last.getUTCFullYear())
  )
    return { allDay: false, start: first, end: last }
  return undefined
}

export function editDay(
  event: EventCalendarEvent,
  kind: EditKind,
  zone: string,
) {
  if (event.allDay)
    return kind === 'resize-end' ? addCivilDays(event.end, -1)! : event.start
  const instant = kind === 'resize-end' ? new Date(+event.end - 1) : event.start
  return toCalendarDate(fromDate(instant, zone)).toString()
}
