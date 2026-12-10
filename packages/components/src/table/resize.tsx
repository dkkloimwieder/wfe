import { createMemo, createStore } from 'solid-js'
import { TableColumnResize } from './TableColumnResize'
import { columnSize, minimumColumnSize } from './tableData'
import { columnLabel } from './columnLabel'
import type { TableMessages } from './messages'
import type { CoreCell, CoreColumn } from './core'
import type { NativeTable } from './engine'
import type { TableFeature } from './tableFeature'
import type { ReadOnlyTableProps } from './ReadOnlyTable'

export { TableColumnResize } from './TableColumnResize'

export function savedColumnWidths<T, M>(
  props: Pick<ReadOnlyTableProps<T, M>, 'views' | 'columnWidths'>,
  table: NativeTable<T, M>,
) {
  const viewWidths = createMemo(() => {
    if (!props.views) return props.columnWidths
    const sizing = table.state.columnSizing
    return Object.keys(sizing).length
      ? {
          ...props.columnWidths,
          ...Object.fromEntries(
            table
              .getColumns()
              .flatMap((column) =>
                Object.hasOwn(sizing, column.id)
                  ? [[column.id, column.getSize()]]
                  : [],
              ),
          ),
        }
      : props.columnWidths
  })
  return viewWidths
}

export function resize<T, M = unknown>(
  configuration: {
    messages?: Partial<TableMessages>
    value?: Readonly<Record<string, number>>
    onChange?: (id: string, width: number) => void
    onRestore?: (widths: Readonly<Record<string, number>>) => void
  } = {},
): TableFeature<CoreColumn<T, M>, CoreCell<T, M>> {
  return () => {
    const [local, setLocal] = createStore<Record<string, number>>({})
    const sizing = () => configuration.value ?? local
    const size = (column: CoreColumn<T, M>) =>
      columnSize(column.columnDef, sizing()[column.id])
    return {
      view: {
        capture: () => ({ columnSizing: { ...sizing() } }),
        restore(state) {
          const next = state.columnSizing ?? {}
          if (configuration.value === undefined)
            setLocal((draft) => {
              for (const id of Object.keys(draft))
                if (!Object.hasOwn(next, id)) delete draft[id]
              Object.assign(draft, next)
            })
          configuration.onRestore?.(next)
        },
      },
      display: {
        get columnWidths() {
          return sizing()
        },
      },
      afterHeader: (column) => (
        <TableColumnResize
          messages={configuration.messages}
          label={columnLabel(column)}
          size={size(column)}
          min={minimumColumnSize(column.columnDef)}
          max={column.columnDef?.maxSize ?? Number.MAX_SAFE_INTEGER}
          disabled={column.columnDef?.enableResizing === false}
          onSizeChange={(width) => {
            if (configuration.value === undefined)
              setLocal((draft) => {
                draft[column.id] = width
              })
            configuration.onChange?.(column.id, width)
          }}
        />
      ),
    }
  }
}
