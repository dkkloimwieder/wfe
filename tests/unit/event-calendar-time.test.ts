import { expect, test } from 'vitest'
import { normalizeCalendarEvents } from '../../packages/components/src/event-calendar/month'
import { calendarPeriod } from '../../packages/components/src/event-calendar/period'
import {
  calendarSlots,
  clipCalendarDay,
  isAllDayBar,
  matchingSlot,
  packAllDay,
  packTimedEvents,
  placeTimedOverflow,
} from '../../packages/components/src/event-calendar/time'
import type { EventCalendarEvent } from '../../packages/components/src/event-calendar/types'

function day(date: string, zone = 'UTC') {
  return calendarPeriod(new Date(date), 'day', zone).days[0]!
}

function timed(id: string, start: string, end: string): EventCalendarEvent {
  return {
    id,
    label: id,
    allDay: false,
    start: new Date(start),
    end: new Date(end),
  }
}

function records(...events: EventCalendarEvent[]) {
  return normalizeCalendarEvents(events).intervals
}

test('enumerates real local slots in UTC and on both New York transitions', () => {
  const zone = 'America/New_York'
  const utc = calendarSlots(day('2026-03-08'), 'UTC')
  expect(utc).toHaveLength(48)
  expect(utc[16]?.wallTime).toBe(480)

  const spring = calendarSlots(day('2026-03-08', zone), zone)
  expect(spring).toHaveLength(46)
  expect(spring.slice(2, 6).map((slot) => slot.wallTime)).toEqual([
    60, 90, 180, 210,
  ])
  expect(matchingSlot(spring, 150)?.wallTime).toBe(180)
  expect(spring[0]?.start).toBe(Date.parse('2026-03-08T05:00Z'))
  expect(spring.at(-1)?.end).toBe(Date.parse('2026-03-09T04:00Z'))

  const autumn = calendarSlots(day('2026-11-01', zone), zone)
  expect(autumn).toHaveLength(50)
  const repeats = autumn.filter((slot) => slot.wallTime === 90)
  expect(
    repeats.map(({ start, occurrence, offset }) => [start, occurrence, offset]),
  ).toEqual([
    [Date.parse('2026-11-01T05:30Z'), 'first', -4 * 3_600_000],
    [Date.parse('2026-11-01T06:30Z'), 'second', -5 * 3_600_000],
  ])
  expect(matchingSlot(autumn, 90, -5 * 3_600_000)).toBe(repeats[1])
  expect(matchingSlot(autumn, 90)).toBe(repeats[0])
})

test('supports a half-hour change, a transition between slot marks, and a skipped civil day', () => {
  const lordHowe = 'Australia/Lord_Howe'
  const spring = calendarSlots(day('2026-10-04', lordHowe), lordHowe)
  expect(spring).toHaveLength(47)
  expect(spring.slice(3, 6).map(({ wallTime }) => wallTime)).toEqual([
    90, 150, 180,
  ])
  const autumn = calendarSlots(day('2026-04-05', lordHowe), lordHowe)
  expect(autumn).toHaveLength(49)
  expect(
    autumn
      .filter(({ wallTime }) => wallTime === 90)
      .map(({ occurrence }) => occurrence),
  ).toEqual(['first', 'second'])
  const monrovia = calendarSlots(
    day('1972-01-07', 'Africa/Monrovia'),
    'Africa/Monrovia',
  )
  expect(monrovia[0]?.wallTime).toBe(44.5)
  expect(monrovia[1]?.wallTime).toBe(60)
  expect(
    calendarSlots(day('2011-12-30', 'Pacific/Apia'), 'Pacific/Apia'),
  ).toEqual([])
})

test('clips by actual boundaries, excludes an exact midnight end and keeps civil records on skipped dates', () => {
  const zone = 'America/New_York'
  const start = day('2026-03-08', zone)
  const end = day('2026-03-09', zone)
  const crossing = timed('crossing', '2026-03-09T03:30Z', '2026-03-09T05:00Z')
  const touching = timed('touching', '2026-03-09T03:00Z', '2026-03-09T04:00Z')
  const before = clipCalendarDay(start, records(crossing, touching))
  expect(before).toEqual([
    expect.objectContaining({
      event: touching,
      end: start.end,
      continuesAfter: false,
    }),
    expect.objectContaining({
      event: crossing,
      end: start.end,
      continuesAfter: true,
    }),
  ])
  expect(clipCalendarDay(end, records(crossing, touching))).toEqual([
    expect.objectContaining({
      event: crossing,
      start: end.start,
      continuesBefore: true,
    }),
  ])
  const skipped = day('2011-12-30', 'Pacific/Apia')
  expect(
    clipCalendarDay(
      skipped,
      records({
        id: 'civil',
        label: 'Civil',
        allDay: true,
        start: skipped.key,
        end: '2011-12-31',
      }),
    ),
  ).toHaveLength(1)
})

test('packs paint spans, uses the first free column and keeps full capped bands', () => {
  const sunday = day('2026-11-01')
  const events = [
    timed('c', '2026-11-01T10:10Z', '2026-11-01T10:20Z'),
    timed('b', '2026-11-01T10:00Z', '2026-11-01T10:15Z'),
    timed('a', '2026-11-01T10:00Z', '2026-11-01T10:30Z'),
    timed('d', '2026-11-01T10:15Z', '2026-11-01T10:30Z'),
    timed('e', '2026-11-01T10:30Z', '2026-11-01T11:00Z'),
  ]
  const placements = clipCalendarDay(sunday, records(...events))
  const full = packTimedEvents(placements, sunday.end, 3)
  expect(full.map((band) => band.columns)).toEqual([3, 1])
  expect(
    full[0]?.visible.map((item) => [item.placement.event.id, item.column]),
  ).toEqual([
    ['a', 0],
    ['b', 1],
    ['c', 2],
    ['d', 1],
  ])
  expect(full[0]?.visible[2]?.paintedEnd).toBe(Date.parse('2026-11-01T10:25Z'))
  const capped = packTimedEvents([...placements].reverse(), sunday.end, 2)
  expect(capped[0]?.visible.map(({ placement }) => placement.event.id)).toEqual(
    ['a'],
  )
  expect(capped[0]?.hidden).toBe(3)
  expect(capped[0]?.placements.map(({ event }) => event.id)).toEqual([
    'a',
    'b',
    'c',
    'd',
  ])
  expect(capped[1]?.hidden).toBe(0)

  const coincident = Array.from({ length: 300 }, (_, index) => ({
    ...placements[0]!,
    event: { ...placements[0]!.event, id: String(index).padStart(3, '0') },
  }))
  const [crowd] = packTimedEvents(coincident, sunday.end, 4)
  expect(crowd?.placements).toHaveLength(300)
  expect(crowd?.visible).toHaveLength(3)
  expect(crowd?.hidden).toBe(297)
})

test('splits the hidden events of one overlap chain into local overflow lists', () => {
  const sunday = day('2026-11-01')
  const events = [
    timed('bridge', '2026-11-01T09:00Z', '2026-11-01T15:00Z'),
    timed('first', '2026-11-01T10:00Z', '2026-11-01T10:05Z'),
    timed('second', '2026-11-01T10:04Z', '2026-11-01T10:10Z'),
    timed('third', '2026-11-01T10:11Z', '2026-11-01T10:12Z'),
    timed('fourth', '2026-11-01T14:00Z', '2026-11-01T14:30Z'),
  ]
  const placements = clipCalendarDay(sunday, records(...events))
  const bands = packTimedEvents(placements, sunday.end, 2)
  expect(bands).toHaveLength(1)
  const overflow = placeTimedOverflow(bands, sunday.start, sunday.end)
  expect(overflow.map(({ hidden }) => hidden)).toEqual([2, 1, 1])
  expect(
    overflow.map(({ placements }) => placements.map(({ event }) => event.id)),
  ).toEqual([
    ['bridge', 'first', 'second'],
    ['bridge', 'third'],
    ['bridge', 'fourth'],
  ])
  expect(overflow.map(({ top }) => top)).toEqual(
    ['10:00', '10:15', '14:00'].map((time) =>
      Date.parse(`2026-11-01T${time}Z`),
    ),
  )
  expect(overflow[1]?.start).toBe(+events[3]!.start)
})

test('fits close overflow controls at the end of the day', () => {
  const sunday = day('2026-11-01')
  const placements = clipCalendarDay(
    sunday,
    records(
      timed('bridge', '2026-11-01T23:40Z', '2026-11-02T00:00Z'),
      timed('first', '2026-11-01T23:51Z', '2026-11-01T23:52Z'),
      timed('first-2', '2026-11-01T23:51Z', '2026-11-01T23:52Z'),
      timed('second', '2026-11-01T23:55Z', '2026-11-01T23:56Z'),
      timed('second-2', '2026-11-01T23:55Z', '2026-11-01T23:56Z'),
    ),
  )
  const bands = packTimedEvents(placements, sunday.end, 1)
  // At this cap the bridge is also hidden, so it joins the two intervals.
  expect(placeTimedOverflow(bands, sunday.start, sunday.end)).toHaveLength(1)
  const overflow = placeTimedOverflow(
    packTimedEvents(placements, sunday.end, 2, 0),
    sunday.start,
    sunday.end,
  )
  expect(overflow.map(({ top }) => top)).toEqual([
    Date.parse('2026-11-01T23:30Z'),
    Date.parse('2026-11-01T23:45Z'),
  ])
})

test('keeps a spanning strip lane and exposes hidden records per day', () => {
  const days = calendarPeriod(new Date('2026-11-09'), 'week', 'UTC').days
  const bar = timed('bar', '2026-11-09T10:00Z', '2026-11-10T10:00Z')
  const short = timed('short', '2026-11-09T11:00Z', '2026-11-10T10:00Z')
  const civil: EventCalendarEvent = {
    id: 'civil',
    label: 'Civil',
    allDay: true,
    start: '2026-11-10',
    end: '2026-11-11',
  }
  const intervals = records(short, bar, civil).filter(isAllDayBar)
  expect(intervals.map(({ event }) => event.id)).toEqual(['civil', 'bar'])
  const result = packAllDay(days, intervals, 1)
  expect(result[0]?.hidden).toBe(1)
  expect(result[1]?.hidden).toBe(1)
  expect(result[1]?.events.map(({ event }) => event.id)).toEqual([
    'civil',
    'bar',
  ])
  const expanded = packAllDay(days, intervals, 2)
  expect(expanded[0]?.lanes.get(1)).toEqual(
    expect.objectContaining({ event: bar, span: 2 }),
  )
})
