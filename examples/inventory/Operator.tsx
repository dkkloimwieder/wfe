import { createMemo, createSignal, onSettled, Show } from 'solid-js'
import type { Accessor } from 'solid-js'
import { DashboardPanel } from '@wfe/components/dashboard'
import {
  Button,
  Field,
  FieldError,
  HelpText,
  Input,
  IconButton,
  Label,
  Textarea,
} from '@wfe/components/fields'
import { DecimalInput } from '@wfe/components/decimal-input'
import {
  FormActions,
  FormFieldColumns,
  FormGrid,
  FormSection,
} from '@wfe/components/form-layout'
import { Icon } from '@wfe/components/icon'
import { InlineAlert } from '@wfe/components/display'
import { SelectField } from '@wfe/components/select'
import type { NativeColumnDef } from '@wfe/components/table/core'
import { FormTable } from '../shared/controls/FormTable'
import { RecordFields } from './RecordFields'
import { postingCommand } from '../shared/inventory/postingFields'
import { fieldValues, recordFields } from './tableFields'
import {
  choices,
  commandRefusal,
  commands,
  commandTitle,
  defaultDestination,
  inventoryLine,
  itemLabel,
  postingLocations,
  quantityLabel,
  reasons,
  statuses,
} from '../shared/inventory/store'
import type {
  Inventory,
  InventoryRow,
  PostingDraft,
} from '../shared/inventory/store'

type OperatorCommand = (typeof commands)[number]
const reasonChoices = choices(reasons.map(({ name }) => name))
const statusChoices = choices(statuses)
const additionalInventoryColumns: readonly NativeColumnDef<InventoryRow>[] = [
  { id: 'id', header: 'Inventory number', accessorKey: 'id' },
  { id: 'quantity', header: 'Quantity', accessorFn: quantityLabel },
  { id: 'remove', header: 'Actions' },
]

function ScanField(props: {
  label: string
  help?: string
  disabled?: boolean
  inputRef?: (input: HTMLInputElement) => void
  store: Inventory
  scan: (row: InventoryRow) => string | undefined
}) {
  const [value, setValue] = createSignal('')
  const [error, setError] = createSignal<string>()
  let input: HTMLInputElement | undefined
  onSettled(() => {
    const frame = requestAnimationFrame(() => input?.focus())
    return () => cancelAnimationFrame(frame)
  })

  return (
    <FormGrid
      as="form"
      aria-label={props.label}
      columns={1}
      onSubmit={(event) => {
        event.preventDefault()
        if (props.disabled) return
        const number = value().trim()
        const row = number
          ? props.store.record(number.toUpperCase())
          : undefined
        const refusal = !number
          ? 'Enter an inventory number.'
          : row
            ? props.scan(row)
            : `Inventory number ${number} not found.`
        setError(refusal)
        if (refusal) {
          input?.focus()
          input?.select()
        } else {
          setValue('')
        }
      }}
    >
      <FormSection label={props.label} hideLabel framed>
        <FormFieldColumns columns={[props.label]}>
          {() => (
            <Field invalid={Boolean(error())}>
              <Label>{props.label}</Label>
              <Input
                type="text"
                inputmode="text"
                enterkeyhint="go"
                autocomplete="off"
                autocapitalize="characters"
                spellcheck={false}
                ref={(node) => {
                  input = node
                  props.inputRef?.(node)
                }}
                value={value()}
                disabled={props.disabled}
                onValueChange={(next) => {
                  setValue(next)
                  setError(undefined)
                }}
              />
              <Show when={props.help}>
                <HelpText>{props.help}</HelpText>
              </Show>
              <FieldError role="alert">{error()}</FieldError>
            </Field>
          )}
        </FormFieldColumns>
      </FormSection>
    </FormGrid>
  )
}

function InventorySummary(props: { row: InventoryRow }) {
  const { id, item, revision, location, quantity, status, type } = recordFields
  return (
    <RecordFields
      title="Inventory summary"
      fields={fieldValues(
        {
          ...props.row,
          item: itemLabel(props.row.item),
          location: `${props.row.location} · ${props.row.facility}`,
          quantity: quantityLabel(props.row),
        },
        [
          id,
          { ...item, label: 'Item' },
          revision,
          location,
          quantity,
          status,
          type,
        ],
      )}
    />
  )
}

function OperatorActions(props: {
  row: InventoryRow
  command: OperatorCommand
  store: Inventory
  reset: () => void
  onPosted: (id: string) => void
}) {
  const [pending, setPending] = createSignal(false)
  const [destination, setDestination] = createSignal(() =>
    defaultDestination(props.command, props.row),
  )
  const [reason, setReason] = createSignal('')
  const [memo, setMemo] = createSignal('')
  const [quantity, setQuantity] = createSignal<string>()
  const [additionalRows, setAdditionalRows] = createSignal<InventoryRow[]>([])
  const [error, setError] = createSignal<string>()
  const config = () => postingCommand(props.command)
  const needsQuantity = () => Boolean(config().quantity)
  const needsLocation = () => config().destination === 'location'
  const needsReason = () => config().operatorReasonRequired
  const destinationChoices = createMemo(() => postingLocations(props.row))
  let addInput: HTMLInputElement | undefined
  let nextControl: HTMLElement | undefined
  let request: AbortController | undefined
  const rememberControl = (node: HTMLElement) => {
    nextControl = node
  }
  onSettled(() => {
    nextControl?.focus()
    return () => request?.abort()
  })

  function addRow(row: InventoryRow) {
    if (
      props.row.id === row.id ||
      additionalRows().some((entry) => entry.id === row.id)
    )
      return 'This inventory number is already on the list.'
    const refusal = commandRefusal('Merge', [
      props.row,
      ...additionalRows(),
      row,
    ])
    if (refusal) return refusal
    setAdditionalRows((rows) => [...rows, row])
    setError(undefined)
    return undefined
  }

  async function post() {
    if (pending()) return
    const row = props.row
    const draft: PostingDraft = {
      reason: reason(),
      businessTime: '',
      memo: memo(),
      destination:
        config().destination === 'inventory' ? row.id : destination(),
      lines: needsQuantity() ? [inventoryLine(row, quantity())] : [],
    }
    const controller = new AbortController()
    request = controller
    setError(undefined)
    setPending(true)
    let result: Awaited<ReturnType<Inventory['post']>>
    try {
      result = await props.store.post(
        props.command,
        [row, ...additionalRows()],
        draft,
        controller.signal,
        'operator',
      )
    } finally {
      request = undefined
      if (!controller.signal.aborted) setPending(false)
    }
    if (controller.signal.aborted) return
    if (typeof result === 'string') {
      setError(result)
    } else if (result) {
      props.onPosted(result.id)
    }
  }

  function CommandFields() {
    return (
      <>
        <Show when={needsQuantity()}>
          <Field required>
            <Label>
              {props.command === 'Adjust'
                ? 'New quantity'
                : 'Quantity to split off'}
            </Label>
            <DecimalInput
              ref={rememberControl}
              min="0"
              maxFractionDigits={4}
              allowEmpty={false}
              value={quantity()}
              disabled={pending()}
              onValueChange={(value) => {
                setQuantity(value)
                setError(undefined)
              }}
            />
          </Field>
        </Show>
        <Show when={needsLocation() || props.command === 'Status'}>
          <Field required>
            <Label>{needsLocation() ? 'Target location' : 'New status'}</Label>
            <SelectField
              ref={props.command === 'Split' ? undefined : rememberControl}
              label={needsLocation() ? 'Target location' : 'New status'}
              placeholder={
                needsLocation() ? 'Select a location' : 'Select a status'
              }
              choices={needsLocation() ? destinationChoices() : statusChoices}
              value={destination()}
              required
              disabled={pending()}
              onValueChange={(value) => {
                setDestination(value)
                setError(undefined)
              }}
            />
          </Field>
        </Show>
        <Show when={needsReason()}>
          <Field required>
            <Label>Reason</Label>
            <SelectField
              label="Reason"
              placeholder="Select a reason"
              choices={reasonChoices}
              value={reason()}
              required
              disabled={pending()}
              onValueChange={(value) => {
                setReason(value)
                setError(undefined)
              }}
            />
          </Field>
        </Show>
      </>
    )
  }

  function MemoField() {
    return (
      <Field>
        <Label>Memo (optional)</Label>
        <Textarea
          rows={4}
          value={memo()}
          disabled={pending()}
          onValueChange={setMemo}
        />
      </Field>
    )
  }

  return (
    <>
      <Show when={props.command === 'Merge'}>
        <ScanField
          label="Add inventory"
          help={`Additional inventory will merge into ${props.row.id}.`}
          disabled={pending()}
          inputRef={(node) => {
            addInput = node
          }}
          store={props.store}
          scan={addRow}
        />
        <Show when={additionalRows().length > 0}>
          <FormTable
            label="Additional inventory"
            rows={additionalRows()}
            columns={additionalInventoryColumns}
            rowId={(row) => row.id}
            renderCell={(cell) => {
              const row = cell.row.original
              return cell.column.id === 'remove' && row ? (
                <IconButton
                  quiet
                  aria-label={`Remove ${row.id}`}
                  disabled={pending()}
                  onClick={() => {
                    setAdditionalRows((rows) =>
                      rows.filter((entry) => entry !== row),
                    )
                    setError(undefined)
                    addInput?.focus()
                  }}
                >
                  <Icon name="cross" />
                </IconButton>
              ) : (
                String(cell.getValue() ?? '')
              )
            }}
          />
        </Show>
      </Show>
      <FormGrid
        as="form"
        aria-label={`Post ${commandTitle(props.command).toLowerCase()}`}
        data-form-panels=""
        spacing="sections"
        columns={1}
        onSubmit={(event) => {
          event.preventDefault()
          void post()
        }}
      >
        <FormSection label="Posting details" framed>
          <FormFieldColumns
            columns={props.command === 'Merge' ? ['memo'] : ['command', 'memo']}
          >
            {(column: Accessor<string>) => (
              <Show when={column() === 'command'} fallback={<MemoField />}>
                <CommandFields />
              </Show>
            )}
          </FormFieldColumns>
        </FormSection>
        <Show when={error()}>
          <InlineAlert announce="assertive" tone="error">
            {error()}
          </InlineAlert>
        </Show>
        <FormActions
          primary={{
            type: 'submit',
            disabled: pending(),
            children: pending() ? 'Posting…' : 'Post',
          }}
        >
          <Button type="button" disabled={pending()} onClick={props.reset}>
            Cancel
          </Button>
        </FormActions>
      </FormGrid>
    </>
  )
}

export function Operator(props: {
  command: OperatorCommand
  store: Inventory
  pageRef: (node: HTMLElement) => void
}) {
  const [row, setRow] = createSignal<InventoryRow>()
  const [posted, setPosted] = createSignal<string>()

  return (
    <DashboardPanel
      flush
      ref={props.pageRef}
      role="group"
      aria-label={commandTitle(props.command)}
    >
      <FormGrid
        columns={1}
        data-form-panels=""
        spacing="sections"
        fieldWidth={row() ? 2 : 1}
      >
        <Show when={posted()}>
          <InlineAlert announce="polite" tone="success">
            {posted()} posted
          </InlineAlert>
        </Show>
        <Show
          when={row()}
          keyed
          fallback={
            <ScanField
              label="Inventory number"
              store={props.store}
              scan={(record) => {
                setPosted(undefined)
                setRow(record)
                return undefined
              }}
            />
          }
        >
          {(record) => (
            <>
              <InventorySummary row={record} />
              <OperatorActions
                row={record}
                command={props.command}
                store={props.store}
                reset={() => setRow(undefined)}
                onPosted={(id) => {
                  setPosted(id)
                  setRow(undefined)
                }}
              />
            </>
          )}
        </Show>
      </FormGrid>
    </DashboardPanel>
  )
}
