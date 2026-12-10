import { createMemo, createSignal, For, onSettled, Show } from 'solid-js'
import {
  Button,
  Field,
  FieldError,
  HelpText,
  Input,
  Label,
  Textarea,
} from '@wfe/components/fields'
import { DecimalInput } from '@wfe/components/decimal-input'
import { FormActions, FormGrid } from '@wfe/components/form-layout'
import { InlineAlert } from '@wfe/components/display'
import { SelectField } from '@wfe/components/select'
import { SummaryList } from '@wfe/components/summary-list'
import { useToaster } from '@wfe/components/toast'
import {
  choices,
  commandRefusal,
  commands,
  commandTitle,
  itemLabel,
  locations,
  quantityLabel,
  reasons,
  statuses,
} from './store'
import type { Inventory, InventoryRow, PostingDraft } from './store'

type OperatorCommand = (typeof commands)[number]
const reasonChoices = choices(reasons.map(({ name }) => name))
const statusChoices = choices(statuses)
const optionAttributes = { 'data-inventory-operator-options': '' }

function ScanField(props: {
  label: string
  help?: string
  disabled?: boolean
  inputRef?: (input: HTMLInputElement) => void
  store: Inventory
  scan: (row: InventoryRow) => string | undefined
}) {
  const toaster = useToaster()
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
        if (number && !row) {
          toaster.show({
            title: `Inventory number ${number} not found.`,
            tone: 'danger',
          })
          setError(undefined)
          setValue('')
          input?.focus()
          return
        }
        const refusal = row ? props.scan(row) : 'Enter an inventory number.'
        setError(refusal)
        if (refusal) {
          input?.focus()
          input?.select()
        } else {
          setValue('')
        }
      }}
    >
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
    </FormGrid>
  )
}

function InventorySummary(props: { row: InventoryRow }) {
  return (
    <SummaryList
      aria-label="Inventory summary"
      items={[
        { label: 'Inventory number', value: props.row.id },
        { label: 'Item', value: itemLabel(props.row.item) },
        { label: 'Revision', value: props.row.revision },
        {
          label: 'Location',
          value: `${props.row.location} · ${props.row.facility}`,
        },
        { label: 'Quantity', value: quantityLabel(props.row) },
        { label: 'Status', value: props.row.status },
        { label: 'Type', value: props.row.type },
      ]}
    />
  )
}

function OperatorActions(props: {
  row: InventoryRow
  command: OperatorCommand
  store: Inventory
  reset: () => void
}) {
  const toaster = useToaster()
  const [pending, setPending] = createSignal(false)
  const [destination, setDestination] = createSignal(() =>
    props.command === 'Split' ? props.row.locationId : '',
  )
  const [reason, setReason] = createSignal('')
  const [memo, setMemo] = createSignal('')
  const [quantity, setQuantity] = createSignal<string>()
  const [additionalRows, setAdditionalRows] = createSignal<InventoryRow[]>([])
  const [error, setError] = createSignal<string>()
  const needsQuantity = () =>
    props.command === 'Adjust' || props.command === 'Split'
  const needsLocation = () =>
    props.command === 'Move' || props.command === 'Split'
  const needsReason = () =>
    props.command === 'Adjust' || props.command === 'Status'
  const destinationChoices = createMemo(() =>
    locations.filter(({ facilityId }) => facilityId === props.row.facilityId),
  )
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
    if (needsReason() && !reason()) {
      setError('Select a reason.')
      return
    }
    const row = props.row
    const draft: PostingDraft = {
      reason: reason(),
      businessTime: '',
      memo: memo(),
      destination: props.command === 'Merge' ? row.id : destination(),
      lines: needsQuantity()
        ? [
            {
              id: row.id,
              item: row.item,
              revision: row.revision,
              location: row.locationId,
              type: row.type,
              status: row.status,
              now: quantityLabel(row),
              quantity: quantity() ?? '',
            },
          ]
        : [],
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
      )
    } finally {
      request = undefined
      if (!controller.signal.aborted) setPending(false)
    }
    if (controller.signal.aborted) return
    if (typeof result === 'string') {
      setError(result)
    } else if (result) {
      toaster.show({ title: result.id + ' posted', tone: 'success' })
      props.reset()
    }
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
          <ul aria-label="Additional inventory" class="example-stack">
            <For each={additionalRows()}>
              {(row) => (
                <li>
                  <div class="example-actions">
                    <span>
                      {row.id} · {quantityLabel(row)}
                    </span>
                    <Button
                      type="button"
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
                      Remove
                    </Button>
                  </div>
                </li>
              )}
            </For>
          </ul>
        </Show>
      </Show>
      <FormGrid
        as="form"
        aria-label={`Post ${commandTitle(props.command).toLowerCase()}`}
        columns={1}
        onSubmit={(event) => {
          event.preventDefault()
          void post()
        }}
      >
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
          <Field>
            <Label>{needsLocation() ? 'Target location' : 'New status'}</Label>
            <SelectField
              ref={props.command === 'Split' ? undefined : rememberControl}
              label={needsLocation() ? 'Target location' : 'New status'}
              placeholder={
                needsLocation() ? 'Select a location' : 'Select a status'
              }
              choices={needsLocation() ? destinationChoices() : statusChoices}
              contentProps={optionAttributes}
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
          <Field>
            <Label>Reason</Label>
            <SelectField
              label="Reason"
              placeholder="Select a reason"
              choices={reasonChoices}
              contentProps={optionAttributes}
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
        <Field>
          <Label>Memo (optional)</Label>
          <Textarea
            rows={4}
            value={memo()}
            disabled={pending()}
            onValueChange={setMemo}
          />
        </Field>
        <Show when={error()}>
          <InlineAlert announce="assertive" tone="error">
            {error()}
          </InlineAlert>
        </Show>
        <FormActions class="inventory-operator-actions">
          <Button type="button" disabled={pending()} onClick={props.reset}>
            Cancel
          </Button>
          <Button
            type="submit"
            variant="filled"
            tone="accent"
            disabled={pending()}
          >
            {pending() ? 'Posting…' : 'Post'}
          </Button>
        </FormActions>
      </FormGrid>
    </>
  )
}

export function Operator(props: {
  command: OperatorCommand
  store: Inventory
}) {
  const [row, setRow] = createSignal<InventoryRow>()

  return (
    <FormGrid class="everything-form inventory-operator" columns={1}>
      <Show
        when={row()}
        keyed
        fallback={
          <ScanField
            label="Inventory number"
            store={props.store}
            scan={(record) => {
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
            />
          </>
        )}
      </Show>
    </FormGrid>
  )
}
