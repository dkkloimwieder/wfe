import { createMemo } from 'solid-js'
import { parseDate } from '../utils/date'
import type { useCalendarContext } from './EventCalendar'
import { EventList } from './EventList'
import type { CalendarPlacement } from './month'
import { dayLabel } from './period'
import type { CalendarDay } from './period'
import { clipCalendarDay } from './time'

export function Agenda(props: {
  calendar: ReturnType<typeof useCalendarContext>
  days: readonly CalendarDay[]
}) {
  const label = (day: string) =>
    dayLabel(parseDate(day)!, props.calendar.locale())
  const rows = createMemo(() => {
    const intervals = props.calendar.intervals()
    const rows = new Map<
      string,
      { day: string; placement: CalendarPlacement<unknown>; heading?: string }
    >()
    for (const day of props.days) {
      const events = clipCalendarDay(day, intervals)
      for (const [index, placement] of events.entries()) {
        rows.set(day.key + ':' + placement.event.id, {
          day: day.key,
          placement,
          heading: index === 0 && rows.size > 0 ? label(day.key) : undefined,
        })
      }
    }
    return rows
  })
  return (
    <section
      class="ui-event-calendar-agenda"
      aria-label={props.calendar.title()}
    >
      <div
        class="ui-event-calendar-agenda-list"
        data-slot="event-calendar-agenda"
      >
        <EventList
          calendar={props.calendar}
          rows={rows()}
          label={props.calendar.title() ?? ''}
          dayHeading={label}
        />
      </div>
    </section>
  )
}
