// Generated from built declarations by tests/consumers/generate.mjs.
// Resolve only public package exports through the workspace node_modules links.
import type {
  formatDisplayValue,
  isValueFormat,
  VALUE_FORMATS,
  ValueFormat,
  ValueFormatOptions,
} from '@wfe/components/value-format'
import type { AllTyped, Assert } from '../assertions.js'

export type ExportedTypes = Assert<
  AllTyped<{
    formatDisplayValue: typeof formatDisplayValue
    isValueFormat: typeof isValueFormat
    VALUE_FORMATS: typeof VALUE_FORMATS
    ValueFormat: ValueFormat
    ValueFormatOptions: ValueFormatOptions
  }>
>
