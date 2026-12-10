// Generated from built declarations by tests/consumers/generate.mjs.
// Resolve only public package exports through the workspace node_modules links.
import type {
  columnVisibility,
  nativeColumnVisibility,
} from '@wfe/components/table/column-visibility'
import type { AllTyped, Assert } from '../../assertions.js'

export type ExportedTypes = Assert<
  AllTyped<{
    columnVisibility: typeof columnVisibility
    nativeColumnVisibility: typeof nativeColumnVisibility
  }>
>
