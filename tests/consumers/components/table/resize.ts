// Generated from built declarations by tests/consumers/generate.mjs.
// Resolve only public package exports through the workspace node_modules links.
import type {
  resize,
  savedColumnWidths,
  TableColumnResize,
} from '@wfe/components/table/resize'
import type { AllTyped, Assert } from '../../assertions.js'

export type ExportedTypes = Assert<
  AllTyped<{
    resize: typeof resize
    savedColumnWidths: typeof savedColumnWidths
    TableColumnResize: typeof TableColumnResize
  }>
>
