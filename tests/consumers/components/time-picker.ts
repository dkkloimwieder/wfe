// Generated from built declarations by tests/consumers/generate.mjs.
// Resolve only public package exports through the workspace node_modules links.
import type { TimePicker, TimePickerProps } from '@wfe/components/time-picker'
import type { AllTyped, Assert } from '../assertions.js'

export type ExportedTypes = Assert<
  AllTyped<{
    TimePicker: typeof TimePicker
    TimePickerProps: TimePickerProps
  }>
>
