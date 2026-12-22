import type { ReferenceSelectOption } from '../components/ReferenceSelect'

export type TableReferenceFilterConfig = {
  kind: 'reference'
  search: (
    query: string,
    request: { offset: number; limit: number; signal: AbortSignal },
  ) => Promise<{
    options: readonly ReferenceSelectOption[]
    hasMore?: boolean
  }>
  lookupLabels: (
    ids: readonly string[],
    signal: AbortSignal,
  ) => Promise<readonly ReferenceSelectOption[]>
}

/** Match a record ID against any of the selected IDs. */
export function matchesReferenceFilter(value: unknown, filter: unknown) {
  return (
    filter === undefined ||
    (Array.isArray(filter) && (filter.length === 0 || filter.includes(value)))
  )
}
