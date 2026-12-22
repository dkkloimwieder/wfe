// Generated from built declarations by tests/consumers/generate.mjs.
// Resolve only public package exports through the workspace node_modules links.
import type {
  cellSelection,
  cellSelectionControls,
  createCellSelection,
  createRangeEdits,
  createTableSelection,
  TableCellEdit,
  TableRangeEditRequest,
  TableRangeEdits,
  TableRangeEditsOptions,
  TableSelection,
  TableSelectionCell,
  TableSelectionOptions,
  TableSelectionRange,
} from '@wfe/components/table/cell-selection'
import type { AllTyped, Assert } from '../../assertions.js'

export type ExportedTypes = Assert<
  AllTyped<{
    cellSelection: typeof cellSelection
    cellSelectionControls: typeof cellSelectionControls
    createCellSelection: typeof createCellSelection
    createRangeEdits: typeof createRangeEdits
    createTableSelection: typeof createTableSelection
    TableCellEdit: TableCellEdit
    TableRangeEditRequest: TableRangeEditRequest
    TableRangeEdits: TableRangeEdits
    TableRangeEditsOptions: TableRangeEditsOptions
    TableSelection: TableSelection
    TableSelectionCell: TableSelectionCell
    TableSelectionOptions: TableSelectionOptions
    TableSelectionRange: TableSelectionRange
  }>
>
