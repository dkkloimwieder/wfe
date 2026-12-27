// Generated from built declarations by tests/consumers/generate.mjs.
// Resolve only public package exports through the workspace node_modules links.
import type {
  TableTreeFeature,
  treeRows,
} from '@wfe/components/table/tree-rows'
import type { AllTyped, Assert } from '../../assertions.js'

export type ExportedTypes = Assert<
  AllTyped<{
    TableTreeFeature: TableTreeFeature<unknown>
    treeRows: typeof treeRows
  }>
>
