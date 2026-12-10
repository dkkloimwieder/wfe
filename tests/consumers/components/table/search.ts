// Generated from built declarations by tests/consumers/generate.mjs.
// Resolve only public package exports through the workspace node_modules links.
import type { nativeSearch, search } from '@wfe/components/table/search'
import type { AllTyped, Assert } from '../../assertions.js'

export type ExportedTypes = Assert<
  AllTyped<{
    nativeSearch: typeof nativeSearch
    search: typeof search
  }>
>
