import { createMemo, createSignal } from 'solid-js'
import { Icon, IconButton, createUndoStack } from '@wfe/components'
import { iconRedo2, iconUndo2 } from '@wfe/components/icons'
import { nativeEvents } from '@wfe/components/events'
import { EventCalendar } from '@wfe/components/event-calendar'
import type {
  EventCalendarEvent,
  EventCalendarSpan,
} from '@wfe/components/event-calendar'
import { ScheduleEventLabel } from './ScheduleEventLabel'
import '../../shared/drag-and-drop/style.css'

type BookingKind = 'meeting' | 'focus' | 'away'
type Booking = EventCalendarEvent<BookingKind> & { allDay: false }

const minute = 60_000
const snapStep = 10
const workDays = 5
const opening = 8 * 60
const closing = 18 * 60
const minimumBooking = 30
const monday = '2026-12-14'
const friday = '2026-12-18'
const now = new Date('2026-12-14T08:00:00Z')
const appearances = {
  meeting: 'outline',
  focus: 'filled',
  away: 'hatched',
} as const

function booking(
  id: string,
  label: string,
  day: number,
  start: number,
  end: number,
  kind: BookingKind = 'meeting',
): Booking {
  return {
    id,
    label,
    allDay: false,
    start: new Date(Date.UTC(2026, 11, 14 + day, 0, start)),
    end: new Date(Date.UTC(2026, 11, 14 + day, 0, end)),
    data: kind,
    appearance: appearances[kind],
  }
}

const initial: readonly Booking[] = [
  booking('sync', 'Standup', 0, 540, 570),
  booking('writing', 'Focus time', 0, 600, 720, 'focus'),
  booking('review', 'Review', 1, 660, 720),
  booking('planning', 'Planning', 1, 840, 930),
  booking('lunch', 'Lunch', 2, 720, 780),
  booking('mentoring', '1:1 Sam', 2, 900, 930),
  booking('implementation', 'Ship pricing', 3, 780, 960, 'focus'),
  booking('appointment', 'Flight to Berlin', 4, 840, 1020, 'away'),
]
const clock = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'UTC',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})
const dayKey = (date: Date) => date.toISOString().slice(0, 10)

function withinWorkWeek(span: EventCalendarSpan) {
  if (span.allDay) return false
  const day = dayKey(span.start)
  const start = span.start.getUTCHours() * 60 + span.start.getUTCMinutes()
  const duration = (+span.end - +span.start) / minute
  return (
    day >= monday &&
    day <= friday &&
    dayKey(span.end) === day &&
    start >= opening &&
    start + duration <= closing &&
    duration >= minimumBooking
  )
}

export function WeekSchedulerExample() {
  const [events, setEvents] = createSignal(initial)
  const [date, setDate] = createSignal(monday)
  const bookedHours = createMemo(
    () =>
      events().reduce(
        (total, event) =>
          total + (event.data === 'away' ? 0 : +event.end - +event.start),
        0,
      ) /
      (60 * minute),
  )
  const history = createUndoStack<readonly Booking[]>({
    apply(next, previous) {
      if (events() !== previous) return false
      setEvents(next)
      const changed = next.find((event, index) => event !== previous[index])
      if (changed) setDate(dayKey(changed.start))
      return true
    },
  })

  function accept(id: string, update: (event: Booking) => Booking) {
    const before = events()
    const next = before.map((event) =>
      event.id === id ? update(event) : event,
    )
    if (next.every((event, index) => event === before[index])) return
    setEvents(next)
    history.record(before, next)
  }

  return (
    <section
      class="board-example ui-stack"
      aria-label="Week scheduler"
      ref={nativeEvents({ keydown: history.onKeyDown })}
    >
      <header class="ui-action-bar">
        <output
          class="ui-action-bar-text"
          aria-live="polite"
          aria-label="Hours booked"
        >
          <span class="ui-metric">{bookedHours().toFixed(1)}</span>{' '}
          <span class="ui-system-label">hours booked</span>
        </output>
        <IconButton
          aria-label="Undo"
          title="Undo"
          disabled={!history.canUndo()}
          onClick={history.undo}
        >
          <Icon glyph={iconUndo2} />
        </IconButton>
        <IconButton
          aria-label="Redo"
          title="Redo"
          disabled={!history.canRedo()}
          onClick={history.redo}
        >
          <Icon glyph={iconRedo2} />
        </IconButton>
      </header>
      <div class="gallery-example-fill">
        <EventCalendar.Root
          label="Work week"
          locale="en-GB"
          timeZone="UTC"
          now={now}
          date={date()}
          view="week"
          enabledViews={['week']}
          firstDayOfWeek={1}
          weekLength={workDays}
          weekdayHeader="weekday"
          showAllDay={false}
          snapStep={snapStep}
          events={events()}
          onDateChange={(next) => {
            if (next < monday || next > friday) return false
            setDate(next)
            return true
          }}
          canEdit={({ next }) => withinWorkWeek(next)}
          onChange={({ id, next }) => {
            if (next.allDay || !withinWorkWeek(next)) return
            accept(id, (event) => ({ ...event, ...next }))
            setDate(dayKey(next.start))
          }}
          onRename={({ id, label }) => {
            const title = label.trim()
            accept(id, (event) =>
              title && title !== event.label
                ? { ...event, label: title }
                : event,
            )
          }}
          renderEvent={(event) => (
            <ScheduleEventLabel event={event} clock={clock} />
          )}
        >
          <EventCalendar.Content />
        </EventCalendar.Root>
      </div>
      <footer class="ui-action-bar">
        <div class="ui-action-bar-text ui-system-label">
          <span
            class="ui-event-calendar-appearance"
            data-appearance={appearances.meeting}
          />{' '}
          Meeting{' '}
          <span
            class="ui-event-calendar-appearance"
            data-appearance={appearances.focus}
          />{' '}
          Focus{' '}
          <span
            class="ui-event-calendar-appearance"
            data-appearance={appearances.away}
          />{' '}
          Away
        </div>
      </footer>
      <p class="ui-help">
        Drag bookings between days or resize from an edge in 10-minute steps.
        Bookings run from 08:00 to 18:00, with a 30-minute minimum. Press Space
        and use the arrows to move by keyboard. Double-click or press Enter to
        rename. Escape cancels.
      </p>
    </section>
  )
}
