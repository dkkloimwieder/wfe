import { cleanup, fireEvent, render } from '@solidjs/testing-library'
import { flush } from 'solid-js'
import { afterEach, expect, test, vi } from 'vitest'
import { createCommandShortcut, Select } from '@wfe/components'
import { Tree } from '@wfe/components/tree'

afterEach(cleanup)

function dispatchMissingKey(target: HTMLElement, ctrlKey = false) {
  const errors = vi.fn()
  const event = new KeyboardEvent('keydown', {
    bubbles: true,
    cancelable: true,
    ctrlKey,
  })
  Object.defineProperty(event, 'key', { value: undefined })
  window.addEventListener('error', errors)
  try {
    fireEvent(target, event)
    expect(errors).not.toHaveBeenCalled()
    expect(event.defaultPrevented).toBe(false)
  } finally {
    window.removeEventListener('error', errors)
  }
}

test('Select typeahead ignores a missing key after the caller sees it', () => {
  const called = vi.fn()
  const h = render(() => (
    <Select<string> options={['Alpha', 'Beta']}>
      <Select.Trigger aria-label="Choices" onKeyDown={called} />
      <Select.Content>
        <Select.Listbox />
      </Select.Content>
    </Select>
  ))
  const trigger = h.getByRole('button', { name: 'Choices' })
  dispatchMissingKey(trigger)
  expect(called).toHaveBeenCalledOnce()
})

test('Tree ignores a missing key and still accepts typeahead', () => {
  const h = render(() => (
    <Tree
      label="Files"
      nodes={[
        { id: 'a', label: 'Alpha' },
        { id: 'b', label: 'Beta' },
      ]}
      expanded={[]}
      selected={[]}
      onExpandedChange={() => {}}
      onSelectionChange={() => {}}
    />
  ))
  const first = h.getByRole('treeitem', { name: 'Alpha' })
  first.focus()
  dispatchMissingKey(first)
  fireEvent.keyDown(first, { key: 'b' })
  flush()
  expect(document.activeElement).toBe(h.getByRole('treeitem', { name: 'Beta' }))
})

test('Command shortcut ignores a missing key and still accepts Ctrl+K', () => {
  const called = vi.fn()
  const h = render(() => {
    createCommandShortcut({ onTrigger: called })
    return <button type="button">Target</button>
  })
  const target = h.getByRole('button')
  dispatchMissingKey(target, true)
  expect(called).not.toHaveBeenCalled()
  fireEvent.keyDown(target, { key: 'k', ctrlKey: true })
  expect(called).toHaveBeenCalledOnce()
})
