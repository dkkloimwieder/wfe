import { cleanup, fireEvent, render, waitFor } from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
import { afterEach, expect, test, vi } from 'vitest'
import {
  DatePicker,
  DateRangePicker,
  DateTimePicker,
  TimePicker,
} from '@wfe/components'
import type { CalendarRange } from '@wfe/components/calendar'

afterEach(cleanup)

function formEvents() {
  const changes: Array<{ target: string; values: FormDataEntryValue[] }> = []
  const changeNames: string[] = []
  const inputs: string[] = []
  function onChange(event: Event & { currentTarget: HTMLFormElement }) {
    if (!(event.target instanceof HTMLInputElement)) return
    changeNames.push(event.target.name)
    changes.push({
      target: event.target.value,
      values: new FormData(event.currentTarget).getAll('value'),
    })
  }
  function onInput(event: Event) {
    if (event.target instanceof HTMLInputElement)
      inputs.push(event.target.value)
  }
  return { changes, changeNames, inputs, onChange, onInput }
}

function day(value: string) {
  const target = document.querySelector<HTMLButtonElement>(
    `button[data-date="${value}"]:not([data-outside])`,
  )
  if (!target) throw new Error(`Missing calendar day ${value}`)
  return target
}

async function click(element: HTMLElement) {
  fireEvent.click(element)
  flush()
  await Promise.resolve()
}

test.each([
  ['DatePicker', 'Open Date calendar', '2026-03-10', '2026-03-10'],
  [
    'DateTimePicker',
    'Open Date date and time picker',
    '2026-03-10T13:15:00.000Z',
    '2026-03-10 13:15',
  ],
  ['TimePicker', 'Open Date time picker', '13:30', '13:30'],
] as const)(
  '%s emits one native change and one text input on pick and clear',
  async (kind, openLabel, canonical, text) => {
    const [value, setValue] = createSignal<string | undefined>(
      kind === 'DatePicker'
        ? '2026-03-09'
        : kind === 'DateTimePicker'
          ? '2026-03-09T13:15:00.000Z'
          : '13:29',
    )
    const change = vi.fn((next: string | undefined) => setValue(next))
    const events = formEvents()
    const h = render(() => (
      <form onChange={events.onChange} onInput={events.onInput}>
        {kind === 'DatePicker' ? (
          <DatePicker
            label="Date"
            name="value"
            dateFormat="yyyy-MM-dd"
            value={value()}
            onValueChange={change}
          />
        ) : kind === 'DateTimePicker' ? (
          <DateTimePicker
            label="Date"
            name="value"
            timeZone="UTC"
            value={value()}
            onValueChange={change}
          />
        ) : (
          <TimePicker
            label="Date"
            name="value"
            value={value()}
            onValueChange={change}
          />
        )}
      </form>
    ))
    await click(h.getByRole('button', { name: openLabel }))
    if (kind === 'TimePicker') {
      const dial = await h.findByRole('slider', { name: 'Hour' })
      fireEvent.keyDown(dial, { key: 'Enter' })
      flush()
      fireEvent.keyDown(dial, { key: 'ArrowUp' })
      flush()
      expect(events.changes).toEqual([])
      await click(h.getByRole('button', { name: 'Apply time' }))
    } else {
      await h.findByRole('grid')
      await click(day('2026-03-10'))
      if (kind === 'DateTimePicker') {
        expect(events.changes).toEqual([])
        await click(h.getByRole('button', { name: 'Apply date and time' }))
      }
    }
    await waitFor(() =>
      expect(events.changes).toEqual([
        { target: canonical, values: [canonical] },
      ]),
    )
    expect(events.inputs).toEqual([text])
    expect(change.mock.calls).toEqual([[canonical]])

    await click(h.getByRole('button', { name: /^Clear Date/ }))
    await waitFor(() =>
      expect(events.changes).toEqual([
        { target: canonical, values: [canonical] },
        { target: '', values: [''] },
      ]),
    )
    expect(events.inputs).toEqual([text, ''])
    expect(change.mock.calls).toEqual([[canonical], [undefined]])
  },
)

test('DateRangePicker emits one native change per endpoint pick and clear', async () => {
  const [value, setValue] = createSignal<CalendarRange>()
  const events = formEvents()
  const h = render(() => (
    <form onChange={events.onChange} onInput={events.onInput}>
      <DateRangePicker
        label="Booking"
        name="value"
        initialMonth="2026-03-01"
        numberOfMonths={1}
        value={value()}
        onValueChange={setValue}
      />
    </form>
  ))
  await click(h.getByRole('button', { name: 'Booking' }))
  await h.findByRole('grid')
  await click(day('2026-03-09'))
  await click(day('2026-03-10'))
  await click(h.getByRole('button', { name: /^Clear Booking/ }))
  await waitFor(() =>
    expect(events.changes).toEqual([
      { target: '2026-03-09', values: ['2026-03-09', ''] },
      { target: '2026-03-10', values: ['2026-03-09', '2026-03-10'] },
      { target: '', values: [] },
    ]),
  )
  expect(events.inputs).toEqual([])
  expect(events.changeNames).toEqual(['value', 'value', 'value'])
})

test('an unnamed picker bubbles change from its textbox only for an accepted action', async () => {
  const [value, setValue] = createSignal<string | undefined>('2026-03-09')
  const [accept, setAccept] = createSignal(false)
  const events = formEvents()
  const h = render(() => (
    <form onChange={events.onChange} onInput={events.onInput}>
      <DatePicker
        label="Date"
        dateFormat="yyyy-MM-dd"
        value={value()}
        onValueChange={(next) => {
          if (accept()) setValue(next)
        }}
      />
    </form>
  ))
  await click(h.getByRole('button', { name: 'Open Date calendar' }))
  await h.findByRole('grid')
  await click(day('2026-03-10'))
  expect(events.changes).toEqual([])
  expect(events.inputs).toEqual([])
  setValue('2026-03-10')
  setAccept(true)
  flush()
  expect(events.changes).toEqual([])
  expect(events.inputs).toEqual([])
  await click(h.getByRole('button', { name: /^Clear Date/ }))
  await waitFor(() =>
    expect(events.changes).toEqual([{ target: '', values: [] }]),
  )
  expect(events.inputs).toEqual([''])
})
