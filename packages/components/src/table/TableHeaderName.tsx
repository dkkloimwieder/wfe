import {
  headerNameMessages,
  sortMessages,
  resolveTableMessageGroup,
} from './messageDefaults'
import type { TableMessages } from './messages'
import { Show } from 'solid-js'
import { Button } from '../components/NativeFields'
import { createInlineEdit } from '../createInlineEdit'
import { InlineEditInput } from '../internal/InlineEditInput'
import { nativeEvents } from '../utils/nativeEvents'
import { TableSort } from './TableSort'

export function TableHeaderName(props: {
  messages?: Partial<TableMessages>
  label: string
  sorted: 'asc' | 'desc' | false
  onSort: () => void
  onRename: (label: string) => void
  sortingDisabled?: boolean
}) {
  const messages = resolveTableMessageGroup(
    { ...headerNameMessages, ...sortMessages },
    () => props.messages,
  )
  let rename!: HTMLButtonElement
  const edit = createInlineEdit<void>({
    getText: () => props.label,
    onSave: (_, value) => props.onRename(value),
    restoreFocus: () => rename?.focus({ preventScroll: true }),
  })
  return (
    <>
      <Show
        when={edit.session()}
        keyed
        fallback={
          <TableSort
            messages={props.messages}
            label={props.label}
            sorted={props.sorted}
            class="header-sort"
            accessibleLabel={messages.sortHeader(props.label)}
            onSort={props.onSort}
            disabled={props.sortingDisabled}
          />
        }
      >
        {(session) => (
          <InlineEditInput
            edit={edit}
            session={session}
            class="header-name"
            label={messages.headerName(props.label)}
          />
        )}
      </Show>
      <Button
        kind="icon"
        type="button"
        class="header-rename"
        data-ui-action="header"
        hidden={!!edit.session()}
        aria-label={messages.renameColumnHeader(props.label)}
        title={messages.renameHeader}
        ref={[
          (node) => {
            rename = node
          },
          nativeEvents({
            click: () => edit.start(undefined),
            keydown: (event) => edit.onKeyDown(event, undefined),
          }),
        ]}
      >
        ✎
      </Button>
    </>
  )
}
