import {
  createEffect,
  createMemo,
  createRenderEffect,
  createSignal,
  onCleanup,
  Show,
} from 'solid-js'
import type { ClassValue } from '../internal/classes'
import { createCompoundField } from '../internal/compoundField'
import type { ControlDecoration } from '../internal/controlDecoration'
import {
  useComboboxContext,
  type ComboboxTriggerMode,
} from '../internal/controls/combobox'
import { resolveMessages } from '../internal/messages'
import { isCompositionKey } from '../internal/textComposition'
import { createTableVirtualizer } from '../virtual/createVirtualizer'
import { VirtualRows } from '../virtual/VirtualRows'
import { Combobox } from './Combobox'
import { Icon } from './Icon'
import { Button } from './NativeFields'

export type ReferenceSelectOption = {
  value: string
  label: string
  disabled?: boolean
}

export interface ReferenceSelectMessages {
  searchHint: (minimum: number) => string
}

const referenceSelectMessages: Readonly<ReferenceSelectMessages> = {
  searchHint: (minimum) =>
    `Type ${minimum} or more ${minimum === 1 ? 'character' : 'characters'}`,
}

export type ReferenceSelectProps = {
  options: readonly ReferenceSelectOption[]
  value?: ReferenceSelectOption | null
  onValueChange: (value: ReferenceSelectOption | null) => void
  onSearch: (query: string) => void
  onLoadMore: () => void
  pending?: boolean
  hasMore?: boolean
  minSearchLength?: number
  searchDelay?: number
  searchHintLabel?: ReferenceSelectMessages['searchHint']
  pendingLabel?: string
  messages?: Partial<ReferenceSelectMessages>
  clearLabel?: string
  requiredMessage?: string
  placeholder?: string
  name?: string
  id?: string
  class?: ClassValue
  decoration?: ControlDecoration
  disabled?: boolean
  readonly?: boolean
  required?: boolean
  invalid?: boolean
  'aria-label'?: string
  'aria-labelledby'?: string
  'aria-describedby'?: string
}

export function ReferenceSelect(props: ReferenceSelectProps) {
  const field = createCompoundField(props)
  const messages = resolveMessages(
    referenceSelectMessages,
    () => props.messages,
  )
  const locked = () => field.disabled() || field.readonly()
  const selectedKey = createMemo(() => props.value?.value)
  const selectedLabel = createMemo(() => props.value?.label)
  const [draft, setDraft] = createSignal<string | undefined>(() => {
    selectedKey()
    selectedLabel()
    return undefined
  })
  const minSearchLength = () => props.minSearchLength ?? 3
  const isShortQuery = (query: string) =>
    query.trim().length < minSearchLength()
  const showSearchHint = createMemo(() => {
    const query = draft()
    return query !== undefined && isShortQuery(query)
  })
  const options = createMemo(() => (showSearchHint() ? [] : [...props.options]))
  const busy = () => !showSearchHint() && props.pending
  const [open, setOpen] = createSignal(false)
  const [searchQueued, setSearchQueued] = createSignal(false)
  const [activeOption, setActiveOption] = createSignal<string | undefined>(
    undefined,
    { ownedWrite: true },
  )
  const [input, setInput] = createSignal<HTMLInputElement | undefined>(
    undefined,
    { ownedWrite: true },
  )

  const nativeMessage = () =>
    field.required() && !locked() && selectedKey() === undefined
      ? props.requiredMessage || 'Choose an option.'
      : ''
  createRenderEffect(
    () => [input(), nativeMessage()] as const,
    ([node, message]) => node?.setCustomValidity(message),
  )

  let timer: ReturnType<typeof setTimeout> | undefined
  let lastQuery = ''
  let lastPageSize: number | undefined
  onCleanup(() => clearTimeout(timer))

  function cancelSearch() {
    clearTimeout(timer)
    setSearchQueued(false)
  }

  function queueSearch(query: string) {
    if (isShortQuery(query)) {
      cancelSearch()
      return
    }
    clearTimeout(timer)
    setSearchQueued(true)
    timer = setTimeout(() => {
      setSearchQueued(false)
      if (!isShortQuery(query) && !locked() && !input()?.matches(':disabled')) {
        lastQuery = query
        lastPageSize = undefined
        props.onSearch(query)
      }
    }, props.searchDelay ?? 150)
  }

  createEffect(showSearchHint, (show) => {
    if (show) cancelSearch()
  })

  function changeOpen(next: boolean, mode?: ComboboxTriggerMode) {
    setOpen(next)
    if (!next) {
      cancelSearch()
      setDraft(undefined)
      setActiveOption(undefined)
      lastPageSize = undefined
    } else if (mode !== 'input' && lastQuery !== '') {
      queueSearch('')
    }
  }

  const canLoadMore = () =>
    open() &&
    !locked() &&
    !showSearchHint() &&
    !searchQueued() &&
    !busy() &&
    !!props.hasMore

  function loadMore() {
    const size = props.options.length
    if (
      !canLoadMore() ||
      size === lastPageSize ||
      input()?.matches(':disabled')
    )
      return
    lastPageSize = size
    props.onLoadMore()
  }

  function clear() {
    const node = input()
    if (locked() || node?.matches(':disabled')) return
    node?.focus({ preventScroll: true })
    changeOpen(false)
    if (props.value) props.onValueChange(null)
  }

  return (
    <Combobox<ReferenceSelectOption>
      data-slot="reference-select"
      class={props.class}
      options={options()}
      optionValue="value"
      optionLabel="label"
      optionTextValue="label"
      optionDisabled="disabled"
      defaultFilter={() => true}
      virtualized
      placeholder={props.placeholder}
      disabled={props.disabled}
      readonly={props.readonly}
      required={props.required}
      invalid={props.invalid}
      value={props.value ?? null}
      onValueChange={(value) => {
        cancelSearch()
        setDraft(undefined)
        props.onValueChange(value)
      }}
      inputValue={draft() ?? selectedLabel() ?? ''}
      onInputChange={(query) => {
        setDraft(query)
        queueSearch(query)
      }}
      open={open()}
      onOpenChange={changeOpen}
    >
      <Combobox.Control decoration={props.decoration}>
        <Combobox.Input
          id={props.id}
          ref={setInput}
          aria-label={props['aria-label']}
          aria-labelledby={props['aria-labelledby']}
          aria-describedby={props['aria-describedby']}
          aria-activedescendant={
            open() && !showSearchHint() ? activeOption() : undefined
          }
          // Native validity follows the selected record, even during a search.
          required={false}
          data-ui-invalid-input={nativeMessage() ? '' : undefined}
          onKeyDown={(event) => {
            if (
              event.key === 'Escape' &&
              !open() &&
              !isCompositionKey(event) &&
              !locked() &&
              props.value
            ) {
              event.preventDefault()
              clear()
            }
          }}
        />
        <Button
          data-slot="reference-select-clear"
          data-ui-action="adornment"
          class="choice-toggle"
          type="button"
          aria-label={props.clearLabel ?? 'Clear selection'}
          disabled={locked() || (!props.value && !draft())}
          onClick={clear}
        >
          <Icon name="cross" />
        </Button>
        <Combobox.Trigger>
          <Combobox.Icon />
        </Combobox.Trigger>
      </Combobox.Control>
      <Combobox.Portal>
        <Combobox.Content
          status={
            showSearchHint()
              ? (props.searchHintLabel ?? messages.searchHint)(
                  minSearchLength(),
                )
              : busy()
                ? (props.pendingLabel ?? 'Loading…')
                : undefined
          }
        >
          <ReferenceList
            busy={busy()}
            query={draft()}
            canLoadMore={canLoadMore()}
            onActiveOption={setActiveOption}
            onLoadMore={loadMore}
          />
        </Combobox.Content>
      </Combobox.Portal>
      <Show when={props.name !== undefined}>
        <input
          type="hidden"
          data-slot="reference-select-value"
          name={props.name}
          value={selectedKey() ?? ''}
          disabled={field.disabled()}
        />
      </Show>
    </Combobox>
  )
}

function ReferenceList(props: {
  busy?: boolean
  query?: string
  canLoadMore: boolean
  onActiveOption: (id: string | undefined) => void
  onLoadMore: () => void
}) {
  const context = useComboboxContext()
  const collection = () => context.listState().collection()
  const keys = createMemo(() => [...collection().getKeys()], {
    equals: (a, b) =>
      a.length === b.length && a.every((key, i) => key === b[i]),
  })
  let viewport: HTMLDivElement | undefined
  const rows = createTableVirtualizer({
    mode: 'measured',
    get keys() {
      return keys()
    },
    getScrollElement: () => viewport ?? null,
    estimateSize: () => 32,
    initialRect: { width: 0, height: 320 },
  })
  const optionId = (index: number) =>
    context.generateId(`reference-option-${index}`)

  // The active option can enter the rendered window after its key gets focus.
  createRenderEffect(
    () => {
      const key = context.listState().selectionManager().focusedKey()
      const item = key === undefined ? undefined : collection().getItem(key)
      return item && rows.getItem(item.key) ? optionId(item.index) : undefined
    },
    (id) => {
      props.onActiveOption(id)
    },
  )

  function loadAtEnd(node: HTMLDivElement) {
    if (
      node.clientHeight > 0 &&
      node.scrollHeight - node.scrollTop - node.clientHeight <= 1
    )
      props.onLoadMore()
  }

  createEffect(
    () => props.query,
    (query) => {
      if (query !== undefined) rows.scrollToIndex(0)
    },
  )
  createEffect(
    () => [props.canLoadMore, rows.getTotalSize()] as const,
    ([canLoadMore]) => {
      const node = viewport
      const view = node?.ownerDocument.defaultView
      if (!node || !view || !canLoadMore) return
      const frame = view.requestAnimationFrame(() => loadAtEnd(node))
      return () => view.cancelAnimationFrame(frame)
    },
  )

  return (
    <Combobox.Listbox<ReferenceSelectOption, never, 'div'>
      as="div"
      ref={(node) => {
        viewport = node
      }}
      aria-busy={props.busy ? 'true' : undefined}
      onScroll={(event) => loadAtEnd(event.currentTarget)}
      scrollToItem={rows.scrollToKey}
    >
      {(items) => (
        <VirtualRows
          window={rows}
          layout="block"
          renderRow={(key) => {
            let element: HTMLDivElement | undefined
            rows.observeRow(() => element, key)
            return (
              <Show when={items().getItem(key)}>
                {(item) => (
                  <Combobox.Item
                    as="div"
                    id={optionId(item().index)}
                    item={item()}
                    ref={(node) => (element = node)}
                  >
                    <Combobox.ItemLabel>{item().textValue}</Combobox.ItemLabel>
                    <Combobox.ItemIndicator />
                  </Combobox.Item>
                )}
              </Show>
            )
          }}
        />
      )}
    </Combobox.Listbox>
  )
}
