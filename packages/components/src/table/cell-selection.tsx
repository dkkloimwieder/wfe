import {
  cellSelectionMessages,
  resolveTableMessageGroup,
} from './messageDefaults'
import { TableControlSection } from './TableControlSection'
import { Button } from '../components/NativeFields'
import { Show, createEffect, createSignal, untrack } from 'solid-js'
import type { SourceAccessor, Setter } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { DisplayColumn, DisplayCell } from './DisplayTable'
import type { TableFeature, TableFeatureContext } from './tableFeature'
import { tableSelectionEvents } from './tableSelectionEvents'
import {
  createTableViewSelection,
  type TableSelection,
} from './createTableSelection'
import type { TableMessages } from './messages'
import { createInlineEdit, type InlineEdit } from '../createInlineEdit'
import type { TableSelectionCell } from './createTableSelection'
import type { TableRangeEdits } from './createRangeEdits'

export { createTableSelection } from './createTableSelection'
export { createRangeEdits } from './createRangeEdits'
export type {
  TableCellEdit,
  TableRangeEditRequest,
  TableRangeEdits,
  TableRangeEditsOptions,
} from './createRangeEdits'
export type {
  TableSelection,
  TableSelectionOptions,
  TableSelectionCell,
  TableSelectionRange,
} from './createTableSelection'

/** Add drag, keyboard and copy selection to a table core. Set `controls` to add the pane section and footer count. */
export function cellSelection<
  C extends DisplayColumn,
  V extends DisplayCell<C>,
>(
  configuration: {
    messages?: Partial<TableMessages>
    selection?: TableSelection | boolean
    rangeEdits?: TableRangeEdits
    rows?: () => readonly string[]
    controls?: boolean
  } = {},
): TableFeature<C, V> {
  return (table) => {
    const feature = createCellSelection(table, configuration)
    if (!configuration.controls) return feature
    const controls = cellSelectionControls<C, V>({
      selection: feature.selection,
      focus: () => feature.element()?.focus({ preventScroll: true }),
      get messages() {
        return configuration.messages
      },
    })(table)
    return { ...feature, ...controls }
  }
}

type CellSelection = {
  selection: SourceAccessor<TableSelection | undefined>
  inlineEdit: InlineEdit<TableSelectionCell> | undefined
  element: SourceAccessor<HTMLTableElement | undefined>
  elementRef: Setter<HTMLTableElement | undefined>
  display: {
    readonly tabIndex: number
    readonly description: string | undefined
  }
  beforeTable: () => JSX.Element
}

export function createCellSelection<C extends DisplayColumn>(
  table: TableFeatureContext<C>,
  configuration: {
    messages?: Partial<TableMessages>
    selection?: TableSelection | boolean
    rangeEdits?: TableRangeEdits
    rows?: () => readonly string[]
  },
): CellSelection {
  const messages = resolveTableMessageGroup(
    cellSelectionMessages,
    () => configuration.messages,
  )
  const selection = createTableViewSelection(
    table,
    configuration.rows ?? table.getRowIds,
    () => configuration.rangeEdits?.selection ?? configuration.selection,
  )
  const [element, setElement] = createSignal<HTMLTableElement>()
  const inlineEdit = untrack(() => configuration.rangeEdits)
    ? createInlineEdit<TableSelectionCell>({
        startOnSpace: true,
        getText: (cell) => configuration.rangeEdits!.selection.getText(cell),
        canEdit: (cell) => configuration.rangeEdits?.canEdit(cell) === true,
        onSave: (cell, text) => configuration.rangeEdits?.edit(cell, text),
        restoreFocus: () => element()?.focus({ preventScroll: true }),
      })
    : undefined
  let binding: ReturnType<typeof tableSelectionEvents> | undefined
  createEffect(
    () => {
      const node = element()
      return node
        ? { node, selection: selection(), rangeEdits: configuration.rangeEdits }
        : undefined
    },
    (state) => {
      if (!state?.selection) return
      const { node, selection } = state
      binding = untrack(() =>
        tableSelectionEvents(node, selection, state.rangeEdits, inlineEdit),
      )
      return () => {
        binding?.dispose()
        binding = undefined
      }
    },
  )
  createEffect(
    () => element() && selection()?.bounds,
    () => untrack(() => binding?.paint()),
  )
  return {
    selection,
    inlineEdit,
    element,
    elementRef: setElement,
    display: {
      get tabIndex() {
        return selection() ? 0 : -1
      },
      get description() {
        if (!selection()) return
        return configuration.rangeEdits
          ? `${messages.selectionKeyboardHelp} ${messages.rangeEditHelp}`
          : messages.selectionKeyboardHelp
      },
    },
    beforeTable: () => (
      <Show when={selection()} keyed>
        {(controller) => (
          <output class="sr-only" aria-live="polite" data-ui-text="system">
            {messages.selectionCount(
              controller.rowCount,
              controller.columnCount,
            )}
          </output>
        )}
      </Show>
    ),
  }
}

export function cellSelectionControls<
  C extends DisplayColumn,
  V extends DisplayCell<C>,
>(configuration: {
  selection: () => TableSelection | undefined
  focus: () => void
  messages?: Partial<TableMessages>
}): TableFeature<C, V> {
  return () => {
    const { selection } = configuration
    const messages = resolveTableMessageGroup(
      cellSelectionMessages,
      () => configuration.messages,
    )
    const selectAndFocus = (operation: () => void) => {
      operation()
      configuration.focus()
    }
    return {
      controls: () => (
        <Show when={selection()} keyed>
          {(selection) => (
            <TableControlSection title={messages.selection}>
              <p>{messages.selectionHelp}</p>
              <div class="table-selection-actions">
                <Button onClick={() => selectAndFocus(selection.selectRow)}>
                  {messages.selectRows}
                </Button>
                <Button onClick={() => selectAndFocus(selection.selectColumn)}>
                  {messages.selectColumns}
                </Button>
                <Button onClick={() => selectAndFocus(selection.selectAll)}>
                  {messages.selectAll}
                </Button>
                <Button onClick={() => selectAndFocus(selection.clear)}>
                  {messages.clearSelection}
                </Button>
              </div>
            </TableControlSection>
          )}
        </Show>
      ),
      footer: () => (
        <Show when={selection()?.range}>
          {' '}
          ·{' '}
          {messages.selectionSummary(
            selection()!.rowCount,
            selection()!.columnCount,
          )}
        </Show>
      ),
    }
  }
}
