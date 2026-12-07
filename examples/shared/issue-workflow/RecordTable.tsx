import { createMemo, createUniqueId } from 'solid-js'
import { ButtonLink, SelectField } from '@wfe/components'
import type { SelectFieldProps } from '@wfe/components'
import { createTable } from '@wfe/components/table'
import type { NativeColumnDef } from '@wfe/components/table'

export type RecordAction = (id: string, origin?: HTMLElement) => void

export function RecordLink(props: {
  path: string
  href?: string
  id: string
  label: string
  text: string
  onOpen: RecordAction
}) {
  return (
    <ButtonLink
      href={props.href ?? `/${props.path}/${props.id}`}
      variant="ghost"
      aria-label={`Open ${props.label}`}
      onClick={(event) => {
        if (
          event.button ||
          event.metaKey ||
          event.ctrlKey ||
          event.shiftKey ||
          event.altKey
        )
          return
        event.preventDefault()
        props.onOpen(props.id, event.currentTarget)
      }}
    >
      {props.text}
    </ButtonLink>
  )
}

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
      <SelectField {...props} id={id} />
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
