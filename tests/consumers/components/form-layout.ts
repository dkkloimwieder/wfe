// Generated from built declarations by tests/consumers/generate.mjs.
// Resolve only public package exports through the workspace node_modules links.
import type {
  FieldGroup,
  FieldGroupProps,
  FormActions,
  FormActionsProps,
  FormColumns,
  FormGrid,
  FormGridProps,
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
    FormGrid: typeof FormGrid
    FormGridProps: FormGridProps
    FormSpan: FormSpan
  }>
>
