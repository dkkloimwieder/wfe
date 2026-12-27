import { Show, createSignal } from 'solid-js'
import { TableSort } from './TableSort'
import { columnLabel } from './columnLabel'
import { sortRowIds, toggleSorting, sortDirection } from './engine/sorting'
import type { DisplayColumn } from './DisplayTable'
import type { CoreCell, CoreColumn } from './core'
import type {
  NativeCell,
  NativeColumn,
  NativeTable,
  NativeTableState,
} from './engine/types'
import type { TableFeature } from './tableFeature'
import type { TableMessages } from './messages'

export { TableSort } from './TableSort'

function sortHeading<C extends DisplayColumn>(config: {
  messages?: Partial<TableMessages>
  label: (column: C) => string
  enabled?: (column: C) => boolean
  disabled: (column: C) => boolean
  direction: (column: C) => 'asc' | 'desc' | false
  onSort: (column: C, multi: boolean) => void
}) {
  return {
    header: (column: C) => (
      <Show
        when={config.enabled?.(column) !== false}
        fallback={<span class="column-title">{config.label(column)}</span>}
      >
        <TableSort
          messages={config.messages}
          label={config.label(column)}
          sorted={config.direction(column)}
          disabled={config.disabled(column)}
          onSort={(multi) => config.onSort(column, multi)}
        />
      </Show>
    ),
    ariaSort: (column: C) => {
      const direction = config.direction(column)
      return direction === 'asc'
        ? ('ascending' as const)
        : direction === 'desc'
          ? ('descending' as const)
          : ('none' as const)
    },
  }
}

export function nativeSorting<T, M>(configuration: {
  table: NativeTable<T, M>
  messages?: Partial<TableMessages>
  label: (column: NativeColumn<T, M>) => string
  enabled?: (column: NativeColumn<T, M>) => boolean
}): TableFeature<NativeColumn<T, M>, NativeCell<T, M>> {
  return () => ({
    display: sortHeading({
      get messages() {
        return configuration.messages
      },
      label: configuration.label,
      enabled: configuration.enabled,
      direction: (column) => column.getIsSorted(),
      onSort: (column, multi) => column.toggleSorting(undefined, multi),
      disabled: (column) =>
        !configuration.table.options.manualProcessing &&
        !configuration.table.options.manualSorting &&
        !column.columnDef?.sortFn,
    }),
  })
}

export function sorting<T, M = unknown>(
  configuration: {
    messages?: Partial<TableMessages>
    value?: NativeTableState['sorting']
    defaultValue?: NativeTableState['sorting']
    onChange?: (value: NativeTableState['sorting']) => void
    manual?: boolean
    enabled?: (column: CoreColumn<T, M>) => boolean
    label?: (column: CoreColumn<T, M>) => string
  } = {},
): TableFeature<CoreColumn<T, M>, CoreCell<T, M>> {
  return (table) => {
    const [local, setLocal] = createSignal<NativeTableState['sorting']>(
      () => configuration.defaultValue ?? [],
    )
    const value = () => configuration.value ?? local()
    function change(next: NativeTableState['sorting']) {
      if (configuration.value === undefined) setLocal(next)
      configuration.onChange?.(next)
    }
    return {
      view: {
        capture: () => ({ sorting: value().map((sort) => ({ ...sort })) }),
        restore: (state) =>
          change(
            [...(state.sorting ?? [])].filter(({ id }) =>
              table
                .getColumns()
                .some(
                  (column) =>
                    column.id === id &&
                    configuration.enabled?.(column) !== false &&
                    (configuration.manual || column.columnDef?.sortFn),
                ),
            ),
          ),
      },
      display: sortHeading({
        get messages() {
          return configuration.messages
        },
        enabled: configuration.enabled,
        label: (column) => configuration.label?.(column) ?? columnLabel(column),
        direction: (column) => sortDirection(value(), column.id),
        disabled: (column) =>
          !configuration.manual && !column.columnDef?.sortFn,
        onSort: (column, multi) => {
          change(toggleSorting(value(), column.id, undefined, multi))
        },
      }),
      rows: {
        stage: 'sort',
        apply: (ids) => {
          if (configuration.manual) return ids
          const columns = new Map(
            table.getColumns().map((column) => [column.id, column.columnDef]),
          )
          return sortRowIds(
            ids,
            value(),
            (id) => columns.get(id),
            (id, keys) => keys.map((column) => table.getValue(id, column.id)),
          )
        },
      },
    }
  }
}
