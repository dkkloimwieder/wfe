import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@solidjs/testing-library'
import { createSignal, flush, Show } from 'solid-js'
import { afterEach, expect, test, vi } from 'vitest'
import { ContextMenu, Popover } from '@wfe/components'

afterEach(cleanup)

async function frames() {
  await new Promise<void>((resolve) =>
    requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
  )
}

test('Popover requests close once when its anchor is hidden and respects rejection', async () => {
  const [hidden, hide] = createSignal(false)
  const [open, setOpen] = createSignal(true)
  let accept = false
  const requested = vi.fn((next: boolean) => {
    if (accept) setOpen(next)
  })
  render(() => (
    <Popover open={open()} onOpenChange={requested}>
      <div hidden={hidden()}>
        <Popover.Trigger>Open record</Popover.Trigger>
      </div>
      <Popover.Portal mount={document.body}>
        <Popover.Content>
          <Popover.Title>Details</Popover.Title>
        </Popover.Content>
      </Popover.Portal>
    </Popover>
  ))
  await screen.findByRole('dialog', { name: 'Details' })
  await frames()
  hide(true)
  flush()
  await waitFor(() => expect(requested.mock.calls).toEqual([[false]]))
  await frames()
  expect(requested.mock.calls).toEqual([[false]])
  expect(screen.getByRole('dialog', { name: 'Details' })).toBeTruthy()
  hide(false)
  flush()
  await frames()
  accept = true
  hide(true)
  flush()
  await waitFor(() =>
    expect(screen.queryByRole('dialog', { name: 'Details' })).toBeNull(),
  )
  expect(requested.mock.calls).toEqual([[false], [false]])
})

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

test('a clipped or scrolled-away anchor keeps a Popover open', async () => {
  const requested = vi.fn()
  const h = render(() => (
    <div data-testid="scroll" style={{ overflow: 'hidden', height: '20px' }}>
      <Popover defaultOpen onOpenChange={requested}>
        <Popover.Trigger style={{ position: 'relative', top: '-1000px' }}>
          Clipped
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Content>
            <Popover.Title>Clipped position</Popover.Title>
          </Popover.Content>
        </Popover.Portal>
      </Popover>
    </div>
  ))
  await screen.findByRole('dialog', { name: 'Clipped position' })
  fireEvent.scroll(h.getByTestId('scroll'))
  fireEvent(window, new Event('resize'))
  await frames()
  expect(screen.getByRole('dialog', { name: 'Clipped position' })).toBeTruthy()
  expect(requested).not.toHaveBeenCalled()
})

test('a virtual Popover anchor outlives the element that supplied its position', async () => {
  const [hidden, hide] = createSignal(false)
  const requested = vi.fn()
  const h = render(() => (
    <Popover
      getAnchorRect={() => ({ x: 20, y: 30, width: 0, height: 0 })}
      onOpenChange={requested}
    >
      <Popover.Trigger hidden={hidden()}>Virtual origin</Popover.Trigger>
      <Popover.Content>
        <Popover.Title>Virtual details</Popover.Title>
      </Popover.Content>
    </Popover>
  ))
  fireEvent.click(h.getByRole('button', { name: 'Virtual origin' }))
  await screen.findByRole('dialog', { name: 'Virtual details' })
  hide(true)
  flush()
  fireEvent(window, new Event('resize'))
  await frames()
  expect(screen.getByRole('dialog', { name: 'Virtual details' })).toBeTruthy()
  expect(requested.mock.calls).toEqual([[true]])
})

test('a point anchored ContextMenu stays open when the trigger stops rendering', async () => {
  const [hidden, hide] = createSignal(false)
  const requested = vi.fn()
  const h = render(() => (
    <ContextMenu modal={false} onOpenChange={requested}>
      <ContextMenu.Trigger hidden={hidden()} aria-label="Point origin">
        Record
      </ContextMenu.Trigger>
      <ContextMenu.Portal mount={document.body}>
        <ContextMenu.Content>
          <ContextMenu.Item>Point action</ContextMenu.Item>
        </ContextMenu.Content>
      </ContextMenu.Portal>
    </ContextMenu>
  ))
  fireEvent.contextMenu(h.getByRole('group', { name: 'Point origin' }), {
    clientX: 40,
    clientY: 50,
  })
  await screen.findByRole('menu')
  hide(true)
  flush()
  fireEvent(window, new Event('resize'))
  await frames()
  expect(screen.getByRole('menu')).toBeTruthy()
  expect(requested.mock.calls).toEqual([[true]])
})
