import { createMemo, getOwner, mapArray, untrack } from 'solid-js'
import { createTableData, createTableRowView, columnSize } from './tableData'
import {
  registerTableFeatures,
  type TableFeature,
  type TableFeatureSlots,
  type TableRowStage,
} from './tableFeature'
import type { NativeColumnDef, NativeSource } from './engine/types'

export type {
  NativeAggregate,
  NativeAggregateChoice,
  NativeColumnAggregation,
  NativeColumnDef,
  NativeGroupAggregations,
  NativeTableState,
} from './engine/types'
export { DisplayTable, DisplayRow } from './DisplayTable'
export type {
  DisplayTableProps,
  DisplayColumn,
  DisplayCell,
  DisplayController,
  TableCellWrap,
  TableColumnAlignment,
  TableColumnAlignments,
  TableColumnWidths,
  TableEdge,
} from './DisplayTable'
export type {
  TableFeature,
  TableFeatureContext,
  TableFeatureSlots,
  TableLayoutSlots,
  TableRowSlots,
} from './tableFeature'

export interface CoreColumn<T, M = unknown> {
  readonly id: string
  readonly columnDef: NativeColumnDef<T, M> | undefined
  getSize: () => number
  getWidth: () => number | undefined
}

export interface CoreRow<T> {
  readonly id: string
  readonly original: T | undefined
  readonly index: number
  getValue: <V = unknown>(columnId: string) => V | undefined
}

export interface CoreCell<T, M = unknown> {
  readonly id: string
  readonly row: CoreRow<T>
  readonly column: CoreColumn<T, M>
  getValue: <V = unknown>() => V | undefined
}

export interface TableCoreOptions<T, M = unknown> {
  source: NativeSource<T>
  columns: readonly NativeColumnDef<T, M>[]
  features?: readonly TableFeature<CoreColumn<T, M>, CoreCell<T, M>>[]
}

export function createTableCore<T, M = unknown>(
  options: TableCoreOptions<T, M>,
) {
  if (!getOwner()) throw new Error('Create the table inside a Solid owner')
  const data = createTableData(options)
  const columns = mapArray(
    () => Array.from(data.definitions().keys()),
    (id): CoreColumn<T, M> => ({
      id,
      get columnDef() {
        return data.definitions().get(id)
      },
      getSize: () => columnSize(data.definitions().get(id)),
      getWidth: () => data.definitions().get(id)?.size,
    }),
  )
  let features: TableFeatureSlots<CoreColumn<T, M>, CoreCell<T, M>>[] = []
  const visible = createMemo(
    () =>
      features.reduce<readonly CoreColumn<T, M>[]>(
        (input, feature) => feature.columns?.(input) ?? input,
        columns(),
      ),
    { lazy: true },
  )
  function rowStage(input: () => readonly string[], stage: TableRowStage) {
    return createMemo(
      () =>
        features.reduce(
          (ids, feature) =>
            feature.rows?.stage === stage ? feature.rows.apply(ids) : ids,
          input(),
        ),
      { lazy: true },
    )
  }
  const filtered = rowStage(data.ids, 'filter')
  const sorted = rowStage(filtered, 'sort')
  const grouped = rowStage(sorted, 'group')
  const rows = rowStage(grouped, 'page')
  const inputs = {
    filter: data.ids,
    sort: filtered,
    group: sorted,
    page: grouped,
  }
  const table = {
    get features() {
      return features
    },
    emptyResults: 'No records yet.',
    getSourceIds: data.ids,
    getRowIds: rows,
    getRowIdsBefore: (stage: TableRowStage) => inputs[stage](),
    getColumns: columns,
    getVisibleColumns: visible,
    getValue: data.getValue,
    getRow: data.getRow,
    getRecord: data.getRecord,
    getSourceIndex: data.getSourceIndex,
    createRowView: (id: string) =>
      createTableRowView(data.getRow(id), visible, (cell) => cell),
  }
  features = registerTableFeatures(
    table,
    untrack(() => options.features ?? []),
  )
  for (const feature of features) feature.setup?.()
  return table
}
