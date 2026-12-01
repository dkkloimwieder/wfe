import { createFormControl as _createFormControl } from '@solid-primitives/a11y'
import { isServer } from '@solidjs/web'

export type { CreateFormControlProps } from '@solid-primitives/a11y'

export const FORM_CONTROL_PROP_NAMES = [
  'id',
  'name',
  'validationState',
  'required',
  'disabled',
  'readOnly',
] as const

export function createFormControl(
  props: Parameters<typeof _createFormControl>[0],
): { formControlContext: ReturnType<typeof _createFormControl> } {
  const context = _createFormControl(props)
  // The attribute names are fixed while each attribute tracks its own value.
  const dataset: ReturnType<typeof context.dataset> = {
    get 'data-valid'() {
      return context.validationState() === 'valid' ? '' : undefined
    },
    get 'data-invalid'() {
      return context.validationState() === 'invalid' ? '' : undefined
    },
    get 'data-required'() {
      return context.isRequired() ? '' : undefined
    },
    get 'data-disabled'() {
      return context.isDisabled() ? '' : undefined
    },
    get 'data-readonly'() {
      return context.isReadOnly() ? '' : undefined
    },
  }
  if (!isServer) {
    return {
      formControlContext: {
        ...context,
        dataset: () => dataset,
        getAriaDescribedBy(describedBy) {
          if (context.validationState() === 'invalid')
            return context.getAriaDescribedBy(describedBy)
          return (
            [context.descriptionId(), describedBy].filter(Boolean).join(' ') ||
            undefined
          )
        },
      },
    }
  }

  // SSR collects sibling IDs without signal setters. The primitive still formats ARIA.
  const ids: Record<
    'label' | 'field' | 'description' | 'error',
    string | undefined
  > = {
    label: undefined,
    field: undefined,
    description: undefined,
    error: undefined,
  }
  const register = (part: keyof typeof ids) => (id: string) => {
    ids[part] = id
    return () => {
      ids[part] = undefined
    }
  }
  return {
    formControlContext: {
      ...context,
      dataset: () => dataset,
      labelId: () => ids.label,
      fieldId: () => ids.field,
      descriptionId: () => ids.description,
      errorMessageId: () => ids.error,
      registerLabel: register('label'),
      registerField: register('field'),
      registerDescription: register('description'),
      registerErrorMessage: register('error'),
      getAriaLabelledBy(field, label, labelledBy) {
        const combined =
          [labelledBy, ids.label].filter(Boolean).join(' ') ||
          (labelledBy ?? ids.label)
        return context.getAriaLabelledBy(field, label, combined)
      },
      getAriaDescribedBy(describedBy) {
        const combined =
          [ids.description, ids.error, describedBy].filter(Boolean).join(' ') ||
          undefined
        return context.getAriaDescribedBy(combined)
      },
    },
  }
}
