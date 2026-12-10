// Generated from built declarations by tests/consumers/generate.mjs.
// Resolve only public package exports through the workspace node_modules links.
import type {
  createColumnAlignment,
  formatting,
  TableFormatting,
  TableFormattingProps,
} from '@wfe/components/table/formatting'
import type { AllTyped, Assert } from '../../assertions.js'

export type ExportedTypes = Assert<
  AllTyped<{
    createColumnAlignment: typeof createColumnAlignment
    formatting: typeof formatting
    TableFormatting: typeof TableFormatting
    TableFormattingProps: TableFormattingProps
  }>
>
