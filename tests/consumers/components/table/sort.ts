// Generated from built declarations by tests/consumers/generate.mjs.
// Resolve only public package exports through the workspace node_modules links.
import type {
  nativeSorting,
  sorting,
  TableSort,
} from '@wfe/components/table/sort'
import type { AllTyped, Assert } from '../../assertions.js'

export type ExportedTypes = Assert<
  AllTyped<{
    nativeSorting: typeof nativeSorting
    sorting: typeof sorting
    TableSort: typeof TableSort
  }>
>
