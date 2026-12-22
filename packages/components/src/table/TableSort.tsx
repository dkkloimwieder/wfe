import { sortMessages, resolveTableMessageGroup } from './messageDefaults'
import type { TableMessages } from './messages'
import { type ClassValue } from '../internal/classes'
import { Button } from '../components/NativeFields'
import { nativeEvents } from '../utils/nativeEvents'
import { Show, useContext } from 'solid-js'
import { ColumnMoveContext } from './displayColumns'

export function TableSort(props: {
  messages?: Partial<TableMessages>
  label: string
  sorted: 'asc' | 'desc' | false
  onSort: (multi: boolean) => void
  disabled?: boolean
  class?: ClassValue
  accessibleLabel?: string
  unsortedMark?: string
}) {
  const messages = resolveTableMessageGroup(sortMessages, () => props.messages)
  const iconOnly = useContext(ColumnMoveContext)
  return (
    <Button
      kind={iconOnly() ? 'icon' : 'embedded'}
      tone="neutral"
      type="button"
      class={props.class ?? 'column-sort'}
      data-ui-action="header"
      aria-label={props.accessibleLabel ?? messages.sortBy(props.label)}
      disabled={props.disabled}
      ref={nativeEvents<HTMLElement>({
        click: (event) => props.onSort(event.shiftKey),
      })}
    >
      <Show when={!iconOnly()}>
        <span class="column-sort-label">{props.label}</span>
      </Show>
      <span
        class="column-sort-icon"
        aria-hidden="true"
        data-sort={
          props.sorted ||
          (props.unsortedMark === undefined ? 'none' : undefined)
        }
      >
        {props.sorted ? undefined : props.unsortedMark}
      </span>
    </Button>
  )
}
