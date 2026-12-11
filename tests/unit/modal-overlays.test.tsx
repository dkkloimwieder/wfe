import { afterEach, expect, test, vi, beforeEach, describe } from 'vitest'
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@solidjs/testing-library'
import { flush, createSignal, Show } from 'solid-js'
import {
  AlertDialog,
  Dialog,
  Sheet,
  Popover,
  DropdownMenu,
} from '@wfe/components'
import { type JSX } from '@solidjs/web'
import { HoverCard } from '@wfe/components/hover-card'

describe('dialog scope', () => {
  async function openAlert() {
    const changes = vi.fn()
    const cancel = vi.fn()
    const action = vi.fn()
    const pointerOutside = vi.fn()
    const view = render(() => (
      <AlertDialog onOpenChange={changes}>
        <AlertDialog.Trigger>Review changes</AlertDialog.Trigger>
        <AlertDialog.Portal>
          <AlertDialog.Overlay data-testid="alert-overlay" />
          <AlertDialog.Content onPointerDownOutside={pointerOutside}>
            <AlertDialog.Title>Apply changes?</AlertDialog.Title>
            <AlertDialog.Description>
              Review the current changes.
            </AlertDialog.Description>
            <AlertDialog.Cancel onClick={cancel}>Cancel</AlertDialog.Cancel>
            <AlertDialog.Action onClick={action}>Apply</AlertDialog.Action>
          </AlertDialog.Content>
        </AlertDialog.Portal>
      </AlertDialog>
    ))
    const trigger = view.getByRole('button', { name: 'Review changes' })
    trigger.focus()
    fireEvent.click(trigger)
    flush()
    const content = await screen.findByRole('alertdialog')
    await waitFor(() =>
      expect(document.activeElement).toBe(
        screen.getByRole('button', { name: 'Cancel' }),
      ),
    )
    return { action, cancel, changes, content, pointerOutside, trigger }
  }

  test('AlertDialog Escape activates the Cancel button and restores trigger focus', async () => {
    const { cancel, action, changes, trigger } = await openAlert()
    fireEvent.keyDown(screen.getByRole('button', { name: 'Cancel' }), {
      key: 'Escape',
      code: 'Escape',
    })
    flush()
    await waitFor(() => {
      expect(screen.queryByRole('alertdialog')).toBeNull()
      expect(document.activeElement).toBe(trigger)
    })
    expect(cancel).toHaveBeenCalledOnce()
    expect(action).not.toHaveBeenCalled()
    expect(changes.mock.calls).toEqual([[true], [false]])
  })

  test('Dialog exposes its modal name and Escape returns focus to its opener', async () => {
    const h = render(() => (
      <Dialog>
        <Dialog.Trigger>Open record</Dialog.Trigger>
        <Dialog.Portal>
          <Dialog.Content>
            <Dialog.Title>Record</Dialog.Title>
            <Dialog.CloseButton aria-label="Close record" />
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog>
    ))
    const opener = h.getByRole('button', { name: 'Open record' })
    opener.focus()
    fireEvent.click(opener)
    const dialog = await screen.findByRole('dialog', { name: 'Record' })
    expect(dialog.getAttribute('aria-modal')).toBe('true')
    const close = screen.getByRole('button', { name: 'Close record' })
    await waitFor(() => expect(document.activeElement).toBe(close))
    fireEvent.keyDown(close, { key: 'Escape' })
    fireEvent.keyUp(close, { key: 'Escape' })
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull()
      expect(document.activeElement).toBe(opener)
    })
  })
})

describe('sheet gestures', () => {
  async function setup() {
    const requested = vi.fn()
    const h = render(() => (
      <Sheet open onOpenChange={requested}>
        <Sheet.Trigger>Show sheet</Sheet.Trigger>
        <Sheet.Content side="bottom" swipeToDismiss>
          <Sheet.Title>Gesture sheet</Sheet.Title>
          <p>Details</p>
        </Sheet.Content>
      </Sheet>
    ))
    const sheet = h.getByRole('dialog', { name: 'Gesture sheet' })
    const handle = h.getByRole('button', { name: 'Dismiss sheet' })
    await waitFor(() =>
      expect(sheet.hasAttribute('data-sheet-at-scroll-edge')).toBe(true),
    )
    const captured = new Set<number>()
    for (const element of [sheet, handle]) {
      Object.defineProperties(element, {
        setPointerCapture: { value: (id: number) => captured.add(id) },
        releasePointerCapture: { value: (id: number) => captured.delete(id) },
        hasPointerCapture: { value: (id: number) => captured.has(id) },
      })
    }
    sheet.getBoundingClientRect = () => new DOMRect(0, 0, 400, 400)
    return { sheet, surface: h.getByText('Details'), requested }
  }

  function pointer(
    element: Element,
    phase: 'down' | 'move' | 'up' | 'cancel',
    x: number,
    y: number,
    time: number,
    type = 'touch',
  ) {
    const event = new PointerEvent('pointer' + phase, {
      bubbles: true,
      cancelable: true,
      isPrimary: true,
      pointerId: 7,
      pointerType: type,
      clientX: x,
      clientY: y,
      button: phase === 'move' ? -1 : 0,
    })
    Object.defineProperty(event, 'timeStamp', { value: time })
    element.dispatchEvent(event)
    flush()
  }

  test('a short fast touch requests dismissal and rejection returns the sheet to its accepted position', async () => {
    const h = await setup()
    pointer(h.surface, 'down', 0, 40, 0)
    pointer(h.surface, 'move', 0, 72, 25)
    pointer(h.sheet, 'up', 0, 73, 35)
    expect(h.requested).toHaveBeenCalledExactlyOnceWith(false)
    expect(h.sheet.isConnected).toBe(true)
  })
})

describe('popup reopen', () => {
  beforeEach(() => {
    vi.stubGlobal('matchMedia', () => ({
      matches: true,
      addEventListener() {},
      removeEventListener() {},
    }))
  })

  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
    vi.useRealTimers()
  })

  async function frame() {
    await Promise.resolve()
    vi.advanceTimersToNextFrame()
    flush()
  }

  const layers = [
    ['Sheet', Sheet],
    ['Dialog', Dialog],
  ] as const

  async function openLayer(
    Layer: (typeof layers)[number][1],
    children: () => JSX.Element,
  ) {
    render(() => (
      <Layer>
        <Layer.Trigger>Open ticket</Layer.Trigger>
        <Layer.Portal>
          <Layer.Content>
            <Layer.Title>Ticket detail</Layer.Title>
            <Layer.CloseButton aria-label="Close ticket detail" />
            {children()}
          </Layer.Content>
        </Layer.Portal>
      </Layer>
    ))
    fireEvent.click(screen.getByRole('button', { name: 'Open ticket' }))
    flush()
    await frame()
    await frame()
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: 'Close ticket detail' }),
    )
  }

  test('a modal waits for focus to leave a closing retained descendant', async () => {
    vi.useFakeTimers()
    const [open, setOpen] = createSignal(false)
    await openLayer(Dialog, () => (
      <Popover forceMount open={open()} onOpenChange={setOpen}>
        <Popover.Trigger>Tools</Popover.Trigger>
        <Popover.Portal>
          <Popover.Content aria-label="Tools">
            <button type="button">Copy record</button>
          </Popover.Content>
        </Popover.Portal>
      </Popover>
    ))
    const trigger = screen.getByRole('button', { name: 'Tools' })
    fireEvent.click(trigger)
    flush()
    await frame()
    await frame()
    const action = screen.getByRole('button', { name: 'Copy record' })
    action.focus()
    setOpen(false)
    flush()
    expect(document.activeElement).toBe(action)
    expect(action.closest('[aria-hidden="true"]')).toBeNull()
    trigger.focus()
    flush()
    expect(screen.queryByRole('button', { name: 'Copy record' })).toBeNull()
  })
})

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

describe('anchor dismissal', () => {
  async function frames() {
    await new Promise<void>((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
    )
  }

  test('Popover closes when the mounted anchor is removed', async () => {
    const [mounted, setMounted] = createSignal(true)
    const requested = vi.fn()
    render(() => (
      <Popover defaultOpen onOpenChange={requested}>
        <Show when={mounted()}>
          <Popover.Anchor>Anchor</Popover.Anchor>
        </Show>
        <Popover.Content>
          <Popover.Title>Anchored</Popover.Title>
        </Popover.Content>
      </Popover>
    ))
    await screen.findByRole('dialog', { name: 'Anchored' })
    await frames()
    setMounted(false)
    flush()
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Anchored' })).toBeNull(),
    )
    expect(requested.mock.calls).toEqual([[false]])
  })
})

describe('hover card', () => {
  afterEach(() => {
    cleanup()
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  const trigger = () =>
    screen.getByRole<HTMLAnchorElement>('link', { name: 'Person' })
  const preview = () => screen.queryByRole('dialog', { name: 'Person preview' })

  test('opens on focus without moving it and closes when focus leaves', async () => {
    const view = render(() => (
      <section data-ui="">
        <p>
          Assigned to{' '}
          <HoverCard
            href="#profile"
            label="Person preview"
            content={<button>Contact</button>}
          >
            Person
          </HoverCard>
        </p>
        <button>Outside</button>
      </section>
    ))
    expect(trigger().href).toMatch(/#profile$/)
    trigger().focus()
    flush()
    const card = await screen.findByRole('dialog', { name: 'Person preview' })
    expect(document.activeElement).toBe(trigger())
    expect(trigger().getAttribute('aria-controls')).toBe(card.id)
    expect(card.hasAttribute('aria-modal')).toBe(false)
    screen.getByRole('button', { name: 'Contact' }).focus()
    flush()
    expect(preview()).toBe(card)
    const outside = view.getByRole('button', { name: 'Outside' })
    outside.focus()
    flush()
    await waitFor(() => expect(preview()).toBeNull())
    expect(document.activeElement).toBe(outside)
  })
})
