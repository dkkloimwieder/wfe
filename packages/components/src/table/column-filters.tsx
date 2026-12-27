import { For, Loading, Show, createSignal, lazy } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { TableFeature } from './tableFeature'
import type { CoreCell, CoreColumn } from './core'
import type { NativeTableState } from './engine/types'
import { copyTableViewValue, type TableViewValue } from './tableViewState'
import {
  filterControls,
  renderColumnFilterControls,
} from './columnFilterControls'
import { columnLabel } from './columnLabel'
import {
  createFilterDraft,
  type TableFilterCriteria,
} from './createTableFilterDraft'
import { nativeSearch, search } from './search'
import type { NativeColumn, NativeCell } from './engine/types'
import type { TableFilterConfig } from './ReadOnlyTable'
import type { TableControlsHandle } from './controls-pane'
import type { TableMessages } from './messages'
import type { TableColumnFilter as ColumnFilter } from './TableColumnFilter'
import type {
  TableHeaderFilter as HeaderFilter,
  TableHeaderFilterProps,
} from './TableHeaderFilter'
import type { TableFilterProps } from './TableFilter'
import { TableTextFilter } from './TableTextFilter'

export { createColumnFilterDraft } from './columnFilterControls'
export type { TableFilterConfig } from './ReadOnlyTable'
export { createTableFilterDraft } from './createTableFilterDraft'
export type { TableFilterCriteria } from './createTableFilterDraft'
export { TableDateFilterEditor as TableDateFilter } from './TableDateFilterEditor'
export { matchesReferenceFilter } from './referenceFilter'
export type { TableReferenceFilterConfig } from './referenceFilter'
export type {
  TableColumnFilterConfig,
  TableColumnFilterValue,
  TableFilterValue,
} from './TableColumnFilter'

const ChoiceFilter = lazy(() => import('./TableFilter'), {
  export: 'TableFilter',
})
const ConfiguredFilter = lazy(() => import('./TableColumnFilter'), {
  export: 'TableColumnFilter',
}) as typeof ColumnFilter
const HeaderFilterControl = /* @__PURE__ */ lazy(
  () => import('./TableHeaderFilter'),
  {
    export: 'TableHeaderFilter',
  },
) as (props: TableHeaderFilterProps) => JSX.Element

export function TableFilter(props: TableFilterProps) {
  return (
    <Show
      when={props.kind === 'boolean' || props.choices}
      fallback={<TableTextFilter {...props} />}
    >
      <Loading>
        <ChoiceFilter {...props} />
      </Loading>
    </Show>
  )
}

export const TableColumnFilter: typeof ColumnFilter = (props) => (
  <Loading>
    <ConfiguredFilter {...props} />
  </Loading>
)

export const TableHeaderFilter: typeof HeaderFilter = (
  props: TableHeaderFilterProps,
) => (
  <Loading>
    <HeaderFilterControl {...props} />
  </Loading>
)

/** Use the table's staged fields and actions without a row model. */
export function createStagedFilterControls(configuration: {
  criteria: TableFilterCriteria
  onApply: (criteria: TableFilterCriteria) => void
  fields: readonly { id: string; label: string; config: TableFilterConfig }[]
  extraFilters?: (draft: ReturnType<typeof createFilterDraft>) => JSX.Element
  controlsRef?: () => TableControlsHandle | undefined
}) {
  const filters = createFilterDraft(
    () => configuration.criteria,
    configuration.onApply,
  )
  const clearFilters = () => filters.clear()
  const slots = filterControls<(typeof configuration.fields)[number]>(
    { BooleanFilter: TableFilter, ColumnFilter: TableColumnFilter },
    {
      filter: (field) => field.config,
      onApplyFilters: configuration.onApply,
      onClearFilters: clearFilters,
      get extraFilters() {
        return configuration.extraFilters?.(filters)
      },
    },
    {
      filters,
      filterCount: () => configuration.criteria.columnFilters.length,
      live: () => false,
      refresh: () => true,
      label: (field) => field.label,
      filtering: () => true,
      columns: () => configuration.fields,
      clearFilters,
      workspaceControls: () => configuration.controlsRef?.(),
    },
  )()
  return { ...slots, clearFilters }
}

export function nativeColumnFilters<T, M>(
  props: Parameters<
    typeof renderColumnFilterControls<NativeColumn<T, M>, NativeCell<T, M>>
  >[1],
  configuration: Parameters<
    typeof renderColumnFilterControls<NativeColumn<T, M>, NativeCell<T, M>>
  >[2],
) {
  return renderColumnFilterControls<NativeColumn<T, M>, NativeCell<T, M>>(
    { BooleanFilter: TableFilter, ColumnFilter: TableColumnFilter },
    props,
    configuration,
  )
}

type FilterCriteria = NativeTableState['columnFilters']

export function columnFilters<T, M = unknown>(configuration: {
  value?: FilterCriteria
  defaultValue?: FilterCriteria
  manual?: boolean
  onChange?: (value: FilterCriteria) => void
  editors?: Readonly<
    Record<
      string,
      (props: {
        column: CoreColumn<T, M>
        value: unknown
        onValueChange: (value: unknown) => void
      }) => JSX.Element
    >
  >
}): TableFeature<CoreColumn<T, M>, CoreCell<T, M>> {
  return (table) => {
    const [local, setLocal] = createSignal(
      () => configuration.defaultValue ?? [],
    )
    const value = () => configuration.value ?? local()
    function update(next: FilterCriteria) {
      if (configuration.value === undefined) setLocal(next)
      configuration.onChange?.(next)
    }
    return {
      rows: {
        stage: 'filter',
        apply(ids) {
          if (configuration.manual || !value().length) return ids
          const columns = new Map(
            table.getColumns().map((column) => [column.id, column]),
          )
          const filters = value().flatMap(({ id, value }) => {
            const column = columns.get(id)
            if (!column) return []
            const match = column.columnDef?.filterFn
            if (!match) throw new Error(`Missing filter function: ${id}`)
            return [
              { id, value, match, access: column.columnDef?.filterAccessorFn },
            ]
          })
          return ids.filter((row) =>
            filters.every((filter) => {
              const field = filter.access
                ? filter.access(table.getRecord(row) as T)
                : table.getValue(row, filter.id)
              return filter.match(field, filter.value)
            }),
          )
        },
      },
      controls: () => (
        <For each={table.getColumns()}>
          {(column) => {
            const editor = configuration.editors?.[column.id]
            return editor?.({
              column,
              get value() {
                return value().find(({ id }) => id === column.id)?.value
              },
              onValueChange(next) {
                const filters = value().filter(({ id }) => id !== column.id)
                update(
                  next === undefined
                    ? filters
                    : [...filters, { id: column.id, value: next }],
                )
              },
            })
          }}
        </For>
      ),
      view: {
        capture() {
          const filters: Array<{ id: string; value: TableViewValue }> = []
          for (const { id, value: current } of value()) {
            const copy = copyTableViewValue(current)
            if (copy === undefined) return
            filters.push({ id, value: copy })
          }
          return { columnFilters: filters }
        },
        restore: (state) => update([...(state.columnFilters ?? [])]),
      },
    }
  }
}

/** Compose draft editors and applied criteria for a display core table. */
export function stagedFilters<T, M = unknown>(configuration: {
  criteria: TableFilterCriteria
  onApply: (criteria: TableFilterCriteria) => void
  filter?: (column: CoreColumn<T, M>) => TableFilterConfig | undefined
  extraFilters?: JSX.Element
  controlsRef?: () => TableControlsHandle | undefined
  messages?: Partial<TableMessages>
  manual?: boolean
  filterable?: (column: CoreColumn<T, M>) => boolean
  searchScope?: 'all' | 'visible' | false
  emptyResults?: (state: {
    filtered: boolean
    clearFilters: () => void
  }) => JSX.Element
}): TableFeature<CoreColumn<T, M>, CoreCell<T, M>> {
  return (table) => {
    const filters = createFilterDraft(
      () => configuration.criteria,
      (criteria) => configuration.onApply(criteria),
    )
    const filterCount = () =>
      configuration.criteria.columnFilters.length +
      Number(Boolean(configuration.criteria.globalFilter.trim()))
    const presentation = renderColumnFilterControls<
      CoreColumn<T, M>,
      CoreCell<T, M>
    >(
      { BooleanFilter: TableFilter, ColumnFilter: TableColumnFilter },
      {
        get messages() {
          return configuration.messages
        },
        get filter() {
          return configuration.filter
        },
        get extraFilters() {
          return configuration.extraFilters
        },
        filterable: configuration.filterable,
        onApplyFilters: configuration.onApply,
      },
      {
        filters,
        filterCount,
        live: () => false,
        refresh: () => true,
        label: columnLabel,
        filtering: () => true,
        columns: table.getColumns,
        clearFilters: () => filters.clear(),
        workspaceControls: () => configuration.controlsRef?.(),
        search:
          configuration.searchScope === false
            ? undefined
            : nativeSearch(configuration, filters, () => true)(table).controls,
      },
    )(table)
    const columns = columnFilters<T, M>({
      get value() {
        return configuration.criteria.columnFilters
      },
    })(table)
    const query = search<T, M>({
      get value() {
        return configuration.criteria.globalFilter
      },
      get scope() {
        return configuration.searchScope || undefined
      },
    })(table)
    return {
      ...presentation,
      display: {
        get emptyResults() {
          const render = configuration.emptyResults
          return (
            render &&
            (() =>
              render({
                get filtered() {
                  return filterCount() > 0
                },
                clearFilters: () => filters.clear(),
              }))
          )
        },
      },
      rows: {
        stage: 'filter',
        apply(ids) {
          return configuration.manual
            ? ids
            : query.rows!.apply(columns.rows!.apply(ids))
        },
      },
      view: {
        capture() {
          const applied = columns.view?.capture()
          return (
            applied && {
              ...applied,
              globalFilter: configuration.criteria.globalFilter,
            }
          )
        },
        restore(state) {
          const columnIds = new Set(table.getColumns().map(({ id }) => id))
          filters.restore({
            globalFilter: state.globalFilter ?? '',
            columnFilters: (state.columnFilters ?? []).filter(({ id }) =>
              columnIds.has(id),
            ),
          })
        },
      },
    }
  }
}
