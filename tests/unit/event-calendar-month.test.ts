import { describe, expect, it } from 'vitest'
import {
  calendarMonth,
  layoutCalendarMonth,
  monthLabel,
  normalizeCalendarEvents,
} from '../../packages/components/src/event-calendar/month'
import type { EventCalendarEvent } from '../../packages/components/src/event-calendar'

function allDay(id: string, start: string, end: string): EventCalendarEvent {
  return { id, label: id, allDay: true, start, end }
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

function layout(events: EventCalendarEvent[], cap: number, zone = 'UTC') {
  return layoutCalendarMonth(
    calendarMonth(new Date('2026-11-12'), 1, zone),
    normalizeCalendarEvents(events).intervals,
    cap,
  )
}

describe('EventCalendar month layout', () => {
  it.each([
    ['UTC', '2026-03-08T00:00:00.000Z', 24],
    ['America/New_York', '2026-03-08T05:00:00.000Z', 23],
    ['Asia/Tokyo', '2026-03-07T15:00:00.000Z', 24],
  ])(
    'uses civil dates and actual day boundaries in %s',
    (zone, midnight, hours) => {
      const model = calendarMonth(new Date('2026-03-19'), 0, zone)
      expect(model.range.active).toEqual({
        start: '2026-03-01',
        end: '2026-04-01',
      })
      expect(model.range.visible).toEqual({
        start: '2026-03-01',
        end: '2026-04-12',
      })
      expect(model.weeks).toHaveLength(6)
      expect(new Date(model.boundaries[7]!).toISOString()).toBe(midnight)
      expect(model.boundaries[8]! - model.boundaries[7]!).toBe(
        hours * 3_600_000,
      )
    },
  )

  it.each([
    ['en-US', 'March 2026'],
    ['fr-FR', 'mars 2026'],
    ['ja-JP', '2026年3月'],
  ])('formats the Gregorian period in %s', (locale, label) => {
    expect(monthLabel(new Date('2026-03-01'), locale)).toBe(label)
  })

  it('packs stable lanes, clips at weeks and month edges, and sorts ties by id', () => {
    const events = [
      allDay('before', '2026-10-21', '2026-11-02'),
      allDay('b', '2026-11-01', '2026-11-05'),
      allDay('a', '2026-11-01', '2026-11-05'),
      allDay('short', '2026-11-01', '2026-11-02'),
      allDay('adjacent', '2026-11-05', '2026-11-06'),
      timed('midnight', '2026-11-04T23:00Z', '2026-11-05T00:00Z'),
    ]
    const weeks = layout(events, 5)
    expect(weeks).toEqual(layout([...events].reverse(), 5))
    const [first, second] = weeks
    expect(first![0]!.chips[0]).toMatchObject({
      span: 6,
      continuesBefore: true,
      continuesAfter: true,
    })
    expect(first![6]!.chips.map((chip) => [chip.event.id, chip.lane])).toEqual([
      ['before', 0],
      ['a', 1],
      ['b', 2],
      ['short', 3],
    ])
    expect(
      second![0]!.chips.map((chip) => [
        chip.event.id,
        chip.lane,
        chip.span,
        chip.continuesBefore,
      ]),
    ).toEqual([
      ['a', 1, 3, true],
      ['b', 2, 3, true],
    ])
    expect(second![2]!.chips[0]).toMatchObject({
      event: { id: 'midnight' },
      lane: 3,
      span: 1,
    })
    expect(second![3]!.events.map(({ event }) => event.id)).toEqual([
      'adjacent',
    ])
    for (const week of weeks) {
      const used = new Set<string>()
      week.forEach((day, column) => {
        for (const chip of day.chips) {
          for (let index = column; index < column + chip.span; index++) {
            const cell = `${index}:${chip.lane}`
            expect(used.has(cell)).toBe(false)
            used.add(cell)
          }
        }
      })
    }
  })

  it('counts every dense occurrence once and keeps the full list in sorted order', () => {
    const events = Array.from({ length: 2_000 }, (_, index) =>
      timed(
        String(index).padStart(4, '0'),
        '2026-11-12T09:00Z',
        '2026-11-12T11:00Z',
      ),
    )
    const day = layout(events, 3)
      .flat()
      .find(({ key }) => key === '2026-11-12')!
    expect(day.events).toHaveLength(2_000)
    expect(new Set(day.events.map(({ event }) => event.id)).size).toBe(2_000)
    expect(day.chips.map(({ event }) => event.id)).toEqual([
      '0000',
      '0001',
      '0002',
    ])
    expect(day.hidden).toBe(1_997)
    expect(
      layout(events, 0)
        .flat()
        .find(({ key }) => key === day.key)?.hidden,
    ).toBe(2_000)
  })

  it('uses the first valid id and rejects mixed, non-finite, equal and reversed endpoints', () => {
    const normal = allDay('dup', '2026-11-01', '2026-11-02')
    const mixed = {
      ...normal,
      id: 'mixed',
      end: new Date('2026-11-02'),
    } as EventCalendarEvent
    const result = normalizeCalendarEvents([
      allDay('dup', '2026-11-02', '2026-11-01'),
      normal,
      { ...normal },
      mixed,
      timed('nan', 'invalid', '2026-11-01'),
      allDay('empty', '2026-11-01', '2026-11-01'),
    ])
    expect(result.intervals.map(({ event }) => event)).toEqual([normal])
    expect(result.issues).toHaveLength(5)
  })

  it('places all-day records on a skipped civil date and clips timed records around it', () => {
    const model = calendarMonth(new Date('2011-12-30'), 1, 'Pacific/Apia')
    const events = normalizeCalendarEvents([
      allDay('civil', '2011-12-30', '2011-12-31'),
      timed('over', '2011-12-30T09:30Z', '2011-12-30T10:30Z'),
    ])
    const days = layoutCalendarMonth(model, events.intervals, 2).flat()
    expect(
      days
        .find(({ key }) => key === '2011-12-30')
        ?.events.map(({ event }) => event.id),
    ).toEqual(['civil'])
    expect(
      days
        .filter(({ events }) => events.some(({ event }) => event.id === 'over'))
        .map(({ key }) => key),
    ).toEqual(['2011-12-29', '2011-12-31'])
  })
})
