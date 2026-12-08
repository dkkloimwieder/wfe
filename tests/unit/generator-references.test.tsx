import { cleanup, fireEvent, render } from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
import { afterEach, expect, expectTypeOf, test, vi } from 'vitest'
import { createForm } from '@wfe/form'
import {
  FormView,
  type FormDescription,
  type FormReferenceSource,
  type ScalarFieldDescription,
} from '@wfe/generator'

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

const ada = { value: '1', label: 'Ada' }
const source: FormReferenceSource = {
  options: [],
  selected: ada,
  onSearch: () => {},
  onLoadMore: () => {},
}

test('a required reference uses the accepted ID and shows the label when read-only', () => {
  type ReferenceField<Value> = Extract<
    ScalarFieldDescription<{ customerId: Value }>,
    { control: 'reference' }
  >
  expectTypeOf<ReferenceField<number>>().toBeNever()
  expectTypeOf<ReferenceField<'1' | '2'>>().toBeNever()

  const initial = { customerId: ada.value }
  const [values, setValues] = createSignal(initial)
  const [readOnly, setReadOnly] = createSignal(false)
  const validate = vi.fn(() => ({}))
  const description = {
    id: 'customer',
    fields: [
      {
        field: 'customerId',
        label: 'Customer',
        control: 'reference',
        required: true,
      },
    ],
    submit: { id: 'save' },
  } as const satisfies FormDescription<typeof initial>
  const h = render(() => {
    const form = createForm({
      values,
      defaults: () => initial,
      onValuesChange: setValues,
      validate,
      onSubmit: () => ({ ok: true }),
    })
    return (
      <FormView
        description={description}
        bindings={{ form, readOnly, references: { customerId: source } }}
      />
    )
  })
  const input = h.getByRole<HTMLInputElement>('combobox', { name: 'Customer' })
  expect(input.value).toBe('Ada')
  fireEvent.click(h.getByRole('button', { name: 'Clear selection' }))
  flush()
  expect(values().customerId).toBe('')
  fireEvent.input(input, { target: { value: 'Ada' } })
  flush()
  validate.mockClear()
  fireEvent.submit(h.getByRole('form'))
  expect(document.activeElement).toBe(input)
  expect(validate).not.toHaveBeenCalled()
  expect(values().customerId).toBe('')

  setValues(initial)
  setReadOnly(true)
  flush()
  expect(h.queryByRole('combobox', { name: 'Customer' })).toBeNull()
  expect(h.container.querySelector('output')?.textContent).toBe('Ada')
})

test('a repeated search uses the current row and its source search settings', async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  const initial = { rows: [{ id: 'first', region: 'North', customerId: '' }] }
  const [values, setValues] = createSignal(initial)
  const search = vi.fn<(region: string, query: string) => void>()
  const description = {
    id: 'customers',
    fields: [
      {
        field: 'rows',
        control: 'repeat',
        fields: [
          { field: 'region', control: 'text', label: 'Region' },
          { field: 'customerId', control: 'reference', label: 'Customer' },
        ],
      },
    ],
  } as const satisfies FormDescription<typeof initial>
  const h = render(() => {
    const form = createForm({
      values,
      defaults: () => initial,
      onValuesChange: setValues,
      validate: () => ({}),
      onSubmit: () => ({ ok: true }),
    })
    return (
      <FormView
        description={description}
        bindings={{
          form,
          repeated: {
            rows: {
              rowKey: (row) => row.id,
              references: {
                customerId: (row) => ({
                  ...source,
                  minSearchLength: 4,
                  searchDelay: 75,
                  onSearch: (query) => search(row.region, query),
                }),
              },
            },
          },
        }}
      />
    )
  })
  const customer = h.getByRole('combobox', { name: 'Customer' })
  fireEvent.input(h.getByRole('textbox', { name: 'Region' }), {
    target: { value: 'South' },
  })
  flush()
  expect(h.getByRole('combobox', { name: 'Customer' })).toBe(customer)
  customer.focus()
  fireEvent.input(customer, { target: { value: 'Ada' } })
  flush()
  expect(h.getByRole('status').textContent).toBe('Type 4 or more characters')
  await vi.advanceTimersByTimeAsync(150)
  expect(search).not.toHaveBeenCalled()

  fireEvent.input(customer, { target: { value: 'Adal' } })
  flush()
  await vi.advanceTimersByTimeAsync(74)
  expect(search).not.toHaveBeenCalled()
  await vi.advanceTimersByTimeAsync(1)
  expect(search.mock.calls).toEqual([['South', 'Adal']])
  expect(values().rows[0]?.customerId).toBe('')
})
