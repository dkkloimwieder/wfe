// Generated from built declarations by tests/consumers/generate.mjs.
// Resolve only public package exports through the workspace node_modules links.
import type {
  cellSelection,
  cellSelectionControls,
  createCellSelection,
  createTableSelection,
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
    createTableSelection: typeof createTableSelection
    TableSelection: TableSelection
    TableSelectionCell: TableSelectionCell
    TableSelectionOptions: TableSelectionOptions
    TableSelectionRange: TableSelectionRange
  }>
>
