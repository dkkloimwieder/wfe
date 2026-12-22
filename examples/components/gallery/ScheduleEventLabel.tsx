import type { EventCalendarEvent } from '@wfe/components/event-calendar'

const fullHour = 60 * 60_000

/** Use the work-week title and time line for bookings in timed views. */
export function ScheduleEventLabel(props: {
  event: EventCalendarEvent
  clock: Intl.DateTimeFormat
}) {
  return (
    <>
      <span
        class="ui-event-calendar-event-title"
        data-short={
          !props.event.allDay &&
          +props.event.end - +props.event.start < fullHour
            ? ''
            : undefined
        }
      >
        {props.event.label}
      </span>
      {!props.event.allDay &&
        +props.event.end - +props.event.start >= fullHour && (
          <small class="ui-event-calendar-event-time">
            {props.clock.formatRange(props.event.start, props.event.end)}
          </small>
        )}
    </>
  )
}
