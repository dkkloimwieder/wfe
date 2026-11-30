// Generated from built declarations by tests/consumers/generate.mjs.
// Resolve only public package exports through the workspace node_modules links.
import type {
  OneTimeCodeInput,
  OneTimeCodeInputProps,
} from '@wfe/components/one-time-code-input'
import type { AllTyped, Assert } from '../assertions.js'

export type ExportedTypes = Assert<
  AllTyped<{
    OneTimeCodeInput: typeof OneTimeCodeInput
    OneTimeCodeInputProps: OneTimeCodeInputProps
  }>
>
