import { expect, test, vi, describe } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@solidjs/testing-library'
import { flush } from 'solid-js'
import {
  Command,
  type CommandItem,
} from '../../packages/components/src/components/Command'
import { CommandPalette, ButtonLink } from '@wfe/components'

describe('command', () => {
  const items: CommandItem[] = [
    {
      id: 'open',
      label: 'Open project',
      keywords: ['workspace'],
      group: 'Projects',
    },
    {
      id: 'locked',
      label: 'Delete project',
      disabled: true,
      group: 'Projects',
    },
    {
      id: 'settings',
      label: 'Settings',
      description: 'Change preferences',
      group: 'Account',
    },
    { id: 'logout', label: 'Sign out', group: 'Account' },
  ]
  function current(input: HTMLElement) {
    const id = input.getAttribute('aria-activedescendant')
    return id ? input.ownerDocument.getElementById(id) : null
  }

  test('command keeps input focus, skips disabled commands and lets callbacks cancel before suppressing Enter submission', () => {
    const selected = vi.fn(
      (_item: CommandItem, event: MouseEvent | KeyboardEvent) => {
        expect(event.defaultPrevented).toBe(false)
      },
    )
    const h = render(() => (
      <form>
        <Command label="Commands" items={items} onSelect={selected} />
      </form>
    ))
    const input = h.getByRole('combobox')
    input.focus()
    fireEvent.keyDown(input, { key: 'ArrowDown' })
    flush()
    expect(current(input)).toBe(h.getByRole('option', { name: 'Settings' }))
    expect(document.activeElement).toBe(input)
    const enter = new KeyboardEvent('keydown', {
      key: 'Enter',
      bubbles: true,
      cancelable: true,
    })
    input.dispatchEvent(enter)
    flush()
    expect(selected).toHaveBeenCalledOnce()
    expect(selected.mock.calls[0]![0].id).toBe('settings')
    expect(enter.defaultPrevented).toBe(true)
    fireEvent.keyDown(input, { key: 'End' })
    flush()
    expect(current(input)).toBe(h.getByRole('option', { name: 'Sign out' }))
    fireEvent.keyDown(input, { key: 'ArrowDown' })
    flush()
    expect(current(input)).toBe(h.getByRole('option', { name: 'Open project' }))
    fireEvent.keyDown(input, { key: 'ArrowUp' })
    flush()
    expect(current(input)).toBe(h.getByRole('option', { name: 'Sign out' }))
    fireEvent.keyDown(input, { key: 'Home' })
    flush()
    expect(current(input)).toBe(h.getByRole('option', { name: 'Open project' }))
  })
})

describe('command palette', () => {
  const items = [{ id: 'create', label: 'Create record' }]

  function press(target: EventTarget = document, init: KeyboardEventInit = {}) {
    const event = new KeyboardEvent('keydown', {
      key: 'k',
      ctrlKey: true,
      bubbles: true,
      cancelable: true,
      ...init,
    })
    target.dispatchEvent(event)
    flush()
    return event
  }

  test('optional shortcut opens search and selection closes the palette', async () => {
    const warnings = vi.spyOn(console, 'warn')
    const selected = vi.fn()
    const h = render(() => (
      <CommandPalette
        title="Commands"
        label="Search commands"
        items={items}
        trigger="Open commands"
        shortcut
        onSelect={selected}
      />
    ))
    const trigger = h.getByRole('button', { name: 'Open commands' })
    trigger.focus()
    press(trigger)
    const input = await screen.findByRole('combobox', {
      name: 'Search commands',
    })
    expect(
      warnings.mock.calls.filter((args) =>
        args.some((value) => String(value).includes('STRICT_READ_UNTRACKED')),
      ),
    ).toEqual([])
    warnings.mockRestore()
    await waitFor(() => expect(document.activeElement).toBe(input))
    fireEvent.keyDown(input, { key: 'Enter' })
    flush()
    expect(selected).toHaveBeenCalledTimes(1)
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    await waitFor(() => expect(document.activeElement).toBe(trigger))
  })
})

test('button links keep their native destination and deliver click events', () => {
  const clicked = vi.fn((event: MouseEvent) => event.preventDefault())
  const h = render(() => (
    <ButtonLink href="#details" onClick={clicked}>
      Destination
    </ButtonLink>
  ))
  const link = h.getByRole('link', { name: 'Destination' })
  expect(link.getAttribute('href')).toBe('#details')
  fireEvent.click(link, { ctrlKey: true })
  expect(clicked).toHaveBeenCalledOnce()
})
