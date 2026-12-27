import { For, Show } from 'solid-js'
import { Button, IconButton } from '../internal/Button'
import { Tooltip } from '../components/Tooltip'
import { Icon } from '../components/Icon'
import type { JSX } from '@solidjs/web'
import type { NativeTable } from './engine'
import type { DisplayCell, DisplayColumn } from './DisplayTable'
import type { TableFilterConfig } from './ReadOnlyTable'
import type { TableFeature } from './tableFeature'
import type { ReadOnlyTableProps } from './ReadOnlyTable'
import { TableControlSection } from './TableControlSection'
import type { TableFilter } from './TableFilter'
import type { TableDateRange } from './TableDateFilter'
import { TableDateFilterEditor } from './TableDateFilterEditor'
import type { TableColumnFilter, TableFilterValue } from './TableColumnFilter'
import { createTableFilterDraft } from './createTableFilterDraft'
import type { TableControlsHandle } from './controls-pane'
import {
  columnFiltersMessages,
  resolveTableMessageGroup,
} from './messageDefaults'
import { TableTextFilter } from './TableTextFilter'
import { focusInvalidTableFilter, TableFilterPane } from './TableFilterPane'

function textFilterValue(value: unknown): string {
  return typeof value === 'string' ||
    typeof value === 'boolean' ||
    typeof value === 'number'
    ? String(value)
    : ''
}

export function createColumnFilterDraft<T, M>(
  table: NativeTable<T, M>,
  props: Pick<
    ReadOnlyTableProps<T, M>,
    'filterMode' | 'refreshEnabled' | 'onApplyFilters' | 'filtersActive'
  >,
  isDetail: boolean,
) {
  const live = () => props.filterMode === 'live'
  const refresh = () => props.refreshEnabled ?? (!isDetail && !live())
  const filters = createTableFilterDraft(table, {
    get live() {
      return live()
    },
    get onApply() {
      return props.onApplyFilters
    },
  })
  const filterCount = () =>
    table.state.columnFilters.length +
    (table.state.globalFilter.trim() ? 1 : 0) +
    (props.filtersActive ? 1 : 0)
  return { live, refresh, filters, filterCount }
}

export function renderColumnFilterControls<
  C extends DisplayColumn & { columnDef?: { filterFn?: unknown } },
  V extends DisplayCell<C>,
>(...args: Parameters<typeof filterControls<C>>): TableFeature<C, V> {
  return filterControls(...args)
}

export function filterControls<
  C extends { id: string; columnDef?: { filterFn?: unknown } },
>(
  editors: {
    BooleanFilter: typeof TableFilter
    ColumnFilter: typeof TableColumnFilter
  },
  props: Pick<
    ReadOnlyTableProps<unknown, unknown>,
    | 'controls'
    | 'savedViews'
    | 'views'
    | 'extraFilters'
    | 'onClearFilters'
    | 'messages'
    | 'datePickerMessages'
    | 'onApplyFilters'
  > & {
    filterable?: (column: C) => boolean
    filter?: (column: C) => TableFilterConfig | undefined
    filterKind?: (column: C) => 'text' | 'boolean' | 'date-range'
  },
  configuration: ReturnType<
    typeof createColumnFilterDraft<unknown, unknown>
  > & {
    label: (column: C) => string
    filtering: () => boolean
    columns: () => readonly C[]
    clearFilters: () => void
    workspaceControls: () => TableControlsHandle | undefined
    search?: () => JSX.Element
    savedViews?: () => JSX.Element
  },
) {
  return () => {
    const { BooleanFilter, ColumnFilter } = editors
    const {
      live,
      refresh,
      filters,
      filterCount,
      label,
      filtering,
      clearFilters,
    } = configuration
    const messages = resolveTableMessageGroup(
      columnFiltersMessages,
      () => props.messages,
    )
    let filterControls: HTMLDivElement | undefined
    function FilterApplyControl() {
      return (
        <Tooltip>
          <Tooltip.Trigger
            as={IconButton}
            aria-label={messages.refresh}
            class="table-refresh"
            onClick={() => {
              const invalid = focusInvalidTableFilter(
                filterControls,
                (target) => configuration.workspaceControls()?.focus(target),
              )
              if (!invalid) filters.apply({ refresh: true })
            }}
          >
            <Icon class="table-controls-icon" name="refresh" />
          </Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Content>{messages.refreshHelp}</Tooltip.Content>
          </Tooltip.Portal>
        </Tooltip>
      )
    }
    return {
      toolbar: () => (
        <Show when={refresh()}>
          <FilterApplyControl />
        </Show>
      ),
      controls: () => (
        <Show
          when={
            props.controls?.filtering !== false ||
            props.controls?.search !== false ||
            (props.savedViews && !props.views) ||
            props.extraFilters != null ||
            props.onClearFilters
          }
        >
          <TableControlSection
            title={messages.filters}
            defaultOpen
            summary={messages.activeFilters(filterCount())}
          >
            {configuration.savedViews?.()}
            {configuration.search?.()}
            <Show when={props.controls?.filtering !== false}>
              <div
                class="column-filters"
                ref={(node) => {
                  filterControls = node
                }}
                role="region"
                aria-label={messages.columnFilters}
              >
                <TableFilterPane value={true}>
                  <For
                    each={configuration
                      .columns()
                      .filter((column) => props.filterable?.(column) !== false)}
                  >
                    {(column) => {
                      const configuration = () => props.filter?.(column)
                      const kind = () =>
                        configuration()?.kind ?? props.filterKind?.(column)
                      const disabled = () =>
                        !filtering() ||
                        (!props.onApplyFilters && !column.columnDef?.filterFn)
                      return (
                        <Show
                          when={configuration()}
                          fallback={
                            <Show
                              when={kind() === 'date-range'}
                              fallback={
                                <Show
                                  when={kind() === 'boolean'}
                                  fallback={
                                    <TableTextFilter
                                      messages={props.messages}
                                      label={label(column)}
                                      placeholder={messages.anyValue}
                                      value={textFilterValue(
                                        filters.getValue(column.id),
                                      )}
                                      disabled={disabled()}
                                      onValueChange={(value) =>
                                        filters.setValue(
                                          column.id,
                                          value || undefined,
                                        )
                                      }
                                    />
                                  }
                                >
                                  <BooleanFilter
                                    messages={props.messages}
                                    kind="boolean"
                                    label={label(column)}
                                    value={textFilterValue(
                                      filters.getValue(column.id),
                                    )}
                                    disabled={disabled()}
                                    onValueChange={(value) =>
                                      filters.setValue(
                                        column.id,
                                        value === ''
                                          ? undefined
                                          : value === 'true',
                                      )
                                    }
                                  />
                                </Show>
                              }
                            >
                              <TableDateFilterEditor
                                datePickerMessages={props.datePickerMessages}
                                messages={props.messages}
                                label={label(column)}
                                startLabel={messages.dateStart(label(column))}
                                endLabel={messages.dateEnd(label(column))}
                                clearStartLabel={messages.clearDateStart(
                                  label(column),
                                )}
                                clearEndLabel={messages.clearDateEnd(
                                  label(column),
                                )}
                                value={
                                  filters.getValue(column.id) as
                                    TableDateRange | undefined
                                }
                                disabled={disabled()}
                                onValueChange={(value) =>
                                  filters.setValue(column.id, value)
                                }
                              />
                            </Show>
                          }
                        >
                          {(config) => (
                            <ColumnFilter
                              datePickerMessages={props.datePickerMessages}
                              messages={props.messages}
                              label={label(column)}
                              clearLabel={messages.clearFilter(label(column))}
                              config={config()}
                              value={
                                filters.getValue(column.id) as
                                  TableFilterValue | undefined
                              }
                              disabled={disabled()}
                              onValueChange={(
                                value: TableFilterValue | undefined,
                              ) => filters.setValue(column.id, value)}
                            />
                          )}
                        </Show>
                      )
                    }}
                  </For>
                </TableFilterPane>
              </div>
            </Show>
            {props.extraFilters}
            <Show when={props.onClearFilters || live()}>
              <div class="toolbar">
                <Button onClick={clearFilters}>{messages.clearFilters}</Button>
              </div>
            </Show>
          </TableControlSection>
        </Show>
      ),
    }
  }
}
