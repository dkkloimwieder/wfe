import { createMemo, createProjection } from 'solid-js'

export function indexTableRows<Row>(
  read: () => readonly Row[],
  rowId: (row: Row) => string,
) {
  const index = createMemo(
    () => new Map(read().map((row) => [rowId(row), row])),
  )
  const ids = createMemo(() => [...index().keys()])
  // Keep the row references, with a separate reactive property for each ID.
  const records = createProjection<Record<string, Row | undefined>>(
    () =>
      Object.fromEntries([...index()].map(([id, row]) => [`row:${id}`, row])),
    {},
    { shallow: true },
  )
  return {
    ids,
    get: (id: string) => records[`row:${id}`],
  }
}
