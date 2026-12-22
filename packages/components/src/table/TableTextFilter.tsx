import { Show, createUniqueId, untrack } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { Icon } from '../components/Icon'
import { Input } from '../components/NativeFields'
import { Button } from '../internal/Button'
import { ControlSurface } from '../internal/controlDecoration'
import { restoreTextValue } from '../internal/controlledText'
import { nativeEvents } from '../utils/nativeEvents'
import { textFilterMessages, resolveTableMessageGroup } from './messageDefaults'
import type { TableMessages } from './messages'

export type TableTextFilterProps = {
  messages?: Partial<TableMessages>
  label: string
  clearLabel?: string
  value: string
  onValueChange: (value: string) => void
  disabled?: boolean
  search?: boolean
  placeholder?: string
  hideLabel?: boolean
  inputRef?: (node: HTMLInputElement) => void
  controlRef?: (node: HTMLInputElement | HTMLButtonElement) => void
  onEscape?: () => void
}

export function TableFilterFrame(
  props: TableTextFilterProps & {
    clearable?: boolean
    renderControl: (
      id: string,
      ref: (node: HTMLInputElement | HTMLButtonElement) => void,
      clear: () => void,
    ) => JSX.Element
  },
) {
  const messages = resolveTableMessageGroup(
    textFilterMessages,
    () => props.messages,
  )
  const id = createUniqueId()
  let control: HTMLInputElement | HTMLButtonElement | undefined
  function clear() {
    if (props.disabled) return
    control?.focus({ preventScroll: true })
    props.onValueChange('')
  }
  const clearLabel = () => props.clearLabel ?? messages.clearFilter(props.label)
  return (
    <div class="table-filter">
      <label for={id} class={props.hideLabel ? 'sr-only' : 'ui-label'}>
        {props.label}
      </label>
      <ControlSurface class="ui-input-affix table-filter-field">
        {props.renderControl(
          id,
          (node) => {
            control = node
            untrack(() => props.controlRef)?.(node)
          },
          clear,
        )}
        <Show when={props.clearable !== false}>
          <Button
            kind="icon"
            type="button"
            class="ui-input-clear"
            data-ui-action="adornment"
            aria-label={clearLabel()}
            title={clearLabel()}
            aria-hidden={props.value ? undefined : 'true'}
            disabled={props.disabled || !props.value}
            ref={nativeEvents({ click: clear })}
          >
            <Icon name="cross" />
          </Button>
        </Show>
      </ControlSurface>
    </div>
  )
}

export function TableTextFilter(props: TableTextFilterProps) {
  const messages = resolveTableMessageGroup(
    textFilterMessages,
    () => props.messages,
  )
  function commit(element: HTMLInputElement) {
    if (!props.disabled) props.onValueChange(element.value)
    restoreTextValue(
      element,
      untrack(() => props.value),
    )
  }
  return (
    <TableFilterFrame
      {...props}
      renderControl={(id, ref, clear) => (
        <Input
          id={id}
          type={props.search ? 'search' : 'text'}
          placeholder={
            props.placeholder ??
            (props.search
              ? messages.searchValues
              : messages.containsPlaceholder)
          }
          value={props.value}
          disabled={props.disabled}
          ref={[
            (node) => {
              untrack(() => props.inputRef)?.(node)
              ref(node)
            },
            nativeEvents<HTMLInputElement>({
              input: (event) => {
                if (!event.isComposing) commit(event.currentTarget)
              },
              compositionend: (event) => commit(event.currentTarget),
              keydown: (event) => {
                if (event.key === 'Escape' && !event.isComposing) {
                  event.preventDefault()
                  event.stopPropagation()
                  if (props.onEscape) props.onEscape()
                  else clear()
                }
              },
            }),
          ]}
        />
      )}
    />
  )
}
