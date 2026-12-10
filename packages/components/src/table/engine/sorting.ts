import type { NativeColumnDef } from './types'

export function compareNativeValues<T, TMeta>(
  column: NativeColumnDef<T, TMeta>,
  a: unknown,
  b: unknown,
  direction: number,
) {
  if (column.sortMissing !== false) {
    const missingA = a == null || Number.isNaN(a)
    const missingB = b == null || Number.isNaN(b)
    if (missingA !== missingB)
      return (missingA ? 1 : -1) * (column.sortMissing === 'first' ? -1 : 1)
    if (missingA) return 0
  }
  return column.sortFn!(a, b) * direction
}

export function sortDirection(
  sorting: readonly { id: string; desc: boolean }[],
  id: string,
) {
  const sort = sorting.find((item) => item.id === id)
  return sort ? (sort.desc ? 'desc' : 'asc') : false
}

export function toggleSorting(
  previous: Array<{ id: string; desc: boolean }>,
  id: string,
  desc?: boolean,
  multi = false,
) {
  const current = previous.find((sort) => sort.id === id)
  const rest = multi ? previous.filter((sort) => sort.id !== id) : []
  if (desc === undefined && current?.desc) return rest
  const next = { id, desc: desc ?? current !== undefined }
  return multi && current
    ? previous.map((sort) => (sort.id === id ? next : sort))
    : [...rest, next]
}

export function sortRowIds<T, M>(
  ids: readonly string[],
  value: readonly { id: string; desc: boolean }[],
  getColumn: (id: string) => NativeColumnDef<T, M> | undefined,
  getValues: (
    row: string,
    columns: readonly NativeColumnDef<T, M>[],
  ) => readonly unknown[],
) {
  const sorting = value.flatMap((sort) => {
    const column = getColumn(sort.id)
    if (!column) return []
    if (!column.sortFn) throw new Error(`Missing sort function: ${sort.id}`)
    return [{ column, direction: sort.desc ? -1 : 1 }]
  })
  if (!sorting.length) return ids
  // Read each sort key once per pass. Values never survive in a row cache.
  const columns = sorting.map(({ column }) => column)
  const keyed = ids.map((id, index) => ({
    id,
    index,
    values: getValues(id, columns),
  }))
  keyed.sort((a, b) => {
    for (let i = 0; i < sorting.length; i++) {
      const { column, direction } = sorting[i]!
      const order = compareNativeValues(
        column,
        a.values[i],
        b.values[i],
        direction,
      )
      if (order) return order
    }
    return a.index - b.index
  })
  return keyed.map(({ id }) => id)
}
