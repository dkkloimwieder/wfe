import { loadMoreMessages, resolveTableMessageGroup } from './messageDefaults'
import { Show, createEffect, untrack } from 'solid-js'
import type { createTableVirtualizer } from '../virtual/createVirtualizer'
import type { DisplayColumn, DisplayCell } from './DisplayTable'
import type { TableFeature, TableFeatureContext } from './tableFeature'
import type { TableMessages } from './messages'
import { useGroupColumns } from './displayColumns'

export type TableLoadMore = {
  /** The window used by VirtualRows in renderBody. */
  window: Pick<ReturnType<typeof createTableVirtualizer>, 'getVisibleRange'>
  hasMore: boolean
  pending?: boolean
  /** Change when the application accepts a new set of results. */
  resultKey?: string | number
  onLoadMore: () => void
}

export function loadMore<C extends DisplayColumn, V extends DisplayCell<C>>(
  load: () => TableLoadMore | undefined,
  configuration: {
    messages?: Partial<TableMessages>
    edgeCount?: () => number
  } = {},
): TableFeature<C, V> {
  return (table) => createLoadMore(table, load, configuration)
}

function createLoadMore<C extends DisplayColumn>(
  table: TableFeatureContext<C>,
  load: () => TableLoadMore | undefined,
  configuration: {
    messages?: Partial<TableMessages>
    edgeCount?: () => number
  },
) {
  const messages = resolveTableMessageGroup(
    loadMoreMessages,
    () => configuration.messages,
  )
  const edges = () => configuration.edgeCount?.() ?? 0
  let requestedEnd:
    | { resultKey: TableLoadMore['resultKey']; count: number; lastId: string }
    | undefined
  createEffect(
    () => {
      const request = load()
      if (!request?.hasMore || request.pending) return
      const range = request.window.getVisibleRange()
      if (!range || range.count - range.endIndex - 1 > 5) return
      const ids = table.getSourceIds()
      const lastId = ids.at(-1)
      if (lastId === undefined) return
      return {
        end: { resultKey: request.resultKey, count: ids.length, lastId },
        onLoadMore: request.onLoadMore,
      }
    },
    (request) => {
      if (!request) return
      const { end, onLoadMore } = request
      if (
        requestedEnd &&
        Object.is(end.resultKey, requestedEnd.resultKey) &&
        end.count === requestedEnd.count &&
        end.lastId === requestedEnd.lastId
      )
        return
      requestedEnd = end
      untrack(onLoadMore)
    },
  )

  return {
    afterBody: () => {
      const groupColumns = useGroupColumns()
      return (
        <Show when={load()?.pending}>
          <tbody>
            <tr>
              <td
                colspan={Math.max(
                  1,
                  table.getVisibleColumns().length +
                    groupColumns().length +
                    edges(),
                )}
              >
                <span role="status" data-ui-text="system">
                  {messages.loadingMoreRows}
                </span>
              </td>
            </tr>
          </tbody>
        </Show>
      )
    },
  }
}
