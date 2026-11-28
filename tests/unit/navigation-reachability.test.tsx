import { cleanup, fireEvent, render, waitFor } from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
import { afterEach, expect, test, vi } from 'vitest'
import { Combobox, DropdownMenu, Tabs } from '@wfe/components'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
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

test('Tabs skip hidden and inert triggers without replacing manual selection', () => {
  layout()
  const request = vi.fn()
  const h = render(() => (
    <Tabs value="hidden" activationMode="manual" onValueChange={request}>
      <Tabs.List aria-label="Sections">
        <Tabs.Trigger value="hidden" hidden>
          Hidden selected
        </Tabs.Trigger>
        <Tabs.Trigger value="first">First</Tabs.Trigger>
        <Tabs.Trigger value="css" style={{ display: 'none' }}>
          CSS hidden
        </Tabs.Trigger>
        <Tabs.Trigger value="inert" inert>
          Inert
        </Tabs.Trigger>
        <Tabs.Trigger value="last">Last</Tabs.Trigger>
        <Tabs.Trigger value="boxless" data-no-box="">
          Boxless
        </Tabs.Trigger>
      </Tabs.List>
      <Tabs.Content value="hidden">Retained panel</Tabs.Content>
    </Tabs>
  ))
  const first = h.getByRole('tab', { name: 'First' })
  const last = h.getByRole('tab', { name: 'Last' })
  first.focus()
  flush()
  key(first, 'ArrowRight')
  expect(document.activeElement).toBe(last)
  key(last, 'Home')
  expect(document.activeElement).toBe(first)
  key(first, 'End')
  expect(document.activeElement).toBe(last)
  key(last, 'ArrowRight')
  expect(document.activeElement).toBe(first)
  expect(h.queryByText('Retained panel')).toBeTruthy()
  expect(h.getByText('Hidden selected').getAttribute('aria-selected')).toBe(
    'true',
  )
  expect(request).not.toHaveBeenCalled()
})

test('virtual Combobox can reach an option that the renderer has not mounted yet', async () => {
  layout()
  const [mounted, setMounted] = createSignal('First')
  const h = render(() => (
    <Combobox<string>
      options={['First', 'Middle', 'Last']}
      virtualized
      defaultOpen
    >
      <Combobox.Control>
        <Combobox.Input aria-label="Virtual choice" />
      </Combobox.Control>
      <Combobox.Content>
        <Combobox.Listbox<string> scrollToItem={setMounted}>
          {(items) => {
            const current = () => items().getItem(mounted())!
            return (
              <Combobox.Item item={current()}>
                {current().rawValue}
              </Combobox.Item>
            )
          }}
        </Combobox.Listbox>
      </Combobox.Content>
    </Combobox>
  ))
  const input = h.getByRole('combobox')
  input.focus()
  expect(h.queryByRole('option', { name: 'Last' })).toBeNull()
  key(input, 'End')
  await waitFor(() => {
    const last = h.getByRole('option', { name: 'Last' })
    expect(last.hasAttribute('data-highlighted')).toBe(true)
  })
})
