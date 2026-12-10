import {
  toolbarCommandsMessages,
  resolveTableMessageGroup,
} from './messageDefaults'
import { Show } from 'solid-js'
import type { TableFeature } from './tableFeature'
import type { ReadOnlyTableProps } from './ReadOnlyTable'
import { TableControlSection } from './TableControlSection'
import { onCleanup } from 'solid-js'
import { ownsFocus } from '../internal/ownedFocus'
import type { JSX } from '@solidjs/web'
import type { DisplayCell, DisplayColumn } from './DisplayTable'
import type { TableRowSelection } from './row-selection'

export function toolbarCommands<
  C extends DisplayColumn,
  V extends DisplayCell<C>,
>(toolbar: () => JSX.Element): TableFeature<C, V> {
  return () => ({ toolbar })
}

export function nativeToolbarCommands<
  C extends DisplayColumn,
  V extends DisplayCell<C>,
>(
  props: Pick<
    ReadOnlyTableProps<unknown, unknown>,
    'messages' | 'toolbarActions' | 'bulkActions' | 'actions' | 'configuration'
  > & { rowSelection?: TableRowSelection },
  tableElement: () => HTMLTableElement | undefined,
): TableFeature<C, V> {
  return () => {
    const messages = resolveTableMessageGroup(
      toolbarCommandsMessages,
      () => props.messages,
    )
    let alive = true
    onCleanup(() => {
      alive = false
    })
    function BulkActions() {
      let element: HTMLDivElement | undefined
      onCleanup(() => {
        const table = tableElement()
        if (alive && table?.isConnected && ownsFocus(element))
          table.focus({ preventScroll: true })
      })
      return (
        <div
          class="table-bulk-actions"
          ref={(node) => {
            element = node
          }}
        >
          {props.bulkActions}
        </div>
      )
    }
    return {
      toolbar: () => (
        <>
          <Show when={props.toolbarActions} keyed>
            {(actions) => actions}
          </Show>
          <Show
            when={
              props.rowSelection &&
              Object.values(props.rowSelection.selected).some(Boolean)
            }
          >
            <BulkActions />
          </Show>
        </>
      ),
      controls: () => (
        <>
          <Show when={props.actions} keyed>
            {(actions) => (
              <TableControlSection title={messages.actions} defaultOpen>
                {actions}
              </TableControlSection>
            )}
          </Show>
          <Show when={props.configuration} keyed>
            {(configuration) => (
              <TableControlSection title={messages.configuration}>
                {configuration}
              </TableControlSection>
            )}
          </Show>
        </>
      ),
    }
  }
}
