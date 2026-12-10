import { formattingMessages, resolveTableMessageGroup } from './messageDefaults'
import { Show, createStore } from 'solid-js'
import { SelectField } from '../components/Select'
import type { JSX } from '@solidjs/web'
import type {
  DisplayCell,
  DisplayColumn,
  TableColumnAlignment,
} from './DisplayTable'
import type { ReadOnlyTableProps } from './ReadOnlyTable'
import type { TableFeature } from './tableFeature'
import type { TableMessages } from './messages'
import { TableControlSection } from './TableControlSection'

export { TableFormatting } from './TableFormatting'
export type { TableFormattingProps } from './TableFormatting'

export function createColumnAlignment<T, M>(
  props: Pick<
    ReadOnlyTableProps<T, M>,
    'columnAlignment' | 'onColumnAlignmentChange' | 'controls' | 'messages'
  >,
) {
  const messages = resolveTableMessageGroup(
    formattingMessages,
    () => props.messages,
  )
  const [localAlignment, setLocalAlignment] = createStore<
    Record<string, TableColumnAlignment | undefined>
  >({})
  const alignment = () => props.columnAlignment ?? localAlignment
  const changeAlignment = (id: string, value: string) => {
    if (value !== 'left' && value !== 'center' && value !== 'right') return
    if (props.columnAlignment === undefined)
      setLocalAlignment((draft) => {
        draft[id] = value
      })
    props.onColumnAlignmentChange?.(id, value)
  }
  return {
    alignment,
    changeAlignment,
    editor: (column: { id: string }, label: string) => (
      <Show when={props.controls?.alignment !== false}>
        <SelectField
          label={messages.alignment(label)}
          choices={[
            { value: 'left', label: messages.alignLeft },
            { value: 'center', label: messages.alignCenter },
            { value: 'right', label: messages.alignRight },
          ]}
          value={alignment()[column.id] ?? 'left'}
          onValueChange={(value) => changeAlignment(column.id, value)}
        />
      </Show>
    ),
  }
}

export function formatting<
  C extends DisplayColumn,
  V extends DisplayCell<C>,
>(props: {
  formatting?: JSX.Element
  messages?: Partial<TableMessages>
  formatValue?: (value: unknown, column: C) => JSX.Element
}): TableFeature<C, V> {
  return () => {
    const messages = resolveTableMessageGroup(
      formattingMessages,
      () => props.messages,
    )
    return {
      display: {
        get formatValue() {
          return props.formatValue
        },
      },
      controls: () => (
        <Show when={props.formatting} keyed>
          {(formatting) => (
            <TableControlSection title={messages.formatting} defaultOpen>
              {formatting}
            </TableControlSection>
          )}
        </Show>
      ),
    }
  }
}
