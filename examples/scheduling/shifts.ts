import type { EventCalendarEvent } from '@wfe/components/event-calendar'
import type { GanttRange } from '@wfe/components/gantt'
import { catalog } from '../shared/planning/references'
import type { SchedRun } from '../shared/planning/types'

export function shiftsFor(run: SchedRun) {
  const timeZone = run.planning_timezone
  const civil = new Intl.DateTimeFormat('sv-SE', { timeZone })
  const offsets = new Intl.DateTimeFormat('en', {
    timeZone,
    timeZoneName: 'longOffset',
  })
  const dayOf = (instant: string | Date) => civil.format(new Date(instant))
  function local(day: string, clock: string) {
    const wall = day + 'T' + clock
    const offset = (at: Date) =>
      offsets
        .formatToParts(at)
        .find((p) => p.type === 'timeZoneName')!
        .value.slice(3) || 'Z'
    const estimate = new Date(wall + offset(new Date(wall + 'Z')))
    return new Date(wall + offset(estimate))
  }
  function daysBetween(first: Date, last: Date) {
    const days: string[] = []
    const cursor = new Date(dayOf(first))
    const lastDay = dayOf(new Date(+last - 1))
    while (cursor.toISOString().slice(0, 10) <= lastDay) {
      days.push(cursor.toISOString().slice(0, 10))
      cursor.setUTCDate(cursor.getUTCDate() + 1)
    }
    return days
  }
  const snapshot = dayOf(run.snapshot_at)
  const sunday = new Date(snapshot)
  sunday.setUTCDate(sunday.getUTCDate() + 7 - sunday.getUTCDay())
  const initialRange = {
    start: local(snapshot, '00:00'),
    end: local(sunday.toISOString().slice(0, 10), '00:00'),
  }
  const horizon = {
    start: initialRange.start,
    end: new Date(run.horizon_end_at),
  }
  const days = daysBetween(horizon.start, horizon.end)
  // Include adjacent pages so the Gantt can pan a full visible duration in either direction.
  const block = +horizon.end - +horizon.start
  const boundary = (index: number) => new Date(+horizon.start + index * block)
  const calendars = new Map(
    catalog.shift_calendar.map((calendar) => {
      const windows = catalog.shift_calendar_window.filter(
        (w) => w.shift_calendar_id === calendar.id,
      )
      const exceptions = catalog.shift_calendar_exception.filter(
        (e) => e.shift_calendar_id === calendar.id,
      )
      function periods({ start: first, end: last }: GanttRange) {
        const spans: (GanttRange & {
          kind: 'Working time' | 'Overtime' | 'Closed'
          reason?: string | null
        })[] = []
        // A night shift can start on the preceding local date.
        const previousDay = new Date(dayOf(first))
        previousDay.setUTCDate(previousDay.getUTCDate() - 1)
        for (const day of [
          previousDay.toISOString().slice(0, 10),
          ...daysBetween(first, last),
        ]) {
          const date = new Date(day)
          const weekday = (date.getUTCDay() + 6) % 7
          date.setUTCDate(date.getUTCDate() + 1)
          for (const w of windows) {
            if (w.weekday !== weekday) continue
            const start = local(day, w.start_time)
            const end = w.end_time
              ? local(
                  w.end_time > w.start_time
                    ? day
                    : date.toISOString().slice(0, 10),
                  w.end_time,
                )
              : new Date(+start + w.duration_s! * 1000)
            spans.push({ start, end, kind: 'Working time' })
          }
        }
        for (const e of exceptions) {
          spans.push({
            kind: e.available ? 'Overtime' : 'Closed',
            start: new Date(e.start_at),
            end: new Date(e.end_at),
            reason: e.reason,
          })
        }
        // Partition at exception boundaries so a closure also interrupts overtime.
        const boundaries = [
          ...new Set([
            +first,
            +last,
            ...spans.flatMap((s) => [+s.start, +s.end]),
          ]),
        ]
          .filter((t) => t >= +first && t <= +last)
          .sort((a, b) => a - b)
        const events: EventCalendarEvent[] = []
        const closed: GanttRange[] = []
        for (let i = 1; i < boundaries.length; i++) {
          const start = new Date(boundaries[i - 1]!)
          const end = new Date(boundaries[i]!)
          const active = spans.filter((s) => s.start <= start && start < s.end)
          const span = active.find((s) => s.kind === 'Closed') ?? active.at(-1)
          if (!span || span.kind === 'Closed') {
            const previous = closed.at(-1)
            if (previous && +previous.end === +start) previous.end = end
            else closed.push({ start, end })
          }
          if (!span) continue
          const label = [span.kind, span.reason].filter(Boolean).join(' · ')
          const previous = events.at(-1)
          if (
            previous &&
            !previous.allDay &&
            previous.label === label &&
            +previous.end === +start
          ) {
            previous.end = end
          } else {
            events.push({
              id: calendar.id + '/' + start.toISOString(),
              start,
              end,
              label,
              allDay: false,
              tone:
                span.kind === 'Working time'
                  ? 'neutral'
                  : span.kind === 'Closed'
                    ? 'error'
                    : 'success',
            })
          }
        }
        return { closed, events }
      }
      const blocks = new Map<number, GanttRange[]>()
      function closedHours(first: number, end: number) {
        const closed: GanttRange[] = []
        for (let i = first; i < end; i++) {
          let spans = blocks.get(i)
          if (!spans) {
            spans = periods({ start: boundary(i), end: boundary(i + 1) }).closed
            blocks.set(i, spans)
          }
          closed.push(...spans)
        }
        return closed
      }
      const events = (range: GanttRange) =>
        periods(range).events.map((event): EventCalendarEvent => {
          if (event.allDay || event.tone !== 'error') return event
          const start = dayOf(event.start)
          const end = dayOf(event.end)
          if (
            +local(start, '00:00') !== +event.start ||
            +local(end, '00:00') !== +event.end
          )
            return event
          return { ...event, allDay: true, start, end }
        })
      return [
        calendar.id,
        { windows, exceptions, events, closedHours },
      ] as const
    }),
  )
  function coverage(range: GanttRange) {
    const padding = Math.ceil((+range.end - +range.start) / block)
    const first = Math.floor((+range.start - +horizon.start) / block) - padding
    const end = Math.ceil((+range.end - +horizon.start) / block) + padding
    const frame = { start: boundary(first), end: boundary(end) }
    const shifts = new Map(
      [...calendars].map(([id, calendar]) => {
        const closed = calendar.closedHours(first, end)
        const shading = closed.filter(
          (s) => s.start < range.end && s.end > range.start,
        )
        return [id, { shading, working: uncoveredTime(frame, closed) }] as const
      }),
    )
    return { frame, shifts }
  }
  return { days, dayOf, calendars, initialRange, coverage }
}

/** Return the gaps between spans, merging overlapping and adjacent coverage. */
export function uncoveredTime(
  horizon: GanttRange,
  spans: readonly GanttRange[],
) {
  const hidden: GanttRange[] = []
  let start = horizon.start
  for (const span of [...spans].sort((a, b) => +a.start - +b.start)) {
    if (span.start >= horizon.end) break
    if (span.start > start) hidden.push({ start, end: span.start })
    if (span.end > start) start = span.end
  }
  if (start < horizon.end) hidden.push({ start, end: horizon.end })
  return hidden
}
