import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@solidjs/testing-library'
import { flush } from 'solid-js'
import { afterEach, expect, test, vi } from 'vitest'
import { EventCalendar } from '@wfe/components/event-calendar'

const { failFirst } = vi.hoisted(() => ({
  failFirst: vi
    .fn()
    .mockRejectedValueOnce(new Error('Deferred chunk unavailable')),
}))

vi.mock(
  '../../packages/components/src/event-calendar/editRuntime',
  async (original) => {
    await failFirst()
    return original()
  },
)

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

test('keeps activation available when the edit import fails and retries from the event', async () => {
  const activate = vi.fn()
  const change = vi.fn()
  const event = {
    id: 'release',
    label: 'Release',
    allDay: true,
    start: '2026-11-12',
    end: '2026-11-13',
  } as const
  render(() => (
    <EventCalendar
      date={event.start}
      events={[event]}
      onActivate={activate}
      onChange={change}
    />
  ))
  const grid = screen.getByRole('grid')
  const face = grid.querySelector('[data-event-id="release"]')!
  const handle = grid.querySelector('[data-kind="resize-start"]')!
  await waitFor(() => expect(failFirst).toHaveBeenCalledTimes(1))
  expect(handle.getAttribute('aria-disabled')).toBe('true')
  fireEvent.dblClick(face)
  expect(activate).toHaveBeenCalledExactlyOnceWith(event)
  expect(change).not.toHaveBeenCalled()
  fireEvent.keyDown(face, { key: ' ', code: 'Space' })
  await waitFor(() => {
    flush()
    expect(failFirst).toHaveBeenCalledTimes(2)
  })
  await vi.dynamicImportSettled()
  flush()
  expect(handle.getAttribute('aria-disabled')).toBeNull()
})
