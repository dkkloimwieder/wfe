// Generated from built declarations by tests/consumers/generate.mjs.
// Resolve only public package exports through the workspace node_modules links.
import type {
  FieldGroup,
  FieldGroupProps,
  FormActions,
  FormActionsProps,
  FormColumns,
  FormFieldColumns,
  FormFieldColumnsProps,
  FormGrid,
  FormGridProps,
  FormSection,
  FormSectionProps,
  FormSpan,
} from '@wfe/components/form-layout'
import type { AllTyped, Assert } from '../assertions.js'

export type ExportedTypes = Assert<
  AllTyped<{
    FieldGroup: typeof FieldGroup
    FieldGroupProps: FieldGroupProps
    FormActions: typeof FormActions
    FormActionsProps: FormActionsProps
    FormColumns: FormColumns
    FormFieldColumns: typeof FormFieldColumns
    FormFieldColumnsProps: FormFieldColumnsProps<unknown>
    FormGrid: typeof FormGrid
    FormGridProps: FormGridProps
    FormSection: typeof FormSection
    FormSectionProps: FormSectionProps
    FormSpan: FormSpan
  }>
>
