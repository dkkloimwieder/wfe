import {
  createEffect,
  createMemo,
  createRenderEffect,
  createSignal,
  For,
  onSettled,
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
import { Button, IconButton } from './NativeFields'

export type ReferenceSelectOption = {
  value: string
  label: string
  disabled?: boolean
}

export interface ReferenceSelectMessages {
  searchHint: (minimum: number) => string
  removeSelection?: (label: string) => string
}

const referenceSelectMessages: Readonly<Required<ReferenceSelectMessages>> = {
  searchHint: (minimum) =>
    `Type ${minimum} or more ${minimum === 1 ? 'character' : 'characters'}`,
  removeSelection: (label) => `Remove ${label}`,
}

const noSelection: readonly ReferenceSelectOption[] = []
// Unmeasured rows use this height, so the list end can move by a few pixels.
const rowEstimate = 32

export type ReferenceSelectProps<Multiple extends boolean = false> = {
  options: readonly ReferenceSelectOption[]
  onSearch: (query: string) => void
  onLoadMore: () => void
  onOpenChange?: (open: boolean) => void
  defaultOpen?: boolean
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
} & (Multiple extends true
  ? {
      multiple: true
      value?: readonly ReferenceSelectOption[]
      onValueChange: (value: ReferenceSelectOption[]) => void
    }
  : {
      multiple?: false
      value?: ReferenceSelectOption | null
      onValueChange: (value: ReferenceSelectOption | null) => void
    })

export function ReferenceSelect(props: ReferenceSelectProps<boolean>) {
  const field = createCompoundField(props)
  const messages = resolveMessages<Required<ReferenceSelectMessages>>(
    referenceSelectMessages,
    () => props.messages,
  )
  const locked = () => field.disabled() || field.readonly()
  const selectedKey = createMemo(() =>
    props.multiple ? undefined : props.value?.value,
  )
  const selectedLabel = createMemo(() =>
    props.multiple ? undefined : props.value?.label,
  )
  const multipleValues = createMemo(() =>
    props.multiple ? (props.value ?? noSelection) : noSelection,
  )
  const hasSelection = () =>
    props.multiple ? multipleValues().length > 0 : selectedKey() !== undefined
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
    return (
      isShortQuery(query ?? '') &&
      (query !== undefined || props.options.length === 0)
    )
  })
  const [open, setOpen] = createSignal(() => props.defaultOpen ?? false)
  const [searchQueued, setSearchQueued] = createSignal(false)
  const busy = () =>
    !showSearchHint() && (props.pending || (props.multiple && searchQueued()))
  const options = createMemo(() =>
    showSearchHint() || (props.multiple && searchQueued())
      ? []
      : [...props.options],
  )
  const [activeOption, setActiveOption] = createSignal<string | undefined>(
    undefined,
    { ownedWrite: true },
  )
  const [input, setInput] = createSignal<HTMLInputElement | undefined>(
    undefined,
    { ownedWrite: true },
  )

  const nativeMessage = () =>
    field.required() && !locked() && !hasSelection()
      ? props.requiredMessage || 'Choose an option.'
      : ''
  createRenderEffect(
    () => [input(), nativeMessage()] as const,
    ([node, message]) => node?.setCustomValidity(message),
  )

  let timer: ReturnType<typeof setTimeout> | undefined
  let lastPageSize: number | undefined
  onSettled(() => {
    if (
      open() &&
      draft() === undefined &&
      props.options.length === 0 &&
      !locked()
    )
      queueSearch('')
    return () => clearTimeout(timer)
  })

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
        lastPageSize = undefined
        props.onSearch(query)
      }
    }, props.searchDelay ?? 150)
  }

  createEffect(showSearchHint, (show) => {
    if (show) cancelSearch()
  })

  function changeOpen(next: boolean, mode?: ComboboxTriggerMode) {
    const changed = next !== open()
    setOpen(next)
    if (!next) {
      cancelSearch()
      setDraft(undefined)
      setActiveOption(undefined)
      lastPageSize = undefined
    } else if (changed && mode !== 'input') {
      queueSearch('')
    }
    if (changed) props.onOpenChange?.(next)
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
    if (props.multiple) {
      if (hasSelection()) props.onValueChange([])
    } else if (props.value) props.onValueChange(null)
  }

  function remove(value: string, restoreFocus = false) {
    const node = input()
    if (!props.multiple || locked() || node?.matches(':disabled')) return
    if (restoreFocus) node?.focus({ preventScroll: true })
    props.onValueChange(
      multipleValues().filter((option) => option.value !== value),
    )
  }

  const selection = createMemo(() =>
    props.multiple
      ? {
          multiple: true as const,
          value: [...multipleValues()],
          onValueChange: (value: ReferenceSelectOption[]) => {
            if (props.multiple) props.onValueChange(value)
          },
        }
      : {
          multiple: false as const,
          value: props.value ?? null,
          onValueChange: (value: ReferenceSelectOption | null) => {
            cancelSearch()
            setDraft(undefined)
            if (!props.multiple) props.onValueChange(value)
          },
        },
  )

  const hasClearValue = () => hasSelection() || Boolean(draft())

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
      closeOnSelection={!props.multiple}
      placeholder={props.placeholder}
      disabled={props.disabled}
      readonly={props.readonly}
      required={props.required}
      invalid={props.invalid}
      {...selection()}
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
            if (isCompositionKey(event) || locked()) return
            if (props.multiple) {
              const last = multipleValues().at(-1)
              if (event.key === 'Backspace' && !input()?.value && last) {
                event.preventDefault()
                remove(last.value)
              }
              return
            }
            if (event.key === 'Escape' && !open() && props.value) {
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
          aria-hidden={hasClearValue() ? undefined : 'true'}
          disabled={locked() || !hasClearValue()}
          onClick={clear}
        >
          <Icon name="cross" />
        </Button>
        <Combobox.Trigger>
          <Combobox.Icon />
        </Combobox.Trigger>
      </Combobox.Control>
      <Show when={multipleValues().length > 0}>
        <div class="ui-selection-chips">
          <For each={multipleValues()} keyed={(option) => option.value}>
            {(option) => (
              <span class="ui-selection-chip">
                <span class="ui-selection-chip-text" data-ui-text="value">
                  {option().label}
                </span>
                <IconButton
                  variant="ghost"
                  aria-label={messages.removeSelection(option().label)}
                  disabled={locked()}
                  onClick={() => remove(option().value, true)}
                >
                  <Icon name="cross" />
                </IconButton>
              </span>
            )}
          </For>
        </div>
      </Show>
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
            keepInputFocus={props.multiple}
            canLoadMore={canLoadMore()}
            onActiveOption={setActiveOption}
            onLoadMore={loadMore}
          />
        </Combobox.Content>
      </Combobox.Portal>
      <Show when={props.name !== undefined}>
        <Show
          when={props.multiple}
          fallback={
            <input
              type="hidden"
              data-slot="reference-select-value"
              name={props.name}
              value={selectedKey() ?? ''}
              disabled={field.disabled()}
            />
          }
        >
          <For each={multipleValues()} keyed={(option) => option.value}>
            {(option) => (
              <input
                type="hidden"
                data-slot="reference-select-value"
                name={props.name}
                value={option().value}
                disabled={field.disabled()}
              />
            )}
          </For>
        </Show>
      </Show>
    </Combobox>
  )
}

function ReferenceList(props: {
  busy?: boolean
  query?: string
  keepInputFocus?: boolean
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
    estimateSize: () => rowEstimate,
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
      node.scrollHeight - node.scrollTop - node.clientHeight < rowEstimate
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
                  // The row contains the option spacing, so its measured
                  // height is the full row pitch.
                  <div
                    class="popup-virtual-row"
                    ref={(node) => (element = node)}
                  >
                    <Combobox.Item
                      as="div"
                      id={optionId(item().index)}
                      item={item()}
                      onMouseDown={(event) => {
                        if (props.keepInputFocus && event.button === 0)
                          event.preventDefault()
                      }}
                    >
                      <Combobox.ItemLabel>
                        {item().textValue}
                      </Combobox.ItemLabel>
                      <Combobox.ItemIndicator />
                    </Combobox.Item>
                  </div>
                )}
              </Show>
            )
          }}
        />
      )}
    </Combobox.Listbox>
  )
}
