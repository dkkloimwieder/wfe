import { afterEach, expect, expectTypeOf, test } from 'vitest'
import { cleanup, fireEvent, render, waitFor } from '@solidjs/testing-library'
import { createSignal, Errored, flush } from 'solid-js'
import { createForm } from '@wfe/form'
import {
  FormView,
  type FormDescription,
  type ScalarFieldDescription,
} from '@wfe/generator'

afterEach(cleanup)

type Values = {
  amount: string
  optional: string | undefined
  nullable: string | null
  rows: readonly { id: string; price: string }[]
}

const description = {
  id: 'decimals',
  fields: [
    {
      field: 'amount',
      label: 'Amount',
      control: 'decimal',
      max: '9007199254740993.01',
    },
    {
      field: 'optional',
      label: 'Optional',
      control: 'decimal',
      empty: 'undefined',
    },
    { field: 'nullable', label: 'Nullable', control: 'decimal', empty: 'null' },
    {
      field: 'rows',
      control: 'repeat',
      fields: [
        {
          field: 'price',
          label: 'Row price',
          control: 'decimal',
          maxFractionDigits: 2,
        },
      ],
    },
  ],
  submit: { id: 'save', label: 'Save' },
} as const satisfies FormDescription<Values>

function mount() {
  const [values, setValues] = createSignal<Values>({
    amount: '9007199254740993.010',
    optional: '2',
    nullable: '3',
    rows: [{ id: 'first', price: '7.00' }],
  })
  const [readOnly, setReadOnly] = createSignal(false)
  const submissions: Readonly<Values>[] = []
  const view = render(() => {
    const form = createForm({
      values,
      defaults: values,
      onValuesChange: setValues,
      validate: () => ({}),
      onSubmit: (accepted) => {
        submissions.push(accepted)
        return { ok: true }
      },
    })
    return (
      <FormView
        description={description}
        bindings={{
          form,
          readOnly,
          repeated: { rows: { rowKey: (row) => row.id } },
        }}
      />
    )
  })
  return {
    ...view,
    values,
    setReadOnly,
    submissions,
    edit(name: string, text: string) {
      const input = view.getByRole('textbox', { name })
      fireEvent.input(input, { target: { value: text } })
      flush()
      return input
    },
    async submit() {
      fireEvent.submit(view.container.querySelector('form')!)
      flush()
      await Promise.resolve()
      flush()
      await Promise.resolve()
      flush()
    },
  }
}

test('decimal drafts block stale submission in ordinary fields and repeated rows', async () => {
  const h = mount()
  h.edit('Optional', '')
  h.edit('Nullable', '')
  await waitFor(() => expect(h.values().nullable).toBeNull())
  const amount = h.edit('Amount', '9007199254740993.011')
  const rowPrice = h.edit('Row price', '7.001')
  expect(h.values().optional).toBeUndefined()
  expect(h.values().amount).toBe('9007199254740993.010')
  expect(h.values().rows[0]?.price).toBe('7.00')
  await h.submit()
  expect(document.activeElement).toBe(amount)
  h.edit('Amount', '9007199254740993.010')
  await h.submit()
  expect(document.activeElement).toBe(rowPrice)
  expect(h.submissions).toHaveLength(0)
  h.edit('Row price', '7.01')
  await h.submit()
  expect(h.submissions).toEqual([h.values()])
  expect(h.submissions[0]?.rows[0]?.price).toBe('7.01')
})

test('read-only decimal fields use FieldValue and show the accepted text', () => {
  const h = mount()
  h.edit('Amount', '-')
  h.setReadOnly(true)
  flush()
  expect(h.queryByRole('textbox', { name: 'Amount' })).toBeNull()
  expect(h.queryByRole('textbox', { name: 'Row price' })).toBeNull()
  expect(
    h.container.querySelector('[data-generator-field="amount"] output')
      ?.textContent,
  ).toBe('9007199254740993.010')
  expect(
    h.container.querySelector('[data-generator-field="price"] output')
      ?.textContent,
  ).toBe('7.00')
})

test('the runtime guard rejects a JavaScript number for a decimal field', () => {
  type DecimalField<Value> = Extract<
    ScalarFieldDescription<{ amount: Value }>,
    { control: 'decimal' }
  >
  expectTypeOf<DecimalField<number>>().toBeNever()
  expectTypeOf<DecimalField<'1.00' | '2.00'>>().toBeNever()
  expectTypeOf<
    DecimalField<string | undefined>['empty']
  >().toEqualTypeOf<'undefined'>()

  const h = render(() => {
    const value = { amount: 10 as unknown as string }
    const form = createForm({
      values: () => value,
      defaults: () => value,
      onValuesChange: () => {},
      validate: () => ({}),
      onSubmit: () => ({ ok: true }),
    })
    const description = {
      id: 'invalid-decimal',
      fields: [{ field: 'amount', control: 'decimal' }],
    } as const satisfies FormDescription<typeof value>
    return (
      <Errored fallback={(error) => <p role="alert">{String(error())}</p>}>
        <FormView description={description} bindings={{ form }} />
      </Errored>
    )
  })
  expect(h.getByRole('alert').textContent).toContain(
    'incompatible decimal field',
  )
})
