import { fireEvent, render, waitFor } from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { Field, FieldError, HelpText, Label } from '@wfe/components'
import {
  ReferenceSelect,
  type ReferenceSelectOption,
} from '@wfe/components/reference-select'

const ada = { value: '1', label: 'Ada' }
const grace = { value: '2', label: 'Grace' }
const lin = { value: '3', label: 'Lin' }

beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(
    function (this: HTMLElement) {
      return this.getAttribute('role') === 'listbox' ? 100 : 24
    },
  )
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.useRealTimers()
})

test('keeps multiple off-page values and removes them by keyboard and pointer', async () => {
  const [values, setValues] = createSignal([ada])
  const h = render(() => (
    <form>
      <ReferenceSelect
        multiple
        aria-label="Customers"
        name="customer"
        options={[grace, lin]}
        value={values()}
        onValueChange={setValues}
        onSearch={vi.fn()}
        onLoadMore={vi.fn()}
      />
    </form>
  ))
  const input = h.getByRole('combobox', { name: 'Customers' })
  const form = h.container.querySelector('form')!
  fireEvent.keyDown(input, { key: 'ArrowDown' })
  flush()
  const option = await h.findByRole('option', { name: 'Grace' })
  fireEvent.click(option)
  flush()
  expect(new FormData(form).getAll('customer')).toEqual(['1', '2'])
  fireEvent.click(h.getByRole('button', { name: 'Remove Ada' }))
  flush()
  expect(new FormData(form).getAll('customer')).toEqual(['2'])
  expect(document.activeElement).toBe(input)
  fireEvent.keyDown(input, { key: 'Backspace' })
  flush()
  expect(new FormData(form).getAll('customer')).toEqual([])
})

test('requires three characters and waits 150 ms after the last search edit', async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  const search = vi.fn<(query: string) => void>()
  const h = render(() => (
    <ReferenceSelect
      aria-label="Customer"
      options={[grace]}
      value={ada}
      onValueChange={vi.fn()}
      onSearch={search}
      onLoadMore={vi.fn()}
    />
  ))
  const input = h.getByRole<HTMLInputElement>('combobox')
  const type = (value: string) => {
    fireEvent.input(input, { target: { value } })
    flush()
  }
  input.focus()
  type(' gr ')
  expect(h.getByRole('status').textContent).toBe('Type 3 or more characters')
  expect(h.queryByRole('option')).toBeNull()
  await vi.advanceTimersByTimeAsync(150)
  expect(search).not.toHaveBeenCalled()

  type('gra')
  await vi.advanceTimersByTimeAsync(75)
  type(' grac ')
  await vi.advanceTimersByTimeAsync(149)
  expect(search).not.toHaveBeenCalled()
  await vi.advanceTimersByTimeAsync(1)
  expect(search.mock.calls).toEqual([[' grac ']])

  type('grace')
  await vi.advanceTimersByTimeAsync(75)
  type('')
  expect(h.getByRole('status').textContent).toBe('Type 3 or more characters')
  await vi.advanceTimersByTimeAsync(150)
  expect(search).toHaveBeenCalledTimes(1)

  type('grace')
  fireEvent.keyDown(input, { key: 'Escape' })
  flush()
  expect(input.value).toBe('Ada')
  await vi.advanceTimersByTimeAsync(150)
  expect(search).toHaveBeenCalledTimes(1)

  fireEvent.keyDown(input, { key: 'ArrowDown' })
  flush()
  await vi.advanceTimersByTimeAsync(150)
  expect(search).toHaveBeenCalledTimes(1)
})

test('shows the configured search hint in place of loading and options', () => {
  const [useLabel, setUseLabel] = createSignal(false)
  const h = render(() => (
    <ReferenceSelect
      aria-label="Customer"
      options={[ada]}
      onValueChange={vi.fn()}
      onSearch={vi.fn()}
      onLoadMore={vi.fn()}
      pending
      minSearchLength={4}
      messages={{ searchHint: (minimum) => `Enter at least ${minimum}` }}
      searchHintLabel={
        useLabel()
          ? (minimum) => `Search with ${minimum} characters`
          : undefined
      }
    />
  ))
  const input = h.getByRole('combobox')
  input.focus()
  fireEvent.input(input, { target: { value: 'Ada' } })
  flush()
  expect(h.getByRole('status').textContent).toBe('Enter at least 4')
  expect(h.queryByRole('option')).toBeNull()
  expect(h.getByRole('listbox').getAttribute('aria-busy')).toBeNull()

  setUseLabel(true)
  flush()
  expect(h.getByRole('status').textContent).toBe('Search with 4 characters')
})

test('requests a page at the end and keeps pending status outside the options', async () => {
  const [options, setOptions] = createSignal([ada, grace])
  const [pending, setPending] = createSignal(false)
  const [hasMore, setHasMore] = createSignal(true)
  const loadMore = vi.fn(() => setPending(true))
  const h = render(() => (
    <ReferenceSelect
      aria-label="Customer"
      options={options()}
      onValueChange={vi.fn()}
      onSearch={vi.fn()}
      onLoadMore={loadMore}
      pending={pending()}
      hasMore={hasMore()}
    />
  ))
  const input = h.getByRole('combobox')
  input.focus()
  fireEvent.keyDown(input, { key: 'ArrowDown' })
  flush()
  const listbox = await h.findByRole('listbox')
  Object.defineProperties(listbox, {
    clientHeight: { value: 100 },
    scrollHeight: { value: 200 },
  })
  fireEvent.scroll(listbox)
  expect(loadMore).not.toHaveBeenCalled()

  listbox.scrollTop = 100
  fireEvent.scroll(listbox)
  fireEvent.scroll(listbox)
  flush()
  expect(loadMore).toHaveBeenCalledTimes(1)
  expect(h.getByRole('status').textContent).toBe('Loading…')
  expect(listbox.getAttribute('aria-busy')).toBe('true')
  expect(listbox.querySelector('[role="status"]')).toBeNull()

  setPending(false)
  flush()
  fireEvent.scroll(listbox)
  expect(loadMore).toHaveBeenCalledTimes(1)
  expect(h.queryByRole('status')).toBeNull()

  setOptions([ada, grace, lin])
  flush()
  fireEvent.scroll(listbox)
  expect(loadMore).toHaveBeenCalledTimes(2)
  setPending(false)
  setHasMore(false)
  flush()
  fireEvent.scroll(listbox)
  expect(loadMore).toHaveBeenCalledTimes(2)
})

test('keeps an off-page selection and uses the accepted key for form validity', async () => {
  const [value, setValue] = createSignal<ReferenceSelectOption | null>(ada)
  const [readonly, setReadonly] = createSignal(false)
  const [disabled, setDisabled] = createSignal(false)
  const change = vi.fn((option: ReferenceSelectOption | null) =>
    setValue(option),
  )
  const h = render(() => (
    <form>
      <Field required invalid readonly={readonly()} disabled={disabled()}>
        <Label>Customer</Label>
        <ReferenceSelect
          options={[grace]}
          value={value()}
          onValueChange={change}
          onSearch={vi.fn()}
          onLoadMore={vi.fn()}
          name="customer"
        />
        <HelpText id="customer-help">Search by name.</HelpText>
        <FieldError id="customer-error">Choose a customer.</FieldError>
      </Field>
    </form>
  ))
  const input = h.getByRole<HTMLInputElement>('combobox', { name: 'Customer' })
  const form = h.container.querySelector('form')!
  const clear = h.getByRole<HTMLButtonElement>('button', {
    name: 'Clear selection',
  })
  expect(input.getAttribute('aria-describedby')?.split(' ')).toEqual(
    expect.arrayContaining(['customer-help', 'customer-error']),
  )
  expect(input.getAttribute('aria-required')).toBe('true')
  expect(input.value).toBe('Ada')
  expect(new FormData(form).get('customer')).toBe('1')

  setReadonly(true)
  flush()
  expect(input.readOnly).toBe(true)
  expect(clear.disabled).toBe(true)
  expect(new FormData(form).get('customer')).toBe('1')
  setReadonly(false)
  setDisabled(true)
  flush()
  expect(input.disabled).toBe(true)
  expect(new FormData(form).has('customer')).toBe(false)
  setDisabled(false)
  flush()

  input.focus()
  fireEvent.keyDown(input, { key: 'ArrowDown' })
  flush()
  const option = await h.findByRole('option', { name: 'Grace' })
  await waitFor(() =>
    expect(input.getAttribute('aria-activedescendant')).toBe(option.id),
  )
  fireEvent.keyDown(input, { key: 'Enter' })
  flush()
  expect(change).toHaveBeenLastCalledWith(grace)
  expect(input.value).toBe('Grace')
  expect(new FormData(form).get('customer')).toBe('2')

  fireEvent.click(clear)
  flush()
  expect(change).toHaveBeenLastCalledWith(null)
  expect(new FormData(form).get('customer')).toBe('')
  fireEvent.input(input, { target: { value: 'unaccepted text' } })
  flush()
  expect(input.checkValidity()).toBe(false)
})
