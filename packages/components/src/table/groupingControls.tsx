import type { NativeColumn, NativeTable } from './engine'
import { groupingMessages, resolveTableMessageGroup } from './messageDefaults'
import type { ReadOnlyTableProps } from './ReadOnlyTable'
import { TableControlSection } from './TableControlSection'
import { TableGrouping } from './TableGrouping'

export function GroupingSection<T, M>(props: {
  configuration: Pick<ReadOnlyTableProps<T, M>, 'messages' | 'groupable'>
  table: NativeTable<T, M>
  label: (column: NativeColumn<T, M>) => string
}) {
  const messages = resolveTableMessageGroup(
    groupingMessages,
    () => props.configuration.messages,
  )
  const table = props.table
  return (
    <TableControlSection
      title={messages.grouping}
      defaultOpen
      summary={messages.groupingCount(table.state.grouping.length)}
    >
      <TableGrouping
        messages={props.configuration.messages}
        table={table}
        disabled={
          table.options.manualProcessing || table.options.manualGrouping
        }
        label={(id) => props.label(table.getColumn(id)!)}
        groupable={(id) => props.configuration.groupable?.(id) ?? true}
      />
    </TableControlSection>
  )
}
