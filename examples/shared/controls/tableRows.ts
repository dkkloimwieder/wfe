import { createMemo } from 'solid-js'

export function indexTableRows<Row>(
  read: () => readonly Row[],
  rowId: (row: Row) => string,
) {
  const index = createMemo(() => {
    const records = new Map(read().map((row) => [rowId(row), row]))
    return { records, ids: [...records.keys()] }
  })
  return {
    ids: () => index().ids,
    get: (id: string) => index().records.get(id),
  }
}
