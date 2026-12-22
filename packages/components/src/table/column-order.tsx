import { Show, createMemo, createSignal } from 'solid-js'
import {
  ColumnMoveControl,
  moveColumn,
  columnMoveDestination,
} from './TableColumnMove'
import { createSortable } from '../sortable/createSortable'
import { columnLabel } from './columnLabel'
import type { TableMessages } from './messages'
import type { DisplayColumn, DisplayCell } from './DisplayTable'
import type { TableFeature, TableFeatureContext } from './tableFeature'
import type { TableViewState } from './tableViewState'
import type { NativeTable, NativeColumn, NativeCell } from './engine'

export {
  TableColumnMove,
  moveColumn,
  columnMoveDestination,
} from './TableColumnMove'
export type { ColumnDestination } from './TableColumnMove'

function moveHeader<
  C extends DisplayColumn,
  V extends DisplayCell<C>,
>(configuration: {
  messages?: Partial<TableMessages>
  enabled?: boolean
  canMove?: (column: C) => boolean
  label: (column: C) => string
  reorder: (id: string, destination: Parameters<typeof moveColumn>[2]) => void
}): TableFeature<C, V, 'beforeHeader' | 'hasColumnMove'> {
  return (table) => {
    const hasColumnMove = (column: C) =>
      configuration.enabled !== false && canMove(column)
    const canMove = (column: C) => configuration.canMove?.(column) !== false
    const label = configuration.label
    const reorderColumn = configuration.reorder
    const movable = createMemo(
      () =>
        table
          .getVisibleColumns()
          .filter(canMove)
          .map((column) => column.id),
      { lazy: true },
    )
    const columnSorting = createSortable({
      autoScroll: 'horizontal',
      get containers() {
        return [{ id: 'columns', items: movable() }]
      },
      orientation: 'horizontal',
      get disabled() {
        return configuration.enabled === false || movable().length < 2
      },
      onMove(move) {
        const destination = columnMoveDestination(movable(), move)
        if (destination) reorderColumn(String(move.itemId), destination)
      },
    })
    return {
      hasColumnMove,
      beforeHeader: (column) => (
        <Show when={hasColumnMove(column)}>
          <ColumnMoveControl
            scope={columnSorting}
            messages={configuration.messages}
            id={column.id}
            label={label(column)}
            ids={movable()}
            onMove={(destination) => reorderColumn(column.id, destination)}
          />
        </Show>
      ),
    }
  }
}

export function nativeColumnOrdering<T, M>(
  table: NativeTable<T, M>,
  configuration: {
    messages?: Partial<TableMessages>
    enabled?: boolean
    label: (column: NativeColumn<T, M>) => string
  },
): TableFeature<NativeColumn<T, M>, NativeCell<T, M>> {
  return moveHeader({
    get messages() {
      return configuration.messages
    },
    get enabled() {
      return configuration.enabled
    },
    label: configuration.label,
    canMove: (column) =>
      !column.getIsPinned() && !table.state.grouping.includes(column.id),
    reorder(id, destination) {
      table.setColumnOrder((old) => [
        ...moveColumn(
          [...new Set([...old, ...table.getColumns().map((item) => item.id)])],
          id,
          destination,
        ),
      ])
    },
  })
}

export function orderColumns<C extends { id: string }>(
  columns: readonly C[],
  order: readonly string[],
) {
  const lookup = new Map(columns.map((column) => [column.id, column]))
  const result: C[] = []
  for (const id of order) {
    const column = lookup.get(id)
    if (column) {
      result.push(column)
      lookup.delete(id)
    }
  }
  return [...result, ...lookup.values()]
}

export function columnOrder<C extends DisplayColumn, V extends DisplayCell<C>>(
  configuration: {
    messages?: Partial<TableMessages>
    enabled?: boolean
    value?: readonly string[]
    defaultValue?: readonly string[]
    onChange?: (value: readonly string[]) => void
  } = {},
) {
  return (table: TableFeatureContext<C>) => {
    const [local, setLocal] = createSignal(
      () => configuration.defaultValue ?? [],
    )
    const order = () => configuration.value ?? local()
    function change(next: readonly string[]) {
      if (configuration.value === undefined) setLocal(next)
      configuration.onChange?.(next)
    }
    const createHeader = moveHeader<C, V>({
      get messages() {
        return configuration.messages
      },
      get enabled() {
        return configuration.enabled
      },
      label: columnLabel,
      reorder(id, destination) {
        const next = moveColumn(
          orderColumns(table.getColumns(), order()).map((column) => column.id),
          id,
          destination,
        )
        change(next)
      },
    })
    let display: ReturnType<typeof createHeader>
    return {
      setup() {
        // The sorter reads visible columns immediately. Wait until the core
        // has registered every column transform before caching that list.
        display = createHeader(table)
      },
      get hasColumnMove() {
        return display.hasColumnMove
      },
      get beforeHeader() {
        return display.beforeHeader
      },
      view: {
        capture: () => ({ columnOrder: order().slice() }),
        restore: (state: TableViewState) => change(state.columnOrder ?? []),
      },
      columns: <Column extends C>(columns: readonly Column[]) =>
        orderColumns(columns, order()),
    }
  }
}
