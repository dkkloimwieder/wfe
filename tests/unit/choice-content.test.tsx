import { afterEach, expect, test, vi } from 'vitest'
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@solidjs/testing-library'
import { createSignal, flush, onCleanup, Show } from 'solid-js'
import {
  Combobox,
  Dialog,
  Select,
  type SelectContentProps,
} from '@wfe/components'
import { choiceContentHandlers } from '../../packages/components/src/components/choiceContent'
import { Popper } from '../../packages/components/src/vendor/kobalte/core/src/popper'
import type { JSX } from '@solidjs/web'

type FocusOutsideEvent = Parameters<
  NonNullable<SelectContentProps['onFocusOutside']>
>[0]
type PointerDownOutsideEvent = Parameters<
  NonNullable<SelectContentProps['onPointerDownOutside']>
>[0]

afterEach(cleanup)

test('popup positions on open and applies observer updates once on the next frame', async () => {
  vi.useFakeTimers({
    toFake: ['requestAnimationFrame', 'cancelAnimationFrame'],
  })
  let deliver: (() => void) | undefined
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(callback: ResizeObserverCallback) {
        deliver = () => callback([], this)
      }
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  )
  const anchor = document.createElement('button')
  document.body.append(anchor)
  using bounds = vi.spyOn(anchor, 'getBoundingClientRect')
  try {
    const h = render(() => (
      <Popper
        anchorRef={() => anchor}
        contentRef={() => undefined}
        observeAnchorLayout={false}
      >
        <Popper.Positioner>Options</Popper.Positioner>
      </Popper>
    ))
    expect(bounds).toHaveBeenCalled()
    const popup = h.getByText('Options')
    await waitFor(() => expect(popup.style.transform).not.toBe(''))
    bounds.mockClear()
    deliver!()
    deliver!()
    expect(bounds).not.toHaveBeenCalled()
    expect(vi.getTimerCount()).toBe(1)

    vi.advanceTimersToNextFrame()
    expect(bounds).toHaveBeenCalled()

    deliver!()
    h.unmount()
    expect(vi.getTimerCount()).toBe(0)
  } finally {
    cleanup()
    anchor.remove()
    vi.useRealTimers()
    vi.unstubAllGlobals()
  }
})

test('choice content preserves caller-first cancellation and reads replacement callbacks', () => {
  const order: string[] = []
  const scope = {
    outside: () => order.push('outside'),
    tab: (event: KeyboardEvent) => order.push(`tab:${event.defaultPrevented}`),
    closeAutoFocus: (event: Event, handler?: (event: Event) => void) => {
      handler?.(event)
      order.push(`close:${event.defaultPrevented}`)
    },
  }
  const props = {
    onPointerDownOutside: (event: PointerDownOutsideEvent) => {
      order.push('pointer')
      event.preventDefault()
    },
    onFocusOutside: (_event: FocusOutsideEvent) => {
      order.push('focus')
    },
    onCloseAutoFocus: (event: Event) => {
      order.push('caller-close')
      event.preventDefault()
    },
  }
  const handlers = choiceContentHandlers<HTMLElement>(props, scope)
  handlers.onPointerDownOutside(
    new CustomEvent('pointer-outside', {
      cancelable: true,
    }),
  )
  expect(order).toEqual(['pointer'])
  props.onPointerDownOutside = () => {
    order.push('replacement')
  }
  handlers.onPointerDownOutside(
    new CustomEvent('pointer-outside', {
      cancelable: true,
    }),
  )
  handlers.onFocusOutside(
    new CustomEvent('focus-outside', { cancelable: true }),
  )
  handlers.onCloseAutoFocus(new Event('close', { cancelable: true }))
  expect(order).toEqual([
    'pointer',
    'replacement',
    'outside',
    'focus',
    'outside',
    'caller-close',
    'close:true',
  ])
})

for (const family of ['select', 'combobox'] as const) {
  const Choice = family === 'select' ? Select : Combobox
  function Fixture(props: {
    modal?: boolean
    forceMount?: boolean
    open?: boolean
    showContent?: boolean
    onValueChange?: (value: string | null) => void
    onKeyDown?: (event: KeyboardEvent) => void
    onCloseAutoFocus?: (event: Event) => void
  }) {
    return (
      <Choice<string>
        open={props.open}
        options={['Alpha', 'Beta']}
        modal={props.modal}
        forceMount={props.forceMount}
        onValueChange={props.onValueChange}
        itemComponent={(item) => (
          <Choice.Item item={item.item}>{item.item.rawValue}</Choice.Item>
        )}
      >
        {family === 'select' ? (
          <Select.Trigger aria-label="Choose" onKeyDown={props.onKeyDown} />
        ) : (
          <Combobox.Control>
            <Combobox.Input aria-label="Choose" onKeyDown={props.onKeyDown} />
          </Combobox.Control>
        )}
        <Choice.Portal>
          <Show when={props.showContent !== false}>
            <Choice.Content
              onCloseAutoFocus={props.onCloseAutoFocus}
              footer={<button type="button">Choice action</button>}
            >
              <Choice.Listbox />
            </Choice.Content>
          </Show>
        </Choice.Portal>
      </Choice>
    )
  }

  function openChoice(trigger: HTMLElement) {
    trigger.focus()
    fireEvent.keyDown(trigger, { key: 'ArrowDown' })
    fireEvent.keyUp(trigger, { key: 'ArrowDown' })
    flush()
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
  }

  if (family === 'combobox') {
    test.each([false, true])(
      'Combobox returns focus after selecting a focused option only without a newer Dialog (Dialog=%s)',
      async (openDialog) => {
        const [dialog, setDialog] = createSignal(false)
        const changed = vi.fn(() => setDialog(openDialog))
        const requested = vi.fn<(open: boolean) => void>()
        const regained = vi.fn()
        const h = render(() => (
          <>
            <Combobox<string>
              open
              closeOnSelection={!openDialog}
              options={['Alpha', 'Beta']}
              onOpenChange={requested}
              onValueChange={changed}
              itemComponent={(item) => (
                <Combobox.Item item={item.item} tabindex={-1}>
                  {item.item.rawValue}
                </Combobox.Item>
              )}
            >
              <Combobox.Control>
                <Combobox.Input aria-label="Choose" />
              </Combobox.Control>
              <Combobox.Portal>
                <Combobox.Content
                  onFocusOutside={(event) => event.preventDefault()}
                >
                  <Combobox.Listbox />
                </Combobox.Content>
              </Combobox.Portal>
            </Combobox>
            <Dialog open={dialog()}>
              <Dialog.Portal>
                <Dialog.Content>
                  <Dialog.Title>Confirm choice</Dialog.Title>
                  <button type="button">Confirm</button>
                </Dialog.Content>
              </Dialog.Portal>
            </Dialog>
          </>
        ))
        const input = h.getByLabelText('Choose')
        const option = h.getByRole('option', { name: 'Beta' })
        option.focus()
        flush()
        expect(document.activeElement).toBe(option)
        input.addEventListener('focus', regained)
        fireEvent.pointerUp(option, { pointerType: 'mouse', button: 0 })
        flush()
        await Promise.resolve()
        expect(changed).toHaveBeenCalledExactlyOnceWith('Beta')
        expect(input.getAttribute('aria-expanded')).toBe('true')
        if (openDialog) {
          expect(requested).not.toHaveBeenCalled()
          await waitFor(() => {
            expect(document.activeElement).toBe(
              screen.getByRole('button', { name: 'Confirm' }),
            )
          })
          expect(regained).not.toHaveBeenCalled()
        } else {
          expect(requested.mock.calls.map(([open]) => open)).toEqual([false])
          expect(document.activeElement).toBe(input)
        }
      },
    )
  }

  test(`${family} does not return focus when only its open content is removed`, async () => {
    const [show, setShow] = createSignal(true)
    const closed = vi.fn()
    const regained = vi.fn()
    const h = render(() => (
      <Fixture open showContent={show()} onCloseAutoFocus={closed} />
    ))
    const trigger = h.getByLabelText('Choose')
    const footer = h.getByRole('button', { name: 'Choice action' })
    footer.focus()
    expect(document.activeElement).toBe(footer)
    trigger.addEventListener('focus', regained)
    setShow(false)
    flush()
    await Promise.resolve()
    expect(footer.isConnected).toBe(false)
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    expect(closed).not.toHaveBeenCalled()
    expect(regained).not.toHaveBeenCalled()
  })

  if (family === 'select') {
    test.each(['Select', 'Dialog'])(
      'Select skips focus return when its close callback opens %s',
      async (popup) => {
        const [open, setOpen] = createSignal(true)
        const [dialog, setDialog] = createSignal(false)
        const regained = vi.fn()
        const closed = vi.fn(() => {
          if (popup === 'Dialog') setDialog(true)
          else setOpen(true)
        })
        const h = render(() => (
          <>
            <Fixture open={open()} onCloseAutoFocus={closed} />
            <Dialog open={dialog()}>
              <Dialog.Portal>
                <Dialog.Content>
                  <Dialog.Title>Confirm close</Dialog.Title>
                  <button type="button">Confirm</button>
                </Dialog.Content>
              </Dialog.Portal>
            </Dialog>
          </>
        ))
        const trigger = h.getByLabelText('Choose')
        const footer = h.getByRole('button', { name: 'Choice action' })
        footer.focus()
        expect(document.activeElement).toBe(footer)
        trigger.addEventListener('focus', regained)
        setOpen(false)
        flush()
        await Promise.resolve()
        await Promise.resolve()
        expect(closed).toHaveBeenCalledTimes(1)
        if (popup === 'Dialog') {
          await waitFor(() => {
            expect(document.activeElement).toBe(
              screen.getByRole('button', { name: 'Confirm' }),
            )
          })
        } else {
          expect(trigger.getAttribute('aria-expanded')).toBe('true')
        }
        expect(regained).not.toHaveBeenCalled()
      },
    )

    test('nonmodal Select dispatches an uncanceled close event when a newer Dialog is open', async () => {
      const [open, setOpen] = createSignal(true)
      const [dialog, setDialog] = createSignal(false)
      const regained = vi.fn()
      const eventState = vi.fn()
      const closed = (event: Event) => {
        eventState(event.cancelable, event.defaultPrevented)
        event.preventDefault()
      }
      const h = render(() => (
        <>
          <Fixture open={open()} onCloseAutoFocus={closed} />
          <Dialog modal={false} open={dialog()}>
            <Dialog.Portal>
              <Dialog.Content>
                <Dialog.Title>Newer popup</Dialog.Title>
              </Dialog.Content>
            </Dialog.Portal>
          </Dialog>
        </>
      ))
      const trigger = h.getByLabelText('Choose')
      trigger.addEventListener('focus', regained)
      setDialog(true)
      flush()
      expect(screen.getByRole('dialog', { name: 'Newer popup' })).toBeDefined()
      setOpen(false)
      flush()
      await Promise.resolve()
      expect(eventState).toHaveBeenCalledExactlyOnceWith(true, false)
      expect(regained).not.toHaveBeenCalled()
    })
  }

  for (const { modal, forceMount } of [
    { modal: false, forceMount: false },
    { modal: false, forceMount: true },
    { modal: true, forceMount: false },
    { modal: true, forceMount: true },
  ]) {
    test(`${family} returns the next key after Escape (modal=${modal}, retained=${forceMount})`, async () => {
      const keys = vi.fn<(event: KeyboardEvent) => void>()
      const h = render(() => (
        <Fixture modal={modal} forceMount={forceMount} onKeyDown={keys} />
      ))
      const trigger = h.getByLabelText('Choose')
      openChoice(trigger)
      const footer = h.getByRole('button', { name: 'Choice action' })
      footer.focus()
      expect(document.activeElement).toBe(footer)
      fireEvent.keyDown(footer, { key: 'Escape', code: 'Escape' })
      fireEvent.keyUp(footer, { key: 'Escape', code: 'Escape' })
      flush()
      expect(trigger.getAttribute('aria-expanded')).toBe('false')
      await Promise.resolve()
      expect(document.activeElement).toBe(trigger)
      fireEvent.keyDown(document.activeElement!, { key: 'Tab' })
      expect(keys.mock.calls.map(([event]) => event.key)).toEqual([
        'ArrowDown',
        'Tab',
      ])
      if (forceMount) expect(footer.isConnected).toBe(true)
    })
  }

  test(`${family} leaves focus on the field selected by the change callback`, async () => {
    const h = render(() => (
      <>
        <Fixture onValueChange={() => h.getByLabelText('Next field').focus()} />
        <input aria-label="Next field" />
      </>
    ))
    const trigger = h.getByLabelText('Choose')
    openChoice(trigger)
    const option = h.getByRole('option', { name: 'Beta' })
    fireEvent.pointerUp(option, { pointerType: 'mouse', button: 0 })
    flush()
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
    await Promise.resolve()
    expect(document.activeElement).toBe(h.getByLabelText('Next field'))
  })

  test(`${family} leaves initial focus to the Dialog opened by the change callback`, async () => {
    vi.useFakeTimers()
    try {
      const [dialog, setDialog] = createSignal(false)
      const regained = vi.fn()
      const h = render(() => (
        <>
          <Fixture
            onValueChange={() => {
              if (document.activeElement instanceof HTMLElement)
                document.activeElement.blur()
              setDialog(true)
            }}
          />
          <Dialog open={dialog()}>
            <Dialog.Portal>
              <Dialog.Content>
                <Dialog.Title>Confirm change</Dialog.Title>
                <button type="button">Confirm</button>
              </Dialog.Content>
            </Dialog.Portal>
          </Dialog>
        </>
      ))
      const trigger = h.getByLabelText('Choose')
      openChoice(trigger)
      trigger.addEventListener('focus', regained)
      const option = h.getByRole('option', { name: 'Beta' })
      fireEvent.pointerUp(option, { pointerType: 'mouse', button: 0 })
      flush()
      expect(trigger.getAttribute('aria-expanded')).toBe('false')
      vi.advanceTimersByTime(0)
      flush()
      await Promise.resolve()
      expect(regained).not.toHaveBeenCalled()
      vi.advanceTimersToNextFrame()
      vi.advanceTimersToNextFrame()
      flush()
      expect(document.activeElement).toBe(
        screen.getByRole('button', { name: 'Confirm' }),
      )
    } finally {
      cleanup()
      vi.useRealTimers()
    }
  })

  test(`${family} cancels a queued focus return on reopen or disposal`, async () => {
    const [open, setOpen] = createSignal(true)
    const closed = vi.fn()
    const h = render(() => (
      <Fixture forceMount open={open()} onCloseAutoFocus={closed} />
    ))
    const footer = h.getByRole('button', { name: 'Choice action' })
    footer.focus()
    setOpen(false)
    flush()
    setOpen(true)
    flush()
    await Promise.resolve()
    expect(closed).not.toHaveBeenCalled()
    expect(document.activeElement).toBe(footer)

    setOpen(false)
    flush()
    h.unmount()
    await Promise.resolve()
    expect(closed).not.toHaveBeenCalled()
    expect(document.activeElement).toBe(document.body)
  })

  test(`${family} content retains polymorphic refs, live slots and latest native key callbacks`, () => {
    const [status, setStatus] = createSignal('Loading options')
    const [footer, setFooter] = createSignal(true)
    const first = vi.fn()
    const tuple = vi.fn((_payload: string, event: KeyboardEvent) =>
      event.preventDefault(),
    )
    const [keydown, setKeydown] = createSignal<
      JSX.EventHandlerUnion<HTMLElement, KeyboardEvent>
    >(() => first)
    let mounts = 0
    let cleanups = 0
    let content: HTMLElement | undefined
    function Footer() {
      mounts++
      onCleanup(() => {
        cleanups++
      })
      return <input aria-label="Footer draft" />
    }
    const h = render(() => {
      if (family === 'select')
        return (
          <Select<string> options={['Alpha']} defaultValue="Alpha" open>
            <Select.Trigger aria-label="Choice">Alpha</Select.Trigger>
            <Select.Content
              as="section"
              data-testid="content"
              ref={(node) => (content = node)}
              status={status()}
              footer={footer() ? <Footer /> : undefined}
              onKeyDown={keydown()}
            >
              <Select.Listbox />
            </Select.Content>
          </Select>
        )
      return (
        <Combobox<string> options={['Alpha']} defaultValue="Alpha" open>
          <Combobox.Input aria-label="Choice" />
          <Combobox.Content
            as="section"
            data-testid="content"
            ref={(node) => (content = node)}
            status={status()}
            footer={footer() ? <Footer /> : undefined}
            onKeyDown={keydown()}
          >
            <Combobox.Listbox />
          </Combobox.Content>
        </Combobox>
      )
    })
    flush()
    const initialMounts = mounts
    expect(initialMounts).toBeGreaterThan(0)
    const node = h.getByTestId('content')
    const draft = h.getByRole<HTMLInputElement>('textbox', {
      name: 'Footer draft',
    })
    expect(node).toBe(content)
    expect(node.tagName).toBe('SECTION')
    fireEvent.input(draft, { target: { value: 'Keep this draft' } })
    fireEvent.keyDown(node, { key: 'q' })
    expect(first).toHaveBeenCalledTimes(1)
    setStatus('Options ready')
    setKeydown([tuple, 'current'])
    flush()
    expect(h.getByTestId('content')).toBe(node)
    expect(h.getByRole('status').textContent).toBe('Options ready')
    expect(h.getByRole('textbox', { name: 'Footer draft' })).toBe(draft)
    expect(draft.value).toBe('Keep this draft')
    const event = new KeyboardEvent('keydown', {
      key: 'q',
      cancelable: true,
      bubbles: true,
    })
    node.dispatchEvent(event)
    expect(tuple).toHaveBeenCalledExactlyOnceWith('current', event)
    expect(event.defaultPrevented).toBe(true)
    expect(first).toHaveBeenCalledTimes(1)
    expect(mounts).toBe(initialMounts)
    setFooter(false)
    flush()
    expect(h.queryByRole('textbox', { name: 'Footer draft' })).toBeNull()
    h.unmount()
    expect(cleanups).toBe(mounts)
  })
}
