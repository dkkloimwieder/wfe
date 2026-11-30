import { expect, test } from 'vitest'
import {
  eventResizeKinds,
  proposeCalendarSpan,
  selectionBetween,
} from '../../packages/components/src/event-calendar/editSpan'
import type { EditPoint } from '../../packages/components/src/event-calendar/editSpan'
import { calendarPeriod } from '../../packages/components/src/event-calendar/period'
import { calendarSlots } from '../../packages/components/src/event-calendar/time'
import type { EventCalendarEvent } from '@wfe/components/event-calendar'

const civil = (day: string): EditPoint => ({ day })
const zone = 'America/New_York'
const record = (start: string, end: string): EventCalendarEvent => ({
  id: 'job',
  label: 'Job',
  allDay: false,
  start: new Date(start),
  end: new Date(end),
})
const daySlots = (day: string, zone: string) =>
  calendarSlots(calendarPeriod(new Date(day), 'day', zone).days[0]!, zone)

test.each(['week', 'day'] as const)(
  'moves a long timed record along the %s strip by civil days',
  (view) => {
    const previous = record('2026-03-07T06:30Z', '2026-03-08T12:30Z')
    const from = civil('2026-03-08')
    const to = civil('2026-03-09')
    expect(proposeCalendarSpan(previous, 'move', view, zone, from, to)).toEqual(
      {
        allDay: false,
        start: new Date('2026-03-08T06:30Z'),
        end: new Date('2026-03-09T12:30Z'),
      },
    )
    const gap = record('2026-03-07T07:30Z', '2026-03-08T13:30Z')
    expect(
      proposeCalendarSpan(gap, 'move', view, zone, from, to),
    ).toBeUndefined()
    expect(
      proposeCalendarSpan(
        previous,
        'resize-start',
        view,
        zone,
        civil('2026-03-07'),
        from,
      ),
    ).toEqual({
      allDay: false,
      start: new Date('2026-03-08T06:30Z'),
      end: new Date('2026-03-08T12:30Z'),
    })
    expect(
      proposeCalendarSpan(previous, 'resize-end', view, zone, from, to),
    ).toEqual({
      allDay: false,
      start: previous.start,
      end: new Date('2026-03-09T12:30Z'),
    })
    const short = record('2026-03-07T06:30Z', '2026-03-07T08:30Z')
    expect(
      proposeCalendarSpan(short, 'move', view, zone, from, to),
    ).toBeUndefined()
  },
)

test('keeps a civil grab offset and exclusive endpoints', () => {
  const previous: EventCalendarEvent = {
    id: 'job',
    label: 'Job',
    allDay: true,
    start: '2026-11-10',
    end: '2026-11-13',
  }
  const anchor = civil('2026-11-11')
  expect(
    proposeCalendarSpan(
      previous,
      'move',
      'month',
      zone,
      anchor,
      civil('2026-11-13'),
    ),
  ).toEqual({
    allDay: true,
    start: '2026-11-12',
    end: '2026-11-15',
  })
  expect(
    proposeCalendarSpan(
      previous,
      'resize-end',
      'month',
      zone,
      anchor,
      civil('2026-11-14'),
    ),
  ).toEqual({
    allDay: true,
    start: '2026-11-10',
    end: '2026-11-15',
  })
  expect(
    proposeCalendarSpan(
      previous,
      'resize-start',
      'month',
      zone,
      anchor,
      civil('2026-11-13'),
    ),
  ).toBeUndefined()
  expect(
    proposeCalendarSpan(
      previous,
      'resize-end',
      'month',
      zone,
      anchor,
      civil('9999-12-31'),
    ),
  ).toBeUndefined()
  expect(
    proposeCalendarSpan(previous, 'move', 'week', zone, anchor, {
      day: '2026-11-12',
      slot: { start: 0, end: 1800000 },
    }),
  ).toBeUndefined()
  expect(eventResizeKinds(previous, 'month', true, false)).toEqual([
    'resize-end',
  ])
  expect(
    eventResizeKinds({ ...previous, readOnly: true }, 'week', false, false),
  ).toEqual([])
})

test('preserves local start and elapsed duration for a month move with clock changes', () => {
  const start = record('2026-03-07T06:30:12.345Z', '2026-03-07T08:15:45.678Z')
  expect(
    proposeCalendarSpan(
      start,
      'move',
      'month',
      zone,
      civil('2026-03-07'),
      civil('2026-03-08'),
    ),
  ).toEqual({
    allDay: false,
    start: new Date('2026-03-08T06:30:12.345Z'),
    end: new Date('2026-03-08T08:15:45.678Z'),
  })
  const gap = record('2026-03-07T07:30Z', '2026-03-07T08:30Z')
  expect(
    proposeCalendarSpan(
      gap,
      'move',
      'month',
      zone,
      civil('2026-03-07'),
      civil('2026-03-08'),
    ),
  ).toBeUndefined()
  expect(
    proposeCalendarSpan(
      gap,
      'resize-end',
      'month',
      zone,
      civil('2026-03-07'),
      civil('2026-03-08'),
    ),
  ).toBeUndefined()

  const before = record('2026-10-31T05:30Z', '2026-10-31T07:00Z')
  const after = record('2026-11-02T06:30Z', '2026-11-02T08:00Z')
  const both = civil('2026-11-01')
  expect(
    proposeCalendarSpan(
      before,
      'move',
      'month',
      zone,
      civil('2026-10-31'),
      both,
    )?.start,
  ).toEqual(new Date('2026-11-01T05:30Z'))
  expect(
    proposeCalendarSpan(after, 'move', 'month', zone, civil('2026-11-02'), both)
      ?.start,
  ).toEqual(new Date('2026-11-01T06:30Z'))

  const lordHowe = 'Australia/Lord_Howe'
  const halfHourGap = record('2026-10-02T15:45Z', '2026-10-02T16:45Z')
  expect(
    proposeCalendarSpan(
      halfHourGap,
      'move',
      'month',
      lordHowe,
      civil('2026-10-03'),
      civil('2026-10-04'),
    ),
  ).toBeUndefined()
  const halfHourRepeat = record('2026-04-02T14:45Z', '2026-04-02T15:45Z')
  expect(
    proposeCalendarSpan(
      halfHourRepeat,
      'move',
      'month',
      lordHowe,
      civil('2026-04-03'),
      civil('2026-04-05'),
    )?.start,
  ).toEqual(new Date('2026-04-04T14:45Z'))
})

test('snaps to actual slots, keeps elapsed duration and preserves the unchanged edge', () => {
  const day = '2026-11-01'
  const [first, second] = daySlots(day, zone).filter(
    ({ wallTime }) => wallTime === 90,
  )
  const previous = record(
    '2026-11-01T04:30:12.234Z',
    '2026-11-01T05:40:13.567Z',
  )
  const anchor = { day, slot: first! }
  const target = { day, slot: second! }
  const startSlot = Date.parse('2026-11-01T04:30Z')
  expect(
    proposeCalendarSpan(
      previous,
      'move',
      'day',
      zone,
      anchor,
      target,
      startSlot,
    ),
  ).toEqual({
    allDay: false,
    start: new Date('2026-11-01T05:30Z'),
    end: new Date('2026-11-01T06:40:01.333Z'),
  })
  expect(
    proposeCalendarSpan(previous, 'resize-end', 'week', zone, anchor, target),
  ).toEqual({
    allDay: false,
    start: previous.start,
    end: new Date('2026-11-01T07:00Z'),
  })
  expect(
    proposeCalendarSpan(previous, 'resize-start', 'week', zone, anchor, target),
  ).toBeUndefined()
  expect(
    proposeCalendarSpan(previous, 'resize-start', 'week', zone, target, anchor),
  ).toEqual({
    allDay: false,
    start: new Date('2026-11-01T05:30Z'),
    end: previous.end,
  })
  expect(selectionBetween(target, anchor)).toEqual({
    allDay: false,
    start: new Date('2026-11-01T05:30Z'),
    end: new Date('2026-11-01T07:00Z'),
  })
  expect(selectionBetween(civil(day), anchor)).toBeUndefined()
})
