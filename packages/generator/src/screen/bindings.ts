import {
  addError,
  boundValue,
  isReserved,
  pointer,
  withinLength,
} from './shape'
import { limits } from './spec'
import type { CheckedScreen, ScreenError, ScreenResult } from './shape'
import type { ScreenDocument } from './spec'
import type { Accessor, Component } from 'solid-js'
import type { FormBindings, FormScalar } from '@wfe/form'
import type { CustomFieldProps } from '../types'

export type ScreenValues = Record<string, FormScalar>
export type ScreenField = ScreenDocument['form']['fields'][number]
export type ScreenFieldType = ScreenField['type']
export type ScreenFieldRenderer = Component<
  CustomFieldProps<ScreenValues, string>
>

export type ScreenSourceField = Readonly<{
  type: ScreenFieldType
  value: FormScalar
  secret?: boolean
  disabled?: Accessor<boolean>
  readOnly?: Accessor<boolean>
}>

export type ScreenSource = Readonly<{
  fields: Readonly<Record<string, ScreenSourceField>>
  validate?: FormBindings<ScreenValues>['validate']
}>

type ActionState = Readonly<{
  disabled?: Accessor<boolean>
  hidden?: Accessor<boolean>
}>

export type ScreenActionBinding = ActionState &
  (
    | {
        readonly kind: 'submit'
        readonly run: FormBindings<ScreenValues>['onSubmit']
      }
    | {
        readonly kind: 'action'
        readonly run: (
          values: Readonly<ScreenValues>,
          draft: Readonly<{ reset: () => void; cancel: () => void }>,
        ) => void
      }
  )

export type ScreenBindingCatalog = Readonly<{
  fieldTypes: readonly Exclude<ScreenFieldType, 'custom'>[]
  sources: Readonly<Record<string, ScreenSource>>
  actions?: Readonly<Record<string, ScreenActionBinding>>
  fields?: Readonly<Record<string, ScreenFieldRenderer>>
  views?: Readonly<Record<string, Component>>
}>

type ResolvedField = Readonly<{
  field: ScreenField
  source: ScreenSourceField
  renderer?: ScreenFieldRenderer
}>
type ResolvedAction = Readonly<{
  name: string
  label: string
  binding: ScreenActionBinding
}>

export type ResolvedScreen = Readonly<{
  document: CheckedScreen
  source: ScreenSource
  fields: readonly ResolvedField[]
  actions: readonly ResolvedAction[]
  view?: Component
}>

function own<T extends object, K extends keyof T & string>(
  record: T | undefined,
  name: K,
): T[K] | undefined {
  if (!record || isReserved(name)) return
  const descriptor = Object.getOwnPropertyDescriptor(record, name)
  return descriptor && Object.hasOwn(descriptor, 'value')
    ? (descriptor.value as T[K])
    : undefined
}

function hasData(record: object | undefined, ...keys: string[]) {
  return (
    record !== null &&
    typeof record === 'object' &&
    keys.every((key) => {
      if (!(key in record)) return true
      const descriptor = Object.getOwnPropertyDescriptor(record, key)
      return descriptor !== undefined && Object.hasOwn(descriptor, 'value')
    })
  )
}

function allowedNames(record: Readonly<Record<string, unknown>> | undefined) {
  const names: string[] = []
  for (const name in record) {
    if (names.length === limits.bindingNames) break
    if (withinLength(name, 64) && own(record, name) !== undefined)
      names.push(name)
  }
  return names
}

function matches(field: ScreenField, source: ScreenSourceField) {
  if (field.type !== source.type) return false
  const value = source.value
  switch (field.type) {
    case 'custom':
      return (
        value === null ||
        value === undefined ||
        typeof value === 'string' ||
        typeof value === 'boolean' ||
        Number.isFinite(value)
      )
    case 'number':
      return (
        Number.isFinite(value) ||
        (field.empty === 'null' && value === null) ||
        (field.empty === 'undefined' && value === undefined)
      )
    case 'checkbox':
    case 'switch':
      return typeof value === 'boolean'
    case 'date':
    case 'time':
    case 'datetime':
      return (
        typeof value === 'string' &&
        (!value || Number.isFinite(boundValue(field.type, value)))
      )
    default:
      return typeof value === 'string'
  }
}

/** Pass 2. Resolve the catalog entries without mounting views or calling handlers. */
export function resolveScreenBindings(
  document: CheckedScreen,
  catalog: ScreenBindingCatalog,
): ScreenResult<ResolvedScreen> {
  const errors: ScreenError[] = []
  const sources = own(catalog, 'sources')
  const fieldTypes = own(catalog, 'fieldTypes') ?? []
  const fieldRenderers = own(catalog, 'fields')
  const viewBindings = own(catalog, 'views')
  const actionBindings = own(catalog, 'actions')
  const source = own(sources, document.form.source)
  const sourceFields = hasData(source, 'fields', 'validate')
    ? own(source, 'fields')
    : undefined
  if (!sourceFields)
    addError(errors, '/form/source', 'missing_binding', allowedNames(sources))

  const view =
    document.view === undefined ? undefined : own(viewBindings, document.view)
  if (document.view !== undefined && typeof view !== 'function')
    addError(errors, '/view', 'missing_binding', allowedNames(viewBindings))

  const fields: ResolvedField[] = []
  document.form.fields.forEach((field, index) => {
    const path = pointer('/form/fields', index)
    if (field.type !== 'custom' && !fieldTypes.includes(field.type))
      addError(
        errors,
        pointer(path, 'type'),
        'missing_binding',
        fieldTypes.slice(0, limits.bindingNames),
      )
    const renderer =
      field.type === 'custom' ? own(fieldRenderers, field.renderer) : undefined
    if (field.type === 'custom' && typeof renderer !== 'function')
      addError(
        errors,
        pointer(path, 'renderer'),
        'missing_binding',
        allowedNames(fieldRenderers),
      )

    const fieldSource = own(sourceFields, field.name)
    const type = own(fieldSource, 'type')
    if (
      type &&
      hasData(fieldSource, 'value', 'secret', 'disabled', 'readOnly')
    ) {
      const initial = {
        type,
        value: own(fieldSource, 'value'),
        secret: own(fieldSource, 'secret'),
        disabled: own(fieldSource, 'disabled'),
        readOnly: own(fieldSource, 'readOnly'),
      }
      if (matches(field, initial))
        fields.push({ field, source: initial, renderer })
      else addError(errors, pointer(path, 'type'), 'incompatible_binding', type)
    } else if (sourceFields) {
      addError(
        errors,
        pointer(path, 'name'),
        'missing_binding',
        allowedNames(sourceFields),
      )
    }
  })

  const actions: ResolvedAction[] = []
  let hasSubmit = false
  document.form.actions.forEach((action, index) => {
    const path = pointer(pointer('/form/actions', index), 'binding')
    const entry = own(actionBindings, action.binding)
    const kind = own(entry, 'kind')
    const run = own(entry, 'run')
    if (
      typeof run !== 'function' ||
      (kind !== 'submit' && kind !== 'action') ||
      !hasData(entry, 'disabled', 'hidden')
    ) {
      addError(errors, path, 'missing_binding', allowedNames(actionBindings))
      return
    }
    const binding = {
      kind,
      run,
      disabled: own(entry, 'disabled'),
      hidden: own(entry, 'hidden'),
    } as ScreenActionBinding
    if (kind === 'submit') {
      if (hasSubmit) addError(errors, path, 'duplicate_submit', 1)
      hasSubmit = true
    }
    actions.push({ name: action.name, label: action.label, binding })
  })

  return sourceFields && !errors.length
    ? {
        ok: true,
        value: {
          document,
          fields,
          actions,
          view,
          source: { fields: sourceFields, validate: own(source, 'validate') },
        },
      }
    : { ok: false, errors }
}
