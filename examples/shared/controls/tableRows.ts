import { createMemo, createProjection } from 'solid-js'

// Table uses the same get() for whole-list operations and individual cells.
// Group IDs independently of row order so neither a scan nor a change to one
// group connects a single computation to thousands of reactive properties.
function groupOf(id: string) {
  let hash = 0
  for (let i = 0; i < id.length; i++) hash = (hash * 31 + id.charCodeAt(i)) | 0
  return hash & 255
}

export function indexTableRows<Row>(
  read: () => readonly Row[],
  rowId: (row: Row) => string,
) {
  const index = createMemo(
    () => new Map(read().map((row) => [rowId(row), row])),
  )
  const ids = createMemo(() => [...index().keys()])
  type Groups = Record<number, Map<string, Row> | undefined>
  const records = createProjection<Groups>(
    (previous) => {
      const next: Groups = {}
      for (const [id, row] of index()) {
        const key = groupOf(id)
        const group = (next[key] ??= new Map<string, Row>())
        group.set(id, row)
      }
      for (const key in next) {
        const before = previous[key]
        const after = next[key]!
        if (
          before?.size === after.size &&
          [...after].every(([id, row]) => before.get(id) === row)
        )
          next[key] = before
      }
      return next
    },
    {},
    { shallow: true },
  )
  return {
    ids,
    get: (id: string) => records[groupOf(id)]?.get(id),
  }
}
