import { afterEach, expect, test, vi } from 'vitest'
import { cleanup, fireEvent, render, waitFor } from '@solidjs/testing-library'
import { createEffect, createSignal, flush } from 'solid-js'
import { ContextMenu } from '@wfe/components/context-menu'
import { DropdownMenu } from '@wfe/components'
import { useMenuContext } from '../../packages/components/src/vendor/kobalte/core/src/menu/menu-context'

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.restoreAllMocks()
})

test('menu metadata follows the disabled prop in the same reactive pass', () => {
  const [disabled, setDisabled] = createSignal(false)
  const frames: Array<readonly [boolean, boolean | undefined]> = []
  function ObserveItem() {
    const { listState } = useMenuContext()
    createEffect(
      () =>
        [
          disabled(),
          listState().collection().getItem('inspect')?.disabled,
        ] as const,
      (frame) => {
        frames.push(frame)
      },
    )
    return null
  }
  render(() => (
    <DropdownMenu defaultOpen modal={false}>
      <DropdownMenu.Content>
        <DropdownMenu.Item id="inspect" disabled={disabled()}>
          Inspect
        </DropdownMenu.Item>
        <ObserveItem />
      </DropdownMenu.Content>
    </DropdownMenu>
  ))
  flush()
  frames.length = 0
  setDisabled(true)
  flush()
  expect(frames).toEqual([[true, true]])
})

test('deferred opening leaves focus on the dropdown item that already received it', () => {
  vi.useFakeTimers()
  const h = render(() => (
    <DropdownMenu modal={false}>
      <DropdownMenu.Trigger>Actions</DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content>
          <DropdownMenu.Item>Inspect</DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu>
  ))
  flush()
  const trigger = h.getByRole('button', { name: 'Actions' })
  trigger.focus()
  pointer(trigger, 'pointerdown', { pointerType: 'mouse' })
  flush()
  const menu = h.getByRole('menu')
  const item = h.getByRole('menuitem', { name: 'Inspect' })
  item.focus()
  flush()
  const focusMenu = vi.spyOn(menu, 'focus')
  vi.runOnlyPendingTimers()
  flush()
  expect(focusMenu).not.toHaveBeenCalled()
  expect(document.activeElement).toBe(item)
})

test('deferred close preserves focus that moved after Escape', () => {
  vi.useFakeTimers()
  const h = render(() => (
    <>
      <Fixture />
      <button>Next control</button>
    </>
  ))
  flush()
  const trigger = h.getByRole('group', { name: 'Record' })
  const next = h.getByRole('button', { name: 'Next control' })
  trigger.focus()
  fireEvent.keyDown(trigger, { key: 'F10', shiftKey: true })
  flush()
  const item = h.getByRole('menuitem', { name: 'Inspect' })
  item.focus()
  vi.runOnlyPendingTimers()
  flush()

  fireEvent.keyDown(item, { key: 'Escape' })
  flush()
  expect(h.queryByRole('menu')).toBeNull()
  next.focus()
  vi.runOnlyPendingTimers()
  flush()
  vi.runOnlyPendingTimers()
  flush()
  expect(document.activeElement).toBe(next)
})

test('zero-duration menu mounting does not measure the document body', async () => {
  const measure = vi.spyOn(document.body, 'offsetHeight', 'get')
  const h = render(() => <Fixture />)
  flush()
  measure.mockClear()
  fireEvent.contextMenu(h.getByRole('group', { name: 'Record' }), {
    clientX: 80,
    clientY: 120,
  })
  await waitFor(() => expect(h.getByRole('menu')).toBeTruthy())
  expect(measure).not.toHaveBeenCalled()
})

test('force-mounted menus retain their content through accepted closing and reopening', () => {
  const [open, setOpen] = createSignal(true)
  const h = render(() => (
    <ContextMenu open={open()} onOpenChange={setOpen} forceMount>
      <ContextMenu.Trigger aria-label="Persistent record">
        Record
      </ContextMenu.Trigger>
      <ContextMenu.Portal>
        <ContextMenu.Content>
          <ContextMenu.Item>Inspect</ContextMenu.Item>
        </ContextMenu.Content>
      </ContextMenu.Portal>
    </ContextMenu>
  ))
  flush()
  const menu = h.container.ownerDocument.querySelector('.ui-menu')!
  const item = menu.querySelector('[role=menuitem]')
  setOpen(false)
  flush()
  expect(h.container.ownerDocument.querySelector('.ui-menu')).toBe(menu)
  expect(menu.hasAttribute('data-closed')).toBe(true)
  setOpen(true)
  flush()
  expect(menu.querySelector('[role=menuitem]')).toBe(item)
  expect(menu.hasAttribute('data-expanded')).toBe(true)
})

function Fixture(props: {
  disabled?: boolean
  prevent?: boolean
  change?: (open: boolean) => void
}) {
  return (
    <ContextMenu onOpenChange={props.change}>
      <ContextMenu.Trigger
        aria-label="Record"
        disabled={props.disabled}
        onContextMenu={(event) => {
          if (props.prevent) event.preventDefault()
        }}
      >
        Record text
        <input aria-label="Native draft" />
      </ContextMenu.Trigger>
      <ContextMenu.Portal>
        <ContextMenu.Content aria-label="Record actions">
          <ContextMenu.Item>Inspect</ContextMenu.Item>
          <ContextMenu.Item disabled>Delete</ContextMenu.Item>
        </ContextMenu.Content>
      </ContextMenu.Portal>
    </ContextMenu>
  )
}

test('a nonmodal menu follows a new pointer position while retaining its content', async () => {
  vi.spyOn(document.documentElement, 'clientWidth', 'get').mockReturnValue(1024)
  vi.spyOn(document.documentElement, 'clientHeight', 'get').mockReturnValue(768)
  const h = render(() => (
    <ContextMenu modal={false}>
      <ContextMenu.Trigger aria-label="Moving anchor">
        Record
      </ContextMenu.Trigger>
      <ContextMenu.Portal>
        <ContextMenu.Content>
          <ContextMenu.Item>Inspect</ContextMenu.Item>
        </ContextMenu.Content>
      </ContextMenu.Portal>
    </ContextMenu>
  ))
  flush()
  const region = h.getByRole('group', { name: 'Moving anchor' })
  fireEvent.contextMenu(region, { clientX: 80, clientY: 120 })
  const menu = await h.findByRole('menu')
  const positioner = menu.closest<HTMLElement>('[data-popper-positioner]')!
  await waitFor(() => expect(positioner.style.transform).toContain('80px'))
  fireEvent.contextMenu(region, { clientX: 160, clientY: 240 })
  await waitFor(() => expect(positioner.style.transform).toContain('160px'))
  expect(h.getByRole('menu')).toBe(menu)
})

test('right-click and keyboard opening use the existing menu and return focus', async () => {
  const h = render(() => <Fixture />)
  flush()
  const region = h.getByRole('group', { name: 'Record' })
  fireEvent.contextMenu(region, { clientX: 80, clientY: 120 })
  await waitFor(() => expect(h.getByRole('menu')).toBeTruthy())
  await waitFor(() =>
    expect(document.activeElement).toBe(
      h.getByRole('menuitem', { name: 'Inspect' }),
    ),
  )
  fireEvent.keyDown(document.activeElement!, { key: 'Escape' })
  await waitFor(() => expect(h.queryByRole('menu')).toBeNull())
  await waitFor(() => expect(document.activeElement).toBe(region))
  fireEvent.keyDown(region, { key: 'F10', shiftKey: true })
  await waitFor(() => expect(h.getByRole('menu')).toBeTruthy())
})

test('controlled opening can be rejected without taking focus or losing drafts', () => {
  const requests = vi.fn()
  const h = render(() => (
    <ContextMenu open={false} onOpenChange={requests}>
      <ContextMenu.Trigger aria-label="Record">
        Record
        <input aria-label="Draft" />
      </ContextMenu.Trigger>
      <ContextMenu.Portal>
        <ContextMenu.Content>
          <ContextMenu.Item>Inspect</ContextMenu.Item>
        </ContextMenu.Content>
      </ContextMenu.Portal>
    </ContextMenu>
  ))
  flush()
  const draft = h.getByRole<HTMLInputElement>('textbox')
  draft.value = 'Unsaved'
  draft.focus()
  fireEvent.contextMenu(h.getByRole('group'), { clientX: 40, clientY: 70 })
  flush()
  expect(requests.mock.calls).toEqual([[true]])
  expect(h.queryByRole('menu')).toBeNull()
  expect(document.activeElement).toBe(draft)
  expect(draft.value).toBe('Unsaved')
})

test.each(['disabled', 'prevented', 'editable'] as const)(
  '%s triggers preserve the native context menu',
  (kind) => {
    const requests = vi.fn()
    const h = render(() => (
      <Fixture
        disabled={kind === 'disabled'}
        prevent={kind === 'prevented'}
        change={requests}
      />
    ))
    flush()
    const target =
      kind === 'editable' ? h.getByRole('textbox') : h.getByRole('group')
    const event = new MouseEvent('contextmenu', {
      bubbles: true,
      cancelable: true,
      clientX: 40,
      clientY: 70,
    })
    target.dispatchEvent(event)
    expect(requests).not.toHaveBeenCalled()
    expect(event.defaultPrevented).toBe(kind === 'prevented')
  },
)

function pointer(
  node: Element,
  type: string,
  values: Record<string, unknown> = {},
) {
  const event = new Event(type, { bubbles: true, cancelable: true })
  Object.assign(event, {
    pointerType: 'touch',
    pointerId: 1,
    isPrimary: true,
    button: 0,
    clientX: 40,
    clientY: 70,
    ...values,
  })
  node.dispatchEvent(event)
}

test('touch holds request opening once and movement cancels pending holds', () => {
  vi.useFakeTimers()
  const requests = vi.fn()
  const h = render(() => (
    <ContextMenu open={false} onOpenChange={requests}>
      <ContextMenu.Trigger>Record</ContextMenu.Trigger>
    </ContextMenu>
  ))
  flush()
  const region = h.getByRole('group')
  pointer(region, 'pointerdown')
  pointer(region, 'pointermove', { clientX: 60 })
  vi.advanceTimersByTime(700)
  expect(requests).not.toHaveBeenCalled()
  pointer(region, 'pointerdown')
  vi.advanceTimersByTime(600)
  expect(requests.mock.calls).toEqual([[true]])
  fireEvent.contextMenu(region, { clientX: 40, clientY: 70 })
  expect(requests).toHaveBeenCalledOnce()
})

test('unmount and reactive disabling cancel holds and release retained trigger handlers', () => {
  vi.useFakeTimers()
  const change = vi.fn()
  const caller = vi.fn()
  const [disabled, setDisabled] = createSignal(false)
  const h = render(() => (
    <ContextMenu open={false} onOpenChange={change}>
      <ContextMenu.Trigger disabled={disabled()} onContextMenu={caller}>
        Record
      </ContextMenu.Trigger>
    </ContextMenu>
  ))
  flush()
  const region = h.getByRole('group')
  pointer(region, 'pointerdown')
  setDisabled(true)
  flush()
  vi.advanceTimersByTime(700)
  expect(change).not.toHaveBeenCalled()
  setDisabled(false)
  flush()
  pointer(region, 'pointerdown')
  h.unmount()
  vi.advanceTimersByTime(700)
  fireEvent.contextMenu(region)
  expect(change).not.toHaveBeenCalled()
  expect(caller).not.toHaveBeenCalled()
})

test('Menu triggers have distinct generated IDs and keep caller IDs', () => {
  const h = render(() => (
    <>
      <DropdownMenu id="actions" defaultOpen modal={false}>
        <DropdownMenu.Trigger data-testid="dropdown-first">
          Actions
        </DropdownMenu.Trigger>
        <DropdownMenu.Trigger data-testid="dropdown-second">
          More actions
        </DropdownMenu.Trigger>
        <DropdownMenu.Trigger id="custom-dropdown" />
        <DropdownMenu.Content>
          <DropdownMenu.Sub>
            <DropdownMenu.SubTrigger data-testid="submenu-first">
              Move
            </DropdownMenu.SubTrigger>
          </DropdownMenu.Sub>
          <DropdownMenu.Sub>
            <DropdownMenu.SubTrigger data-testid="submenu-second">
              Share
            </DropdownMenu.SubTrigger>
          </DropdownMenu.Sub>
          <DropdownMenu.Sub>
            <DropdownMenu.SubTrigger id="custom-submenu">
              Copy
            </DropdownMenu.SubTrigger>
          </DropdownMenu.Sub>
        </DropdownMenu.Content>
      </DropdownMenu>
      <ContextMenu id="actions" modal={false}>
        <ContextMenu.Trigger data-testid="context">Record</ContextMenu.Trigger>
        <ContextMenu.Trigger id="custom-context">
          Other record
        </ContextMenu.Trigger>
      </ContextMenu>
    </>
  ))
  const dropdowns = ['dropdown-first', 'dropdown-second'].map(
    (name) => h.getByTestId(name).id,
  )
  const submenus = ['submenu-first', 'submenu-second'].map(
    (name) => h.getByTestId(name).id,
  )
  const context = h.getByTestId('context').id
  expect(new Set([...dropdowns, ...submenus, context]).size).toBe(5)
  for (const id of dropdowns) expect(id).toMatch(/-dropdown-trigger$/)
  for (const id of submenus) expect(id).toMatch(/-sub-trigger$/)
  expect(context).toMatch(/-context-trigger$/)
  for (const id of ['custom-dropdown', 'custom-submenu', 'custom-context']) {
    expect(document.getElementById(id)).toBeTruthy()
  }
})
