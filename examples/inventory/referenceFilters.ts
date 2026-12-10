import type { ReferenceSelectOption } from '@wfe/components/reference-select'
import {
  matchesReferenceFilter,
  type TableReferenceFilterConfig,
} from '@wfe/components/table/column-filters'
import type { NativeColumnDef } from '@wfe/components/table/core'

export function referenceSource(
  records:
    readonly ReferenceSelectOption[] | (() => readonly ReferenceSelectOption[]),
): TableReferenceFilterConfig {
  const read = typeof records === 'function' ? records : () => records
  const index =
    typeof records === 'function'
      ? undefined
      : new Map(records.map((option) => [option.value, option]))
  return {
    kind: 'reference',
    search(query, { offset, signal }) {
      signal.throwIfAborted()
      const term = query.trim().toLowerCase()
      const matches = read().filter(
        ({ label, value }) =>
          label.toLowerCase().includes(term) ||
          value.toLowerCase().includes(term),
      )
      const options = matches.slice(offset, offset + 100)
      return Promise.resolve({
        options,
        hasMore: offset + options.length < matches.length,
      })
    },
    lookupLabels(ids, signal) {
      signal.throwIfAborted()
      const byId =
        index ?? new Map(read().map((option) => [option.value, option]))
      return Promise.resolve(ids.flatMap((id) => byId.get(id) ?? []))
    },
  }
}

export type ReferenceFields<Row> = Readonly<
  Record<
    string,
    | {
        key: keyof Row
        config: TableReferenceFilterConfig
      }
    | undefined
  >
>

export function referenceField<Key extends string>(
  key: Key,
  config: TableReferenceFilterConfig,
) {
  return { key, config }
}

export function referenceColumns<Row>(
  columns: readonly NativeColumnDef<Row>[],
  fields: ReferenceFields<Row>,
) {
  return columns.map((column) => {
    const field = fields[column.id]
    if (!field) return column
    return {
      ...column,
      filterAccessorFn: (row: Row) => row[field.key],
      filterFn: matchesReferenceFilter,
    }
  })
}
