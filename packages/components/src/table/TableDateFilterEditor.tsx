import { Loading, lazy, useContext } from 'solid-js'
import type { TableDateFilterProps } from './TableDateFilter'
import { TableFilterPopover, TableFilterPane } from './TableFilterPane'
import {
  columnFiltersMessages,
  resolveTableMessageGroup,
} from './messageDefaults'

const DateRange = lazy(() => import('./TableDateFilter'), {
  export: 'TableDateFilter',
})

export function TableDateFilterEditor(props: TableDateFilterProps) {
  if (useContext(TableFilterPane)) {
    const messages = resolveTableMessageGroup(
      columnFiltersMessages,
      () => props.messages,
    )
    const display = () => {
      const { start, end } = props.value ?? {}
      if (start && end) return [start, end].join(' – ')
      if (start) return messages.dateStart(start)
      if (end) return messages.dateEnd(end)
      return ''
    }
    return (
      <TableFilterPopover
        messages={props.messages}
        label={props.label}
        clearLabel={props.clearLabel}
        value={display()}
        placeholder={messages.anyValue}
        disabled={props.disabled}
        onClear={() => props.onValueChange(undefined)}
      >
        <Loading>
          <DateRange {...props} />
        </Loading>
      </TableFilterPopover>
    )
  }
  return (
    <Loading>
      <DateRange {...props} />
    </Loading>
  )
}
