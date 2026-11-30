import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
import { afterEach, expect, test, vi } from 'vitest'
import { EventCalendar } from '@wfe/components/event-calendar'
import type { EventCalendarEvent } from '@wfe/components/event-calendar'
import { expectUnitWarnings } from './diagnostics'

const now = new Date('2026-11-12T01:00Z')
const event: EventCalendarEvent = {
  id: 'release',
  label: 'Release',
  allDay: true,
  start: '2026-11-12',
  end: '2026-11-13',
}
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

async function settle() {
  flush()
  await Promise.resolve()
  flush()
  await Promise.resolve()
}

test('notifies once for accepted coverage and preserves rejected date navigation', async () => {
  const [date, setDate] = createSignal('2026-11-12')
  const [zone, setZone] = createSignal('UTC')
  const [events, setEvents] = createSignal<readonly EventCalendarEvent[]>([])
  const [accept, setAccept] = createSignal(false)
  const proposal = vi.fn()
  const range = vi.fn()
  render(() => (
    <EventCalendar
      date={date()}
      events={events()}
      timeZone={zone()}
      now={now}
      locale="en-US"
      onDateChange={(next) => {
        proposal(next)
        if (accept()) setDate(next)
      }}
      onRangeChange={range}
    />
  ))
  await settle()
  expect(range).toHaveBeenCalledTimes(1)
  expect(range).toHaveBeenCalledWith({
    date: '2026-11-12',
    view: 'month',
    timeZone: 'UTC',
    active: { start: '2026-11-01', end: '2026-12-01' },
    visible: { start: '2026-10-26', end: '2026-12-07' },
    timed: { start: new Date('2026-10-26'), end: new Date('2026-12-07') },
  })
  const next = screen.getByRole('button', { name: 'Next month' })
  fireEvent.click(next)
  await settle()
  expect(proposal).toHaveBeenLastCalledWith('2026-12-12')
  expect(screen.getByRole('grid', { name: 'November 2026' })).toBeDefined()
  expect(range).toHaveBeenCalledTimes(1)
  setEvents([event])
  setDate('2026-11-24')
  await settle()
  expect(range).toHaveBeenCalledTimes(1)
  setAccept(true)
  await settle()
  fireEvent.click(screen.getByRole('button', { name: 'Next month' }))
  await settle()
  expect(proposal).toHaveBeenLastCalledWith('2026-12-24')
  expect(screen.getByRole('grid', { name: 'December 2026' })).toBeDefined()
  expect(range).toHaveBeenCalledTimes(2)
  setZone('Asia/Tokyo')
  await settle()
  expect(range).toHaveBeenCalledTimes(3)
  expect(range).toHaveBeenLastCalledWith(
    expect.objectContaining({ timeZone: 'Asia/Tokyo' }),
  )
})

test('mirrors day arrows in RTL and supports week, month and year keys', async () => {
  const change = vi.fn()
  const view = render(() => (
    <div dir="rtl">
      <EventCalendar
        defaultDate="2026-11-12"
        now={now}
        events={[]}
        onDateChange={change}
      />
    </div>
  ))
  const button = (date: string) =>
    view.container.querySelector<HTMLButtonElement>(
      `button[data-date="${date}"]`,
    )!
  let current = button('2026-11-12')
  current.focus()
  const steps = [
    ['ArrowLeft', '2026-11-13'],
    ['ArrowDown', '2026-11-20'],
    ['Home', '2026-11-16'],
    ['End', '2026-11-22'],
    ['PageDown', '2026-12-22'],
    ['PageUp', '2025-12-22'],
  ] as const
  for (const [key, date] of steps) {
    fireEvent.keyDown(current, { key, shiftKey: key === 'PageUp' })
    await settle()
    current = button(date)
    expect(document.activeElement).toBe(current)
    expect(current.tabIndex).toBe(0)
    expect(
      view.container.querySelectorAll('[data-date][tabindex="0"]'),
    ).toHaveLength(1)
  }
  expect(change.mock.calls).toEqual([['2026-12-22'], ['2025-12-22']])
})

test('keeps the local date when a callback explicitly rejects an update', async () => {
  render(() => (
    <EventCalendar
      defaultDate="2026-11-12"
      now={now}
      events={[]}
      onDateChange={() => false}
    />
  ))
  fireEvent.click(screen.getByRole('button', { name: 'Previous month' }))
  await settle()
  expect(screen.getByRole('grid', { name: 'November 2026' })).toBeDefined()
})

test('focuses the full overflow list and restores the trigger on close', async () => {
  const activate = vi.fn()
  render(() => (
    <EventCalendar
      defaultDate="2026-11-12"
      now={now}
      events={[event, { ...event, id: 'review', label: 'Review' }]}
      onActivate={activate}
    />
  ))
  const more = screen.getByRole('button', {
    name: /1 more event on Thursday, November 12/,
  })
  fireEvent.click(more)
  const dialog = await screen.findByRole('dialog', {
    name: 'Thursday, November 12, 2026',
  })
  const buttons = Array.from(dialog.querySelectorAll('button[data-event-id]'))
  expect(buttons).toHaveLength(2)
  await waitFor(() => expect(document.activeElement).toBe(buttons[0]))
  fireEvent.click(buttons[1]!)
  expect(activate).toHaveBeenCalledWith(
    expect.objectContaining({ id: 'review' }),
  )
  fireEvent.click(screen.getByRole('button', { name: 'Close' }))
  await waitFor(() => {
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.activeElement).toBe(more)
  })
})

test('reports each bad record once, and disconnects the resize observer on disposal', async () => {
  const disconnect = vi.fn()
  const observe = vi.fn()
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe = observe
      disconnect = disconnect
    },
  )
  const bad = [
    event,
    { ...event },
    { ...event, id: 'reversed', end: '2026-11-10' },
    {
      ...event,
      id: 'mixed',
      end: new Date('2026-11-13'),
    } as unknown as EventCalendarEvent,
  ]
  const [events, setEvents] = createSignal(bad)
  const range = vi.fn()
  const view = render(() => (
    <EventCalendar
      defaultDate="2026-11-12"
      now={now}
      events={events()}
      onRangeChange={range}
    />
  ))
  await settle()
  expectUnitWarnings([
    '[wfe] EventCalendar: Duplicate event id "release".',
    '[wfe] EventCalendar: Event "reversed" must have valid endpoints and end after start.',
    '[wfe] EventCalendar: Event "mixed" must use matching endpoints and allDay.',
  ])
  setEvents([...bad, { ...event, id: 'new' }])
  await settle()
  expect(observe).toHaveBeenCalled()
  view.unmount()
  expect(disconnect).toHaveBeenCalled()
  expect(range).toHaveBeenCalledTimes(1)
})

test('restores the day when all events fit and the overflow trigger disappears', async () => {
  const [events, setEvents] = createSignal([
    event,
    { ...event, id: 'review', label: 'Review' },
  ])
  render(() => (
    <EventCalendar defaultDate="2026-11-12" now={now} events={events()} />
  ))
  const day = screen.getByRole('button', { name: /^Thursday, November 12/ })
  fireEvent.click(screen.getByRole('button', { name: /^1 more event/ }))
  const dialog = await screen.findByRole('dialog')
  const first = dialog.querySelector('button[data-event-id]')
  await waitFor(() => expect(document.activeElement).toBe(first))
  setEvents([event])
  await waitFor(() => {
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.activeElement).toBe(day)
  })
})

test('leaves focus on a rejected keyboard request and follows the accepted date later', async () => {
  const [date, setDate] = createSignal('2026-11-12')
  const proposal = vi.fn()
  render(() => (
    <EventCalendar
      date={date()}
      now={now}
      events={[]}
      onDateChange={proposal}
    />
  ))
  const day = screen.getByRole('button', { name: /^Thursday, November 12/ })
  day.focus()
  fireEvent.keyDown(day, { key: 'PageDown' })
  await settle()
  expect(proposal).toHaveBeenCalledWith('2026-12-12')
  expect(document.activeElement).toBe(day)
  setDate('2026-12-12')
  await waitFor(() =>
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: /^Saturday, December 12/ }),
    ),
  )
})

test('reports accepted coverage once for each view and steps by its unit', async () => {
  const [view, setView] = createSignal<'month' | 'week' | 'day' | 'agenda'>(
    'month',
  )
  const [date, setDate] = createSignal('2026-11-12')
  const range = vi.fn()
  const dateChange = vi.fn((next: string) => {
    setDate(next)
  })
  render(() => (
    <EventCalendar
      view={view()}
      date={date()}
      onDateChange={dateChange}
      events={[]}
      now={now}
      firstDayOfWeek={0}
      locale="en-US"
      timeZone="America/New_York"
      onRangeChange={range}
    />
  ))
  await settle()
  expect(range).toHaveBeenCalledTimes(1)

  setView('week')
  setDate('2026-11-15')
  await settle()
  expect(range).toHaveBeenCalledTimes(2)
  expect(range).toHaveBeenLastCalledWith({
    view: 'week',
    date: '2026-11-15',
    timeZone: 'America/New_York',
    active: { start: '2026-11-15', end: '2026-11-22' },
    visible: { start: '2026-11-15', end: '2026-11-22' },
    timed: {
      start: new Date('2026-11-15T05:00Z'),
      end: new Date('2026-11-22T05:00Z'),
    },
  })
  setDate('2026-11-17')
  await settle()
  expect(range).toHaveBeenCalledTimes(2)
  fireEvent.click(screen.getByRole('button', { name: 'Next week' }))
  await settle()
  expect(dateChange).toHaveBeenLastCalledWith('2026-11-24')
  expect(range).toHaveBeenCalledTimes(3)

  setView('day')
  setDate('2026-11-01')
  await settle()
  expect(range).toHaveBeenCalledTimes(4)
  expect(range).toHaveBeenLastCalledWith(
    expect.objectContaining({
      view: 'day',
      visible: { start: '2026-11-01', end: '2026-11-02' },
      timed: {
        start: new Date('2026-11-01T04:00Z'),
        end: new Date('2026-11-02T05:00Z'),
      },
    }),
  )
  fireEvent.click(screen.getByRole('button', { name: 'Next day' }))
  await settle()
  expect(dateChange).toHaveBeenLastCalledWith('2026-11-02')
  expect(range).toHaveBeenCalledTimes(5)

  setView('agenda')
  await settle()
  expect(range).toHaveBeenCalledTimes(6)
  expect(range).toHaveBeenLastCalledWith(
    expect.objectContaining({
      view: 'agenda',
      visible: { start: '2026-11-01', end: '2026-12-01' },
    }),
  )
  fireEvent.click(screen.getByRole('button', { name: 'Previous month' }))
  await settle()
  expect(dateChange).toHaveBeenLastCalledWith('2026-10-02')
  expect(range).toHaveBeenCalledTimes(7)
})

test('uses only enabled views and keeps the accepted view after a rejected request', async () => {
  const [accept, setAccept] = createSignal(false)
  const proposal = vi.fn((_: string) => accept())
  const range = vi.fn()
  render(() => (
    <EventCalendar
      enabledViews={['day', 'agenda']}
      defaultView="week"
      defaultDate="2026-11-12"
      events={[event]}
      now={now}
      onViewChange={proposal}
      onRangeChange={range}
    />
  ))
  await settle()
  expect(
    screen.getByRole('grid', { name: 'Thursday, November 12, 2026' }),
  ).toBeDefined()
  expectUnitWarnings([
    '[wfe] EventCalendar: View "week" is unavailable. Showing day.',
  ])
  const switcher = screen.getByRole('button', { name: /^Calendar view/ })
  switcher.focus()
  fireEvent.keyDown(switcher, { key: 'ArrowDown' })
  await settle()
  expect(
    screen.getAllByRole('option').map((option) => option.textContent),
  ).toEqual(['Day', 'Agenda'])
  fireEvent.click(screen.getByRole('option', { name: 'Agenda' }))
  await settle()
  expect(proposal).toHaveBeenLastCalledWith('agenda')
  expect(switcher.textContent).toContain('Day')
  expect(range).toHaveBeenCalledTimes(1)
  setAccept(true)
  switcher.focus()
  fireEvent.keyDown(switcher, { key: 'ArrowDown' })
  await settle()
  fireEvent.click(screen.getByRole('option', { name: 'Agenda' }))
  await settle()
  expect(switcher.textContent).toContain('Agenda')
  expect(range).toHaveBeenCalledTimes(2)
})

test('cleans up the owned clock and only starts it without a supplied now', async () => {
  const start = vi.spyOn(globalThis, 'setInterval')
  const stop = vi.spyOn(globalThis, 'clearInterval')
  const [seed, setSeed] = createSignal<Date | undefined>(now)
  const view = render(() => (
    <EventCalendar
      defaultView="day"
      defaultDate="2026-11-12"
      events={[]}
      now={seed()}
    />
  ))
  await settle()
  expect(start.mock.calls.some(([, delay]) => delay === 60_000)).toBe(false)
  setSeed(undefined)
  await settle()
  const index = start.mock.calls.findIndex(([, delay]) => delay === 60_000)
  expect(index).toBeGreaterThanOrEqual(0)
  const timer: unknown = start.mock.results[index]?.value
  view.unmount()
  expect(stop).toHaveBeenCalledWith(timer)
})

test('agenda moves focus with a record and recovers if it disappears', async () => {
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(156)
  const later = {
    ...event,
    id: 'later',
    label: 'Later',
    start: '2026-11-14',
    end: '2026-11-15',
  } as const
  const [events, setEvents] = createSignal<readonly EventCalendarEvent[]>([
    event,
    later,
  ])
  const { container } = render(() => (
    <EventCalendar
      defaultView="agenda"
      defaultDate="2026-11-12"
      now={now}
      events={events()}
    />
  ))
  const release = () => screen.getByRole('group', { name: /^Release,/ })
  release().focus()
  expect(
    screen.getByRole('listitem', { name: 'Thursday, November 12, 2026' }),
  ).toBeDefined()
  setEvents([
    { ...event, allDay: true, start: '2026-11-13', end: '2026-11-14' },
    later,
  ])
  await waitFor(() => expect(document.activeElement).toBe(release()))
  expect(
    screen.queryByRole('listitem', { name: 'Thursday, November 12, 2026' }),
  ).toBeNull()
  setEvents([later])
  await waitFor(() =>
    expect(document.activeElement).toBe(
      screen.getByRole('group', { name: /^Later,/ }),
    ),
  )
  setEvents([])
  await waitFor(() =>
    expect(document.activeElement).toBe(
      container.querySelector('[data-slot="event-calendar-viewport"]'),
    ),
  )
  expect(screen.getByText('No events')).toBeDefined()
})

test('shows focusable event text in the time grid without an activation action', async () => {
  const booking: EventCalendarEvent = {
    id: 'booking',
    label: 'Booking',
    allDay: false,
    start: new Date('2026-11-12T09:00Z'),
    end: new Date('2026-11-12T09:30Z'),
  }
  render(() => (
    <EventCalendar
      defaultView="day"
      defaultDate="2026-11-12"
      now={now}
      events={[booking]}
    />
  ))
  const record = screen.getByRole('group', { name: /^Booking,/ })
  expect(record.tagName).toBe('SPAN')
  expect(screen.queryByRole('button', { name: /^Booking,/ })).toBeNull()
  const slot = record.closest<HTMLElement>('[role="gridcell"]')!
  slot.focus()
  fireEvent.keyDown(slot, { key: 'Enter' })
  await settle()
  expect(document.activeElement).toBe(record)
})
