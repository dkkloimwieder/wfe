import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
import { afterEach, expect, test, vi } from 'vitest'
import { HoverCard } from '@wfe/components/hover-card'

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

test('Tab reaches a preview with text and no actions', async () => {
  render(() => (
    <HoverCard href="#profile" label="Person preview" content="Researcher">
      Person
    </HoverCard>
  ))
  const link = trigger()
  link.focus()
  flush()
  const card = await screen.findByRole('dialog', { name: 'Person preview' })
  expect(document.activeElement).toBe(link)
  fireEvent.keyDown(link, { key: 'Tab', code: 'Tab' })
  expect(document.activeElement).toBe(card)
})

test('accepts and rejects controlled requests for open and close', async () => {
  const request = vi.fn()
  let allowOpen = false
  let allowClose = false
  render(() => {
    const [open, setOpen] = createSignal(false)
    return (
      <HoverCard
        href="#profile"
        label="Person preview"
        open={open()}
        openDelay={0}
        onOpenChange={(next) => {
          request(next)
          if (!(next ? allowOpen : allowClose)) return false
          setOpen(next)
          return true
        }}
        content={<button>Contact</button>}
      >
        Person
      </HoverCard>
    )
  })
  fireEvent.pointerEnter(trigger(), { pointerType: 'mouse' })
  flush()
  expect(preview()).toBeNull()
  fireEvent.pointerLeave(trigger(), { pointerType: 'mouse' })
  allowOpen = true
  fireEvent.pointerEnter(trigger(), { pointerType: 'mouse' })
  flush()
  expect(
    await screen.findByRole('dialog', { name: 'Person preview' }),
  ).toBeDefined()
  const inside = screen.getByRole('button', { name: 'Contact' })
  inside.focus()
  fireEvent.keyDown(inside, { key: 'Escape', code: 'Escape' })
  fireEvent.keyUp(inside, { key: 'Escape', code: 'Escape' })
  flush()
  expect(preview()).not.toBeNull()
  expect(document.activeElement).toBe(inside)
  allowClose = true
  fireEvent.keyDown(inside, { key: 'Escape', code: 'Escape' })
  fireEvent.keyUp(inside, { key: 'Escape', code: 'Escape' })
  flush()
  await waitFor(() => {
    expect(preview()).toBeNull()
    expect(document.activeElement).toBe(trigger())
  })
  expect(request.mock.calls).toEqual([[true], [true], [false], [false]])
})

test('ignores touch and cancels delayed opening on disposal', async () => {
  vi.useFakeTimers()
  const request = vi.fn()
  const view = render(() => (
    <HoverCard
      href="#profile"
      label="Person preview"
      openDelay={25}
      onOpenChange={request}
      content="Preview"
    >
      Person
    </HoverCard>
  ))
  const link = trigger()
  fireEvent.pointerEnter(link, { pointerType: 'touch' })
  fireEvent.pointerDown(link, { pointerType: 'touch' })
  link.focus()
  await vi.advanceTimersByTimeAsync(30)
  expect(preview()).toBeNull()
  expect(request).not.toHaveBeenCalled()
  link.blur()
  fireEvent.pointerEnter(link, { pointerType: 'mouse' })
  await vi.advanceTimersByTimeAsync(10)
  expect(request).not.toHaveBeenCalled()
  view.unmount()
  await vi.advanceTimersByTimeAsync(25)
  expect(request).not.toHaveBeenCalled()
})

test('removes the document hover listener and preview on disposal', async () => {
  const add = vi.spyOn(document, 'addEventListener')
  const remove = vi.spyOn(document, 'removeEventListener')
  const view = render(() => (
    <HoverCard
      href="#profile"
      label="Person preview"
      openDelay={0}
      content={<button>Contact</button>}
    >
      Person
    </HoverCard>
  ))
  fireEvent.pointerEnter(trigger(), { pointerType: 'mouse' })
  flush()
  await screen.findByRole('dialog', { name: 'Person preview' })
  const listener = add.mock.calls.find(
    ([name, , capture]) => name === 'pointermove' && capture === true,
  )
  expect(listener).toBeDefined()
  view.unmount()
  expect(remove.mock.calls).toContainEqual(listener)
  expect(preview()).toBeNull()
})
