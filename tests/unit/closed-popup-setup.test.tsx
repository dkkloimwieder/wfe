import { writeFileSync } from 'node:fs'
import { cleanup, fireEvent, render, waitFor } from '@solidjs/testing-library'
import { createSignal, flush, For } from 'solid-js'
import { afterEach, expect, test, vi } from 'vitest'
import { DropdownMenu, Tooltip } from '@wfe/components'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

function Rows(props: { rows: number[] }) {
  return (
    <table>
      <tbody>
        <For each={props.rows}>
          {(row) => (
            <tr>
              <td>{row}</td>
              <td>
                <DropdownMenu>
                  <DropdownMenu.Trigger data-measure-menu="">
                    Actions
                  </DropdownMenu.Trigger>
                  <DropdownMenu.Portal>
                    <DropdownMenu.Content>
                      <DropdownMenu.Item>Inspect</DropdownMenu.Item>
                    </DropdownMenu.Content>
                  </DropdownMenu.Portal>
                </DropdownMenu>
                <Tooltip>
                  <Tooltip.Trigger data-measure-tooltip="">
                    Help
                  </Tooltip.Trigger>
                  <Tooltip.Portal>
                    <Tooltip.Content>Record help</Tooltip.Content>
                  </Tooltip.Portal>
                </Tooltip>
              </td>
            </tr>
          )}
        </For>
      </tbody>
    </table>
  )
}

function profileListeners() {
  const counts = { menu: 0, tooltip: 0, global: 0 }
  const record = (target: EventTarget, difference: number) => {
    if (target === window || target === document) counts.global += difference
    if (target instanceof HTMLElement) {
      if (target.hasAttribute('data-measure-menu')) counts.menu += difference
      if (target.hasAttribute('data-measure-tooltip'))
        counts.tooltip += difference
    }
  }
  const addEventListener = Reflect.get<EventTarget, 'addEventListener'>(
    EventTarget.prototype,
    'addEventListener',
  )
  const removeEventListener = Reflect.get<EventTarget, 'removeEventListener'>(
    EventTarget.prototype,
    'removeEventListener',
  )
  const add = vi
    .spyOn(EventTarget.prototype, 'addEventListener')
    .mockImplementation(function (this: EventTarget, ...args) {
      record(this, 1)
      addEventListener.apply(this, args)
    })
  const remove = vi
    .spyOn(EventTarget.prototype, 'removeEventListener')
    .mockImplementation(function (this: EventTarget, ...args) {
      record(this, -1)
      removeEventListener.apply(this, args)
    })
  return {
    counts,
    stop() {
      add.mockRestore()
      remove.mockRestore()
    },
  }
}

test('500 closed row menus and tooltips retain only their trigger listeners', () => {
  const output = process.env.WFE_MEASURE_CLOSED_POPUPS
  const repetitions = output ? 5 : 1
  render(() => <Rows rows={[1, 2, 3]} />).unmount()
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  const rows = Array.from({ length: 500 }, (_, index) => index + 1)
  const profile = Array.from({ length: repetitions }, () => {
    const listeners = profileListeners()
    const start = performance.now()
    const view = render(() => <Rows rows={rows} />)
    flush()
    const ms = performance.now() - start
    const mounted = { ...listeners.counts }
    const timers = vi.getTimerCount()
    listeners.stop()
    expect(view.container.querySelectorAll('tbody tr')).toHaveLength(500)
    expect(
      view.container.querySelector('[role="menu"], [role="tooltip"]'),
    ).toBeNull()
    view.unmount()
    vi.runOnlyPendingTimers()
    return { ms, timers, ...mounted }
  })
  if (output) writeFileSync(output, JSON.stringify(profile, null, 2) + '\n')
  expect(profile.every((sample) => sample.menu > 0 && sample.tooltip > 0)).toBe(
    true,
  )
  expect(profile.map(({ timers, global }) => ({ timers, global }))).toEqual(
    Array.from({ length: repetitions }, () => ({ timers: 0, global: 0 })),
  )
}, 30_000)

test('the closed Menu waits for its items before observing DOM order', () => {
  const observer = vi.fn()
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor() {
        observer()
      }
      observe() {}
      disconnect() {}
    },
  )
  render(() => <Rows rows={[1, 2, 3]} />)
  expect(observer).not.toHaveBeenCalled()
})

test('the first keyboard open places focus on the first Menu item', async () => {
  const h = render(() => (
    <DropdownMenu>
      <DropdownMenu.Trigger>Actions</DropdownMenu.Trigger>
      <DropdownMenu.Content>
        <DropdownMenu.Item>Inspect</DropdownMenu.Item>
        <DropdownMenu.Item>Export</DropdownMenu.Item>
      </DropdownMenu.Content>
    </DropdownMenu>
  ))
  const trigger = h.getByRole('button')
  trigger.scrollIntoView = vi.fn()
  trigger.focus()
  fireEvent.keyDown(trigger, { key: 'ArrowDown' })
  const first = await h.findByRole('menuitem', { name: 'Inspect' })
  await waitFor(() => expect(document.activeElement).toBe(first))
})

test('Tooltip defaultOpen retains its content ID and connects the trigger', () => {
  const h = render(() => (
    <Tooltip id="row-help" defaultOpen>
      <Tooltip.Trigger>Help</Tooltip.Trigger>
      <Tooltip.Content>Record help</Tooltip.Content>
    </Tooltip>
  ))
  const content = h.getByRole('tooltip')
  expect(content.id).toBe('row-help-content')
  expect(h.getByRole('button').getAttribute('aria-describedby')).toBe(
    content.id,
  )
})

test('controlled Tooltip can reject opening and later accept it with the same trigger', async () => {
  const [open, setOpen] = createSignal(false)
  const requested = vi.fn()
  const h = render(() => (
    <Tooltip open={open()} onOpenChange={requested} triggerOnFocusOnly>
      <Tooltip.Trigger>Help</Tooltip.Trigger>
      <Tooltip.Content>Record help</Tooltip.Content>
    </Tooltip>
  ))
  const trigger = h.getByRole('button')
  trigger.focus()
  flush()
  expect(requested.mock.calls).toEqual([[true]])
  expect(h.queryByRole('tooltip')).toBeNull()
  setOpen(true)
  flush()
  const content = await h.findByRole('tooltip')
  expect(trigger.getAttribute('aria-describedby')).toBe(content.id)
  expect(h.getByRole('button')).toBe(trigger)
  setOpen(false)
  flush()
  await waitFor(() => expect(h.queryByRole('tooltip')).toBeNull())
})

test('clicking an aria-disabled Tooltip trigger keeps its explanation open', () => {
  const clicked = vi.fn()
  const h = render(() => (
    <Tooltip triggerOnFocusOnly>
      <Tooltip.Trigger aria-disabled="true" onClick={clicked}>
        Export
      </Tooltip.Trigger>
      <Tooltip.Content>Export requires permission</Tooltip.Content>
    </Tooltip>
  ))
  const trigger = h.getByRole('button')

  fireEvent.pointerDown(trigger)
  trigger.focus()
  flush()
  expect(h.getByRole('tooltip').textContent).toBe('Export requires permission')

  fireEvent.pointerUp(trigger)
  fireEvent.click(trigger)
  flush()
  expect(clicked).toHaveBeenCalledOnce()
  expect(h.getByRole('tooltip').textContent).toBe('Export requires permission')
})

test('clicking an enabled Tooltip trigger still dismisses its explanation', () => {
  const h = render(() => (
    <Tooltip triggerOnFocusOnly>
      <Tooltip.Trigger>Export</Tooltip.Trigger>
      <Tooltip.Content>Export records</Tooltip.Content>
    </Tooltip>
  ))
  const trigger = h.getByRole('button')
  trigger.focus()
  flush()
  expect(h.getByRole('tooltip')).toBeTruthy()
  fireEvent.click(trigger)
  flush()
  expect(h.queryByRole('tooltip')).toBeNull()
})

test('an open Tooltip treats a pointer press inside an aria-disabled trigger as internal', async () => {
  const h = render(() => (
    <>
      <Tooltip triggerOnFocusOnly>
        <Tooltip.Trigger aria-disabled="true">
          <span>Export</span>
        </Tooltip.Trigger>
        <Tooltip.Content>Export requires permission</Tooltip.Content>
      </Tooltip>
      <button>Outside</button>
    </>
  ))
  h.getByRole('button', { name: 'Export' }).focus()
  await h.findByRole('tooltip')
  // The outside interaction listener starts on the next task.
  await new Promise((resolve) => setTimeout(resolve, 0))

  fireEvent.pointerDown(h.getByText('Export'))
  flush()
  expect(h.getByRole('tooltip').textContent).toBe('Export requires permission')

  fireEvent.pointerDown(h.getByRole('button', { name: 'Outside' }))
  flush()
  expect(h.queryByRole('tooltip')).toBeNull()
})
