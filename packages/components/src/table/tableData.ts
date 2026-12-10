import { createMemo, getOwner, mapArray } from 'solid-js'
import type { NativeColumnDef, NativeSource, NativeTable } from './engine/types'

export function createTableData<T, M>(options: {
  source: NativeSource<T>
  columns: readonly NativeColumnDef<T, M>[]
}) {
  const definitions = createMemo(() => {
    const result = new Map<string, NativeColumnDef<T, M>>()
    for (const column of options.columns) {
      if (!column.id || result.has(column.id))
        throw new Error('Native table requires unique nonempty column IDs')
      result.set(column.id, column)
    }
    return result
  })
  const ids = createMemo(() => {
    const result = Array.from(options.source.ids())
    const seen = new Set<string>()
    for (const id of result) {
      if (typeof id !== 'string' || !id || seen.has(id))
        throw new Error('Native table requires unique nonempty row IDs')
      seen.add(id)
    }
    return result
  })
  const sourceIndexes = createMemo(
    () => new Map(ids().map((id, index) => [id, index])),
    { lazy: true },
  )
  function getRecord(id: string) {
    const record = options.source.get(id)
    // Removed cell scopes can compute before their For owner disposes them.
    // Return no value for removal, but reject an inconsistent live source.
    if (record === undefined && ids().includes(id))
      throw new Error(`Missing record: ${id}`)
    return record
  }
  function getValue<V = unknown>(id: string, columnId: string): V | undefined {
    const record = getRecord(id)
    const column = definitions().get(columnId)
    return record === undefined || column === undefined
      ? undefined
      : (readTableValue(record, column) as V)
  }
  function getSourceIndex(id: string) {
    return sourceIndexes().get(id) ?? -1
  }
  function getRow(id: string) {
    return {
      id,
      get original() {
        return getRecord(id)
      },
      get index() {
        return getSourceIndex(id)
      },
      getValue: <V = unknown>(columnId: string) => getValue<V>(id, columnId),
    }
  }
  return {
    definitions,
    ids,
    getSourceIndex,
    getRecord,
    access: readTableValue,
    getValue,
    getRow,
  }
}

export function createTableRowView<
  C extends { id: string },
  R extends {
    id: string
    getValue: <V = unknown>(columnId: string) => V | undefined
  },
  V,
>(
  row: R,
  columns: () => readonly C[],
  createCell: (cell: {
    id: string
    column: C
    row: R
    getValue: <V = unknown>() => V | undefined
  }) => V,
) {
  if (!getOwner())
    throw new Error('Create the row view inside its rendered Solid owner')
  const cells = mapArray(columns, (column) =>
    createCell({
      id: JSON.stringify([row.id, column.id]),
      row,
      column,
      getValue: <Value = unknown>() => row.getValue<Value>(column.id),
    }),
  )
  // Preserve property getters on the row. Object spread would read them.
  return Object.assign(row, { getVisibleCells: cells })
}

export const minimumColumnSize = (definition?: { minSize?: number }) =>
  definition?.minSize ?? 20

export function columnSize(
  definition: { minSize?: number; maxSize?: number; size?: number } | undefined,
  configured?: number,
) {
  const minimum = minimumColumnSize(definition)
  const maximum = Math.max(
    minimum,
    definition?.maxSize ?? Number.MAX_SAFE_INTEGER,
  )
  return Math.min(
    maximum,
    Math.max(
      minimum,
      Number.isFinite(configured) ? configured! : (definition?.size ?? 150),
    ),
  )
}

export function readTableValue<T, M>(record: T, column: NativeColumnDef<T, M>) {
  return column.accessorFn
    ? column.accessorFn(record)
    : column.accessorKey === undefined
      ? undefined
      : record[column.accessorKey]
}

export function sampleColumnValue(
  table: {
    getSourceIds?: () => readonly string[]
    getRowIds?: () => readonly string[]
    getValue?: (rowId: string, columnId: string) => unknown
  },
  columnId: string,
) {
  if (!table.getValue) return undefined
  for (const id of table.getSourceIds?.() ?? table.getRowIds?.() ?? []) {
    const value = table.getValue(id, columnId)
    if (value != null && value !== '') return value
  }
  return undefined
}

export function displayRowIds<T, M>(
  table: Pick<NativeTable<T, M>, 'getDisplayItem'>,
  keys: readonly string[],
) {
  return keys.flatMap((key) => {
    const item = table.getDisplayItem(key)
    return item.kind === 'row' ? [item.id] : []
  })
}
