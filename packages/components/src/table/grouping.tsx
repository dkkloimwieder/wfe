import { groupingMessages, resolveTableMessageGroup } from './messageDefaults'
import {
  For,
  Loading,
  Show,
  createStore,
  createMemo,
  createSignal,
  lazy,
  onCleanup,
  untrack,
} from 'solid-js'
import { DisclosureIndicator } from '../components/DisclosureIndicator'
import { DisplayGroupCells } from './DisplayTable'
import { columnAlignment } from './displayColumns'
import { Button } from '../internal/Button'
import { nativeEvents } from '../utils/nativeEvents'
import type { TableMessages } from './messages'
import type { TableColumnAlignments } from './DisplayTable'
import type { TableFeature } from './tableFeature'
import type { CoreCell, CoreColumn } from './core'
import { createNativeGrouping, createTableGroupView } from './engine/grouping'
import {
  captureGroupAggregations,
  columnAggregateChoice,
  isAggregateChoice,
  nativeAggregations,
  normalizeGroupAggregations,
} from './engine/aggregations'
import { TableControlSection } from './TableControlSection'
import { resolveUpdater } from './engine/state'
import type { NativeGroupValue } from './engine/types'
import { columnLabel } from './columnLabel'
import { readTableValue } from './tableData'
import type {
  NativeCell,
  NativeColumn,
  NativeTable,
  NativeTableState,
  NativeGroup,
  NativeColumnDef,
  NativeGroupAggregations,
  NativeAggregateChoice,
  NativeAggregationFn,
  NativeTableOptions,
  Updater,
} from './engine'
import type { JSX } from '@solidjs/web'

import type { TableGrouping as GroupingControl } from './TableGrouping'
import type { GroupingSection } from './groupingControls'
import type { ReadOnlyTableProps } from './ReadOnlyTable'
const GroupingEditor = lazy(() => import('./TableGrouping'), {
  export: 'TableGrouping',
}) as typeof GroupingControl

const DeferredGroupingSection = /* @__PURE__ */ lazy(
  () => import('./groupingControls'),
  {
    export: 'GroupingSection',
  },
) as typeof GroupingSection

export const TableGrouping: typeof GroupingControl = (props) => (
  <Loading>
    <GroupingEditor {...props} />
  </Loading>
)

export function groupingControls<T, M>(
  props: Pick<ReadOnlyTableProps<T, M>, 'messages' | 'controls' | 'groupable'>,
  table: NativeTable<T, M>,
  label: (column: NativeColumn<T, M>) => string,
): TableFeature<NativeColumn<T, M>, NativeCell<T, M>> {
  return () => ({
    controls: () => (
      <Show when={!table.treeRows && props.controls?.grouping !== false}>
        <Loading>
          <DeferredGroupingSection
            configuration={props}
            table={table}
            label={label}
          />
        </Loading>
      </Show>
    ),
  })
}

export { nativeAggregations }

type BuiltInAggregate = keyof typeof nativeAggregations
const builtInAggregates = new Map<NativeAggregationFn, BuiltInAggregate>(
  (Object.keys(nativeAggregations) as BuiltInAggregate[]).map((name) => [
    nativeAggregations[name],
    name,
  ]),
)

function resolveGroupColumns<C extends { id: string }>(
  grouping: readonly string[],
  getColumn: (id: string) => C | undefined,
) {
  return [...new Set(grouping)].flatMap((id) => {
    const column = getColumn(id)
    return column ? [column] : []
  })
}

export function nativeGrouping<T, M>(
  configuration: Omit<
    Parameters<typeof TableGroup<NativeColumn<T, M>>>[0],
    'groupKey'
  > & {
    table: NativeTable<T, M>
    enabled?: boolean
    keys?: readonly string[]
    renderRow: (id: string) => JSX.Element
    summaryHeader?: (column: NativeColumn<T, M>) => JSX.Element
  },
): TableFeature<NativeColumn<T, M>, NativeCell<T, M>> {
  return () => {
    const render = () => (
      <For each={configuration.keys ?? configuration.table.getDisplayKeys()}>
        {(key) => {
          const item = configuration.table.getDisplayItem(key)
          return item.kind === 'row' ? (
            configuration.renderRow(item.id)
          ) : (
            <TableGroup {...configuration} groupKey={item.key} />
          )
        }}
      </For>
    )
    return {
      groupColumns: () =>
        configuration.enabled === false ||
        configuration.table.treeRows ||
        configuration.table.options.manualProcessing ||
        configuration.table.options.manualGrouping
          ? []
          : resolveGroupColumns(
              configuration.table.state.grouping,
              configuration.table.getColumn,
            ),
      display: {
        get renderBody() {
          return configuration.enabled === false ? undefined : render
        },
        get summaryHeader() {
          return configuration.enabled === false
            ? undefined
            : configuration.summaryHeader
        },
      },
    }
  }
}

type GroupColumn = {
  id: string
  columnDef?: Pick<
    NativeColumnDef<unknown>,
    'id' | 'aggregation' | 'aggregationFn' | 'aggregationLabel'
  >
}

function TableGroup<C extends GroupColumn>(props: {
  messages?: Partial<TableMessages>
  table: {
    state: { groupAggregations: Readonly<NativeGroupAggregations> }
    getColumn: (id: string) => C | undefined
    createGroupView: (key: string) => NativeGroup & {
      getVisibleCells: () => readonly { column: C; getValue: () => unknown }[]
    }
  }
  columnAlignment?: TableColumnAlignments
  groupKey: string
  label?: (id: string) => string
  formatValue?: (value: unknown, column: C) => JSX.Element
  formatSummary?: (value: unknown, column: C) => JSX.Element
  canToggle?: () => boolean
  leading?: () => JSX.Element
  trailing?: () => JSX.Element
  onMount?: () => void
  onCleanup?: () => void
  onCell?: () => void
}) {
  const messages = resolveTableMessageGroup(
    groupingMessages,
    () => props.messages,
  )
  const group = props.table.createGroupView(props.groupKey)
  props.onMount?.()
  onCleanup(() => props.onCleanup?.())
  const entry = () => group.path?.at(-1)
  const valueText = (value: NativeGroupValue | undefined) =>
    value == null || value === '' ? messages.emptyGroup : String(value)
  const label = () =>
    group.path
      ?.map(
        ({ columnId, value }) =>
          `${props.label?.(columnId) ?? columnId}: ${valueText(value)}`,
      )
      .join(' / ') ?? ''
  const valueLabel = () => {
    const current = entry()
    const value = current?.value
    const column = current && props.table.getColumn(current.columnId)
    return (
      (column && value != null && value !== ''
        ? props.formatValue?.(value, column)
        : undefined) ?? valueText(value)
    )
  }
  function formatAggregate(
    value: unknown,
    column: C,
    choice: NativeAggregateChoice | undefined,
  ) {
    const format = (part: unknown) =>
      props.formatSummary?.(part, column) ??
      (choice ? props.formatValue?.(part, column) : undefined) ??
      // oxlint-disable-next-line typescript/no-base-to-string -- Keep the public fallback for custom aggregation results.
      String(part ?? '—')
    if (choice === 'range' && Array.isArray(value) && value.length === 2)
      return (
        <>
          {format(value[0])}
          {' – '}
          {format(value[1])}
        </>
      )
    return format(value)
  }
  return (
    <tbody>
      <tr data-group={props.groupKey} class="group-row">
        <DisplayGroupCells
          activeColumn={entry()?.columnId}
          activeLabel={`${valueText(entry()?.value)}, ${messages.groupRecordsCount(group.count)}`}
        >
          <div class="group-heading" data-ui-text="value">
            <Button
              kind="embedded"
              class="sub-table-toggle ui-disclosure-trigger"
              data-ui-text="value"
              data-group-toggle={props.groupKey}
              aria-expanded={group.getIsExpanded() ? 'true' : 'false'}
              aria-label={messages.groupToggle(label(), group.getIsExpanded())}
              ref={nativeEvents({
                click: () => {
                  if (props.canToggle?.() !== false) group.toggleExpanded()
                },
              })}
            >
              <span class="ui-icon-text-slot">
                <DisclosureIndicator />
              </span>
              <span class="group-value" title={valueText(entry()?.value)}>
                {valueLabel()}
              </span>
            </Button>
            <span class="group-count" aria-hidden="true">
              {group.count}
            </span>
          </div>
        </DisplayGroupCells>
        {props.leading?.()}
        <For each={group.getVisibleCells()}>
          {(cell) => {
            props.onCell?.()
            const choice = () => {
              const column = cell.column.columnDef
              return (
                column &&
                columnAggregateChoice(
                  column,
                  props.table.state.groupAggregations,
                )
              )
            }
            const hasSummary = () => {
              const selected = choice()
              return selected
                ? selected !== 'none'
                : Boolean(cell.column.columnDef?.aggregationFn)
            }
            const aggregateLabel = () => {
              const selected = choice()
              if (selected)
                return selected === 'none'
                  ? undefined
                  : messages.groupAggregateLabel(selected)
              const column = cell.column.columnDef
              const compute = column?.aggregationFn
              if (!compute) return undefined
              const label = column.aggregationLabel
              if (label !== undefined) return label
              const name = builtInAggregates.get(compute)
              if (!name) return undefined
              return isAggregateChoice(name)
                ? messages.groupAggregateLabel(name)
                : messages.groupFixedAggregateLabel(name)
            }
            const value = () => (hasSummary() ? cell.getValue() : undefined)
            return (
              <td
                data-column={cell.column.id}
                data-column-alignment={columnAlignment(
                  cell.column,
                  props.columnAlignment,
                  value(),
                )}
              >
                <Show when={hasSummary()}>
                  <span class="group-summary-content">
                    <Show when={aggregateLabel()}>
                      {(label) => (
                        <span class="group-summary-label">{label()} </span>
                      )}
                    </Show>
                    <span
                      class="group-summary"
                      data-group-summary={cell.column.id}
                    >
                      {formatAggregate(value(), cell.column, choice())}
                    </span>
                  </span>
                </Show>
              </td>
            )
          }}
        </For>
        {props.trailing?.()}
      </tr>
    </tbody>
  )
}

export function grouping<T, M = unknown>(
  configuration: {
    messages?: Partial<TableMessages>
    value?: string[]
    defaultValue?: string[]
    onChange?: (ids: string[]) => void
    manual?: boolean
    groupAggregations?: Readonly<NativeGroupAggregations>
    onGroupAggregationsChange?: (choices: NativeGroupAggregations) => void
    manualAggregating?: boolean
    getGroupAggregateValue?: NativeTableOptions<T, M>['getGroupAggregateValue']
  } = {},
): TableFeature<CoreColumn<T, M>, CoreCell<T, M>> {
  return (table) => {
    if (table.treeRows) return {}
    const [grouping, setGrouping] = createSignal(
      () => configuration.defaultValue?.slice() ?? [],
    )
    const [groupSorting, setGroupSorting] = createSignal<
      NativeTableState['groupSorting']
    >([])
    const [groupExpanded, setExpanded] = createStore<Record<string, boolean>>(
      {},
    )
    const [groupAggregations, setAggregations] =
      createSignal<NativeGroupAggregations>({})
    const messages = resolveTableMessageGroup(
      groupingMessages,
      () => configuration.messages,
    )
    const state = {
      get grouping() {
        return configuration.value ?? grouping()
      },
      get groupSorting() {
        return groupSorting()
      },
      get groupAggregations() {
        return configuration.groupAggregations ?? groupAggregations()
      },
      groupExpanded,
    }
    function setGroupExpanded(
      updater: Updater<NativeTableState['groupExpanded']>,
    ) {
      setExpanded((draft) => {
        const next = resolveUpdater(updater, draft)
        for (const key of Object.keys(draft))
          if (!Object.hasOwn(next, key)) delete draft[key]
        Object.assign(draft, next)
      })
    }
    const sorted = () => table.getRowIdsBefore('group')
    const indexes = createMemo(
      () => new Map(sorted().map((id, index) => [id, index])),
      { lazy: true },
    )
    const definitions = createMemo(
      () => {
        const columns = new Map<string, NativeColumnDef<T, M>>()
        for (const column of table.getColumns()) {
          if (column.columnDef) columns.set(column.id, column.columnDef)
        }
        return columns
      },
      { lazy: true },
    )
    const groups = createNativeGrouping(
      {
        get manualGrouping() {
          return configuration.manual
        },
        get manualAggregating() {
          return configuration.manualAggregating
        },
        get getGroupAggregateValue() {
          return configuration.getGroupAggregateValue
        },
      },
      state,
      { setGroupExpanded },
      table.getSourceIds,
      () => table.getRowIdsBefore('sort'),
      sorted,
      indexes,
      definitions,
      (id) => table.getRecord(id) as T | undefined,
      readTableValue,
    )
    const changeGrouping = (updater: Updater<string[]>) => {
      const next = resolveUpdater(
        updater,
        untrack(() => state.grouping),
      )
      if (configuration.value === undefined) setGrouping(next)
      configuration.onChange?.(next)
    }
    const groupTable = {
      getColumns: table.getColumns,
      getSourceIds: table.getSourceIds,
      getValue: table.getValue,
      getColumn: (id: string) =>
        table.getColumns().find((column) => column.id === id),
      setGrouping: changeGrouping,
      setGroupSorting,
      setGroupAggregations(updater: Updater<NativeGroupAggregations>) {
        const next = normalizeGroupAggregations(
          resolveUpdater(
            updater,
            untrack(() => state.groupAggregations),
          ),
          untrack(table.getColumns),
        )
        if (configuration.groupAggregations === undefined) setAggregations(next)
        configuration.onGroupAggregationsChange?.(next)
      },
      state,
      toggleAllGroupsExpanded: groups.toggleAllGroupsExpanded,
      createGroupView: (key: string) =>
        createTableGroupView(
          groups.getGroup(key),
          table.getVisibleColumns,
          () => state.groupAggregations,
        ),
    }
    return {
      groupColumns: () =>
        configuration.manual
          ? []
          : resolveGroupColumns(state.grouping, groupTable.getColumn),
      rows: {
        stage: 'group',
        apply(ids) {
          const roots = groups.getRootGroupKeys()
          if (!roots.length) return ids
          const positions = indexes()
          const result: string[] = []
          function append(key: string) {
            const group = groups.getGroup(key)
            const children = group.getChildGroupKeys()
            if (children.length) {
              children.forEach(append)
              return
            }
            const members = Array.from(group.getLeafRowIds())
            members.sort((a, b) => positions.get(a)! - positions.get(b)!)
            for (const id of members) result.push(id)
          }
          roots.forEach(append)
          return result
        },
      },
      body: (slots) => {
        const keys = createMemo(() => {
          const page = new Set(table.getRowIds())
          return groups.getDisplayKeys().filter((key) => {
            const item = groups.getDisplayItem(key)
            if (item.kind === 'row') return page.has(item.id)
            for (const id of groups.getGroup(key).getLeafRowIds())
              if (page.has(id)) return true
            return false
          })
        })
        return (
          <For each={keys()}>
            {(key) => {
              const item = groups.getDisplayItem(key)
              return item.kind === 'row' ? (
                slots.row(item.id)
              ) : (
                <TableGroup
                  table={groupTable}
                  messages={configuration.messages}
                  columnAlignment={slots.alignment()}
                  groupKey={item.key}
                  label={(id) =>
                    columnLabel(groupTable.getColumn(id) ?? { id })
                  }
                  formatValue={slots.formatValue()}
                  leading={slots.leading}
                  trailing={slots.trailing}
                />
              )
            }}
          </For>
        )
      },
      controls: () => (
        <TableControlSection
          title={messages.grouping}
          defaultOpen
          summary={messages.groupingCount(state.grouping.length)}
        >
          <TableGrouping
            table={groupTable}
            messages={configuration.messages}
            disabled={configuration.manual}
            label={(id) => columnLabel(groupTable.getColumn(id) ?? { id })}
            groupable={() => true}
          />
        </TableControlSection>
      ),
      view: {
        capture: () => ({
          grouping: state.grouping.slice(),
          groupAggregations: captureGroupAggregations(
            state.groupAggregations,
            table.getColumns(),
          ),
          groupSorting: groupSorting().map((sort) => ({ ...sort })),
          groupExpanded: { ...groupExpanded },
        }),
        restore(snapshot) {
          changeGrouping([...(snapshot.grouping ?? [])])
          groupTable.setGroupAggregations({ ...snapshot.groupAggregations })
          setGroupSorting([...(snapshot.groupSorting ?? [])])
          setGroupExpanded({ ...snapshot.groupExpanded })
        },
      },
    }
  }
}
