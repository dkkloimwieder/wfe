import {
  rowSelectionMessages,
  resolveTableMessageGroup,
} from './messageDefaults'
import type { TableFeature } from './tableFeature'
import type { TableMessages } from './messages'
import type { DisplayCell, DisplayColumn, TableEdge } from './DisplayTable'
import { Show, createMemo } from 'solid-js'
import {
  TableRowCheckbox,
  changeTableRowSelection,
  isTableRowSelected,
  tableRowControlWidth,
  type TableRowSelection,
} from './TableRowControls'

export type { TableRowSelection } from './TableRowControls'

export function rowSelection<C extends DisplayColumn, V extends DisplayCell<C>>(
  props: {
    rowSelection?: TableRowSelection
    messages?: Partial<TableMessages>
  },
  visibleRowIds?: () => readonly string[],
): TableFeature<C, V> {
  return (table) => {
    const rows = visibleRowIds ?? table.getRowIds
    const messages = resolveTableMessageGroup(
      rowSelectionMessages,
      () => props.messages,
    )
    function RowSelectionHeader() {
      const selectedCount = createMemo(() => {
        const selection = props.rowSelection
        return selection
          ? rows().filter((id) => isTableRowSelected(selection, id)).length
          : 0
      })
      return (
        <th
          scope="col"
          class="table-row-control"
          aria-label={messages.rowSelection}
        >
          <Show when={props.rowSelection?.selectAll === 'page'}>
            <TableRowCheckbox
              label={messages.selectPageRows}
              disabled={!rows().length}
              checked={selectedCount() > 0 && selectedCount() === rows().length}
              indeterminate={
                selectedCount() > 0 && selectedCount() < rows().length
              }
              onChange={(checked) => {
                if (props.rowSelection)
                  changeTableRowSelection(props.rowSelection, rows(), checked)
              }}
            />
          </Show>
        </th>
      )
    }
    const selectionEdge: TableEdge = {
      width: tableRowControlWidth,
      header: () => <RowSelectionHeader />,
      group: () => <td class="table-row-control" />,
    }
    return {
      leading: () => (props.rowSelection ? [selectionEdge] : []),
      row: (id) => ({
        leading: () => (
          <Show when={props.rowSelection}>
            {(selection) => (
              <td
                class="table-row-control"
                data-row-selected={
                  isTableRowSelected(selection(), id) || undefined
                }
              >
                <TableRowCheckbox
                  label={messages.selectRow(id)}
                  checked={isTableRowSelected(selection(), id)}
                  onChange={(checked) =>
                    changeTableRowSelection(selection(), [id], checked)
                  }
                />
              </td>
            )}
          </Show>
        ),
      }),
    }
  }
}
