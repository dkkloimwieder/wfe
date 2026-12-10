import {
  toolbarCommandsMessages,
  rowControlsMessages,
  resolveTableMessageGroup,
} from './messageDefaults'
import type { TableFeature } from './tableFeature'
import type { TableMessages } from './messages'
import type { JSX } from '@solidjs/web'
import type { DisplayCell, DisplayColumn, TableEdge } from './DisplayTable'
import { Show } from 'solid-js'
import {
  TableRowActionMenu,
  tableRowControlWidth,
  type TableRowActionContext,
  type TableRowAction,
} from './TableRowControls'

export type {
  TableRowAction,
  TableRowActionContext,
  TableLeadingColumn,
} from './TableRowControls'

export function rowControls<
  C extends DisplayColumn,
  V extends DisplayCell<C>,
  R,
>(
  props: {
    messages?: Partial<TableMessages>
    rowActions?: (
      row: R,
      context: TableRowActionContext,
    ) => readonly TableRowAction[] | undefined
    renderRowActions?: (row: R) => JSX.Element
    leadingColumn?: {
      label: string
      width?: number | string
      header?: JSX.Element
      cell: (row: R) => JSX.Element
    }
  },
  getRow: (id: string) => R,
): TableFeature<C, V> {
  return () => {
    const messages = resolveTableMessageGroup(
      { ...toolbarCommandsMessages, ...rowControlsMessages },
      () => props.messages,
    )
    const leadingEdge: TableEdge = {
      get width() {
        return props.leadingColumn?.width ?? ''
      },
      header: () => (
        <th
          scope="col"
          class="table-row-control"
          aria-label={props.leadingColumn?.label}
        >
          {props.leadingColumn?.header ?? props.leadingColumn?.label}
        </th>
      ),
      group: () => <td class="table-row-control" />,
    }
    const actionsEdge: TableEdge = {
      get width() {
        // With auto table layout, a small preferred width keeps spare space in data columns.
        return props.renderRowActions ? 1 : tableRowControlWidth
      },
      get fitContent() {
        return Boolean(props.renderRowActions)
      },
      header: () => (
        <th scope="col" class="table-row-control">
          <span class="sr-only">{messages.actions}</span>
        </th>
      ),
      group: () => <td class="table-row-control" />,
    }
    const hasRowActions = () =>
      Boolean(props.rowActions || props.renderRowActions)
    return {
      leading: () => (props.leadingColumn ? [leadingEdge] : []),
      trailing: () => (hasRowActions() ? actionsEdge : undefined),
      row(id) {
        const record = getRow(id)
        let menuTrigger: HTMLButtonElement | undefined
        const actionContext: TableRowActionContext = {
          getMenuTrigger: () =>
            menuTrigger?.isConnected ? menuTrigger : undefined,
        }
        return {
          leading: () => (
            <Show when={props.leadingColumn}>
              {(column) => (
                <td class="table-row-control">{column().cell(record)}</td>
              )}
            </Show>
          ),
          trailing: () => (
            <Show when={hasRowActions()}>
              <td class="table-row-control">
                <div class="table-row-actions">
                  {props.renderRowActions?.(record)}
                  <Show when={props.rowActions}>
                    {(actions) => (
                      <TableRowActionMenu
                        rowId={id}
                        messages={messages}
                        actions={actions()(record, actionContext)}
                        triggerRef={(node) => {
                          menuTrigger = node
                        }}
                      />
                    )}
                  </Show>
                </div>
              </td>
            </Show>
          ),
        }
      },
    }
  }
}
