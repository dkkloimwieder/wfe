// Generated from built declarations by tests/consumers/generate.mjs.
// Resolve only public package exports through the workspace node_modules links.
import type { loadMore, TableLoadMore } from '@wfe/components/table/load-more'
import type { AllTyped, Assert } from '../../assertions.js'

export type ExportedTypes = Assert<
  AllTyped<{
    loadMore: typeof loadMore
    TableLoadMore: TableLoadMore
  }>
>
