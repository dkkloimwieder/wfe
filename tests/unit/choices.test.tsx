import { afterEach, beforeEach, expect, test, vi, describe } from 'vitest'
import { cleanup, fireEvent, render, waitFor } from '@solidjs/testing-library'
import { flush, createSignal } from 'solid-js'
import {
  Field,
  Label,
  RadioGroup,
  Select,
  Combobox,
  NativeSelect,
} from '@wfe/components'
import { ReferenceSelect } from '@wfe/components/reference-select'

describe('compound field', () => {
  beforeEach(() =>
    vi.stubGlobal('matchMedia', () => ({
      matches: false,
      addEventListener() {},
      removeEventListener() {},
    })),
  )
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  test('radio group preserves string requests and accepted named values', () => {
    const canonical = vi.fn(),
      legacy = vi.fn()
    const h = render(() => (
      <form>
        <Field>
          <Label>Plan</Label>
          <RadioGroup
            value="a"
            name="plan"
            onChange={legacy}
            onValueChange={canonical}
          >
            <RadioGroup.Item value="a">
              <RadioGroup.ItemInput />
              <RadioGroup.ItemLabel>Alpha</RadioGroup.ItemLabel>
            </RadioGroup.Item>
            <RadioGroup.Item value="b">
              <RadioGroup.ItemInput />
              <RadioGroup.ItemLabel>Beta</RadioGroup.ItemLabel>
            </RadioGroup.Item>
          </RadioGroup>
        </Field>
      </form>
    ))
    fireEvent.click(h.getByRole('radio', { name: 'Beta' }))
    flush()
    expect(canonical).toHaveBeenCalledExactlyOnceWith('b')
    expect(legacy).not.toHaveBeenCalled()
    expect(new FormData(h.container.querySelector('form')!).get('plan')).toBe(
      'a',
    )
  })

  test('Select opens its named listbox, chooses by keyboard and returns focus', async () => {
    const h = render(() => (
      <form>
        <Field>
          <Label>Plan</Label>
          <Select<string>
            name="choice"
            options={['Alpha', 'Beta', 'Blocked']}
            defaultValue="Alpha"
            optionDisabled={(value) => value === 'Blocked'}
            itemComponent={(item) => (
              <Select.Item item={item.item}>{item.item.rawValue}</Select.Item>
            )}
          >
            <Select.Trigger>
              <Select.Value<string>>
                {(state) => state.selectedOption()}
              </Select.Value>
            </Select.Trigger>
            <Select.HiddenSelect />
            <Select.Content>
              <Select.Listbox />
            </Select.Content>
          </Select>
        </Field>
      </form>
    ))
    const trigger = h.getByRole('button', { name: /Plan/ })
    trigger.focus()
    fireEvent.keyDown(trigger, { key: 'ArrowDown' })
    const list = await h.findByRole('listbox')
    expect(trigger.getAttribute('aria-controls')).toBe(list.id)
    expect(
      h.getByRole('option', { name: 'Blocked' }).getAttribute('aria-disabled'),
    ).toBe('true')
    const first = h.getByRole('option', { name: 'Alpha' })
    const next = h.getByRole('option', { name: 'Beta' })
    await waitFor(() => expect(document.activeElement).toBe(first))
    fireEvent.keyDown(first, { key: 'End' })
    await waitFor(() => expect(document.activeElement).toBe(next))
    fireEvent.keyDown(next, { key: 'Enter' })
    await waitFor(() => {
      expect(h.queryByRole('listbox')).toBeNull()
      expect(document.activeElement).toBe(trigger)
    })
    expect(new FormData(h.container.querySelector('form')!).get('choice')).toBe(
      'Beta',
    )
  })
})

test('Combobox retains its input and Field label when the field ID changes', () => {
  const [id, setId] = createSignal('first')
  const h = render(() => (
    <Field id={id()}>
      <Label>Choice</Label>
      <Combobox options={['Alpha', 'Beta']} defaultValue="Alpha">
        <Combobox.Input />
      </Combobox>
    </Field>
  ))
  flush()
  const input = h.getByRole('combobox', { name: 'Choice' })
  const originalId = input.id
  setId('second')
  flush()
  expect(h.getByRole('combobox', { name: 'Choice' })).toBe(input)
  expect(input.id).not.toBe(originalId)
  expect(h.getByText('Choice').getAttribute('for')).toBe(input.id)
})

test('Select retains the listbox and updates its ARIA link when the ID changes', () => {
  const [id, setId] = createSignal('choices-first')
  const h = render(() => (
    <Select<string>
      options={['Alpha', 'Beta']}
      defaultValue="Alpha"
      defaultOpen
      itemComponent={(props) => (
        <Select.Item item={props.item}>
          <Select.ItemLabel>{props.item.rawValue}</Select.ItemLabel>
        </Select.Item>
      )}
    >
      <Select.Trigger aria-label="Selection">Alpha</Select.Trigger>
      <Select.Listbox id={id()} />
    </Select>
  ))
  flush()
  const list = h.getByRole('listbox')
  const trigger = h.getByRole('button', { name: 'Selection' })
  expect(trigger.getAttribute('aria-controls')).toBe(list.id)
  setId('choices-second')
  flush()
  expect(h.getByRole('listbox')).toBe(list)
  expect(list.id).toBe('choices-second')
  expect(trigger.getAttribute('aria-controls')).toBe(list.id)
})

describe('choice composition', () => {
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
})

test('the named Combobox selects an exact option key with the keyboard', async () => {
  const key = 'quoted"key'
  const change = vi.fn()
  const view = render(() => (
    <Combobox
      options={[key, 'other']}
      onValueChange={change}
      defaultOpen
      itemComponent={(props) => (
        <Combobox.Item item={props.item}>
          <Combobox.ItemLabel>{props.item.rawValue}</Combobox.ItemLabel>
        </Combobox.Item>
      )}
    >
      <Combobox.Label>Target choice</Combobox.Label>
      <Combobox.Control>
        <Combobox.Input />
      </Combobox.Control>
      <Combobox.Content>
        <Combobox.Listbox />
      </Combobox.Content>
    </Combobox>
  ))
  const input = view.getByRole<HTMLInputElement>('combobox', {
    name: 'Target choice',
  })
  const option = await view.findByRole('option', { name: key })
  fireEvent.focus(input)
  fireEvent.keyDown(input, { key: 'Home' })
  flush()
  await waitFor(() =>
    expect(input.getAttribute('aria-activedescendant')).toBe(option.id),
  )
  fireEvent.keyDown(input, { key: 'Enter' })
  flush()
  await waitFor(() => expect(input.getAttribute('aria-expanded')).toBe('false'))
  expect(change).toHaveBeenCalledExactlyOnceWith(key)
  expect(input.value).toBe(key)
})

describe('native multiple selection', () => {
  const settle = async () => {
    flush()
    await Promise.resolve()
    flush()
    await Promise.resolve()
  }

  test('multiple Select submits all native selections and resets to its default', async () => {
    const change = vi.fn()
    const h = render(() => (
      <form>
        <Select<string>
          multiple
          name="choices"
          options={['Alpha', 'Beta', 'Gamma']}
          defaultValue={['Alpha']}
          onValueChange={change}
        >
          <Select.Trigger aria-label="Choices" />
          <Select.HiddenSelect />
        </Select>
      </form>
    ))
    const form = h.container.querySelector('form')!
    const select = form.querySelector('select')!
    await settle()
    for (const option of select.options)
      option.selected = ['Beta', 'Gamma'].includes(option.value)
    fireEvent.change(select)
    await settle()
    expect(change).toHaveBeenCalledExactlyOnceWith(['Beta', 'Gamma'])
    expect(new FormData(form).getAll('choices')).toEqual(['Beta', 'Gamma'])
    form.reset()
    await settle()
    expect(new FormData(form).getAll('choices')).toEqual(['Alpha'])
  })

  test('filtering a controlled Combobox keeps draft text and the accepted native value', async () => {
    const change = vi.fn()
    const h = render(() => (
      <form>
        <Combobox<string>
          name="filtered"
          options={['Alpha', 'Beta']}
          value="Alpha"
          onValueChange={change}
          itemComponent={(item) => (
            <Combobox.Item item={item.item}>
              <Combobox.ItemLabel>{item.item.rawValue}</Combobox.ItemLabel>
            </Combobox.Item>
          )}
        >
          <Combobox.Control>
            <Combobox.Input aria-label="Filtered choice" />
          </Combobox.Control>
          <Combobox.HiddenSelect />
          <Combobox.Content>
            <Combobox.Listbox />
          </Combobox.Content>
        </Combobox>
      </form>
    ))
    await settle()
    const form = h.container.querySelector('form')!
    const input = h.getByRole<HTMLInputElement>('combobox')
    fireEvent.input(input, { target: { value: 'Be' } })
    await settle()
    expect(input.value).toBe('Be')
    expect(new FormData(form).get('filtered')).toBe('Alpha')
    const select = form.querySelector('select')!
    select.value = 'Beta'
    fireEvent.change(select)
    await settle()
    expect(change).toHaveBeenCalledExactlyOnceWith('Beta')
    expect(new FormData(form).get('filtered')).toBe('Alpha')
  })
})

test('native form reset restores Combobox text and its submitted value', async () => {
  const h = render(() => (
    <form>
      <Combobox<string>
        name="choice"
        options={['Alpha', 'Beta']}
        defaultValue="Alpha"
        defaultFilter={() => true}
      >
        <Combobox.Input aria-label="Choice" />
        <Combobox.HiddenSelect />
      </Combobox>
    </form>
  ))
  const form = h.container.querySelector('form')!
  const input = h.getByRole<HTMLInputElement>('combobox')
  const select = form.querySelector('select')!
  fireEvent.change(select, { target: { value: 'Beta' } })
  flush()
  await Promise.resolve()
  flush()
  expect(input.value).toBe('Beta')
  form.reset()
  flush()
  await Promise.resolve()
  flush()
  expect(input.value).toBe('Alpha')
  expect(new FormData(form).get('choice')).toBe('Alpha')
})

test('NativeSelect reads its Field label and submits the accepted choice', () => {
  const [choice, setChoice] = createSignal('alpha')
  const h = render(() => (
    <form>
      <Field required>
        <Label>Native choice</Label>
        <NativeSelect name="choice" value={choice()} onValueChange={setChoice}>
          <option value="alpha">Alpha</option>
          <option value="beta">Beta</option>
        </NativeSelect>
      </Field>
    </form>
  ))
  const select = h.getByRole<HTMLSelectElement>('combobox', {
    name: 'Native choice',
  })
  expect(select.required).toBe(true)
  fireEvent.change(select, { target: { value: 'beta' } })
  flush()
  expect(new FormData(h.container.querySelector('form')!).get('choice')).toBe(
    'beta',
  )
})

describe('reference select', () => {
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

  test('searches once when opened by default with no options', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    const [options, setOptions] = createSignal<(typeof ada)[]>([])
    const onSearch = vi.fn(() => setOptions([ada]))
    const onOpenChange = vi.fn()
    const h = render(() => (
      <ReferenceSelect
        defaultOpen
        aria-label="Customer"
        minSearchLength={0}
        searchDelay={20}
        options={options()}
        onValueChange={vi.fn()}
        onSearch={onSearch}
        onOpenChange={onOpenChange}
        onLoadMore={vi.fn()}
      />
    ))
    flush()
    await vi.advanceTimersByTimeAsync(100)
    flush()
    expect(onSearch.mock.calls).toEqual([['', { limit: 200 }]])
    expect(onOpenChange).not.toHaveBeenCalled()
    expect(h.getByRole('option', { name: 'Ada' })).toBeDefined()
  })

  test('searches once per blank open and uses the typed query when input opens the list', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    const [options, setOptions] = createSignal<(typeof ada)[]>([])
    const [value, setValue] = createSignal<typeof ada | null>(null)
    const onSearch = vi.fn((query: string) =>
      setOptions(query ? [grace] : [ada, grace]),
    )
    const h = render(() => (
      <ReferenceSelect
        aria-label="Customer"
        minSearchLength={0}
        searchDelay={20}
        options={options()}
        value={value()}
        onValueChange={setValue}
        onSearch={onSearch}
        onLoadMore={vi.fn()}
      />
    ))
    const input = h.getByRole('combobox', { name: 'Customer' })
    fireEvent.keyDown(input, { key: 'ArrowDown' })
    flush()
    await vi.advanceTimersByTimeAsync(100)
    flush()
    expect(onSearch.mock.calls).toEqual([['', { limit: 200 }]])
    fireEvent.click(h.getByRole('option', { name: 'Ada' }))
    flush()
    expect(input).toHaveProperty('value', 'Ada')
    expect(input.getAttribute('aria-expanded')).toBe('false')

    fireEvent.keyDown(input, { key: 'ArrowDown' })
    flush()
    expect(input.getAttribute('aria-expanded')).toBe('true')
    await vi.advanceTimersByTimeAsync(100)
    fireEvent.keyDown(input, { key: 'Escape' })
    flush()
    fireEvent.input(input, { target: { value: 'Gra' } })
    flush()
    await vi.advanceTimersByTimeAsync(100)
    flush()
    expect(h.getByRole('option', { name: 'Grace' })).toBeDefined()
    expect(onSearch.mock.calls).toEqual([
      ['', { limit: 200 }],
      ['', { limit: 200 }],
      ['Gra', { limit: 200 }],
    ])
  })

  test('passes the app page size and uses the current result count as the next offset', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    const [options, setOptions] = createSignal<(typeof ada)[]>([])
    const onSearch = vi.fn(() => setOptions([ada, grace]))
    const onLoadMore = vi.fn()
    const h = render(() => (
      <ReferenceSelect
        aria-label="Customer"
        options={options()}
        hasMore={options().length > 0}
        pageSize={50}
        searchDelay={20}
        onSearch={onSearch}
        onLoadMore={onLoadMore}
        onValueChange={vi.fn()}
      />
    ))
    fireEvent.input(h.getByRole('combobox'), { target: { value: 'customer' } })
    flush()
    await vi.advanceTimersByTimeAsync(20)
    flush()
    expect(onSearch.mock.calls).toEqual([['customer', { limit: 50 }]])

    const list = h.getByRole('listbox')
    Object.defineProperties(list, {
      clientHeight: { value: 40 },
      scrollHeight: { value: 100 },
    })
    list.scrollTop = 60
    fireEvent.scroll(list)
    fireEvent.scroll(list)
    expect(onLoadMore.mock.calls).toEqual([[{ offset: 2, limit: 50 }]])
  })

  test('shows the minimum on an empty open and after a short edit', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    const onSearch = vi.fn()
    const h = render(() => (
      <ReferenceSelect
        aria-label="Customer"
        minSearchLength={3}
        searchDelay={20}
        options={[]}
        onValueChange={vi.fn()}
        onSearch={onSearch}
        onLoadMore={vi.fn()}
      />
    ))
    const input = h.getByRole('combobox', { name: 'Customer' })
    fireEvent.keyDown(input, { key: 'ArrowDown' })
    flush()
    expect(h.getByRole('status').textContent).toBe(
      'Type 3 or more characters to search',
    )
    expect(h.queryAllByRole('option')).toHaveLength(0)

    fireEvent.input(input, { target: { value: 'Gra' } })
    flush()
    expect(h.queryByRole('status')).toBeNull()
    fireEvent.input(input, { target: { value: 'Gr' } })
    flush()
    expect(h.getByRole('status').textContent).toBe(
      'Type 3 or more characters to search',
    )
    await vi.advanceTimersByTimeAsync(100)
    expect(onSearch).not.toHaveBeenCalled()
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
    expect(input.getAttribute('aria-expanded')).toBe('true')
    fireEvent.click(h.getByRole('button', { name: 'Remove Ada' }))
    flush()
    expect(new FormData(form).getAll('customer')).toEqual(['2'])
    expect(document.activeElement).toBe(input)
    fireEvent.keyDown(input, { key: 'Backspace' })
    flush()
    expect(new FormData(form).getAll('customer')).toEqual([])
  })
})
