import { searchMessages, resolveTableMessageGroup } from './messageDefaults'
import { Show, createSignal } from 'solid-js'
import type { DisplayCell, DisplayColumn } from './DisplayTable'
import type { CoreCell, CoreColumn } from './core'
import type { TableFeature } from './tableFeature'
import { TableTextFilter } from './TableTextFilter'
import type { TableMessages } from './messages'
import type { ReadOnlyTableProps } from './ReadOnlyTable'
import type { createTableFilterDraft } from './createTableFilterDraft'

export function nativeSearch<C extends DisplayColumn, V extends DisplayCell<C>>(
  props: Pick<
    ReadOnlyTableProps<unknown, unknown>,
    'messages' | 'controls' | 'search'
  >,
  filters: Pick<
    ReturnType<typeof createTableFilterDraft>,
    'globalFilter' | 'setGlobalFilter'
  >,
  filtering: () => boolean,
): TableFeature<C, V> {
  return () => {
    const messages = resolveTableMessageGroup(
      searchMessages,
      () => props.messages,
    )
    return {
      controls: () => (
        <Show when={props.controls?.search !== false}>
          <div class="toolbar">
            <TableTextFilter
              messages={props.messages}
              label={props.search?.label ?? messages.search}
              placeholder={props.search?.placeholder}
              clearLabel={messages.clearSearch}
              search
              value={filters.globalFilter}
              disabled={!filtering()}
              onValueChange={(value) => filters.setGlobalFilter(value)}
            />
          </div>
        </Show>
      ),
    }
  }
}

export function search<T, M = unknown>(
  configuration: {
    messages?: Partial<TableMessages>
    label?: string
    placeholder?: string
    match?: (value: unknown, query: string, column: CoreColumn<T, M>) => boolean
    value?: string
    onChange?: (query: string) => void
    manual?: boolean
    scope?: 'all' | 'visible'
  } = {},
): TableFeature<CoreColumn<T, M>, CoreCell<T, M>> {
  return (table) => {
    const [local, setLocal] = createSignal('')
    const value = () => configuration.value ?? local()
    const messages = resolveTableMessageGroup(
      searchMessages,
      () => configuration.messages,
    )
    function change(next: string) {
      if (configuration.value === undefined) setLocal(next)
      configuration.onChange?.(next)
    }
    return {
      view: {
        capture: () => ({ globalFilter: value() }),
        restore: (state) => change(state.globalFilter ?? ''),
      },
      controls: () => (
        <TableTextFilter
          messages={configuration.messages}
          label={configuration.label ?? messages.search}
          placeholder={configuration.placeholder}
          clearLabel={messages.clearSearch}
          search
          value={value()}
          onValueChange={change}
        />
      ),
      rows: {
        stage: 'filter',
        apply(ids) {
          const query = value().trim()
          if (!query || configuration.manual) return ids
          const scope =
            configuration.scope === 'all'
              ? table.getColumns()
              : table.getVisibleColumns()
          const columns = scope.filter(
            (column) => column.columnDef?.enableGlobalFilter !== false,
          )
          return ids.filter((id) =>
            columns.some((column) => {
              const cell = table.getValue(id, column.id)
              if (configuration.match)
                return configuration.match(cell, query, column)
              if (
                typeof cell !== 'string' &&
                typeof cell !== 'number' &&
                typeof cell !== 'bigint'
              )
                return false
              return String(cell).toLowerCase().includes(query.toLowerCase())
            }),
          )
        },
      },
    }
  }
}
