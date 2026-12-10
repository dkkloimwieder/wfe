import {
  createEffect,
  createMemo,
  createSignal,
  onSettled,
  Show,
  untrack,
} from 'solid-js'
import { Button, Textarea } from '@wfe/components/fields'
import { EmptyState, Spinner } from '@wfe/components/display'
import { FormGrid } from '@wfe/components/form-layout'
import { SelectField } from '@wfe/components/select'
import { Tabs } from '@wfe/components/tabs'
import { createTableCore, DisplayTable } from '@wfe/components/table/core'
import type { NativeColumnDef } from '@wfe/components/table/core'
import { useToaster } from '@wfe/components/toast'
import { createForm } from '@wfe/form'
import {
  createFormView,
  customField,
  dateTimeField,
  decimalField,
  referenceField,
  repeatField,
  selectField,
  textField,
} from '@wfe/generator/form'
import type {
  CustomFieldProps,
  FormDescription,
  FormReferenceSource,
} from '@wfe/generator/form'
import { StatusBadge } from './Tables'
import {
  choices,
  commandRefusal,
  inventoryTypes,
  itemChoices,
  itemLabel,
  locations,
  planPosting,
  quantityLabel,
  reasons,
  responseTime,
  statuses,
} from './store'
import type {
  Command,
  Inventory,
  InventoryRow,
  PostingDraft,
  PostingLine,
} from './store'

const FormView = createFormView({
  custom: customField,
  datetime: dateTimeField,
  decimal: decimalField,
  reference: referenceField,
  repeat: repeatField,
  select: selectField,
  text: textField,
})

type Option = { value: string; label: string }
type SearchResult = { options: readonly Option[]; pending: boolean }

function useReferences() {
  const [results, setResults] = createSignal<Record<string, SearchResult>>({})
  const timers = new Map<string, ReturnType<typeof setTimeout>>()
  onSettled(() => () => {
    for (const timer of timers.values()) clearTimeout(timer)
  })
  return (
    key: string,
    selected: string,
    records: readonly Option[],
  ): FormReferenceSource => ({
    selected: records.find(({ value }) => value === selected),
    options: results()[key]?.options ?? [],
    pending: results()[key]?.pending,
    minSearchLength: 3,
    searchDelay: 0,
    onLoadMore: () => {},
    onSearch: (query) => {
      clearTimeout(timers.get(key))
      setResults((previous) => ({
        ...previous,
        [key]: { options: [], pending: true },
      }))
      timers.set(
        key,
        setTimeout(() => {
          const text = query.trim().toLowerCase()
          const options = records.filter((record) =>
            record.label.toLowerCase().includes(text),
          )
          setResults((previous) => ({
            ...previous,
            [key]: { options, pending: false },
          }))
          timers.delete(key)
        }, responseTime),
      )
    },
  })
}

const reasonChoices = choices(reasons.map(({ name }) => name))
const revisions = choices(['A', 'B', 'C'])
const headerFields = [
  { field: 'businessTime', label: 'Business time', control: 'datetime' },
  { field: 'memo', label: 'Memo', control: 'custom', span: 'full' },
] as const
const inventoryLineFields = [
  { field: 'id', label: 'Inventory number', control: 'text' },
  { field: 'now', label: 'Quantity now', control: 'text' },
] as const
const openLineFields = [
  { field: 'item', label: 'Item', control: 'reference', required: true },
  {
    field: 'location',
    label: 'Location',
    control: 'reference',
    required: true,
  },
  { field: 'revision', label: 'Revision', control: 'select' },
  { field: 'type', label: 'Type', control: 'select', required: true },
  { field: 'status', label: 'Status', control: 'select', required: true },
  {
    field: 'quantity',
    label: 'Quantity',
    control: 'decimal',
    min: '0',
    maxFractionDigits: 4,
    required: true,
  },
] as const

function postingDescription(command: Command) {
  const needsReason = command === 'Adjust' || command === 'Status'
  const destinationFields =
    command === 'Move' || command === 'Split'
      ? ([
          {
            field: 'destination',
            control: 'reference',
            label:
              command === 'Split' ? 'Target location' : 'Destination location',
            required: true,
          },
        ] as const)
      : command === 'Status' || command === 'Merge'
        ? ([
            {
              field: 'destination',
              control: 'select',
              label:
                command === 'Status'
                  ? 'Destination status'
                  : 'Destination inventory',
              required: true,
            },
          ] as const)
        : []
  const lineFields =
    command === 'inventory.open'
      ? openLineFields
      : command === 'Adjust' || command === 'Split'
        ? ([
            ...inventoryLineFields,
            {
              field: 'quantity',
              control: 'decimal',
              min: '0',
              maxFractionDigits: 4,
              required: true,
              label:
                command === 'Adjust' ? 'Target quantity' : 'Split quantity',
            },
          ] as const)
        : inventoryLineFields
  return {
    id: 'inventory-post',
    layout: { columns: 2 },
    fields: [
      {
        field: 'reason',
        label: 'Reason',
        control: 'select',
        required: needsReason,
      },
      ...headerFields,
      ...destinationFields,
      {
        field: 'lines',
        label: 'Lines',
        control: 'repeat',
        layout: command === 'inventory.open' ? 'stacked' : 'compact',
        columns: 2,
        span: 'full',
        fields: lineFields,
      },
    ],
    submit: { id: 'post', label: 'Post', tone: 'primary' },
    actions: [{ id: 'cancel', label: 'Cancel' }],
  } as const satisfies FormDescription<PostingDraft>
}

const blankLine = (id: string): PostingLine => ({
  id,
  item: '',
  revision: 'A',
  location: '',
  type: 'Owned',
  status: 'Available',
  now: '',
  quantity: '',
})

function inventoryLine(row: InventoryRow, command: Command): PostingLine {
  return {
    id: row.id,
    item: row.item,
    revision: row.revision,
    location: row.locationId,
    type: row.type,
    status: row.status,
    now: quantityLabel(row),
    quantity: command === 'Adjust' ? row.quantity : '',
  }
}

type Preview = {
  id: string
  inventory: string
  before?: InventoryRow
  after: InventoryRow
}
const previewColumns: readonly NativeColumnDef<Preview>[] = [
  { id: 'inventory', header: 'Inventory number', accessorKey: 'inventory' },
  {
    id: 'item',
    header: 'Item',
    accessorFn: (row) => itemLabel(row.after.item),
  },
  {
    id: 'location',
    header: 'Location after',
    accessorFn: (row) => row.after.location,
  },
  {
    id: 'status',
    header: 'Status after',
    accessorFn: (row) => row.after.status,
  },
  {
    id: 'now',
    header: 'Quantity now',
    accessorFn: (row) => (row.before ? quantityLabel(row.before) : '—'),
  },
  {
    id: 'after',
    header: 'Quantity after',
    accessorFn: (row) => quantityLabel(row.after),
  },
]

function PostingMemo(props: CustomFieldProps<PostingDraft, 'memo'>) {
  return (
    <Textarea
      id={props.id}
      rows={4}
      value={props.value}
      disabled={props.disabled}
      readonly={props.readOnly}
      onValueChange={props.onValueChange}
    />
  )
}

function PostingPreview(props: { rows: readonly Preview[]; message?: string }) {
  const rows = createMemo(() => new Map(props.rows.map((row) => [row.id, row])))
  const table = createTableCore({
    columns: previewColumns,
    source: { ids: () => [...rows().keys()], get: (id) => rows().get(id) },
  })
  return (
    <div
      class="table-scroll"
      role="region"
      aria-label="Posting preview results"
      tabindex={0}
    >
      <DisplayTable
        table={table}
        caption="Posting preview"
        columnAlignment={{ now: 'right', after: 'right' }}
        emptyResults={() => (
          <EmptyState>
            <div role="status">
              {props.message ??
                'Complete the posting fields to preview the changes.'}
            </div>
          </EmptyState>
        )}
        renderCell={(cell) =>
          cell.column.id === 'status' ? (
            <StatusBadge value={String(cell.getValue())} />
          ) : (
            String(cell.getValue() ?? '')
          )
        }
      />
    </div>
  )
}

export function PostingSheet(props: {
  command: Command
  rows: readonly InventoryRow[]
  store: Inventory
  close: () => void
  canClose: (guard: () => boolean) => void
  setSelectedCount: (count: number) => void
  focusEditor: () => void
}) {
  const { command, rows } = untrack(() => ({
    command: props.command,
    rows: props.rows,
  }))
  const posting = postingDescription(command)
  const isOpen = command === 'inventory.open'
  const mergeAnchor =
    command === 'Merge' && rows.length === 1 ? rows[0] : undefined
  const mergeCandidates = mergeAnchor
    ? untrack(() => props.store.records()).filter(
        (row) =>
          row.id !== mergeAnchor.id &&
          !commandRefusal('Merge', [mergeAnchor, row]),
      )
    : []
  const mergeRows = new Map(
    [...rows, ...mergeCandidates].map((row) => [row.id, row]),
  )
  function postingRows(draft: PostingDraft) {
    if (!mergeAnchor) return rows
    return draft.lines.flatMap(({ id }) => mergeRows.get(id) ?? [])
  }
  const destinations = locations.filter(
    ({ facilityId }) => facilityId === rows[0]?.facilityId,
  )
  let lastLine = 1
  const defaults: PostingDraft = {
    reason: '',
    businessTime: '',
    memo: '',
    destination:
      (command === 'Split' ? rows[0]?.locationId : mergeAnchor?.id) ?? '',
    lines: isOpen
      ? [blankLine('1')]
      : rows.map((row) => inventoryLine(row, command)),
  }
  const [values, setValues] = createSignal(defaults)
  const [candidateId, setCandidateId] = createSignal('')
  const mergeChoices = createMemo(() => {
    const selected = new Set(values().lines.map(({ id }) => id))
    return mergeCandidates
      .filter(({ id }) => !selected.has(id))
      .map((row) => ({
        value: row.id,
        label: `${row.id} · ${quantityLabel(row)}`,
      }))
  })
  const [error, setError] = createSignal('')
  let postedId: string | undefined
  const toaster = useToaster()
  const reference = useReferences()
  const preview = createMemo(() => {
    let nextId = 1
    const draft = values()
    return planPosting(
      command,
      postingRows(draft),
      draft,
      () => `New inventory ${nextId++}`,
    )
  })
  const previewMessage = () => {
    const result = preview()
    return typeof result === 'string' ? result : undefined
  }
  const requiredReasonMissing = () =>
    (command === 'Adjust' || command === 'Status') && !values().reason
  const previewRows = createMemo(() => {
    const result = preview()
    return typeof result === 'string'
      ? []
      : result.changes.map((change) => ({
          ...change,
          id: change.after.id,
          inventory: change.after.id,
        }))
  })
  const form = createForm({
    values,
    defaults: () => defaults,
    onValuesChange: (next) => {
      setValues(
        mergeAnchor && !next.lines.some(({ id }) => id === next.destination)
          ? { ...next, destination: mergeAnchor.id }
          : next,
      )
      setError('')
    },
    validate: (next) => {
      setError('')
      if ((command === 'Adjust' || command === 'Status') && !next.reason)
        return { fields: { reason: 'Select a reason.' } }
      return {}
    },
    onSubmit: async (draft, { signal }) => {
      const result = await props.store.post(
        command,
        postingRows(draft),
        draft,
        signal,
      )
      if (typeof result === 'string') {
        setError(result)
        return { ok: false, errors: {} }
      }
      if (!result) return { ok: false, errors: {} }
      postedId = result.id
      return { ok: true }
    },
  })

  function addMergeRow() {
    const id = candidateId()
    const row = mergeRows.get(id)
    if (
      form.pending ||
      !row ||
      !mergeChoices().some((choice) => choice.value === id)
    )
      return
    form.setValue('lines', [...values().lines, inventoryLine(row, command)])
    setCandidateId('')
  }

  createEffect(
    () => form.phase,
    (phase) => {
      if (phase !== 'success' || !postedId) return
      toaster.show({ title: postedId + ' posted', tone: 'success' })
      props.close()
    },
  )
  props.canClose(() => !form.pending)
  createEffect(
    () => postingRows(values()).length,
    (count) => {
      props.setSelectedCount(count)
    },
  )
  onSettled(() => {
    props.focusEditor()
  })

  return (
    <Tabs class="blocks-tabs" defaultValue="edit">
      <Tabs.List aria-label="Posting sections">
        <Tabs.Trigger value="edit">Edit</Tabs.Trigger>
        <Tabs.Trigger value="preview">Preview</Tabs.Trigger>
      </Tabs.List>
      <Tabs.Content value="edit">
        <Show when={form.pending}>
          <Spinner aria-label="Posting inventory" />
        </Show>
        <Show when={mergeAnchor}>
          <FormGrid
            footer={
              <Button
                disabled={form.pending || !candidateId()}
                onClick={addMergeRow}
              >
                Add inventory
              </Button>
            }
          >
            <SelectField
              label="Inventory to add"
              placeholder={
                mergeChoices().length
                  ? 'Select inventory'
                  : 'No compatible inventory available'
              }
              choices={mergeChoices()}
              value={candidateId()}
              disabled={form.pending || !mergeChoices().length}
              onValueChange={setCandidateId}
            />
          </FormGrid>
        </Show>
        <FormView
          description={posting}
          messages={{
            addRow: 'Add line',
            removeRow: 'Remove line',
            removeRowLabel: (_label, line) => `Remove line ${line}`,
          }}
          bindings={{
            form,
            disabled: () => form.pending,
            submitDisabled: () =>
              requiredReasonMissing() || Boolean(previewMessage()),
            fields: { memo: PostingMemo },
            status: () => {
              const result = preview()
              return {
                error:
                  error() ||
                  (form.dirty && typeof result === 'string'
                    ? result
                    : undefined),
              }
            },
            actions: {
              cancel: {
                run: props.close,
                disabled: () => form.pending,
              },
            },
            choices: {
              reason: () => [
                {
                  value: '',
                  label:
                    command === 'Adjust' || command === 'Status'
                      ? 'Select a reason'
                      : 'None',
                },
                ...reasonChoices,
              ],
              destination: () =>
                choices(
                  command === 'Status'
                    ? statuses
                    : postingRows(values()).map(({ id }) => id),
                ),
            },
            references: {
              destination: () =>
                reference('destination', values().destination, destinations),
            },
            repeated: {
              lines: {
                rowKey: (row: PostingLine) => row.id,
                createRow: isOpen
                  ? () => blankLine(String(++lastLine))
                  : undefined,
                maxRows: isOpen ? 10 : undefined,
                removeEnabled: (row: PostingLine) =>
                  mergeAnchor
                    ? row.id !== mergeAnchor.id
                    : isOpen && values().lines.length > 1,
                readOnly: (field) => field === 'id' || field === 'now',
                choices: {
                  revision: () => revisions,
                  type: () => choices(inventoryTypes),
                  status: () => choices(statuses),
                },
                references: {
                  item: (row) =>
                    reference(`item-${row.id}`, row.item, itemChoices),
                  location: (row) =>
                    reference(`location-${row.id}`, row.location, locations),
                },
              },
            },
          }}
        />
      </Tabs.Content>
      <Tabs.Content value="preview" padding="none">
        <PostingPreview rows={previewRows()} message={previewMessage()} />
      </Tabs.Content>
    </Tabs>
  )
}
