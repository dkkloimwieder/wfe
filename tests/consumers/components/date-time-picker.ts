// Generated from built declarations by tests/consumers/generate.mjs.
// Resolve only public package exports through the workspace node_modules links.
import type {
  DateTimePicker,
  DateTimePickerProps,
} from '@wfe/components/date-time-picker'
import type { AllTyped, Assert } from '../assertions.js'

export type ExportedTypes = Assert<
  AllTyped<{
    DateTimePicker: typeof DateTimePicker
    DateTimePickerProps: DateTimePickerProps
  }>
>
