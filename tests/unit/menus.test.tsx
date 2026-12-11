import { cleanup, fireEvent, render, waitFor } from '@solidjs/testing-library'
import { flush, createSignal } from 'solid-js'
import { afterEach, expect, test, vi, describe } from 'vitest'
import { DropdownMenu, Tooltip } from '@wfe/components'
import { ContextMenu } from '@wfe/components/context-menu'
import {
  DropdownMenuContent,
  DropdownMenuItemIndicator,
  DropdownMenuItemLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuRoot,
  DropdownMenuTrigger,
} from '@wfe/components/dropdown-menu'

describe('closed popup setup', () => {
  afterEach(() => {
    cleanup()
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
    const tip = h.getByRole('tooltip')
    expect(tip.textContent).toBe('Export requires permission')
    expect(trigger.getAttribute('aria-describedby')).toBe(tip.id)

    fireEvent.pointerUp(trigger)
    fireEvent.click(trigger)
    flush()
    expect(clicked).toHaveBeenCalledOnce()
    expect(h.getByRole('tooltip')).toBe(tip)
  })
})

describe('context menu', () => {
  afterEach(() => {
    cleanup()
    vi.useRealTimers()
    vi.restoreAllMocks()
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
          <ContextMenu.Trigger data-testid="context">
            Record
          </ContextMenu.Trigger>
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
    const generatedIds = [...dropdowns, ...submenus, context]
    expect(generatedIds.every(Boolean)).toBe(true)
    expect(new Set(generatedIds).size).toBe(generatedIds.length)
    for (const id of ['custom-dropdown', 'custom-submenu', 'custom-context']) {
      expect(document.getElementById(id)).toBeTruthy()
    }
  })
})

describe('menu radio persistence', () => {
  function Radios(props: {
    label: string
    id?: string
    value?: string
    onChange?: (value: string) => void
  }) {
    return (
      <DropdownMenuRadioGroup
        id={props.id}
        aria-label={props.label}
        defaultValue="compact"
        value={props.value}
        onChange={props.onChange}
      >
        <DropdownMenuRadioItem value="compact">Compact</DropdownMenuRadioItem>
        <DropdownMenuRadioItem value="comfortable">
          <DropdownMenuItemLabel>Comfortable</DropdownMenuItemLabel>
          <DropdownMenuItemIndicator />
        </DropdownMenuRadioItem>
      </DropdownMenuRadioGroup>
    )
  }

  function toggle(trigger: HTMLElement) {
    fireEvent.pointerDown(trigger, { pointerType: 'mouse', button: 0 })
    flush()
  }

  function choose(item: HTMLElement) {
    fireEvent.pointerUp(item, { pointerType: 'mouse', button: 0 })
    flush()
  }

  test('an uncontrolled Menu radio survives real content unmount with no new callback', async () => {
    const changes = vi.fn()
    const h = render(() => (
      <DropdownMenuRoot modal={false}>
        <DropdownMenuTrigger>Density</DropdownMenuTrigger>
        <DropdownMenuContent>
          <Radios label="Row density" onChange={changes} />
        </DropdownMenuContent>
      </DropdownMenuRoot>
    ))
    const trigger = h.getByRole('button')
    toggle(trigger)
    const comfortable = h.getByRole('menuitemradio', { name: 'Comfortable' })
    expect(comfortable.getAttribute('aria-checked')).toBe('false')
    choose(comfortable)
    expect(comfortable.getAttribute('aria-checked')).toBe('true')
    expect(
      comfortable.querySelector('[data-slot="dropdown-menu-item-indicator"]'),
    ).toBeTruthy()
    toggle(trigger)
    await waitFor(() => expect(h.queryByRole('menu')).toBeNull())
    toggle(trigger)
    const reopened = h.getByRole('menuitemradio', { name: 'Comfortable' })
    expect(reopened).not.toBe(comfortable)
    await waitFor(() =>
      expect(reopened.getAttribute('aria-checked')).toBe('true'),
    )
    expect(changes.mock.calls).toEqual([['comfortable']])
  })
})

describe('navigation reachability', () => {
  afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
    vi.useRealTimers()
  })

  function layout() {
    const rect = new DOMRect(0, 0, 20, 20)
    vi.spyOn(HTMLElement.prototype, 'getClientRects').mockImplementation(
      function (this: HTMLElement) {
        const boxes = this.hasAttribute('data-no-box') ? [] : [rect]
        return Object.assign(boxes, {
          item: (index: number) => boxes[index] ?? null,
        })
      },
    )
  }

  function key(target: HTMLElement, key: string) {
    fireEvent.keyDown(target, { key })
    fireEvent.keyUp(target, { key })
    flush()
  }

  test('Menu skips hidden, inert, and boxless entries for opening, arrows, Home, End and typeahead', async () => {
    layout()
    const h = render(() => (
      <DropdownMenu modal={false}>
        <DropdownMenu.Trigger>Actions</DropdownMenu.Trigger>
        <DropdownMenu.Content>
          <DropdownMenu.Item style={{ display: 'none' }} textValue="Missing">
            Missing
          </DropdownMenu.Item>
          <DropdownMenu.Item>Start</DropdownMenu.Item>
          <div inert>
            <DropdownMenu.Item>Inside inert</DropdownMenu.Item>
          </div>
          <DropdownMenu.Item data-no-box="">Boxless</DropdownMenu.Item>
          <DropdownMenu.Item>Move</DropdownMenu.Item>
          <DropdownMenu.Item hidden>Last hidden</DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu>
    ))
    const trigger = h.getByRole('button')
    trigger.focus()
    key(trigger, 'ArrowUp')
    const start = h.getByRole('menuitem', { name: 'Start' })
    const move = h.getByRole('menuitem', { name: 'Move' })
    await waitFor(() => expect(document.activeElement).toBe(move))
    key(move, 'Home')
    expect(document.activeElement).toBe(start)
    key(start, 'ArrowDown')
    expect(document.activeElement).toBe(move)
    key(move, 'Home')
    expect(document.activeElement).toBe(start)
    key(start, 'End')
    expect(document.activeElement).toBe(move)
    key(move, 'Home')
    key(start, 'm')
    expect(document.activeElement).toBe(move)
    expect(move.hasAttribute('data-highlighted')).toBe(true)
    key(move, 'ArrowUp')
    expect(document.activeElement).toBe(start)
  })

  test('Menu typeahead reads the current visible label and preserves textValue overrides', async () => {
    const [label, setLabel] = createSignal('Move')
    const h = render(() => (
      <DropdownMenu modal={false}>
        <DropdownMenu.Trigger>Actions</DropdownMenu.Trigger>
        <DropdownMenu.Content>
          <DropdownMenu.Item>Start</DropdownMenu.Item>
          <DropdownMenu.Item textValue="Archive">Store</DropdownMenu.Item>
          <DropdownMenu.Item>{label()}</DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu>
    ))
    const trigger = h.getByRole('button')
    trigger.scrollIntoView = vi.fn()
    trigger.focus()
    key(trigger, 'ArrowDown')
    const start = h.getByRole('menuitem', { name: 'Start' })
    await waitFor(() => expect(document.activeElement).toBe(start))
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    key(start, 'a')
    expect(document.activeElement).toBe(
      h.getByRole('menuitem', { name: 'Store' }),
    )
    vi.advanceTimersByTime(500)
    flush()
    key(start, 'Home')
    setLabel('Print')
    flush()
    key(start, 'p')
    expect(document.activeElement).toBe(
      h.getByRole('menuitem', { name: 'Print' }),
    )
  })
})
