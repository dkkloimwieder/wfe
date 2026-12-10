import {
  columnVisibilityMessages,
  resolveTableMessageGroup,
} from './messageDefaults'
import { Show } from 'solid-js'
import type { NativeCell, NativeColumn, NativeTable } from './engine'
import type { TableFeature } from './tableFeature'
import type { ReadOnlyTableProps } from './ReadOnlyTable'
import { TableControlSection } from './TableControlSection'
import { columnLabel } from './columnLabel'
import { For, createSignal } from 'solid-js'
import { Checkbox } from '../components/Checkbox'
import type { JSX } from '@solidjs/web'
import type { CoreCell, CoreColumn } from './core'
import type { TableMessages } from './messages'

export function nativeColumnVisibility<T, M>(
  props: Pick<ReadOnlyTableProps<T, M>, 'messages' | 'controls'>,
  table: NativeTable<T, M>,
  label: (column: NativeColumn<T, M>) => string,
  alignment: (column: NativeColumn<T, M>, label: string) => JSX.Element,
): TableFeature<NativeColumn<T, M>, NativeCell<T, M>> {
  return () => {
    const messages = resolveTableMessageGroup(
      columnVisibilityMessages,
      () => props.messages,
    )
    return {
      controls: () => (
        <Show
          when={
            props.controls?.columnVisibility !== false ||
            props.controls?.alignment !== false
          }
        >
          <TableControlSection
            title={messages.displayColumns}
            summary={messages.visibleCount(table.getVisibleColumns().length)}
          >
            <fieldset class="display-fields">
              <legend
                class={
                  props.controls?.columnVisibility === false
                    ? 'sr-only'
                    : undefined
                }
              >
                {props.controls?.columnVisibility === false
                  ? messages.displayColumns
                  : messages.visibleColumns}
              </legend>
              <For each={table.getColumns()}>
                {(column) => (
                  <div class="column-display-option">
                    <Show
                      when={props.controls?.columnVisibility !== false}
                      fallback={<span class="ui-label">{label(column)}</span>}
                    >
                      <Checkbox
                        class="check-option"
                        checked={column.getIsVisible()}
                        disabled={column.columnDef?.enableHiding === false}
                        onChange={(checked) => column.toggleVisibility(checked)}
                      >
                        <Checkbox.Input />
                        <Checkbox.Control>
                          <Checkbox.Indicator />
                        </Checkbox.Control>
                        <Checkbox.Label>{label(column)}</Checkbox.Label>
                      </Checkbox>
                    </Show>
                    {alignment(column, label(column))}
                  </div>
                )}
              </For>
            </fieldset>
          </TableControlSection>
        </Show>
      ),
    }
  }
}

export function columnVisibility<T, M = unknown>(
  configuration: {
    value?: Readonly<Record<string, boolean>>
    defaultValue?: Readonly<Record<string, boolean>>
    onChange?: (value: Readonly<Record<string, boolean>>) => void
    messages?: Partial<TableMessages>
  } = {},
): TableFeature<CoreColumn<T, M>, CoreCell<T, M>> {
  return (table) => {
    const [local, setLocal] = createSignal(
      () => configuration.defaultValue ?? {},
    )
    const value = () => configuration.value ?? local()
    const messages = resolveTableMessageGroup(
      columnVisibilityMessages,
      () => configuration.messages,
    )
    function change(next: Readonly<Record<string, boolean>>) {
      if (configuration.value === undefined) setLocal(next)
      configuration.onChange?.(next)
    }
    return {
      view: {
        capture: () => ({ columnVisibility: { ...value() } }),
        restore: (state) => change(state.columnVisibility ?? {}),
      },
      columns: (columns) =>
        columns.filter((column) => value()[column.id] !== false),
      controls: () => (
        <TableControlSection title={messages.displayColumns}>
          <div role="group" aria-label={messages.visibleColumns}>
            <For each={table.getColumns()}>
              {(column) => (
                <Checkbox
                  checked={value()[column.id] !== false}
                  disabled={column.columnDef?.enableHiding === false}
                  onChange={(checked) =>
                    change({ ...value(), [column.id]: checked })
                  }
                >
                  <Checkbox.Input />
                  <Checkbox.Control>
                    <Checkbox.Indicator />
                  </Checkbox.Control>
                  <Checkbox.Label>{columnLabel(column)}</Checkbox.Label>
                </Checkbox>
              )}
            </For>
          </div>
        </TableControlSection>
      ),
    }
  }
}
