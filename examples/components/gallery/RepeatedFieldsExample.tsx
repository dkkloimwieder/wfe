import { createSignal } from 'solid-js'
import { Input } from '@wfe/components'
import { createForm } from '@wfe/form'
import {
  FormView,
  type CustomFieldProps,
  type FormDescription,
} from '@wfe/generator'
import {
  createReferenceSearch,
  findReferenceRecord,
} from './ReferenceSelectExample'

type InvoiceLine = {
  id: string
  item: string
  amount: string
  billing: string
  note: string
}

type Invoice = {
  total: string
  customerId: string
  lines: readonly InvoiceLine[]
  adjustments: readonly { id: string; reason: string }[]
}

const initial: Invoice = {
  total: '195.0000',
  customerId: '',
  lines: [
    {
      id: 'plan',
      item: 'Service plan',
      amount: '125.00',
      billing: 'monthly',
      note: '',
    },
    { id: 'setup', item: 'Setup', amount: '70.00', billing: 'once', note: '' },
  ],
  adjustments: [{ id: '1', reason: 'Credit' }],
}

const description = {
  id: 'gallery-invoice',
  title: 'Invoice form',
  layout: { columns: 2 },
  fields: [
    {
      field: 'total',
      label: 'Invoice total',
      control: 'decimal',
      min: '0',
      maxFractionDigits: 4,
    },
    { field: 'customerId', label: 'Customer', control: 'reference' },
    {
      field: 'lines',
      control: 'repeat',
      label: 'Invoice lines',
      help: 'The plan amount is fixed. You can remove the setup line.',
      layout: 'compact',
      span: 'full',
      fields: [
        { field: 'item', label: 'Item', control: 'text' },
        {
          field: 'amount',
          label: 'Amount',
          control: 'decimal',
          min: '0',
          maxFractionDigits: 2,
        },
        { field: 'billing', label: 'Billing', control: 'select' },
        { field: 'note', label: 'Note', control: 'custom' },
      ],
    },
    {
      field: 'adjustments',
      control: 'repeat',
      label: 'Adjustments',
      help: 'Add up to two adjustments.',
      span: 'full',
      fields: [{ field: 'reason', label: 'Reason', control: 'text' }],
    },
  ],
  submit: { id: 'save', label: 'Save invoice' },
} as const satisfies FormDescription<Invoice>

function LineNote(props: CustomFieldProps<InvoiceLine, 'note'>) {
  return (
    <Input
      id={props.id}
      value={props.value}
      placeholder={`Note for ${props.row?.item ?? 'item'}`}
      disabled={props.disabled}
      readonly={props.readOnly}
      onValueChange={props.onValueChange}
    />
  )
}

export function RepeatedFieldsExample() {
  const [values, setValues] = createSignal(initial)
  const [message, setMessage] = createSignal('')
  const customers = createReferenceSearch()
  let lastAdjustment = 1
  const form = createForm({
    values,
    defaults: () => initial,
    onValuesChange: setValues,
    validate: () => ({}),
    onSubmit: (value) => {
      const customer = value.customerId
        ? ` Customer record ${value.customerId}.`
        : ''
      setMessage(`Saved invoice total ${value.total}.${customer}`)
      return { ok: true }
    },
  })
  return (
    <div class="example-stack">
      <FormView
        description={description}
        bindings={{
          form,
          references: {
            customerId: () => ({
              ...customers,
              selected: findReferenceRecord(values().customerId),
            }),
          },
          repeated: {
            lines: {
              rowKey: (row) => row.id,
              removeEnabled: (row) => row.id !== 'plan',
              readOnly: (field, row) => field === 'amount' && row.id === 'plan',
              disabled: (field, row) => field === 'note' && row.id === 'plan',
              choices: {
                billing: (row) =>
                  row.id === 'plan'
                    ? [
                        { value: 'monthly', label: 'Monthly' },
                        { value: 'yearly', label: 'Yearly' },
                      ]
                    : [{ value: 'once', label: 'One time' }],
              },
              fields: { note: LineNote },
            },
            adjustments: {
              rowKey: (row) => row.id,
              createRow: () => ({ id: String(++lastAdjustment), reason: '' }),
              maxRows: 2,
            },
          },
        }}
      />
      <p role="status">{message()}</p>
    </div>
  )
}
