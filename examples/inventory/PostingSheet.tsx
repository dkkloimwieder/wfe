import {
  createEffect,
  createMemo,
  createSignal,
  createUniqueId,
  onCleanup,
  Show,
  untrack,
} from 'solid-js'
import { Button, Textarea } from '@wfe/components/fields'
import { InlineAlert, Spinner } from '@wfe/components/display'
import { FormActions, FormGrid } from '@wfe/components/form-layout'
import { SelectField } from '@wfe/components/select'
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
import { referencePage } from '../shared/controls/referencePage'
import {
  postingHeaderColumns,
  postingLineFields,
} from '../shared/inventory/postingFields'
import type { PostingLineFields } from '../shared/inventory/postingFields'
import { commandTitle } from './routes'
import { PostingPreview } from './PostingPreview'
import {
  choices,
  commandRefusal,
  defaultDestination,
  inventoryLine,
  inventoryTypes,
  itemChoices,
  locations,
  postingEntryErrors,
  postingErrors,
  postingLocations,
  quantityLabel,
  reasons,
  responseTime,
  statuses,
} from '../shared/inventory/store'
import type {
  Command,
  Inventory,
  InventoryRow,
  PostingDraft,
  PostingLine,
} from '../shared/inventory/store'

const postingRenderers = {
  custom: customField,
  datetime: dateTimeField,
  decimal: decimalField,
  reference: referenceField,
  repeat: repeatField,
  select: selectField,
  text: textField,
}

type Option = { value: string; label: string }
type SearchResult = {
  query: string
  options: readonly Option[]
  pending: boolean
  hasMore: boolean
}
const emptySearchResult: SearchResult = {
  query: '',
  options: [],
  pending: false,
  hasMore: false,
}

function useReferences() {
  function createSearch() {
    const [result, setResult] = createSignal(emptySearchResult)
    let timer: ReturnType<typeof setTimeout> | undefined

    return {
      read(selected: string, records: readonly Option[]): FormReferenceSource {
        const current = result()
        function request(query: string, offset: number, limit: number) {
          clearTimeout(timer)
          setResult((previous) => ({ ...previous, pending: true }))
          timer = setTimeout(() => {
            const page = referencePage(records, query, offset, limit)
            setResult({
              query,
              options: offset
                ? [...current.options, ...page.options]
                : page.options,
              pending: false,
              hasMore: page.hasMore,
            })
          }, responseTime)
        }
        return {
          selected: records.find(({ value }) => value === selected),
          options: current.options,
          pending: current.pending,
          hasMore: current.hasMore,
          minSearchLength: 0,
          searchDelay: 0,
          onSearch: (query, { limit }) => request(query, 0, limit),
          onLoadMore: ({ offset, limit }) =>
            request(current.query, offset, limit),
        }
      },
      cancel: () => clearTimeout(timer),
    }
  }
  const searches = new Map<string, ReturnType<typeof createSearch>>()
  function prune(lines: readonly PostingLine[]) {
    const keys = new Set(['destination', 'item-entry', 'location-entry'])
    for (const { id } of lines) {
      keys.add(`item-${id}`)
      keys.add(`location-${id}`)
    }
    for (const [key, search] of searches) {
      if (keys.has(key)) continue
      search.cancel()
      searches.delete(key)
    }
  }
  onCleanup(() => {
    for (const search of searches.values()) search.cancel()
  })
  return {
    prune,
    read(key: string, selected: string, records: readonly Option[]) {
      let search = searches.get(key)
      if (!search) {
        search = createSearch()
        searches.set(key, search)
      }
      return search.read(selected, records)
    },
  }
}

const reasonChoices = choices(reasons.map(({ name }) => name))
const revisions = choices(['A', 'B', 'C'])

function postingDescription(
  command: Command,
  entryRow: boolean,
  lineFields: PostingLineFields,
  page: boolean,
) {
  const [left, right] = postingHeaderColumns(command, page)
  return {
    id: 'inventory-post',
    layout: {
      columns: 2,
      fieldColumns: [
        left.map(({ field }) => field),
        right.map(({ field }) => field),
      ],
    },
    fields: [
      ...left,
      ...right,
      {
        field: 'lines',
        label: 'Lines',
        control: 'repeat',
        layout: 'inline',
        scrollInline: page,
        entryRow,
        span: 'full',
        fields: lineFields,
      },
    ],
    submit: { id: 'preview', label: 'Preview', tone: 'primary' },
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
  lot: '',
  note: '',
})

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

type PostingHost =
  | {
      type: 'drawer'
      titleId: string
      close: () => void
      canClose: (guard: () => boolean) => void
      selection: (count: () => number) => void
      editorRef: (node: HTMLElement) => void
    }
  | {
      type: 'page'
      entryRow: boolean
      onPosted: (id: string) => void
    }

type PostingStage =
  | { type: 'editing'; error?: string }
  | { type: 'review' | 'posting'; draft: PostingDraft }

export function PostingSheet(props: {
  command: Command
  rows: readonly InventoryRow[]
  store: Inventory
  host: PostingHost
}) {
  const { command, rows, host } = untrack(() => ({
    command: props.command,
    rows: props.rows,
    host: props.host,
  }))
  const page = host.type === 'page'
  const isOpen = command === 'inventory.open'
  const entryRow = isOpen && (host.type === 'drawer' || host.entryRow)
  const lineFields = postingLineFields(command, page)
  const posting = postingDescription(command, entryRow, lineFields, page)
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
  const destinations = postingLocations(rows[0])
  let lastLine = entryRow ? 0 : 1
  const defaults: PostingDraft = {
    reason: '',
    businessTime: '',
    memo: '',
    destination: mergeAnchor?.id ?? defaultDestination(command, rows[0]),
    lines: isOpen
      ? entryRow
        ? []
        : [blankLine('1')]
      : rows.map((row) => inventoryLine(row)),
  }
  const [values, setValues] = createSignal(defaults)
  const [entry, setEntry] = createSignal(blankLine('entry'))
  const [entryAttempted, setEntryAttempted] = createSignal(false)
  const [candidateId, setCandidateId] = createSignal('')
  const [stage, setStage] = createSignal<PostingStage>({ type: 'editing' })
  const review = createMemo(() => {
    const current = stage()
    return current.type === 'editing' ? undefined : current.draft
  })
  const postingError = () => {
    const current = stage()
    return current.type === 'editing' ? current.error : undefined
  }
  const [focusTarget, setFocusTarget] = createSignal<'editor' | 'review'>()
  const formId = `inventory-posting-${createUniqueId()}`
  let editorControl: HTMLButtonElement | undefined
  let reviewControl: HTMLButtonElement | undefined
  let errorControl: HTMLElement | undefined
  let request: AbortController | undefined
  const GeneratedSelect = selectField
  const FormView = createFormView({
    ...postingRenderers,
    select: (field) => (
      <GeneratedSelect
        {...field}
        triggerRef={(node: HTMLButtonElement) => {
          if (field.field.field !== 'reason') return
          editorControl = node
          if (host.type === 'drawer') host.editorRef(node)
        }}
      />
    ),
  })
  onCleanup(() => request?.abort())
  createEffect(focusTarget, (target) => {
    if (!target) return
    const frame = requestAnimationFrame(() => {
      if (target === 'review') reviewControl?.focus({ preventScroll: !page })
      else
        (postingError() ? errorControl : editorControl)?.focus({
          preventScroll: !page,
        })
    })
    return () => cancelAnimationFrame(frame)
  })
  const mergeChoices = createMemo(() => {
    const selected = new Set(values().lines.map(({ id }) => id))
    return mergeCandidates
      .filter(({ id }) => !selected.has(id))
      .map((row) => ({
        value: row.id,
        label: `${row.id} · ${quantityLabel(row)}`,
      }))
  })
  const toaster = useToaster()
  const references = useReferences()
  const entryErrors = createMemo(() => postingEntryErrors(entry()), {
    lazy: true,
  })
  const selectedRows = createMemo(() => postingRows(values()))
  const validate = (draft: PostingDraft) =>
    postingErrors(command, postingRows(draft), draft)
  const validation = createMemo(() => validate(values()))
  const form = createForm({
    values,
    defaults: () => defaults,
    onValuesChange: (next) => {
      references.prune(next.lines)
      if (postingError()) setStage({ type: 'editing' })
      setValues(
        mergeAnchor && !next.lines.some(({ id }) => id === next.destination)
          ? { ...next, destination: mergeAnchor.id }
          : next,
      )
    },
    validate,
    onSubmit: (draft) => {
      setStage({ type: 'review', draft })
      setFocusTarget('review')
      return { ok: true }
    },
  })
  const postingPending = () => stage().type === 'posting'
  const pending = () => form.pending || postingPending()
  if (host.type === 'drawer') {
    host.canClose(() => !pending())
    host.selection(() => selectedRows().length)
  }

  function addMergeRow() {
    const id = candidateId()
    const row = mergeRows.get(id)
    if (
      form.pending ||
      !row ||
      !mergeChoices().some((choice) => choice.value === id)
    )
      return
    form.setValue('lines', [...values().lines, inventoryLine(row)])
    setCandidateId('')
  }

  function edit(error?: string) {
    setStage({ type: 'editing', error })
    setFocusTarget('editor')
  }

  async function post() {
    const confirmed = review()
    if (!confirmed || pending()) return
    const controller = new AbortController()
    request = controller
    setStage({ type: 'posting', draft: confirmed })
    try {
      const result = await props.store.post(
        command,
        postingRows(confirmed),
        confirmed,
        controller.signal,
      )
      if (controller.signal.aborted || !result) return
      if (typeof result === 'string') {
        edit(result)
        return
      }
      toaster.show({ title: result.id + ' posted', tone: 'success' })
      if (host.type === 'page') host.onPosted(result.id)
      else host.close()
    } catch {
      if (!controller.signal.aborted) {
        edit('Could not post inventory. Review the draft and try again.')
      }
    } finally {
      request = undefined
    }
  }

  function PostingActions(actions: { preview?: boolean; top?: boolean }) {
    return (
      <FormActions
        primary={{
          type: actions.preview ? 'button' : 'submit',
          form: formId,
          disabled: pending(),
          children: actions.preview ? 'Post' : 'Preview',
          onClick: actions.preview ? () => void post() : undefined,
        }}
      >
        {!actions.top && host.type === 'drawer' && (
          <Button disabled={pending()} onClick={host.close}>
            Cancel
          </Button>
        )}
        <Show when={actions.preview}>
          <Button
            type="button"
            disabled={pending()}
            onClick={() => edit()}
            ref={(node) => {
              if (page || actions.top) reviewControl = node
            }}
          >
            Edit
          </Button>
        </Show>
      </FormActions>
    )
  }

  const lineBinding = {
    rowKey: (row: PostingLine) => row.id,
    createRow:
      isOpen && !entryRow ? () => blankLine(String(++lastLine)) : undefined,
    entry: entryRow
      ? {
          value: entry,
          errors: () => (entryAttempted() ? entryErrors() : undefined),
          onValueChange: setEntry,
          onAdd: (hasInvalidInput: boolean) => {
            setEntryAttempted(true)
            if (hasInvalidInput || entryErrors()) return false
            form.setValue('lines', [
              ...form.values.lines,
              { ...entry(), id: String(++lastLine) },
            ])
            setEntry(blankLine('entry'))
            setEntryAttempted(false)
            return true
          },
        }
      : undefined,
    maxRows: isOpen && !page ? 10 : undefined,
    scrollOnAdd: page,
    removeEnabled: (row: PostingLine) =>
      mergeAnchor
        ? row.id !== mergeAnchor.id
        : isOpen && (entryRow || values().lines.length > 1),
    readOnly: (field: keyof PostingLine) => field === 'id' || field === 'now',
    choices: {
      revision: () => revisions,
      type: () => choices(inventoryTypes),
      status: () => choices(statuses),
    },
    references: {
      item: (row: PostingLine) =>
        references.read(`item-${row.id}`, row.item, itemChoices),
      location: (row: PostingLine) =>
        references.read(`location-${row.id}`, row.location, locations),
    },
  }

  return (
    <FormGrid
      data-form-panels={page ? 'wide' : undefined}
      header={page ? undefined : <PostingActions top preview={!!review()} />}
      scrollBody={!page}
      spacing="sections"
    >
      <div hidden={!!review()}>
        <FormGrid spacing="sections">
          <Show when={postingError()}>
            <InlineAlert
              announce="assertive"
              tone="error"
              tabindex={-1}
              ref={(node) => {
                errorControl = node
              }}
            >
              {postingError()}
            </InlineAlert>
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
            id={formId}
            spacing="sections"
            description={posting}
            aria-label={page ? commandTitle(command) : undefined}
            aria-labelledby={host.type === 'drawer' ? host.titleId : undefined}
            footer={page ? null : <PostingActions />}
            messages={{
              addRow: 'Add line',
              removeRow: 'Remove line',
              removeRowLabel: () => 'Remove line',
              repeatedRowTitle: isOpen
                ? (_label, row) => `Line ${row}`
                : undefined,
            }}
            bindings={{
              form,
              disabled: () => form.pending,
              submitDisabled: () => !!review(),
              validation,
              fields: { memo: PostingMemo },
              choices: {
                reason: () => [
                  {
                    value: '',
                    label: 'Select a reason',
                  },
                  ...reasonChoices,
                ],
                destination: () =>
                  choices(
                    command === 'Status'
                      ? statuses
                      : selectedRows().map(({ id }) => id),
                  ),
              },
              references: {
                destination: () =>
                  references.read(
                    'destination',
                    values().destination,
                    destinations,
                  ),
              },
              repeated: { lines: lineBinding },
            }}
          />
        </FormGrid>
      </div>
      <Show when={review()} keyed>
        {(confirmed) => (
          <FormGrid spacing="sections">
            <Show when={postingPending()}>
              <Spinner aria-label="Posting inventory" />
            </Show>
            <PostingPreview
              command={command}
              draft={confirmed}
              lineFields={lineFields}
              page={page}
            />
            {!page && <PostingActions preview />}
          </FormGrid>
        )}
      </Show>
      {page && (
        <footer>
          <PostingActions preview={!!review()} />
        </footer>
      )}
    </FormGrid>
  )
}
