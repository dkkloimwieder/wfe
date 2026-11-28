import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
import { afterEach, expect, test, vi } from 'vitest'
import { Combobox, Command, CommandPalette } from '@wfe/components'

afterEach(cleanup)

const items = [
  { id: 'alpha', label: 'Alpha' },
  { id: 'beta', label: 'Beta' },
]

function type(
  input: HTMLInputElement,
  value: string,
  isComposing = false,
  inputType = 'insertText',
) {
  input.value = value
  fireEvent(
    input,
    new InputEvent('input', { bubbles: true, isComposing, inputType }),
  )
  flush()
}

function finish(input: HTMLInputElement, text: string) {
  input.value = text
  fireEvent(
    input,
    new CompositionEvent('compositionend', { bubbles: true, data: text }),
  )
  flush()
}

test('Command holds local results, then filters the committed composition once', () => {
  const change = vi.fn()
  const h = render(() => (
    <Command label="Search" items={items} onQueryChange={change} />
  ))
  const input = h.getByRole<HTMLInputElement>('combobox')
  type(input, 'Al')
  expect(h.getByRole('option', { name: 'Alpha' })).toBeTruthy()
  change.mockClear()
  fireEvent.compositionStart(input)
  type(input, 'Bet', true)
  expect(change).not.toHaveBeenCalled()
  expect(input.value).toBe('Bet')
  expect(h.getByRole('option', { name: 'Alpha' })).toBeTruthy()
  finish(input, 'Beta')
  type(input, 'Beta', false, 'insertCompositionText')
  expect(change.mock.calls).toEqual([['Beta']])
  expect(h.getByRole('option', { name: 'Beta' })).toBeTruthy()
})

test('Command remote search receives one committed edit and can reject it', () => {
  const change = vi.fn()
  const h = render(() => (
    <Command
      label="Remote"
      items={items}
      query="A"
      filter="none"
      onQueryChange={change}
    />
  ))
  const input = h.getByRole<HTMLInputElement>('combobox')
  type(input, 'B', true)
  expect(input.value).toBe('B')
  expect(change).not.toHaveBeenCalled()
  finish(input, 'Beta')
  expect(change.mock.calls).toEqual([['Beta']])
  expect(input.value).toBe('A')
  expect(h.getAllByRole('option')).toHaveLength(2)
})

test('Command Palette Escape leaves the dialog open through the composition session', async () => {
  const changed = vi.fn()
  const selected = vi.fn()
  render(() => (
    <CommandPalette
      title="Commands"
      label="Search"
      items={items}
      defaultOpen
      onOpenChange={changed}
      onSelect={selected}
    />
  ))
  const input = await screen.findByRole<HTMLInputElement>('combobox')
  fireEvent.compositionStart(input)
  fireEvent.keyDown(input, { key: 'Enter' })
  fireEvent.keyUp(input, { key: 'Enter' })
  fireEvent.keyDown(input, { key: 'Escape' })
  fireEvent.keyUp(input, { key: 'Escape' })
  flush()
  expect(changed).not.toHaveBeenCalled()
  expect(selected).not.toHaveBeenCalled()
  expect(screen.getByRole('dialog')).toBeTruthy()
  finish(input, '')
  fireEvent.keyDown(input, { key: 'Escape' })
  fireEvent.keyUp(input, { key: 'Escape' })
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
})

test('Combobox holds filtered options and guards Enter, Escape and IME key code 229', async () => {
  const selected = vi.fn()
  const query = vi.fn()
  const open = vi.fn()
  const h = render(() => (
    <Combobox<string>
      options={['Alpha', 'Beta']}
      defaultOpen
      itemComponent={(item) => (
        <Combobox.Item item={item.item}>{item.item.rawValue}</Combobox.Item>
      )}
      onChange={selected}
      onOpenChange={open}
      onInputChange={query}
    >
      <Combobox.Control>
        <Combobox.Input aria-label="Find" />
      </Combobox.Control>
      <Combobox.Content>
        <Combobox.Listbox />
      </Combobox.Content>
    </Combobox>
  ))
  const input = h.getByRole<HTMLInputElement>('combobox')
  input.focus()
  type(input, 'Al')
  query.mockClear()
  fireEvent.keyDown(input, { key: 'ArrowDown' })
  fireEvent.keyUp(input, { key: 'ArrowDown' })
  flush()
  fireEvent.keyDown(input, { key: 'Enter', isComposing: true })
  fireEvent.keyUp(input, { key: 'Enter' })
  fireEvent.keyDown(input, { key: 'Escape', keyCode: 229 })
  fireEvent.keyUp(input, { key: 'Escape' })
  flush()
  expect(selected).not.toHaveBeenCalled()
  expect(open).not.toHaveBeenCalled()
  fireEvent.compositionStart(input)
  type(input, 'Bet', true)
  fireEvent.keyDown(input, { key: 'Enter' })
  fireEvent.keyUp(input, { key: 'Enter' })
  fireEvent.keyDown(input, { key: 'Escape' })
  fireEvent.keyUp(input, { key: 'Escape' })
  flush()
  expect(query).not.toHaveBeenCalled()
  expect(selected).not.toHaveBeenCalled()
  expect(open).not.toHaveBeenCalled()
  expect(h.getByRole('option', { name: 'Alpha' })).toBeTruthy()
  finish(input, 'Beta')
  expect(query.mock.calls).toEqual([['Beta']])
  await waitFor(() =>
    expect(h.getByRole('option', { name: 'Beta' })).toBeTruthy(),
  )
})

test('Combobox remote search receives committed composition and keeps the accepted input', () => {
  const [accept, setAccept] = createSignal(false)
  const [value, setValue] = createSignal('A')
  const changed = vi.fn((text: string) => {
    if (accept()) setValue(text)
  })
  const start = vi.fn()
  const end = vi.fn()
  const h = render(() => (
    <Combobox<string>
      options={value() === 'A' ? ['Alpha'] : ['Remote Beta']}
      defaultOpen
      defaultFilter={() => true}
      itemComponent={(item) => (
        <Combobox.Item item={item.item}>{item.item.rawValue}</Combobox.Item>
      )}
      inputValue={value()}
      onInputChange={changed}
    >
      <Combobox.Control>
        <Combobox.Input
          aria-label="Find"
          onCompositionStart={start}
          onCompositionEnd={end}
        />
      </Combobox.Control>
      <Combobox.Content>
        <Combobox.Listbox />
      </Combobox.Content>
    </Combobox>
  ))
  const input = h.getByRole<HTMLInputElement>('combobox')
  input.focus()
  fireEvent.compositionStart(input)
  type(input, 'B', true)
  expect(input.value).toBe('B')
  expect(changed).not.toHaveBeenCalled()
  finish(input, 'Beta')
  expect(input.value).toBe('A')
  expect(changed.mock.calls).toEqual([['Beta']])
  expect(h.getByRole('option', { name: 'Alpha' })).toBeTruthy()
  setAccept(true)
  flush()
  fireEvent.compositionStart(input)
  type(input, 'Be', true)
  finish(input, 'Beta')
  expect(input.value).toBe('Beta')
  expect(changed.mock.calls).toEqual([['Beta'], ['Beta']])
  expect(start).toHaveBeenCalledTimes(2)
  expect(end).toHaveBeenCalledTimes(2)
  expect(h.getByRole('option', { name: 'Remote Beta' })).toBeTruthy()
})
