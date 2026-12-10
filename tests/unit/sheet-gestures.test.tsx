import { readFileSync } from 'node:fs'
import { afterEach, expect, test, vi } from 'vitest'
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
import { Dialog, Sheet, Slider } from '@wfe/components'
import type { SheetContentProps } from '@wfe/components/sheet'

afterEach(cleanup)

async function setup(
  options: {
    side?: SheetContentProps['side']
    dir?: 'rtl' | 'ltr'
    swipe?: boolean
    points?: readonly number[]
    defaultSnap?: number
    controlledSnap?: number
    rejectClose?: boolean
    rejectSnap?: boolean
  } = {},
) {
  const [open, setOpen] = createSignal(true)
  const [snap, setSnap] = createSignal(options.controlledSnap)
  const onOpenChange = vi.fn((value: boolean) => {
    if (!options.rejectClose) setOpen(value)
  })
  const onSnapChange = vi.fn((value: number) => {
    if (!options.rejectSnap) setSnap(value)
  })
  const h = render(() => (
    <div dir={options.dir}>
      <Sheet open={open()} onOpenChange={onOpenChange}>
        <Sheet.Trigger>Show sheet</Sheet.Trigger>
        <Sheet.Content
          side={options.side ?? 'bottom'}
          swipeToDismiss={options.swipe ?? true}
          snapPoints={options.points}
          snap={options.controlledSnap === undefined ? undefined : snap()}
          defaultSnap={options.defaultSnap}
          onSnapChange={onSnapChange}
        >
          <Sheet.Title>Gesture sheet</Sheet.Title>
          <div data-testid="surface">Details</div>
          <input aria-label="Title" />
          <Slider aria-label="Level" value={2} onValueChange={vi.fn()} />
          <Dialog>
            <Dialog.Trigger>Show nested dialog</Dialog.Trigger>
            <Dialog.Portal>
              <Dialog.Content>
                <Dialog.Title>Nested dialog</Dialog.Title>
                <p>Nested surface</p>
              </Dialog.Content>
            </Dialog.Portal>
          </Dialog>
        </Sheet.Content>
      </Sheet>
    </div>
  ))
  const sheet = h.getByRole('dialog', { name: 'Gesture sheet' })
  const handle = h.queryByRole('button', { name: /^(Dismiss|Resize) sheet$/ })
  if (handle)
    await waitFor(() =>
      expect(sheet.hasAttribute('data-sheet-at-scroll-edge')).toBe(true),
    )
  const surface = h.getByTestId('surface')
  const captured = new Set<number>()
  const capture = vi.fn((id: number) => captured.add(id))
  const release = vi.fn((id: number) => captured.delete(id))
  for (const element of [sheet, handle]) {
    if (!element) continue
    Object.defineProperties(element, {
      setPointerCapture: { value: capture },
      releasePointerCapture: { value: release },
      hasPointerCapture: { value: (id: number) => captured.has(id) },
    })
  }
  vi.spyOn(sheet, 'getBoundingClientRect').mockImplementation(() => {
    const size = sheet.style.getPropertyValue('--_ui-sheet-snap-size')
    const value = Number.parseFloat(size)
    const height = size.endsWith('dvh')
      ? (value * window.innerHeight) / 100
      : value
    return new DOMRect(0, 0, 400, height || 400)
  })
  return {
    ...h,
    sheet,
    handle,
    surface,
    onOpenChange,
    onSnapChange,
    capture,
    release,
    setOpen,
    setSnap,
  }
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

test('gestures are off by default', async () => {
  const h = await setup({ swipe: false })
  expect(h.handle).toBeNull()
  pointer(h.surface, 'down', 40, 40, 0)
  pointer(h.surface, 'move', 40, 260, 80)
  pointer(h.surface, 'up', 40, 260, 90)
  expect(h.onOpenChange).not.toHaveBeenCalled()
  expect(h.capture).not.toHaveBeenCalled()
})

test('reactive swipe opt-in leaves a single snap height and the dialog in place', async () => {
  const [swipe, setSwipe] = createSignal(false)
  const h = render(() => (
    <Sheet defaultOpen>
      <Sheet.Content side="bottom" snapPoints={[0.4]} swipeToDismiss={swipe()}>
        <Sheet.Title>Optional gestures</Sheet.Title>
      </Sheet.Content>
    </Sheet>
  ))
  const sheet = h.getByRole('dialog', { name: 'Optional gestures' })
  expect(sheet.getAttribute('data-sheet-snap')).toBe('0.4')
  expect(sheet.hasAttribute('data-sheet-at-scroll-edge')).toBe(false)
  setSwipe(true)
  flush()
  expect(h.getByRole('button', { name: 'Dismiss sheet' })).toBeTruthy()
  await waitFor(() =>
    expect(sheet.hasAttribute('data-sheet-at-scroll-edge')).toBe(true),
  )
  setSwipe(false)
  flush()
  expect(h.queryByRole('button', { name: 'Dismiss sheet' })).toBeNull()
  expect(h.getByRole('dialog', { name: 'Optional gestures' })).toBe(sheet)
  expect(sheet.hasAttribute('data-sheet-at-scroll-edge')).toBe(false)
  expect(sheet.getAttribute('data-sheet-snap')).toBe('0.4')
})

test.each(['touch', 'pen', 'mouse'])(
  'slow %s movement follows the handle and uses the distance threshold',
  async (type) => {
    const h = await setup()
    const handle = h.handle!
    pointer(handle, 'down', 40, 40, 0, type)
    pointer(handle, 'move', 40, 80, 200, type)
    expect(h.sheet.style.getPropertyValue('--_ui-sheet-drag-y')).toBe('40px')
    pointer(handle, 'up', 40, 80, 400, type)
    expect(h.onOpenChange).not.toHaveBeenCalled()
    expect(h.sheet.style.getPropertyValue('--_ui-sheet-drag-y')).toBe('')
    pointer(handle, 'down', 40, 40, 500, type)
    pointer(handle, 'move', 40, 180, 900, type)
    pointer(handle, 'up', 40, 180, 1100, type)
    expect(h.onOpenChange).toHaveBeenCalledExactlyOnceWith(false)
    expect(h.release).toHaveBeenCalledTimes(2)
  },
)

test('the handle keeps tracking when the first mouse move leaves the panel', async () => {
  const h = await setup()
  pointer(h.handle!, 'down', 100, 500, 0, 'mouse')
  pointer(document.body, 'move', 100, 690, 220, 'mouse')
  expect(h.capture).toHaveBeenCalledExactlyOnceWith(7)
  pointer(document.body, 'up', 100, 690, 320, 'mouse')
  expect(h.onOpenChange).toHaveBeenCalledExactlyOnceWith(false)
  expect(h.release).toHaveBeenCalledExactlyOnceWith(7)
})

test('a short fast touch requests dismissal and rejection returns the sheet to its accepted position', async () => {
  const h = await setup({ rejectClose: true })
  pointer(h.surface, 'down', 0, 40, 0)
  pointer(h.surface, 'move', 0, 72, 25)
  expect(h.capture).toHaveBeenCalledExactlyOnceWith(7)
  pointer(h.sheet, 'up', 0, 73, 35)
  expect(h.onOpenChange).toHaveBeenCalledExactlyOnceWith(false)
  expect(h.sheet.isConnected).toBe(true)
  expect(h.sheet.style.getPropertyValue('--_ui-sheet-drag-y')).toBe('')
  expect(h.sheet.hasAttribute('data-sheet-dragging')).toBe(false)
})

test('snap requests use accepted height, can be rejected and can be controlled from outside', async () => {
  const h = await setup({
    points: [0.4, 1],
    controlledSnap: 0.4,
    rejectSnap: true,
  })
  const handle = h.handle!
  const height = () => h.sheet.style.getPropertyValue('--_ui-sheet-snap-size')
  expect(height()).toBe('40dvh')
  pointer(handle, 'down', 0, 400, 0)
  pointer(handle, 'move', 0, 100, 400)
  pointer(handle, 'up', 0, 100, 600)
  expect(h.onSnapChange).toHaveBeenLastCalledWith(1)
  expect(height()).toBe('40dvh')
  fireEvent.keyDown(handle, { key: 'ArrowUp' })
  fireEvent.click(handle)
  expect(h.onSnapChange.mock.calls).toEqual([[1], [1], [1]])
  h.setSnap(1)
  flush()
  expect(height()).toBe('100dvh')
  fireEvent.keyDown(handle, { key: 'ArrowDown' })
  expect(h.onSnapChange).toHaveBeenLastCalledWith(0.4)
  expect(height()).toBe('100dvh')
})

test('an uncontrolled snap keeps its accepted value and can dismiss below the lowest point', async () => {
  const h = await setup({ points: [0.4, 240, 1], defaultSnap: 240 })
  const handle = h.handle!
  const height = () => h.sheet.style.getPropertyValue('--_ui-sheet-snap-size')
  expect(height()).toBe('240px')
  fireEvent.click(handle)
  flush()
  expect(height()).toBe('40dvh')
  fireEvent.keyDown(handle, { key: 'ArrowDown' })
  flush()
  expect(height()).toBe('240px')
  pointer(handle, 'down', 20, 600, 0, 'pen')
  pointer(handle, 'move', 20, 775, 500, 'pen')
  pointer(handle, 'up', 20, 775, 850, 'pen')
  expect(h.onOpenChange).toHaveBeenCalledExactlyOnceWith(false)
})

test('touch scroll ownership is set at pointerdown and interactive children keep their gestures', async () => {
  const h = await setup()
  const attempt = (target: Element, dy: number, type = 'touch') => {
    pointer(target, 'down', 0, 200, 0, type)
    pointer(target, 'move', 0, 200 + dy, 100, type)
    pointer(target, 'up', 0, 200 + dy, 120, type)
  }
  h.sheet.scrollTop = 25
  fireEvent.scroll(h.sheet)
  expect(h.sheet.hasAttribute('data-sheet-at-scroll-edge')).toBe(false)
  pointer(h.surface, 'down', 0, 200, 0)
  h.sheet.scrollTop = 0
  fireEvent.scroll(h.sheet)
  pointer(h.surface, 'move', 0, 400, 100)
  pointer(h.surface, 'up', 0, 400, 120)
  expect(h.sheet.hasAttribute('data-sheet-at-scroll-edge')).toBe(true)
  attempt(h.surface, -160)
  attempt(h.surface, 160, 'mouse')
  attempt(h.getByRole('textbox'), 160)
  attempt(h.getByRole('slider'), 160)
  const scroller = document.createElement('div')
  scroller.style.overflowX = 'auto'
  Object.defineProperties(scroller, {
    clientWidth: { value: 100 },
    scrollWidth: { value: 200 },
  })
  h.sheet.append(scroller)
  attempt(scroller, 160)
  const table = document.createElement('table')
  table.className = 'ui-table'
  h.sheet.append(table)
  attempt(table, 160)

  const selection = document.getSelection()!
  const range = document.createRange()
  range.selectNodeContents(h.surface)
  selection.addRange(range)
  attempt(h.surface, 160)
  selection.removeAllRanges()
  expect(h.capture).not.toHaveBeenCalled()
  expect(h.onOpenChange).not.toHaveBeenCalled()
  attempt(h.surface, 160)
  expect(h.onOpenChange).toHaveBeenCalledExactlyOnceWith(false)
})

test.each([
  ['left', -1],
  ['right', 1],
] as const)(
  'a %s sheet follows its physical edge in RTL',
  async (side, sign) => {
    const h = await setup({ side, dir: 'rtl', rejectClose: true })
    pointer(h.surface, 'down', 200, 100, 0)
    pointer(h.surface, 'move', 200 - sign * 140, 100, 200)
    pointer(h.surface, 'up', 200 - sign * 140, 100, 220)
    expect(h.onOpenChange).not.toHaveBeenCalled()
    pointer(h.surface, 'down', 200, 100, 500)
    pointer(h.surface, 'move', 200 + sign * 140, 100, 750)
    expect(h.sheet.style.getPropertyValue('--_ui-sheet-drag-x')).toBe(
      `${sign * 140}px`,
    )
    pointer(h.sheet, 'up', 200 + sign * 140, 100, 800)
    expect(h.onOpenChange).toHaveBeenCalledExactlyOnceWith(false)
  },
)

test('the icon handle stays operable while content is scrolled', async () => {
  const h = await setup({ rejectClose: true })
  const handle = h.handle!
  const icon = handle.querySelector('svg')!
  expect(handle.textContent).toBe('')
  expect(handle.classList.contains('ui-dnd-handle')).toBe(true)
  h.sheet.scrollTop = 220
  fireEvent.scroll(h.sheet)
  pointer(icon, 'down', 40, 40, 0, 'mouse')
  pointer(icon, 'move', 40, 200, 200, 'mouse')
  expect(handle.hasAttribute('data-dragging')).toBe(true)
  pointer(icon, 'up', 40, 200, 400, 'mouse')
  expect(handle.hasAttribute('data-dragging')).toBe(false)
  expect(h.onOpenChange).toHaveBeenCalledExactlyOnceWith(false)
})

test('cancellation, external close and disposal release capture and detached listeners', async () => {
  const h = await setup()
  const handle = h.handle!
  const drag = () => {
    pointer(handle, 'down', 20, 40, 0)
    pointer(handle, 'move', 20, 100, 40)
  }
  drag()
  pointer(handle, 'cancel', 20, 100, 41)
  expect(h.release).toHaveBeenCalledTimes(1)
  drag()
  h.setOpen(false)
  flush()
  expect(h.release).toHaveBeenCalledTimes(2)
  pointer(handle, 'up', 20, 300, 60)
  expect(h.onOpenChange).not.toHaveBeenCalled()
  h.unmount()

  const next = await setup()
  pointer(next.handle!, 'down', 20, 40, 0)
  pointer(next.handle!, 'move', 20, 100, 40)
  next.unmount()
  expect(next.release).toHaveBeenCalledExactlyOnceWith(7)
  pointer(next.handle!, 'up', 20, 300, 60)
  expect(next.onOpenChange).not.toHaveBeenCalled()
})

test('a nested dialog owns its own pointers and Escape', async () => {
  const h = await setup()
  fireEvent.click(h.getByRole('button', { name: 'Show nested dialog' }))
  const nested = await screen.findByRole('dialog', { name: 'Nested dialog' })
  pointer(nested, 'down', 0, 40, 0)
  pointer(nested, 'move', 0, 280, 130)
  pointer(nested, 'up', 0, 280, 150)
  expect(h.capture).not.toHaveBeenCalled()
  expect(h.onOpenChange).not.toHaveBeenCalled()
  fireEvent.keyDown(nested, { key: 'Escape' })
  flush()
  expect(h.sheet.isConnected).toBe(true)
})

test('reduced motion disables release animation and leaves pointer tracking active', async () => {
  const css = readFileSync(
    'packages/components/src/styles/components.css',
    'utf8',
  )
  expect(css).toMatch(
    /@media \(prefers-reduced-motion: reduce\) \{\s*:where\(\[data-ui\]\) \.ui-sheet\[data-sheet-gesture\] \{\s*transition: none/,
  )
  const h = await setup({ rejectClose: true })
  pointer(h.handle!, 'down', 20, 100, 0)
  pointer(h.handle!, 'move', 20, 160, 80)
  expect(h.sheet.style.getPropertyValue('--_ui-sheet-drag-y')).toBe('60px')
  pointer(h.handle!, 'up', 20, 160, 90)
  expect(h.sheet.style.getPropertyValue('--_ui-sheet-drag-y')).toBe('')
})

test('Escape releases a drag even if the open state rejects the request', async () => {
  const h = await setup({ rejectClose: true })
  pointer(h.handle!, 'down', 20, 100, 0)
  pointer(h.handle!, 'move', 20, 160, 80)
  fireEvent.keyDown(h.handle!, { key: 'Escape' })
  flush()
  expect(h.onOpenChange).toHaveBeenCalledExactlyOnceWith(false)
  expect(h.release).toHaveBeenCalledExactlyOnceWith(7)
  expect(h.sheet.hasAttribute('data-sheet-dragging')).toBe(false)
})
