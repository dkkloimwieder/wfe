// Generated from built declarations by tests/consumers/generate.mjs.
// Resolve only public package exports through the workspace node_modules links.
import type {
  ReferenceSelect,
  ReferenceSelectMessages,
  ReferenceSelectOption,
  ReferenceSelectProps,
} from '@wfe/components/reference-select'
import type { AllTyped, Assert } from '../assertions.js'

export type ExportedTypes = Assert<
  AllTyped<{
    ReferenceSelect: typeof ReferenceSelect
    ReferenceSelectMessages: ReferenceSelectMessages
    ReferenceSelectOption: ReferenceSelectOption
    ReferenceSelectProps: ReferenceSelectProps
  }>
>
