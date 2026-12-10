import { detailsMessages, resolveTableMessageGroup } from './messageDefaults'
import type { TableFeature } from './tableFeature'
import type { TableMessages } from './messages'
import type { DisplayCell, DisplayColumn, TableEdge } from './DisplayTable'
import { Show, createMemo, createUniqueId, untrack, onCleanup } from 'solid-js'
import {
  TableDetailToggle,
  TableDetailRow,
  type TableRowDetails,
} from './TableDetails'

export {
  TableDetailToggle,
  TableDetailRow,
  useTableDetail,
} from './TableDetails'
export type { TableRowDetails } from './TableDetails'

export function details<C extends DisplayColumn, V extends DisplayCell<C>>(
  props: { rowDetails?: TableRowDetails; messages?: Partial<TableMessages> },
  configuration: {
    edgeCount?: () => number
    tableElement?: () => HTMLTableElement | undefined
  } = {},
): TableFeature<C, V> {
  return (table) => {
    let element: HTMLTableElement | undefined
    const messages = resolveTableMessageGroup(
      detailsMessages,
      () => props.messages,
    )
    const initialDetailRenderer = untrack(() => props.rowDetails?.render)
    const details = createMemo(() => {
      const value = props.rowDetails
      if (value?.render !== initialDetailRenderer)
        throw new Error('Remount the table to replace its row detail renderer.')
      return value
    })
    const detailPrefix = createUniqueId()
    let alive = true
    onCleanup(() => {
      alive = false
    })
    const detailEdge: TableEdge = {
      width: 'var(--ui-table-header-size, 24.5px)',
      header: () => (
        <th scope="col" class="sub-table-control">
          <span class="sr-only">{messages.details}</span>
        </th>
      ),
      group: () => <td class="sub-table-control" />,
    }
    return {
      elementRef: (node) => {
        element = node
      },
      leading: () => (details() ? [detailEdge] : []),
      row(id) {
        const contentId = `${detailPrefix}-detail-${Array.from(id)
          .map((char) => char.codePointAt(0)!.toString(16))
          .join('-')}`
        let toggle: HTMLButtonElement | undefined
        const available = () =>
          Boolean(details()) && (details()?.canExpand?.(id) ?? true)
        const expanded = () => available() && Boolean(details()?.expanded(id))
        return {
          leading: () => (
            <Show when={details()}>
              <td class="sub-table-control">
                <Show when={available()}>
                  <TableDetailToggle
                    messages={props.messages}
                    rowId={id}
                    contentId={contentId}
                    expanded={expanded()}
                    disabled={details()?.disabled?.(id)}
                    label={details()?.label?.(id, expanded())}
                    onExpandedChange={(next) =>
                      details()?.onExpandedChange(id, next)
                    }
                    ref={(node) => {
                      toggle = node
                    }}
                  />
                </Show>
              </td>
            </Show>
          ),
          detail:
            initialDetailRenderer &&
            (() => (
              <TableDetailRow
                id={contentId}
                rowId={id}
                expanded={expanded()}
                columnSpan={
                  table.getVisibleColumns().length +
                  (configuration.edgeCount?.() ?? 1)
                }
                restoreFocus={() =>
                  alive
                    ? toggle?.isConnected
                      ? toggle
                      : (configuration.tableElement?.() ?? element)
                    : undefined
                }
              >
                {initialDetailRenderer(id)}
              </TableDetailRow>
            )),
        }
      },
    }
  }
}
