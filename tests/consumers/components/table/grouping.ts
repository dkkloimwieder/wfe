// Generated from built declarations by tests/consumers/generate.mjs.
// Resolve only public package exports through the workspace node_modules links.
import type {
  grouping,
  groupingControls,
  nativeAggregations,
  nativeGrouping,
  TableGrouping,
} from '@wfe/components/table/grouping'
import type { AllTyped, Assert } from '../../assertions.js'

export type ExportedTypes = Assert<
  AllTyped<{
    grouping: typeof grouping
    groupingControls: typeof groupingControls
    nativeAggregations: typeof nativeAggregations
    nativeGrouping: typeof nativeGrouping
    TableGrouping: typeof TableGrouping
  }>
>
