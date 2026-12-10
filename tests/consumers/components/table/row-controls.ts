// Generated from built declarations by tests/consumers/generate.mjs.
// Resolve only public package exports through the workspace node_modules links.
import type {
  rowControls,
  TableLeadingColumn,
  TableRowAction,
  TableRowActionContext,
} from '@wfe/components/table/row-controls'
import type { AllTyped, Assert } from '../../assertions.js'

export type ExportedTypes = Assert<
  AllTyped<{
    rowControls: typeof rowControls
    TableLeadingColumn: TableLeadingColumn<unknown>
    TableRowAction: TableRowAction
    TableRowActionContext: TableRowActionContext
  }>
>
