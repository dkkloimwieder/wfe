import { afterEach, expect, test, vi, describe } from 'vitest'
import { cleanup, fireEvent, render, waitFor } from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
import {
  Calendar,
  DateRangePicker,
  type CalendarRange,
} from '@wfe/components/calendar'
import {
  dateValue,
  isDateWithinBounds,
  parseDate,
} from '../../packages/components/src/utils/date'
import { DateTimePicker, TimePicker } from '@wfe/components'
import {
  TimeClock,
  type ClockValue,
} from '../../packages/components/src/components/TimeClock'

describe('range calendar', () => {
  afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
  })
  function day(h: ReturnType<typeof render>, value: string) {
    const target = h.container.ownerDocument.querySelector<HTMLButtonElement>(
      `button[data-date="${value}"]:not([data-outside])`,
    )
    if (!target) throw new Error(`Missing calendar day ${value}`)
    return target
  }

  test('single-date calendars retain their grid and selection behavior', async () => {
    const [value, setValue] = createSignal('2026-01-10')
    const h = render(() => (
      <Calendar
        value={value()}
        onValueChange={setValue}
        isDateDisabled={(date) => date === '2026-01-11'}
      />
    ))
    flush()
    const grid = h.getByRole('grid'),
      target = day(h, '2026-01-12')
    day(h, '2026-01-10').focus()
    fireEvent.keyDown(day(h, '2026-01-10'), { key: 'ArrowRight' })
    flush()
    await waitFor(() => expect(document.activeElement).toBe(target))
    fireEvent.click(target)
    flush()
    expect(value()).toBe('2026-01-12')
    expect(h.getByRole('grid')).toBe(grid)
    expect(day(h, '2026-01-12')).toBe(target)
    expect(target.parentElement?.getAttribute('aria-selected')).toBe('true')
  })

  test('range pickers close only after an accepted complete selection and submit endpoints', async () => {
    const [value, setValue] = createSignal<CalendarRange>()
    const h = render(() => (
      <form>
        <DateRangePicker
          label="Booking"
          name="booking"
          initialMonth="2026-01-01"
          numberOfMonths={1}
          value={value()}
          onValueChange={setValue}
        />
      </form>
    ))
    flush()
    const trigger = h.getByRole('button', { name: /^Booking/ })
    fireEvent.click(trigger)
    flush()
    await waitFor(() => expect(h.getByRole('grid')).toBeTruthy())
    day(h, '2026-01-05').focus()
    fireEvent.click(day(h, '2026-01-05'))
    flush()
    expect(value()).toEqual({ start: '2026-01-05' })
    expect(h.queryByRole('grid')).not.toBeNull()
    day(h, '2026-01-10').focus()
    fireEvent.click(day(h, '2026-01-10'))
    flush()
    await waitFor(() => expect(h.queryByRole('grid')).toBeNull())
    expect(value()).toEqual({ start: '2026-01-05', end: '2026-01-10' })
    expect(
      new FormData(h.container.querySelector('form')!).getAll('booking'),
    ).toEqual(['2026-01-05', '2026-01-10'])
    expect(document.activeElement).toBe(trigger)
  })
})

test('date-only open and inclusive bounds preserve leap days and early Gregorian years', () => {
  for (const value of [
    '0001-01-01',
    '0099-12-31',
    '2024-02-29',
    '9999-12-31',
  ]) {
    expect(dateValue(parseDate(value)!)).toBe(value)
    expect(isDateWithinBounds(value)).toBe(true)
    expect(isDateWithinBounds(value, value)).toBe(true)
    expect(isDateWithinBounds(value, undefined, value)).toBe(true)
    expect(isDateWithinBounds(value, value, value)).toBe(true)
  }
  expect(isDateWithinBounds('2024-02-28', '2024-02-29')).toBe(false)
  expect(isDateWithinBounds('2024-03-01', undefined, '2024-02-29')).toBe(false)
  expect(isDateWithinBounds('2024-02-29', '2024-03-01', '2024-02-28')).toBe(
    false,
  )
  for (const value of ['0000-01-01', '10000-01-01', '2023-02-29', 'invalid'])
    expect(parseDate(value)).toBeUndefined()
})

test('popup date selection stages changes until Apply and Cancel discards them', async () => {
  const changed = vi.fn()
  const h = render(() => (
    <DateTimePicker
      label="Appointment"
      value="2026-03-09T13:15:27.123Z"
      timeZone="UTC"
      onValueChange={changed}
    />
  ))
  const trigger = h.getByRole('button', {
    name: 'Open Appointment date and time picker',
  })
  fireEvent.click(trigger)
  flush()
  const day = await h.findByRole('button', { name: 'Tuesday, March 10, 2026' })
  day.focus()
  fireEvent.click(day)
  flush()
  expect(changed).not.toHaveBeenCalled()
  expect(
    h.getByRole<HTMLInputElement>('textbox', { name: 'Appointment' }).value,
  ).toBe('2026-03-09 13:15')
  fireEvent.click(h.getByRole('button', { name: 'Cancel' }))
  flush()
  expect(changed).not.toHaveBeenCalled()
  fireEvent.click(trigger)
  flush()
  fireEvent.click(
    await h.findByRole('button', { name: 'Tuesday, March 10, 2026' }),
  )
  flush()
  const apply = h.getByRole('button', { name: 'Apply date and time' })
  apply.focus()
  fireEvent.click(apply)
  flush()
  expect(changed).toHaveBeenCalledExactlyOnceWith('2026-03-10T13:15:27.123Z')
  expect(document.activeElement).toBe(trigger)
  expect(
    h.getByRole<HTMLInputElement>('textbox', { name: 'Appointment' }).value,
  ).toBe('2026-03-09 13:15')
})

test('clock keyboard changes exact units, wraps hours and keeps seconds and period', () => {
  const [value, setValue] = createSignal<ClockValue>({
    hour: 23,
    minute: 58,
    second: 17,
  })
  const h = render(() => (
    <TimeClock
      value={value()}
      onValueChange={setValue}
      timeFormat="hh:mm:ss a"
    />
  ))
  const slider = h.getByRole('slider', { name: 'Hour' })
  expect(h.getByRole<HTMLInputElement>('textbox', { name: 'Hour' }).value).toBe(
    '11',
  )
  expect(h.getByRole('button', { name: 'PM', pressed: true })).toBeTruthy()
  slider.focus()
  fireEvent.keyDown(slider, { key: 'End' })
  flush()
  expect(value()).toEqual({ hour: 12, minute: 58, second: 17 })
  fireEvent.keyDown(slider, { key: 'ArrowUp' })
  flush()
  expect(value().hour).toBe(13)
  fireEvent.keyDown(slider, { key: 'Enter' })
  flush()
  expect(h.getByRole('slider', { name: 'Minute' })).toBe(slider)
  expect(
    h.getByRole<HTMLInputElement>('textbox', { name: 'Minute' }).value,
  ).toBe('58')
  fireEvent.keyDown(slider, { key: 'ArrowUp' })
  flush()
  expect(value().minute).toBe(59)
  fireEvent.keyDown(slider, { key: 'ArrowUp' })
  flush()
  expect(value().minute).toBe(0)
  fireEvent.input(h.getByRole('textbox', { name: 'Minute' }), {
    target: { value: '37' },
  })
  flush()
  expect(value().minute).toBe(37)
  fireEvent.click(h.getByRole('button', { name: 'AM' }))
  flush()
  expect(value()).toEqual({ hour: 1, minute: 37, second: 17 })
  expect(document.activeElement).toBe(slider)
})

test('the default clock stages exact minute changes until Apply', async () => {
  const [value, setValue] = createSignal<string | undefined>('09:15:42')
  const changed = vi.fn((next: string | undefined) => setValue(next))
  const h = render(() => (
    <TimePicker label="Start" value={value()} onValueChange={changed} />
  ))
  fireEvent.click(h.getByRole('button', { name: 'Open Start time picker' }))
  flush()
  fireEvent.focus(await h.findByRole('textbox', { name: 'Minute' }))
  flush()
  fireEvent.input(h.getByRole('textbox', { name: 'Minute' }), {
    target: { value: '37' },
  })
  flush()
  expect(changed).not.toHaveBeenCalled()
  fireEvent.click(h.getByRole('button', { name: 'Apply time' }))
  flush()
  expect(value()).toBe('09:37:42')
})
