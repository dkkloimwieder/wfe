// Generated from built declarations by tests/consumers/generate.mjs.
// Resolve only public package exports through the workspace node_modules links.
import type {
  rowSelection,
  TableRowSelection,
} from '@wfe/components/table/row-selection'
import type { AllTyped, Assert } from '../../assertions.js'

export type ExportedTypes = Assert<
  AllTyped<{
    rowSelection: typeof rowSelection
    TableRowSelection: TableRowSelection
  }>
>
