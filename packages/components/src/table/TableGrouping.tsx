import { groupingMessages, resolveTableMessageGroup } from './messageDefaults'
import type { TableMessages } from './messages'
import { For, Show, createMemo, onSettled } from 'solid-js'
import { Button } from '../components/NativeFields'
import { SelectField } from '../components/Select'
import { nativeEvents } from '../utils/nativeEvents'
import type { JSX } from '@solidjs/web'
import type { NativeTable, NativeColumn } from './engine'
import {
  allowedAggregates,
  columnAggregateChoice,
  inferAggregateChoices,
  isAggregateChoice,
} from './engine/aggregations'
import { sampleColumnValue } from './tableData'
import { TableFilterFrame } from './TableTextFilter'

export function TableGrouping<T, M>(props: {
  messages?: Partial<TableMessages>
  table: Pick<
    NativeTable<T, M>,
    'setGrouping' | 'setGroupSorting' | 'toggleAllGroupsExpanded'
  > &
    Partial<Pick<NativeTable<T, M>, 'setGroupAggregations'>> &
    Parameters<typeof sampleColumnValue>[0] & {
      getColumns: () => readonly Pick<NativeColumn<T, M>, 'id' | 'columnDef'>[]
      state: Pick<NativeTable<T, M>['state'], 'grouping' | 'groupSorting'> &
        Partial<Pick<NativeTable<T, M>['state'], 'groupAggregations'>>
    }
  disabled?: boolean
  label: (id: string) => string
  groupable: (id: string) => boolean
  configureGrouping?: (ids: Array<string>) => void
  summaryChoices?: (
    id: string,
  ) => ReadonlyArray<{ value: string; label: string }> | undefined
  summary?: (id: string) => string | undefined
  summaryHelp?: JSX.Element
  setSummary?: (id: string, value: string) => void
}) {
  const messages = resolveTableMessageGroup(
    groupingMessages,
    () => props.messages,
  )
  const table = props.table
  function configureGrouping(next: Array<string>) {
    if (props.configureGrouping) return props.configureGrouping(next)
    const previous = table.state.grouping
    const sorting = next.flatMap((id, depth) => {
      const order = table.state.groupSorting.find(
        (item) => item.depth === previous.indexOf(id),
      )
      return order ? [{ ...order, depth }] : []
    })
    table.setGrouping(next)
    table.setGroupSorting(sorting)
  }
  let addControl!: HTMLButtonElement
  const label = (id: string) => props.label(id)
  function move(id: string, offset: number) {
    const next = [...table.state.grouping]
    const from = next.indexOf(id)
    const to = from + offset
    if (from < 0 || to < 0 || to >= next.length) return
    ;[next[from], next[to]] = [next[to]!, next[from]!]
    configureGrouping(next)
  }
  function orderValue(depth: number, id: string) {
    const order = table.state.groupSorting.find((item) => item.depth === depth)
    return order
      ? `${order.id === id ? 'value' : order.id}:${order.desc ? 'desc' : 'asc'}`
      : 'record'
  }
  function setOrder(depth: number, id: string, value: string) {
    const [column, direction] = value.split(':')
    table.setGroupSorting((old) => {
      const rest = old.filter((item) => item.depth !== depth)
      return direction === 'asc' || direction === 'desc'
        ? [
            ...rest,
            {
              depth,
              id: column === 'value' ? id : column!,
              desc: direction === 'desc',
            },
          ]
        : rest
    })
  }
  const summaryColumns = createMemo(() =>
    table.getColumns().filter((column) => {
      if (props.setSummary)
        return (
          table.state.grouping.length > 0 &&
          Boolean(props.summaryChoices?.(column.id)?.length)
        )
      const definition = column.columnDef
      return (
        table.setGroupAggregations &&
        definition &&
        (definition.aggregation
          ? allowedAggregates(definition.aggregation).length > 0
          : !definition.aggregationFn &&
            (definition.accessorKey !== undefined || definition.accessorFn))
      )
    }),
  )
  const summaryValue = (id: string) => {
    if (props.setSummary) return props.summary?.(id)
    const column = summaryColumns().find((column) => column.id === id)
    return column?.columnDef
      ? columnAggregateChoice(
          column.columnDef,
          table.state.groupAggregations ?? {},
        )
      : undefined
  }
  const hasSummary = (id: string) => {
    const value = summaryValue(id)
    return Boolean(value && value !== 'none')
  }
  const added = createMemo(() =>
    summaryColumns().filter(({ id }) => hasSummary(id)),
  )
  const available = createMemo(() =>
    summaryColumns()
      .filter(({ id }) => !hasSummary(id))
      .map(({ id }) => ({ value: id, label: label(id) })),
  )
  const choices = (id: string) => {
    if (props.setSummary)
      return (
        props.summaryChoices?.(id)?.filter(({ value }) => value !== 'none') ??
        []
      )
    const definition = summaryColumns().find(
      (column) => column.id === id,
    )?.columnDef
    if (!definition) return []
    const aggregates = definition.aggregation
      ? allowedAggregates(definition.aggregation)
      : inferAggregateChoices(
          sampleColumnValue(table, id),
          columnAggregateChoice(
            definition,
            table.state.groupAggregations ?? {},
          ),
        )
    return aggregates.map((choice) => ({
      value: choice,
      label: messages.groupAggregateLabel(choice),
    }))
  }
  function changeSummary(id: string, value: string) {
    if (props.setSummary) props.setSummary(id, value)
    else if (isAggregateChoice(value))
      table.setGroupAggregations?.((previous) => ({ ...previous, [id]: value }))
  }
  let addSummaryControl: HTMLButtonElement | undefined
  const summariesDisabled = () => Boolean(props.setSummary && props.disabled)
  function addSummary(id: string) {
    const first = choices(id)[0]
    if (first && !hasSummary(id)) changeSummary(id, first.value)
  }
  return (
    <>
      <fieldset class="grouping-controls" disabled={props.disabled}>
        <legend>{messages.groupRecords}</legend>
        <div class="grouping-toolbar">
          <label>
            <span class="ui-label">{messages.addGrouping}</span>
            <SelectField
              label={messages.addGrouping}
              placeholder={messages.chooseColumn}
              value={undefined}
              disabled={props.disabled}
              ref={(node) => {
                addControl = node
              }}
              choices={table
                .getColumns()
                .filter((column) => props.groupable(column.id))
                .map((column) => ({
                  value: column.id,
                  label: label(column.id),
                  disabled: table.state.grouping.includes(column.id),
                }))}
              onValueChange={(id) => {
                if (id && !table.state.grouping.includes(id))
                  configureGrouping([...table.state.grouping, id])
              }}
            />
          </label>
          <Show when={table.state.grouping.length > 0}>
            <Button
              ref={nativeEvents({
                click: () => table.toggleAllGroupsExpanded(true),
              })}
            >
              {messages.expandAllGroups}
            </Button>
            <Button
              ref={nativeEvents({
                click: () => table.toggleAllGroupsExpanded(false),
              })}
            >
              {messages.collapseAllGroups}
            </Button>
            <Button
              ref={nativeEvents({
                click: () => {
                  addControl.focus()
                  configureGrouping([])
                },
              })}
            >
              {messages.clearGrouping}
            </Button>
          </Show>
        </div>
        <Show when={table.state.grouping.length > 0}>
          <ol class="grouping-levels" aria-label={messages.groupingLevels}>
            <For each={table.state.grouping}>
              {(id, index) => {
                let orderControl!: HTMLButtonElement
                return (
                  <li data-group-level={id}>
                    <span class="grouping-level-label">
                      {messages.groupLevel(index() + 1, label(id))}
                    </span>
                    <div class="grouping-level-move">
                      <Button
                        aria-label={messages.moveGroupUp(label(id))}
                        disabled={index() === 0}
                        ref={nativeEvents({
                          click: () => {
                            orderControl.focus()
                            move(id, -1)
                            onSettled(() => orderControl.focus())
                          },
                        })}
                      >
                        ↑
                      </Button>
                      <Button
                        aria-label={messages.moveGroupDown(label(id))}
                        disabled={index() === table.state.grouping.length - 1}
                        ref={nativeEvents({
                          click: () => {
                            orderControl.focus()
                            move(id, 1)
                            onSettled(() => orderControl.focus())
                          },
                        })}
                      >
                        ↓
                      </Button>
                    </div>
                    <label>
                      <span class="ui-label">
                        {messages.orderGroups(label(id))}
                      </span>
                      <SelectField
                        label={messages.orderGroups(label(id))}
                        value={orderValue(index(), id)}
                        placeholder={messages.recordOrder}
                        disabled={props.disabled}
                        ref={(node) => {
                          orderControl = node
                        }}
                        onValueChange={(value) => setOrder(index(), id, value)}
                        choices={[
                          { value: 'record', label: messages.recordOrder },
                          {
                            value: 'value:asc',
                            label: messages.groupAscending,
                          },
                          {
                            value: 'value:desc',
                            label: messages.groupDescending,
                          },
                          ...table
                            .getColumns()
                            .filter(
                              (column) =>
                                column.id !== id &&
                                props.summaryChoices?.(column.id),
                            )
                            .flatMap((column) =>
                              (['asc', 'desc'] as const).map((direction) => ({
                                value: `${column.id}:${direction}`,
                                label: messages.summaryOrder(
                                  label(column.id),
                                  direction,
                                ),
                                disabled: props.summary?.(column.id) === 'none',
                              })),
                            ),
                        ]}
                      />
                    </label>
                    <div class="grouping-level-actions">
                      <Button
                        aria-label={messages.expandLevel(label(id))}
                        ref={nativeEvents({
                          click: () =>
                            table.toggleAllGroupsExpanded(true, index()),
                        })}
                      >
                        {messages.expand}
                      </Button>
                      <Button
                        aria-label={messages.collapseLevel(label(id))}
                        ref={nativeEvents({
                          click: () =>
                            table.toggleAllGroupsExpanded(false, index()),
                        })}
                      >
                        {messages.collapse}
                      </Button>
                      <Button
                        aria-label={messages.removeGrouping(label(id))}
                        ref={nativeEvents({
                          click: () => {
                            addControl.focus()
                            configureGrouping(
                              table.state.grouping.filter(
                                (column) => column !== id,
                              ),
                            )
                          },
                        })}
                      >
                        {messages.remove}
                      </Button>
                    </div>
                  </li>
                )
              }}
            </For>
          </ol>
        </Show>
      </fieldset>
      <Show when={summaryColumns().length}>
        <div
          class="column-filters summary-controls"
          role="group"
          aria-label={messages.columnSummaries}
        >
          <TableFilterFrame
            messages={props.messages}
            label={messages.addSummary}
            value=""
            disabled={summariesDisabled() || !available().length}
            onValueChange={addSummary}
            renderControl={(id, ref) => (
              <SelectField
                id={id}
                ref={(node) => {
                  ref(node)
                  addSummaryControl = node
                }}
                label={messages.addSummary}
                placeholder={messages.chooseColumn}
                value={undefined}
                disabled={summariesDisabled() || !available().length}
                choices={available()}
                onValueChange={addSummary}
              />
            )}
          />
          <For each={added()}>
            {(column) => {
              const fieldLabel = () => messages.columnSummary(label(column.id))
              return (
                <TableFilterFrame
                  messages={props.messages}
                  label={fieldLabel()}
                  clearLabel={messages.removeSummary(label(column.id))}
                  value={summaryValue(column.id) ?? ''}
                  disabled={summariesDisabled()}
                  onValueChange={() => {
                    changeSummary(column.id, 'none')
                    onSettled(() =>
                      addSummaryControl?.focus({ preventScroll: true }),
                    )
                  }}
                  renderControl={(id, ref) => (
                    <SelectField
                      id={id}
                      ref={ref}
                      label={fieldLabel()}
                      value={summaryValue(column.id)}
                      disabled={summariesDisabled()}
                      choices={choices(column.id)}
                      onValueChange={(value) => {
                        if (value) changeSummary(column.id, value)
                      }}
                    />
                  )}
                />
              )
            }}
          </For>
        </div>
        <Show when={props.setSummary}>
          <p class="summary-help">
            {props.summaryHelp ?? <>{messages.summaryHelp}</>}
          </p>
        </Show>
      </Show>
    </>
  )
}
