// Generated from built declarations by tests/consumers/generate.mjs.
// Resolve only public package exports through the workspace node_modules links.
import type {
  SummaryList,
  SummaryListItem,
  SummaryListProps,
} from '@wfe/components/summary-list'
import type { AllTyped, Assert } from '../assertions.js'

export type ExportedTypes = Assert<
  AllTyped<{
    SummaryList: typeof SummaryList
    SummaryListItem: SummaryListItem
    SummaryListProps: SummaryListProps
  }>
>
