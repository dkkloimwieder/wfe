import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { cleanup, fireEvent, render, within } from '@solidjs/testing-library'
import { createSignal, Errored, flush } from 'solid-js'
import { createForm } from '@wfe/form'
import type { FormErrors, FormSnapshot } from '@wfe/form'
import { Input } from '@wfe/components'
import { FormView } from '@wfe/generator'
import type {
  FormDescription,
  CustomFieldProps,
  RepeatedFieldBinding,
} from '@wfe/generator'

interface Row {
  key: string
  name: string
  quantity: number | null
  active: boolean
}
interface Values {
  title: string
  entries: readonly Row[]
}
const initial: Values = {
  title: 'List',
  entries: [
    { key: 'a', name: 'First', quantity: 1, active: true },
    { key: 'b', name: 'Second', quantity: 2, active: false },
  ],
}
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
const settle = async () => {
  flush()
  await Promise.resolve()
  flush()
}
type RowOptions = Omit<
  RepeatedFieldBinding<Row, never>,
  'rowKey' | 'createRow'
> & {
  fixed?: boolean
  layout?: 'stacked' | 'compact'
  nameFormat?: 'short-hash'
}

function mount({ fixed, layout, nameFormat, ...rowOptions }: RowOptions = {}) {
  const [values, setValues] = createSignal<Readonly<Values>>(initial)
  const [disabled, setDisabled] = createSignal(false)
  const [readOnly, setReadOnly] = createSignal(false)
  const [reversedFields, setReversedFields] = createSignal(false)
  let reject = false,
    next = 0,
    errors: FormErrors<Values> = {}
  const change = vi.fn((value: Readonly<Values>) => {
    if (!reject) setValues(value)
  })
  const factory = vi.fn((): Row => ({
    key: `added-${++next}`,
    name: '',
    quantity: null,
    active: false,
  }))
  const submit = vi.fn((_snapshot: FormSnapshot<Values>) => ({
    ok: true as const,
  }))
  let form!: ReturnType<typeof createForm<Values>>
  const children = [
    { field: 'name', control: 'text', help: 'Row name', format: nameFormat },
    { field: 'quantity', control: 'number', empty: 'null' },
    { field: 'active', control: 'checkbox' },
  ] as const
  const h = render(() => {
    form = createForm<Values>({
      values,
      defaults: () => initial,
      onValuesChange: change,
      validate: () => errors,
      onSubmit: submit,
    })
    return (
      <Errored fallback={(error) => <p role="alert">{String(error())}</p>}>
        <FormView
          description={
            {
              id: 'repeated',
              fields: [
                { field: 'title', control: 'text' },
                {
                  field: 'entries',
                  control: 'repeat',
                  layout,
                  columns: 2,
                  help: 'Repeated values',
                  fields: reversedFields() ? [...children].reverse() : children,
                },
              ],
              submit: { id: 'save' },
            } as const satisfies FormDescription<Values>
          }
          bindings={{
            form,
            disabled,
            readOnly,
            repeated: {
              entries: {
                rowKey: (row) => row.key,
                createRow: fixed ? undefined : factory,
                ...rowOptions,
              },
            },
          }}
        />
      </Errored>
    )
  })
  flush()
  const row = (key: string) =>
    h.container.querySelector<HTMLElement>(`[data-generator-row="${key}"]`)!
  return {
    ...h,
    row,
    form,
    values,
    setValues,
    change,
    factory,
    submit,
    setDisabled,
    setReadOnly,
    setReversedFields,
    reject: (value: boolean) => {
      reject = value
    },
    errors: (next: FormErrors<Values>) => {
      errors = next
    },
  }
}
test('repeated records reuse named scalar controls and row fieldsets without initial requests', () => {
  const h = mount()
  const group = h.getByRole('group', { name: 'entries' })
  expect(group.querySelector('.ui-form-repeat-header')).toBeNull()
  expect(
    within(h.row('a')).getByRole('textbox', { name: 'name' }),
  ).toHaveProperty('value', 'First')
  expect(
    within(h.row('b')).getByRole('checkbox', { name: 'active' }),
  ).toHaveProperty('checked', false)
  expect(h.getAllByRole('button', { name: /Remove entries row/ })).toHaveLength(
    2,
  )
  expect(h.factory).not.toHaveBeenCalled()
  expect(h.change).not.toHaveBeenCalled()
})
test('compact rows share headers and keep named controls and row actions', async () => {
  const h = mount({
    layout: 'compact',
    maxRows: 2,
    removeEnabled: (row) => row.key === 'b',
    disabled: (field, row) => field === 'active' && row.key === 'a',
  })
  const group = h.getByRole('group', { name: 'entries' })
  const headers = group.querySelectorAll('.ui-form-repeat-header')
  expect(headers).toHaveLength(1)
  const header = headers[0]!
  expect(header.getAttribute('aria-hidden')).toBe('true')
  const headings = () => Array.from(header.children, (cell) => cell.textContent)
  expect(headings()).toEqual(['name', 'quantity', 'active'])
  const first = within(h.row('a'))
  const name = first.getByRole('textbox', { name: 'name' })
  expect(first.getByRole('checkbox', { name: 'active' })).toHaveProperty(
    'disabled',
    true,
  )
  expect(first.queryByRole('button', { name: /Remove entries row/ })).toBeNull()
  const remove = within(h.row('b')).getByRole('button', {
    name: /Remove entries row/,
  })
  const add = h.getByRole('button', { name: 'Add row' })
  expect(h.row('b').nextElementSibling?.contains(add)).toBe(true)
  expect(add.getAttribute('aria-disabled')).toBe('true')
  h.setReversedFields(true)
  await settle()
  expect(headings()).toEqual(['active', 'quantity', 'name'])
  expect(first.getByRole('textbox', { name: 'name' })).toBe(name)
  fireEvent.click(remove)
  await settle()
  expect(add.getAttribute('aria-disabled')).toBeNull()
})
test('compact rows retain field and row error associations', async () => {
  const h = mount({ layout: 'compact', fixed: true })
  h.errors({
    rows: {
      entries: { a: { fields: { active: 'Required' }, row: 'Review row' } },
    },
  })
  expect(await h.form.submit()).toEqual({ status: 'invalid' })
  await settle()
  const row = h.row('a')
  const active = within(row).getByRole('checkbox', { name: 'active' })
  const descriptions = active.getAttribute('aria-describedby')?.split(' ')
  expect(
    descriptions?.map((id) => document.getElementById(id)?.textContent),
  ).toContain('Required')
  expect(
    document.getElementById(row.getAttribute('aria-describedby')!)?.textContent,
  ).toBe('Review row')
  expect(h.queryByRole('button', { name: 'Add row' })).toBeNull()
})
test('add, row edit and remove use the existing accepted-value request path', async () => {
  const h = mount()
  const add = h.getByRole<HTMLButtonElement>('button', { name: 'Add row' })
  const remove = within(h.row('a')).getByRole<HTMLButtonElement>('button', {
    name: /Remove entries row/,
  })
  expect(add.type).toBe('button')
  expect(remove.type).toBe('button')
  expect(add.parentElement?.classList.contains('ui-form-actions')).toBe(true)
  expect(remove.parentElement?.classList.contains('ui-form-actions')).toBe(true)
  expect(remove.parentElement?.getAttribute('data-form-span')).toBe('full')
  fireEvent.click(h.getByRole('button', { name: 'Add row' }))
  await settle()
  expect(h.factory).toHaveBeenCalledTimes(1)
  expect(h.values().entries).toHaveLength(3)
  const input = within(h.row('added-1')).getByRole('textbox', { name: 'name' })
  fireEvent.input(input, { target: { value: 'Third' } })
  await settle()
  expect(h.values().entries.at(-1)?.name).toBe('Third')
  fireEvent.click(
    within(h.row('a')).getByRole('button', { name: /Remove entries row/ }),
  )
  await settle()
  expect(h.values().entries.map((row) => row.key)).toEqual(['b', 'added-1'])
  expect(h.change).toHaveBeenCalledTimes(3)
  expect(h.submit).not.toHaveBeenCalled()
})
test('rejected add, edit and removal leave rows and retained controls unchanged', async () => {
  const h = mount()
  h.reject(true)
  const input = within(h.row('a')).getByRole('textbox', { name: 'name' })
  fireEvent.click(h.getByRole('button', { name: 'Add row' }))
  fireEvent.input(input, { target: { value: 'Rejected' } })
  fireEvent.click(
    within(h.row('a')).getByRole('button', { name: /Remove entries row/ }),
  )
  await settle()
  expect(h.values()).toEqual(initial)
  expect(within(h.row('a')).getByRole('textbox', { name: 'name' })).toBe(input)
  expect(input).toHaveProperty('value', 'First')
  expect(h.change).toHaveBeenCalledTimes(3)
})
test('row and field reorder retain a focused numeric draft and edits resolve the latest key', async () => {
  const h = mount()
  const quantity = within(h.row('a')).getByRole<HTMLInputElement>('textbox', {
    name: 'quantity',
  })
  quantity.focus()
  fireEvent.input(quantity, { target: { value: '-' } })
  h.setValues({ ...initial, entries: [...initial.entries].reverse() })
  h.setReversedFields(true)
  await settle()
  expect(within(h.row('a')).getByRole('textbox', { name: 'quantity' })).toBe(
    quantity,
  )
  expect(document.activeElement).toBe(quantity)
  expect(quantity.value).toBe('-')
  fireEvent.input(quantity, { target: { value: '9' } })
  await settle()
  expect(h.values().entries.map((row) => [row.key, row.quantity])).toEqual([
    ['b', 2],
    ['a', 9],
  ])
})
test('inserting a row before a retained row preserves its control and focus', async () => {
  const h = mount()
  const input = within(h.row('b')).getByRole('textbox', { name: 'name' })
  input.focus()
  h.setValues({
    ...initial,
    entries: [{ ...initial.entries[0]!, key: 'new' }, ...initial.entries],
  })
  await settle()
  expect(within(h.row('b')).getByRole('textbox', { name: 'name' })).toBe(input)
  expect(document.activeElement).toBe(input)
})
test('row messages follow stable keys and retain scalar error/help associations', async () => {
  const h = mount()
  h.setValues({ ...initial, entries: [...initial.entries].reverse() })
  await settle()
  h.errors({
    fields: { entries: 'Review entries' },
    rows: {
      entries: {
        a: {
          fields: { name: 'Enter a different name' },
          row: 'Review first record',
        },
      },
    },
  })
  expect(await h.form.submit()).toEqual({ status: 'invalid' })
  await settle()
  const input = within(h.row('a')).getByRole('textbox', { name: 'name' })
  expect(input.getAttribute('aria-invalid')).toBe('true')
  const messages = input
    .getAttribute('aria-describedby')!
    .split(' ')
    .map((id) => document.getElementById(id)?.textContent)
  expect(messages).toContain('Row name')
  expect(messages).toContain('Enter a different name')
  expect(h.row('a').getAttribute('aria-invalid')).toBe('true')
  expect(
    document.getElementById(h.row('a').getAttribute('aria-describedby')!)
      ?.textContent,
  ).toBe('Review first record')
  expect(within(h.row('b')).queryByText('Enter a different name')).toBeNull()
  expect(h.submit).not.toHaveBeenCalled()
})
test.each(['disabled', 'readOnly'] as const)(
  '%s groups prevent factories and row change callbacks',
  async (lock) => {
    const h = mount()
    if (lock === 'disabled') h.setDisabled(true)
    else h.setReadOnly(true)
    await settle()
    const add = h.getByRole<HTMLButtonElement>('button', { name: 'Add row' })
    expect(add.disabled).toBe(true)
    fireEvent.click(add)
    fireEvent.click(
      within(h.row('a')).getByRole('button', { name: /Remove entries row/ }),
    )
    fireEvent.input(within(h.row('a')).getByRole('textbox', { name: 'name' }), {
      target: { value: 'Blocked' },
    })
    await settle()
    expect(h.factory).not.toHaveBeenCalled()
    expect(h.change).not.toHaveBeenCalled()
  },
)
test('duplicate row keys reject the description instead of merging owners', async () => {
  const h = mount()
  h.setValues({
    ...initial,
    entries: [initial.entries[0]!, { ...initial.entries[1]!, key: 'a' }],
  })
  await settle()
  expect(h.getByRole('alert').textContent).toContain('duplicate repeated row')
})
test('removed input and action handlers cannot alter a remaining row', async () => {
  const h = mount()
  const input = within(h.row('a')).getByRole('textbox', { name: 'name' })
  const remove = within(h.row('a')).getByRole('button', {
    name: /Remove entries row/,
  })
  h.setValues({ ...initial, entries: [initial.entries[1]!] })
  await settle()
  fireEvent.input(input, { target: { value: 'Detached' } })
  fireEvent.click(remove)
  expect(h.change).not.toHaveBeenCalled()
  expect(h.values().entries[0]?.key).toBe('b')
})
test('adding focuses an accepted new row and removing it restores the add action', async () => {
  const h = mount()
  const add = h.getByRole('button', { name: 'Add row' })
  add.focus()
  fireEvent.click(add)
  await settle()
  const input = within(h.row('added-1')).getByRole('textbox', { name: 'name' })
  expect(document.activeElement).toBe(input)
  const remove = within(h.row('added-1')).getByRole('button', {
    name: /Remove entries row/,
  })
  remove.focus()
  fireEvent.click(remove)
  await settle()
  expect(document.activeElement).toBe(add)
})
test('fixed lists hide Add row and restore group focus after an allowed removal', async () => {
  const h = mount({ fixed: true, removeEnabled: (row) => row.active })
  const group = h.getByRole('group', { name: 'entries' })
  expect(h.queryByRole('button', { name: 'Add row' })).toBeNull()
  expect(
    within(h.row('b')).queryByRole('button', { name: /Remove entries row/ }),
  ).toBeNull()
  const remove = within(h.row('a')).getByRole('button', {
    name: /Remove entries row/,
  })
  remove.focus()
  fireEvent.click(remove)
  await settle()
  expect(h.values().entries).toEqual([initial.entries[1]])
  expect(document.activeElement).toBe(group)
})

test('Add row uses the accepted count and becomes available after removal', async () => {
  const h = mount({ maxRows: 1 })
  const add = h.getByRole('button', { name: 'Add row' })
  expect(add.getAttribute('aria-disabled')).toBe('true')
  fireEvent.click(add)
  expect(h.factory).not.toHaveBeenCalled()
  const firstRemove = within(h.row('a')).getByRole('button', {
    name: /Remove entries row/,
  })
  firstRemove.focus()
  fireEvent.click(firstRemove)
  await settle()
  expect(add.getAttribute('aria-disabled')).toBe('true')
  expect(document.activeElement).toBe(add)
  fireEvent.click(
    within(h.row('b')).getByRole('button', { name: /Remove entries row/ }),
  )
  await settle()
  expect(add.getAttribute('aria-disabled')).toBeNull()
  expect(document.activeElement).toBe(add)
  fireEvent.click(add)
  await settle()
  expect(h.factory).toHaveBeenCalledTimes(1)
  expect(add.getAttribute('aria-disabled')).toBe('true')
})

test('row field state updates without replacing a sibling draft or moving focus', async () => {
  const readOnlyName = '0123456789'
  const h = mount({
    nameFormat: 'short-hash',
    readOnly: (field, row) => field === 'name' && row.name === readOnlyName,
    disabled: (field, row) => field === 'active' && row.name === readOnlyName,
  })
  const first = within(h.row('a'))
  const quantity = first.getByRole<HTMLInputElement>('textbox', {
    name: 'quantity',
  })
  const active = first.getByRole<HTMLInputElement>('checkbox', {
    name: 'active',
  })
  quantity.focus()
  fireEvent.input(quantity, { target: { value: '-' } })
  h.setValues({
    ...initial,
    entries: [
      { ...initial.entries[0]!, name: readOnlyName },
      initial.entries[1]!,
    ],
  })
  await settle()
  expect(first.queryByRole('textbox', { name: 'name' })).toBeNull()
  expect(first.getByRole('status', { name: 'name' }).textContent).toBe(
    '01234567',
  )
  expect(active.disabled).toBe(true)
  expect(
    within(h.row('b')).getByRole('checkbox', { name: 'active' }),
  ).toHaveProperty('disabled', false)
  expect(first.getByRole('textbox', { name: 'quantity' })).toBe(quantity)
  expect(quantity.value).toBe('-')
  expect(document.activeElement).toBe(quantity)
  h.setValues(initial)
  await settle()
  expect(first.getByRole('textbox', { name: 'name' })).toHaveProperty(
    'value',
    'First',
  )
  expect(active.disabled).toBe(false)
})

test('form submission keeps raw repeated values and calls the application once', async () => {
  const h = mount()
  fireEvent.submit(h.container.querySelector('form')!)
  await settle()
  expect(h.submit).toHaveBeenCalledTimes(1)
  expect(h.submit.mock.calls[0]?.[0]).toEqual(initial)
})

test('nested numeric drafts block the existing form submission path and focus the invalid control', async () => {
  const h = mount()
  const quantity = within(h.row('a')).getByRole('textbox', { name: 'quantity' })
  fireEvent.input(quantity, { target: { value: '-' } })
  await settle()
  fireEvent.submit(h.container.querySelector('form')!)
  await settle()
  expect(h.submit).not.toHaveBeenCalled()
  expect(document.activeElement).toBe(quantity)
})

test.each(['', '  '])('blank row key %j rejects the group', async (key) => {
  const h = mount()
  h.setValues({ ...initial, entries: [{ ...initial.entries[0]!, key }] })
  await settle()
  expect(h.getByRole('alert').textContent).toContain(
    'repeated row identity is empty',
  )
})
test('special application keys produce unique associated control IDs', async () => {
  const h = mount()
  h.setValues({
    ...initial,
    entries: [
      { ...initial.entries[0]!, key: 'constructor' },
      { ...initial.entries[1]!, key: '\ud800:/#' },
    ],
  })
  await settle()
  const names = h.getAllByRole<HTMLInputElement>('textbox', {
    name: 'name',
  })
  expect(names).toHaveLength(2)
  expect(new Set(names.map((input) => input.id)).size).toBe(2)
  for (const input of names) expect(input.labels?.[0]?.htmlFor).toBe(input.id)
  expect(h.queryByRole('alert')).toBeNull()
})
test('row-aware choices and custom props follow accepted rows without replacing controls', async () => {
  interface ChoiceRow {
    key: string
    mode: 'alpha' | 'beta'
    preset: 'normal'
    amount: number
  }
  interface ChoiceValues {
    entries: readonly ChoiceRow[]
  }
  const [values, setValues] = createSignal<Readonly<ChoiceValues>>({
    entries: [
      { key: 'a', mode: 'alpha', preset: 'normal', amount: 1 },
      { key: 'b', mode: 'beta', preset: 'normal', amount: 2 },
    ],
  })
  const retained: Array<(amount: number) => void> = []
  const readChoices = vi.fn()
  const Custom = (props: CustomFieldProps<ChoiceRow, 'amount'>) => {
    retained.push(props.onValueChange)
    return (
      <Input
        id={props.id}
        value={String(props.value)}
        data-row-amount={props.row?.amount}
        onValueChange={(value) => props.onValueChange(Number(value))}
      />
    )
  }
  const h = render(() => {
    const form = createForm<ChoiceValues>({
      values,
      defaults: values,
      onValuesChange: setValues,
      validate: () => ({}),
      onSubmit: () => ({ ok: true }),
    })
    return (
      <FormView
        description={
          {
            id: 'nested-bindings',
            fields: [
              {
                field: 'entries',
                control: 'repeat',
                fields: [
                  { field: 'mode', control: 'select' },
                  { field: 'preset', control: 'select' },
                  { field: 'amount', control: 'custom' },
                ],
              },
            ],
          } as const
        }
        bindings={{
          form,
          repeated: {
            entries: {
              rowKey: (row) => row.key,
              choices: {
                mode: (row) => {
                  readChoices(row)
                  const beta = { value: 'beta', label: 'Beta' } as const
                  return row.amount < 5
                    ? [{ value: 'alpha', label: 'Alpha' }, beta]
                    : [beta]
                },
                preset: () => [{ value: 'normal', label: 'Normal' }] as const,
              },
              fields: { amount: Custom },
            },
          },
        }}
      />
    )
  })
  flush()
  const first = h.container.querySelector<HTMLElement>(
    '[data-generator-row="a"]',
  )!
  const row = within(first)
  const input = row.getByRole('textbox', { name: 'amount' })
  const mode = row.getByRole('button', { name: /^mode/ })
  expect(mode.textContent).toContain('Alpha')
  expect(row.getByRole('button', { name: /^preset/ }).textContent).toContain(
    'Normal',
  )
  expect(input.getAttribute('data-row-amount')).toBe('1')
  setValues({ entries: [...values().entries].reverse() })
  await settle()
  input.focus()
  fireEvent.input(input, { target: { value: '7' } })
  await settle()
  expect(values().entries.map((row) => [row.key, row.amount])).toEqual([
    ['b', 2],
    ['a', 7],
  ])
  expect(values().entries[1]?.mode).toBe('alpha')
  expect(readChoices).toHaveBeenCalledWith(values().entries[1])
  expect(row.getByRole('button', { name: /^mode/ })).toBe(mode)
  expect(mode.textContent).toContain('Alpha')
  expect(row.getByRole('textbox', { name: 'amount' })).toBe(input)
  expect(input.getAttribute('data-row-amount')).toBe('7')
  expect(document.activeElement).toBe(input)
  const [second, updated] = values().entries
  setValues({ entries: [second!, { ...updated!, mode: 'beta' }] })
  await settle()
  expect(mode.textContent).toContain('Beta')
  setValues({ entries: [second!] })
  await settle()
  retained[0]!(9)
  await settle()
  expect(values().entries).toEqual([second])
})

test.each(['hidden', 'inert', 'aria-hidden', 'style'])(
  'queued add focus respects a parent that becomes %s',
  async (kind) => {
    const h = mount()
    const add = h.getByRole('button', { name: 'Add row' })
    add.focus()
    fireEvent.click(add)
    if (kind === 'style') h.container.style.display = 'none'
    else h.container.setAttribute(kind, kind === 'aria-hidden' ? 'true' : '')
    await settle()
    const input = h.row('added-1').querySelector('input')
    expect(document.activeElement).not.toBe(input)
  },
)
test('queued add focus preserves an intervening focus change', async () => {
  const h = mount()
  const other = document.createElement('button')
  document.body.append(other)
  try {
    const add = h.getByRole('button', { name: 'Add row' })
    add.focus()
    fireEvent.click(add)
    other.focus()
    await settle()
    expect(document.activeElement).toBe(other)
  } finally {
    other.remove()
  }
})
test('queued add focus becomes inert when its view is disposed', async () => {
  const h = mount()
  const add = h.getByRole('button', { name: 'Add row' })
  add.focus()
  fireEvent.click(add)
  h.unmount()
  await settle()
  expect(h.container.querySelector('form')).toBeNull()
  expect(document.activeElement).toBe(document.body)
})

function inheritedBindings<T extends object>(prototype: T): T {
  return Object.create(prototype) as T
}

test.each(['custom', 'select'] as const)(
  'scalar %s bindings reject inherited entries for special field keys',
  (control) => {
    const initial = { constructor: 'alpha' }
    const h = render(() => {
      const form = createForm({
        values: () => initial,
        defaults: () => initial,
        onValuesChange() {},
        validate: () => ({}),
        onSubmit: () => ({ ok: true }),
      })
      return (
        <Errored fallback={(error) => <p role="alert">{String(error())}</p>}>
          {control === 'custom' ? (
            <FormView
              description={{
                id: 'inherited',
                fields: [{ field: 'constructor', control: 'custom' }],
              }}
              bindings={{
                form,
                fields: inheritedBindings({
                  constructor: () => <span>Inherited component</span>,
                }),
              }}
            />
          ) : (
            <FormView
              description={{
                id: 'inherited',
                fields: [{ field: 'constructor', control: 'select' }],
              }}
              bindings={{
                form,
                choices: inheritedBindings({
                  constructor: () => [{ value: 'alpha', label: 'Alpha' }],
                }),
              }}
            />
          )}
        </Errored>
      )
    })
    expect(h.getByRole('alert').textContent).toContain(
      control === 'custom' ? 'missing custom field' : 'missing choices',
    )
  },
)
test('repeated bindings reject inherited group entries', () => {
  const initial = { constructor: [{ key: 'first', name: 'Name' }] }
  const inherited = inheritedBindings({
    constructor: {
      rowKey: (row: { key: string }) => row.key,
      createRow: () => ({ key: 'next', name: '' }),
    },
  })
  const h = render(() => {
    const form = createForm({
      values: () => initial,
      defaults: () => initial,
      onValuesChange() {},
      validate: () => ({}),
      onSubmit: () => ({ ok: true }),
    })
    return (
      <Errored fallback={(error) => <p role="alert">{String(error())}</p>}>
        <FormView
          description={
            {
              id: 'inherited-group',
              fields: [
                {
                  field: 'constructor',
                  control: 'repeat',
                  fields: [{ field: 'name', control: 'text' }],
                },
              ],
            } as const
          }
          bindings={{ form, repeated: inherited }}
        />
      </Errored>
    )
  })
  expect(h.getByRole('alert').textContent).toContain('missing repeated binding')
})
