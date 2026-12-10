// Generated from built declarations by tests/consumers/generate.mjs.
// Resolve only public package exports through the workspace node_modules links.
import type {
  ColumnDestination,
  columnMoveDestination,
  columnOrder,
  moveColumn,
  nativeColumnOrdering,
  orderColumns,
  TableColumnMove,
} from '@wfe/components/table/column-order'
import type { AllTyped, Assert } from '../../assertions.js'

export type ExportedTypes = Assert<
  AllTyped<{
    ColumnDestination: ColumnDestination
    columnMoveDestination: typeof columnMoveDestination
    columnOrder: typeof columnOrder
    moveColumn: typeof moveColumn
    nativeColumnOrdering: typeof nativeColumnOrdering
    orderColumns: typeof orderColumns
    TableColumnMove: typeof TableColumnMove
  }>
>
