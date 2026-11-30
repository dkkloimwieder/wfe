import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@solidjs/testing-library'
import { createSignal, flush, Show } from 'solid-js'
import { afterEach, expect, test, vi } from 'vitest'
import {
  AlertDialog,
  Dialog,
  DropdownMenu,
  Popover,
  Sheet,
} from '@wfe/components'

afterEach(cleanup)

test.each([
  ['Dialog', Dialog, 'dialog'],
  ['AlertDialog', AlertDialog, 'alertdialog'],
  ['Sheet', Sheet, 'dialog'],
  ['Popover', Popover, 'dialog'],
] as const)(
  '%s focuses the next row after the opener row is removed',
  async (_name, Family, role) => {
    const [first, setFirst] = createSignal(true)
    const h = render(() => (
      <main>
        <button type="button">Page action</button>
        <Family>
          <table>
            <tbody>
              <tr>
                <td>
                  <button type="button">Previous row action</button>
                </td>
              </tr>
              <Show when={first()}>
                <tr>
                  <td>
                    <Family.Trigger>Open row</Family.Trigger>
                  </td>
                </tr>
              </Show>
              <tr>
                <td>
                  <button type="button">Next row action</button>
                </td>
              </tr>
            </tbody>
          </table>
          <Family.Portal>
            <Family.Content>
              <Family.Title>Record</Family.Title>
              <Family.CloseButton
                aria-label="Remove row"
                onClick={() => setFirst(false)}
              >
                Remove row
              </Family.CloseButton>
            </Family.Content>
          </Family.Portal>
        </Family>
      </main>
    ))
    const trigger = h.getByRole('button', { name: 'Open row' })
    const next = h.getByRole('button', { name: 'Next row action' })
    trigger.focus()
    fireEvent.click(trigger)
    const close = await screen.findByRole('button', { name: 'Remove row' })
    if (role === 'alertdialog') close.focus()
    await waitFor(() => expect(document.activeElement).toBe(close))
    fireEvent.click(close)
    await waitFor(() => {
      expect(screen.queryByRole(role)).toBeNull()
      expect(document.activeElement).toBe(next)
    })
    expect(trigger.isConnected).toBe(false)
  },
)

test('Popover Escape returns to a clicked trigger before opening focus runs', async () => {
  const openingFocus = vi.fn()
  const h = render(() => (
    <>
      <button type="button">Previous action</button>
      <Popover>
        <Popover.Trigger>Open details</Popover.Trigger>
        <Popover.Portal>
          <Popover.Content onOpenAutoFocus={openingFocus}>
            <Popover.Title>Details</Popover.Title>
            <Popover.CloseButton>Close</Popover.CloseButton>
          </Popover.Content>
        </Popover.Portal>
      </Popover>
    </>
  ))
  const previous = h.getByRole('button', { name: 'Previous action' })
  const trigger = h.getByRole('button', { name: 'Open details' })
  previous.focus()
  fireEvent.pointerDown(trigger, { pointerType: 'mouse', button: 0 })
  fireEvent.click(trigger)
  flush()
  expect(screen.getByRole('dialog', { name: 'Details' })).toBeTruthy()
  expect(openingFocus).not.toHaveBeenCalled()
  expect(document.activeElement).toBe(previous)
  fireEvent.keyDown(previous, { key: 'Escape' })
  fireEvent.keyUp(previous, { key: 'Escape' })
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  await waitFor(() => expect(document.activeElement).toBe(trigger))
})

test('nonmodal Dialog uses its container region after all neighboring controls disappear', async () => {
  const [show, setShow] = createSignal(true)
  const h = render(() => (
    <main aria-label="Workspace">
      <Dialog modal={false}>
        <Show when={show()}>
          <Dialog.Trigger>Open record</Dialog.Trigger>
        </Show>
        <Dialog.Content>
          <Dialog.Title>Record</Dialog.Title>
          <Dialog.CloseButton
            aria-label="Remove record"
            onClick={() => setShow(false)}
          >
            Remove record
          </Dialog.CloseButton>
        </Dialog.Content>
      </Dialog>
    </main>
  ))
  const trigger = h.getByRole('button', { name: 'Open record' })
  const region = h.getByRole('main')
  trigger.focus()
  fireEvent.click(trigger)
  const close = await h.findByRole('button', { name: 'Remove record' })
  close.focus()
  fireEvent.click(close)
  await waitFor(() => expect(document.activeElement).toBe(region))
})

test('Menu Escape runs the caller focus callback before it tries the trigger', async () => {
  const called = vi.fn()
  let alternate: HTMLButtonElement | undefined
  const h = render(() => (
    <DropdownMenu modal={false}>
      <DropdownMenu.Trigger>Actions</DropdownMenu.Trigger>
      <DropdownMenu.Content
        onCloseAutoFocus={(event) => {
          called(event.currentTarget)
          alternate?.focus()
        }}
      >
        <DropdownMenu.Item>Inspect</DropdownMenu.Item>
      </DropdownMenu.Content>
      <button
        type="button"
        ref={(node) => {
          alternate = node
        }}
      >
        Alternate
      </button>
    </DropdownMenu>
  ))
  const trigger = h.getByRole('button', { name: 'Actions' })
  trigger.focus()
  fireEvent.pointerDown(trigger, { pointerType: 'mouse', button: 0 })
  const item = await h.findByRole('menuitem')
  await waitFor(() => expect(document.activeElement).toBe(item))
  const menu = h.getByRole('menu')
  const triggerFocus = vi.spyOn(trigger, 'focus')
  fireEvent.keyDown(item, { key: 'Escape' })
  fireEvent.keyUp(item, { key: 'Escape' })
  await waitFor(() => expect(document.activeElement).toBe(alternate))
  expect(called.mock.calls).toEqual([[menu]])
  expect(triggerFocus).not.toHaveBeenCalled()
})

test('a closing dialog does not focus its trigger when it opens another dialog', async () => {
  const [replacement, setReplacement] = createSignal(false)
  const h = render(() => (
    <>
      <Dialog>
        <Dialog.Trigger>Open first</Dialog.Trigger>
        <Dialog.Portal>
          <Dialog.Content>
            <Dialog.Title>First</Dialog.Title>
            <Dialog.CloseButton
              aria-label="Replace"
              onClick={() => setReplacement(true)}
            >
              Replace
            </Dialog.CloseButton>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog>
      <Dialog open={replacement()} onOpenChange={setReplacement}>
        <Dialog.Portal>
          <Dialog.Content>
            <Dialog.Title>Second</Dialog.Title>
            <button type="button">New action</button>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog>
    </>
  ))
  const trigger = h.getByRole('button', { name: 'Open first' })
  trigger.focus()
  fireEvent.click(trigger)
  const close = await screen.findByRole('button', { name: 'Replace' })
  await waitFor(() => expect(document.activeElement).toBe(close))
  const triggerFocus = vi.spyOn(trigger, 'focus')
  fireEvent.click(close)
  const action = await screen.findByRole('button', { name: 'New action' })
  await waitFor(() => expect(document.activeElement).toBe(action))
  expect(triggerFocus).not.toHaveBeenCalled()
})

test('Menu restores focus next to its removed opener', async () => {
  const [show, setShow] = createSignal(true)
  const h = render(() => (
    <DropdownMenu>
      <Show when={show()}>
        <DropdownMenu.Trigger>Row actions</DropdownMenu.Trigger>
      </Show>
      <button type="button">Neighbor action</button>
      <DropdownMenu.Portal>
        <DropdownMenu.Content>
          <DropdownMenu.Item onSelect={() => setShow(false)}>
            Remove row
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu>
  ))
  const trigger = h.getByRole('button', { name: 'Row actions' })
  const neighbor = h.getByRole('button', { name: 'Neighbor action' })
  trigger.focus()
  fireEvent.pointerDown(trigger, { pointerType: 'mouse', button: 0 })
  const item = await screen.findByRole('menuitem')
  await waitFor(() => expect(document.activeElement).toBe(item))
  fireEvent.pointerUp(item, { pointerType: 'mouse', button: 0 })
  await waitFor(() => {
    expect(screen.queryByRole('menu')).toBeNull()
    expect(document.activeElement).toBe(neighbor)
  })
})

test('closing a submenu with the keyboard keeps focus on its own trigger', async () => {
  const h = render(() => (
    <DropdownMenu modal={false}>
      <DropdownMenu.Trigger>Actions</DropdownMenu.Trigger>
      <DropdownMenu.Portal mount={document.body}>
        <DropdownMenu.Content>
          <DropdownMenu.Item>Inspect</DropdownMenu.Item>
          <DropdownMenu.Sub>
            <DropdownMenu.SubTrigger>More actions</DropdownMenu.SubTrigger>
            <DropdownMenu.Portal mount={document.body}>
              <DropdownMenu.SubContent>
                <DropdownMenu.Item>Nested action</DropdownMenu.Item>
              </DropdownMenu.SubContent>
            </DropdownMenu.Portal>
          </DropdownMenu.Sub>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu>
  ))
  fireEvent.pointerDown(h.getByRole('button'), {
    pointerType: 'mouse',
    button: 0,
  })
  await waitFor(() =>
    expect(document.activeElement).toBe(
      screen.getByRole('menuitem', { name: 'Inspect' }),
    ),
  )
  const sub = await screen.findByRole('menuitem', { name: 'More actions' })
  sub.focus()
  fireEvent.keyDown(sub, { key: 'ArrowRight' })
  fireEvent.keyUp(sub, { key: 'ArrowRight' })
  const item = await screen.findByRole('menuitem', { name: 'Nested action' })
  await waitFor(() => expect(document.activeElement).toBe(item))
  fireEvent.keyDown(item, { key: 'ArrowLeft' })
  fireEvent.keyUp(item, { key: 'ArrowLeft' })
  await waitFor(() => {
    expect(screen.queryByRole('menuitem', { name: 'Nested action' })).toBeNull()
    expect(document.activeElement).toBe(sub)
  })
})

test('Escape on an expanded submenu trigger dismisses only its child', async () => {
  let keepOpen = true
  const onEscape = vi.fn((event: KeyboardEvent) => {
    if (keepOpen) event.preventDefault()
  })
  const h = render(() => (
    <DropdownMenu>
      <DropdownMenu.Trigger>Actions</DropdownMenu.Trigger>
      <DropdownMenu.Portal mount={document.body}>
        <DropdownMenu.Content>
          <DropdownMenu.Sub>
            <DropdownMenu.SubTrigger>More actions</DropdownMenu.SubTrigger>
            <DropdownMenu.Portal mount={document.body}>
              <DropdownMenu.SubContent onEscapeKeyDown={onEscape}>
                <DropdownMenu.Item>Nested action</DropdownMenu.Item>
              </DropdownMenu.SubContent>
            </DropdownMenu.Portal>
          </DropdownMenu.Sub>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu>
  ))
  const trigger = h.getByRole('button', { name: /^Actions$/ })
  fireEvent.pointerDown(trigger, { pointerType: 'mouse', button: 0 })
  const sub = await screen.findByRole('menuitem', { name: 'More actions' })
  sub.focus()
  fireEvent.keyDown(sub, { key: 'ArrowRight' })
  fireEvent.keyUp(sub, { key: 'ArrowRight' })
  flush()
  expect(sub.getAttribute('aria-expanded')).toBe('true')
  expect(document.activeElement).toBe(sub)

  fireEvent.keyDown(sub, { key: 'Escape' })
  fireEvent.keyUp(sub, { key: 'Escape' })
  flush()
  expect(onEscape).toHaveBeenCalledTimes(1)
  expect(sub.getAttribute('aria-expanded')).toBe('true')

  keepOpen = false
  fireEvent.keyDown(sub, { key: 'Escape' })
  fireEvent.keyUp(sub, { key: 'Escape' })
  flush()
  expect(onEscape).toHaveBeenCalledTimes(2)
  expect(trigger.getAttribute('aria-expanded')).toBe('true')
  expect(sub.getAttribute('aria-expanded')).toBe('false')
  expect(document.activeElement).toBe(sub)
})

test('the root opening task preserves keyboard focus entering a submenu', async () => {
  vi.useFakeTimers()
  try {
    const h = render(() => (
      <DropdownMenu>
        <DropdownMenu.Trigger>Actions</DropdownMenu.Trigger>
        <DropdownMenu.Portal mount={document.body}>
          <DropdownMenu.Content>
            <DropdownMenu.Item>Inspect</DropdownMenu.Item>
            <DropdownMenu.Sub>
              <DropdownMenu.SubTrigger>Change priority</DropdownMenu.SubTrigger>
              <DropdownMenu.Portal mount={document.body}>
                <DropdownMenu.SubContent>
                  <DropdownMenu.Item>Urgent</DropdownMenu.Item>
                </DropdownMenu.SubContent>
              </DropdownMenu.Portal>
            </DropdownMenu.Sub>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu>
    ))
    fireEvent.pointerDown(h.getByRole('button'), {
      pointerType: 'mouse',
      button: 0,
    })
    flush()
    const submenu = screen.getByRole('menuitem', { name: 'Change priority' })
    submenu.focus()
    fireEvent.keyDown(submenu, { key: 'ArrowRight' })
    fireEvent.keyUp(submenu, { key: 'ArrowRight' })
    flush()
    expect(submenu.getAttribute('aria-expanded')).toBe('true')
    await vi.advanceTimersByTimeAsync(50)
    expect(submenu.getAttribute('aria-expanded')).toBe('true')
    expect(document.activeElement).toBe(
      screen.getByRole('menuitem', { name: 'Urgent' }),
    )
  } finally {
    vi.useRealTimers()
  }
})
