// Generated from built declarations by tests/consumers/generate.mjs.
// Resolve only public package exports through the workspace node_modules links.
import type {
  DecimalInput,
  DecimalInputProps,
} from '@wfe/components/decimal-input'
import type { AllTyped, Assert } from '../assertions.js'

export type ExportedTypes = Assert<
  AllTyped<{
    DecimalInput: typeof DecimalInput
    DecimalInputProps: DecimalInputProps
  }>
>
