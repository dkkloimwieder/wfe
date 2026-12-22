import { createMemo, createUniqueId } from 'solid-js'
import { SelectField } from '@wfe/components/select'
import type { SelectFieldProps } from '@wfe/components/select'
import { createTable } from '@wfe/components/table'
import type { NativeColumnDef } from '@wfe/components/table'

export { RecordLink } from './RecordLink'
export type { RecordAction } from './RecordLink'

export function FilterSelect(
  props: Pick<
    SelectFieldProps,
    'label' | 'value' | 'choices' | 'onValueChange'
  >,
) {
  const id = createUniqueId()
  return (
    <div class="table-filter">
      <label for={id} class="ui-label">
        {props.label}
      </label>
      <SelectField {...props} id={id} placeholder="Any" />
    </div>
  )
}

export function useTable<T extends { id: string }>(
  rows: () => readonly T[],
  columns: readonly NativeColumnDef<T>[],
  options?: Pick<
    Parameters<typeof createTable<T>>[0],
    'state' | 'globalFilterScope' | 'onGlobalFilterChange' | 'initialState'
  >,
) {
  const records = createMemo(() => {
    const list = rows()
    return {
      ids: list.map(({ id }) => id),
      byId: new Map(list.map((row) => [row.id, row])),
    }
  })
  return createTable({
    ...options,
    source: { ids: () => records().ids, get: (id) => records().byId.get(id) },
    columns,
  })
}
