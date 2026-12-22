import {
  fromDate,
  toCalendarDate,
  toCalendarDateTime,
  toZoned,
  Time,
} from '@internationalized/date'
import type { CalendarPlacement, RecordInterval } from './month'
import type { CalendarDay } from './period'
import type { EventCalendarSpan } from './types'
import { spanEditStep } from '../createSpanEdit'

const minute = 60_000
const minutesPerDay = 24 * 60
const defaultStep = 30
export const slotDuration = defaultStep * minute
const dayDuration = minutesPerDay * minute

export function calendarSnapStep(step?: number) {
  return Math.min(minutesPerDay, spanEditStep(step, defaultStep))
}

export interface TimeSlot {
  start: number
  end: number
  wallTime: number
  offset: number
  occurrence?: 'first' | 'second'
  showLabel: boolean
}

export function calendarSlots(
  day: CalendarDay,
  zone: string,
  snapStep = defaultStep,
): TimeSlot[] {
  if (day.start === day.end) return []
  const date = toCalendarDate(fromDate(day.date, 'UTC'))
  const instants = new Set([day.start])
  const step = calendarSnapStep(snapStep)
  for (let wallTime = 0; wallTime < minutesPerDay; wallTime += step) {
    const hour = Math.floor(wallTime / 60)
    const minutes = wallTime % 60
    const wall = toCalendarDateTime(date, new Time(hour, minutes))
    for (const disambiguation of ['earlier', 'later'] as const) {
      const zoned = toZoned(wall, zone, disambiguation)
      if (
        zoned.hour !== hour ||
        zoned.minute !== minutes ||
        zoned.second ||
        zoned.millisecond
      )
        continue
      const instant = zoned.toDate().getTime()
      if (instant >= day.start && instant < day.end) instants.add(instant)
    }
  }
  const offsetAt = (instant: number) => fromDate(new Date(instant), zone).offset
  const candidates = [...instants, day.end].sort((a, b) => a - b)
  const transitions = new Set<number>()
  let previousOffset = offsetAt(day.start)
  // Include a transition even when its local time falls between snap points.
  for (let index = 1; index < candidates.length; index++) {
    const next = Math.min(candidates[index]!, day.end - 1)
    const offset = offsetAt(next)
    if (previousOffset === offset) continue
    let low = candidates[index - 1]!
    let high = next
    while (high - low > 1) {
      const middle = Math.floor((low + high) / 2)
      if (offsetAt(middle) === previousOffset) low = middle
      else high = middle
    }
    instants.add(high)
    transitions.add(high)
    previousOffset = offset
  }
  const starts = [...instants].sort((a, b) => a - b)
  const firstByTime = new Map<number, TimeSlot>()
  let previousHour = -1
  return starts.map((start, index) => {
    const local = fromDate(new Date(start), zone)
    const wallTime =
      local.hour * 60 +
      local.minute +
      local.second / 60 +
      local.millisecond / minute
    const first = firstByTime.get(wallTime)
    const slot: TimeSlot = {
      start,
      end: starts[index + 1] ?? day.end,
      wallTime,
      offset: local.offset,
      showLabel:
        index === 0 ||
        local.minute === 0 ||
        (step !== defaultStep && local.hour !== previousHour) ||
        transitions.has(start) ||
        Boolean(first),
    }
    if (first) {
      first.occurrence = 'first'
      first.showLabel = true
      slot.occurrence = 'second'
    } else firstByTime.set(wallTime, slot)
    previousHour = local.hour
    return slot
  })
}

export function matchingSlot(
  slots: readonly TimeSlot[],
  wallTime: number,
  offset?: number,
) {
  const matches = slots.filter((slot) => slot.wallTime === wallTime)
  return (
    matches.find((slot) => slot.offset === offset) ??
    matches[0] ??
    slots.find((slot) => slot.wallTime > wallTime) ??
    slots.at(-1)
  )
}

export interface DayPlacement<TData> extends CalendarPlacement<TData> {
  start: number
  end: number
}

export function clipCalendarDay<TData>(
  day: CalendarDay,
  intervals: readonly RecordInterval<TData>[],
) {
  const placements: DayPlacement<TData>[] = []
  for (const interval of intervals) {
    const from = interval.event.allDay ? +day.date : day.start
    const to = interval.event.allDay ? from + dayDuration : day.end
    if (from === to || interval.start >= to || interval.end <= from) continue
    placements.push({
      event: interval.event,
      start: Math.max(interval.start, from),
      end: Math.min(interval.end, to),
      continuesBefore: interval.start < from,
      continuesAfter: interval.end > to,
    })
  }
  return placements
}

export function isAllDayBar(interval: RecordInterval<unknown>) {
  return usesAllDayStrip(interval.event)
}

export function usesAllDayStrip(span: EventCalendarSpan) {
  return span.allDay || +span.end - +span.start >= dayDuration
}

export interface TimedColumn<TData> {
  placement: DayPlacement<TData>
  column: number
  paintedEnd: number
}

export interface TimeBand<TData> {
  start: number
  end: number
  columns: number
  visible: TimedColumn<TData>[]
  placements: DayPlacement<TData>[]
  hidden: number
}

interface TimedOverflow<TData> {
  start: number
  end: number
  top: number
  hidden: number
  placements: DayPlacement<TData>[]
}

export function placeTimedOverflow<TData>(
  bands: readonly TimeBand<TData>[],
  dayStart: number,
  dayEnd: number,
): TimedOverflow<TData>[] {
  const controls: TimedOverflow<TData>[] = []
  for (const band of bands) {
    if (!band.hidden) continue
    const visible = new Set(band.visible.map(({ placement }) => placement))
    let cluster: TimedOverflow<TData> | undefined
    const clusters: TimedOverflow<TData>[] = []
    for (const placement of band.placements) {
      if (visible.has(placement)) continue
      const { start, end } = placement
      if (!cluster || start >= cluster.end) {
        cluster = { start, end, top: start, hidden: 0, placements: [] }
        clusters.push(cluster)
      }
      cluster.end = Math.max(cluster.end, end)
      cluster.hidden++
    }
    for (const cluster of clusters) {
      cluster.placements = band.placements.filter(
        ({ start, end }) => start < cluster.end && end > cluster.start,
      )
      controls.push(cluster)
    }
  }
  // The CSS slot is two controls high. Keep the true cluster time for its label.
  const height = slotDuration / 2
  let next = dayStart
  for (const control of controls) {
    control.top = Math.max(control.start, next)
    next = control.top + height
  }
  // Move the final controls up if their shifted positions run off the day.
  next = Math.max(dayEnd, dayStart + controls.length * height)
  for (let index = controls.length - 1; index >= 0; index--) {
    const control = controls[index]!
    control.top = Math.min(control.top, next - height)
    next = control.top
  }
  return controls
}

/** Pack connected groups of painted intervals. Reserve the last column for overflow. */
export function packTimedEvents<TData>(
  placements: readonly DayPlacement<TData>[],
  dayEnd: number,
  cap: number,
  minimum = slotDuration / 2,
): TimeBand<TData>[] {
  const sorted = [...placements].sort(
    (a, b) =>
      a.start - b.start ||
      b.end - a.end ||
      (a.event.id < b.event.id ? -1 : Number(a.event.id > b.event.id)),
  )
  const bands: TimeBand<TData>[] = []
  let columnEnds: number[] = []
  let group: TimeBand<TData> | undefined
  function finish() {
    if (!group) return
    if (columnEnds.length > cap) {
      group.visible = group.visible.filter((entry) => entry.column < cap - 1)
      group.hidden = group.placements.length - group.visible.length
    }
    group.columns = Math.min(cap, columnEnds.length)
    bands.push(group)
  }
  for (const placement of sorted) {
    const { start, end } = placement
    const paintedEnd = Math.min(dayEnd, Math.max(end, start + minimum))
    if (!group || start >= group.end) {
      finish()
      group = {
        start,
        end: paintedEnd,
        columns: 0,
        visible: [],
        placements: [],
        hidden: 0,
      }
      columnEnds = []
    }
    const free = columnEnds.findIndex((end) => end <= start)
    const column = free < 0 ? columnEnds.length : free
    columnEnds[column] = paintedEnd
    group.end = Math.max(group.end, paintedEnd)
    group.visible.push({ placement, column, paintedEnd })
    group.placements.push(placement)
  }
  finish()
  return bands
}

export function packAllDay<TData>(
  days: readonly CalendarDay[],
  intervals: readonly RecordInterval<TData>[],
  cap: number,
) {
  const entries = days.map((day) => ({
    events: clipCalendarDay(day, intervals),
    lanes: new Map<number, CalendarPlacement<TData> & { span: number }>(),
    hidden: 0,
  }))
  const masks = new Map<string, number>()
  entries.forEach((day, index) => {
    for (const { event } of day.events)
      masks.set(event.id, (masks.get(event.id) ?? 0) | (1 << index))
  })
  const occupied = Array<number>(cap).fill(0)
  for (const { event } of intervals) {
    const mask = masks.get(event.id)
    if (!mask) continue
    const lane = occupied.findIndex((used) => (used & mask) === 0)
    if (lane >= 0) occupied[lane] = occupied[lane]! | mask
    for (let index = 0; index < days.length; index++) {
      if (!(mask & (1 << index))) continue
      if (lane < 0) {
        entries[index]!.hidden++
        continue
      }
      const start = entries[index]!.events.find(
        (item) => item.event.id === event.id,
      )!
      let end = index + 1
      while (mask & (1 << end)) end++
      const last = entries[end - 1]!.events.find(
        (item) => item.event.id === event.id,
      )!
      entries[index]!.lanes.set(lane, {
        ...start,
        span: end - index,
        continuesAfter: last.continuesAfter,
      })
      index = end - 1
    }
  }
  return entries
}
