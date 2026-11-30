import type {
  EventCalendarCreate,
  EventCalendarEdit,
  EventCalendarEvent,
  EventCalendarProps,
  EventCalendarSpan,
  EventCalendarView,
  EventCalendarVisibleRange,
} from '@wfe/components/event-calendar'
import type { Assert } from '../consumers/assertions.js'

type Job = { team: string }

export const booking: EventCalendarEvent<Job> = {
  id: 'booking',
  label: 'Booking',
  allDay: false,
  start: new Date('2026-11-01T06:00Z'),
  end: new Date('2026-11-01T06:30Z'),
  data: { team: 'Support' },
  readOnly: false,
  resizable: false,
}

export const agendaProps = {
  events: [booking],
  enabledViews: ['week', 'day', 'agenda'],
  defaultView: 'agenda',
  timeZone: 'America/New_York',
  readOnly: true,
  messages: {
    repeatedTime: (time, instance) => `${time} (${instance})`,
    nextView: (view) => `Next ${view}`,
  },
  onViewChange: (view) => view !== 'week',
  onRangeChange: (range) => {
    const end: Date = range.timed.end
    return end
  },
  renderEvent: (record, info) => record.data?.team ?? info.day,
} satisfies EventCalendarProps<Job>

export function schedulingProps(
  selection: EventCalendarSpan | null,
  accept: (record: EventCalendarEvent<Job>) => void,
  draft: (request: EventCalendarCreate) => void,
) {
  return {
    events: [booking],
    selection,
    onSelectionChange: (next) => void next,
    onCreate: draft,
    canEdit: ({ previous }) => previous.data?.team === 'Support',
    onChange: ({ previous, next }) => accept({ ...previous, ...next }),
  } satisfies EventCalendarProps<Job>
}

export type EditContract = Assert<
  EventCalendarEdit<Job>['input'] extends 'keyboard' | 'pointer' ? true : false
>

export type AcceptedView = Assert<
  EventCalendarVisibleRange['view'] extends EventCalendarView ? true : false
>
