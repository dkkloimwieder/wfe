// Generated from built declarations by tests/consumers/generate.mjs.
// Resolve only public package exports through the workspace node_modules links.
import type {
  checkboxField,
  createFormView,
  customField,
  CustomFieldProps,
  dateField,
  dateTimeField,
  decimalField,
  FormDescription,
  FormFieldRenderers,
  FormReferenceSource,
  numberField,
  passwordField,
  referenceField,
  repeatField,
  selectField,
  switchField,
  textareaField,
  textField,
  timeField,
} from '@wfe/generator/form'
import type { AllTyped, Assert } from '../assertions.js'

export type ExportedTypes = Assert<
  AllTyped<{
    checkboxField: typeof checkboxField
    createFormView: typeof createFormView
    customField: typeof customField
    CustomFieldProps: CustomFieldProps<{ id: string; value: string }, 'value'>
    dateField: typeof dateField
    dateTimeField: typeof dateTimeField
    decimalField: typeof decimalField
    FormDescription: FormDescription<{ id: string; value: string }>
    FormFieldRenderers: FormFieldRenderers
    FormReferenceSource: FormReferenceSource
    numberField: typeof numberField
    passwordField: typeof passwordField
    referenceField: typeof referenceField
    repeatField: typeof repeatField
    selectField: typeof selectField
    switchField: typeof switchField
    textareaField: typeof textareaField
    textField: typeof textField
    timeField: typeof timeField
  }>
>
