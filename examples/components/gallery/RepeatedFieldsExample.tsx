import { createSignal, Show } from 'solid-js'
import {
  Button,
  FormActions,
  FormGrid,
  FormSection,
  Input,
  SummaryList,
} from '@wfe/components'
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

import { FormTable } from '../../shared/controls/FormTable'
import type { NativeColumnDef } from '@wfe/components/table/core'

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
  layout: {
    groups: [
      {
        id: 'header',
        title: 'Invoice details',
        columns: 2,
        fields: ['total', 'customerId'],
      },
      {
        id: 'entries',
        title: 'Invoice entries',
        fields: ['lines', 'adjustments'],
      },
    ],
  },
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

const previewColumns: readonly NativeColumnDef<InvoiceLine>[] = [
  { id: 'item', header: 'Item', accessorKey: 'item' },
  { id: 'amount', header: 'Amount', accessorKey: 'amount' },
  {
    id: 'billing',
    header: 'Billing',
    accessorFn: (row) =>
      billingChoices.find((choice) => choice.value === row.billing)?.label ??
      row.billing,
  },
  { id: 'note', header: 'Note', accessorKey: 'note' },
]
const billingChoices = [
  { value: 'monthly', label: 'Monthly' },
  { value: 'yearly', label: 'Yearly' },
  { value: 'once', label: 'One time' },
]
const reviewDescription = {
  ...description,
  submit: { id: 'preview', label: 'Preview' },
} as const

export function RepeatedFieldsExample(props: { review?: boolean } = {}) {
  const [values, setValues] = createSignal(initial)
  const [message, setMessage] = createSignal('')
  const [preview, setPreview] = createSignal<Invoice>()
  const customers = createReferenceSearch()
  let lastAdjustment = 1
  const form = createForm({
    values,
    defaults: () => initial,
    onValuesChange: setValues,
    validate: () => ({}),
    onSubmit: (value) => {
      if (props.review) {
        setPreview(value)
        setMessage('')
        return { ok: true }
      }
      const customer = value.customerId
        ? ` Customer record ${value.customerId}.`
        : ''
      setMessage(`Saved invoice total ${value.total}.${customer}`)
      return { ok: true }
    },
  })
  return (
    <div class="example-stack" data-form-panels="">
      <Show
        when={preview()}
        keyed
        fallback={
          <FormView
            spacing="sections"
            description={props.review ? reviewDescription : description}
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
                  readOnly: (field, row) =>
                    field === 'amount' && row.id === 'plan',
                  disabled: (field, row) =>
                    field === 'note' && row.id === 'plan',
                  choices: {
                    billing: (row) =>
                      billingChoices.filter((choice) =>
                        row.id === 'plan'
                          ? choice.value !== 'once'
                          : choice.value === 'once',
                      ),
                  },
                  fields: { note: LineNote },
                },
                adjustments: {
                  rowKey: (row) => row.id,
                  createRow: () => ({
                    id: String(++lastAdjustment),
                    reason: '',
                  }),
                  maxRows: 2,
                },
              },
            }}
          />
        }
      >
        {(draft) => (
          <FormGrid
            spacing="sections"
            data-form-panels=""
            aria-label="Invoice preview"
            role="region"
            header={
              <FormActions>
                <Button onClick={() => setPreview(undefined)}>Edit</Button>
                <Button
                  tone="primary"
                  onClick={() => {
                    setMessage(`Posted invoice total ${draft.total}.`)
                    setPreview(undefined)
                  }}
                >
                  Post
                </Button>
              </FormActions>
            }
          >
            <FormSection label="Invoice details" framed>
              <SummaryList
                items={[
                  { label: 'Invoice total', value: draft.total },
                  ...(draft.customerId
                    ? [
                        {
                          label: 'Customer',
                          value:
                            findReferenceRecord(draft.customerId)?.label ??
                            draft.customerId,
                        },
                      ]
                    : []),
                ]}
              />
            </FormSection>
            <FormTable
              label="Invoice lines"
              rows={draft.lines}
              rowId={(row) => row.id}
              columns={previewColumns}
            />
            <Show when={draft.adjustments.length}>
              <FormTable
                label="Adjustments"
                rows={draft.adjustments}
                rowId={(row) => row.id}
                columns={[
                  { id: 'reason', header: 'Reason', accessorKey: 'reason' },
                ]}
              />
            </Show>
          </FormGrid>
        )}
      </Show>
      <p role="status" aria-label="Invoice result">
        {message()}
      </p>
    </div>
  )
}
