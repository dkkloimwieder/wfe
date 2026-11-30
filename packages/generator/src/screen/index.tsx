import { createMemo, createSignal, DEV, For, Show, untrack } from 'solid-js'
import { createForm } from '@wfe/form'
import { AgentFormView } from '../agent'
import { GeneratedFormView } from '../FormView'
import { boundValue, validateScreenShape } from './shape'
import { resolveScreenBindings } from './bindings'
import type { Component } from 'solid-js'
import type { AgentAction, AgentRegistry } from '@wfe/agent'
import type { FormScalar } from '@wfe/form'
import type {
  ActionBinding,
  ActionDescription,
  FormDescription,
  FormViewProps,
} from '../types'
import type {
  ResolvedScreen,
  ScreenBindingCatalog,
  ScreenField,
  ScreenValues,
} from './bindings'
import type { ScreenError } from './shape'

export { validateScreenShape } from './shape'
export { resolveScreenBindings } from './bindings'
export type { ScreenDocument } from './spec'
export type { CheckedScreen, ScreenError, ScreenResult } from './shape'
export type {
  ResolvedScreen,
  ScreenActionBinding,
  ScreenBindingCatalog,
  ScreenField,
  ScreenFieldRenderer,
  ScreenFieldType,
  ScreenSource,
  ScreenSourceField,
  ScreenValues,
} from './bindings'

export type ScreenViewProps = Readonly<{
  document: unknown
  catalog: ScreenBindingCatalog
  fallback?: Component<{ errors: readonly ScreenError[] }>
  agent?: Readonly<{
    registry: AgentRegistry
    hidden?: () => boolean
    fieldRule?: (
      targetId: string,
    ) => Pick<AgentAction, 'args' | 'validate'> | undefined
  }>
}>

function ValidationReport(props: { errors: readonly ScreenError[] }) {
  return (
    <div role="alert">
      <p>This screen could not be displayed.</p>
      {DEV && (
        <ul>
          <For each={props.errors}>
            {(error) => (
              <li>
                <code>{error.path || '(root)'}</code> [{error.code}]{' '}
                {error.message}
              </li>
            )}
          </For>
        </ul>
      )}
    </div>
  )
}

function fieldError(field: ScreenField, value: FormScalar) {
  if (value === undefined || value === null || value === '' || value === false)
    return field.required ? 'Enter a value.' : undefined
  if (
    field.type === 'select' &&
    !field.choices.some((choice) => choice.value === value && !choice.disabled)
  )
    return 'Choose an available option.'
  if ('min' in field || 'max' in field) {
    if (typeof value !== 'string' && typeof value !== 'number')
      return 'Enter a valid value.'
    const current = boundValue(field.type, value)
    if (!Number.isFinite(current)) return 'Enter a valid value.'
    if (field.min !== undefined && current < boundValue(field.type, field.min))
      return 'Enter a value at or above the minimum.'
    if (field.max !== undefined && current > boundValue(field.type, field.max))
      return 'Enter a value at or below the maximum.'
  }
  return undefined
}

function ResolvedForm(props: {
  screen: ResolvedScreen
  agent?: ScreenViewProps['agent']
}) {
  // The keyed owner in ScreenView replaces the form if the checked screen changes.
  const {
    document,
    source,
    fields,
    actions,
    view: View,
  } = untrack(() => props.screen)
  const initial = Object.fromEntries(
    fields.map(({ field, source }) => [field.name, source.value]),
  )
  const [values, setValues] = createSignal<Readonly<ScreenValues>>(initial)
  const submit = actions.find(({ binding }) => binding.kind === 'submit')
  const form = createForm<ScreenValues>({
    values,
    defaults: () => initial,
    onValuesChange: setValues,
    validate(snapshot, context) {
      const errors = Object.create(null) as Record<string, string>
      for (const { field, source } of fields) {
        if (source.disabled?.()) continue
        const error = fieldError(field, snapshot[field.name])
        if (error) errors[field.name] = error
      }
      return Object.keys(errors).length
        ? { fields: errors }
        : (source.validate?.(snapshot, context) ?? {})
    },
    onSubmit(snapshot, context) {
      const binding = submit?.binding
      if (
        binding?.kind !== 'submit' ||
        binding.disabled?.() ||
        binding.hidden?.()
      )
        return { ok: false, errors: { form: 'This action is unavailable.' } }
      return binding.run(snapshot, context)
    },
  })

  const actionDescriptions: ActionDescription[] = []
  const actionBindings = Object.create(null) as Record<string, ActionBinding>
  for (const { name, label, binding } of actions) {
    if (binding.kind !== 'action') continue
    actionDescriptions.push({ id: name, label })
    actionBindings[name] = {
      run: () =>
        binding.run(form.values, { reset: form.reset, cancel: form.cancel }),
      disabled: binding.disabled,
      hidden: binding.hidden,
    }
  }

  const sourceFields = new Map(
    fields.map(({ field, source }) => [field.name, source]),
  )
  const formProps = {
    description: {
      id: document.id,
      title: document.form.title,
      fields: fields.map(({ field: { name, type, ...field }, source }) => ({
        ...field,
        field: name,
        control: type,
        secret: source.secret,
      })),
      submit: submit && { id: submit.name, label: submit.label },
      actions: actionDescriptions,
    },
    bindings: {
      form,
      disabled: (name: string) => sourceFields.get(name)?.disabled?.() ?? false,
      readOnly: (name: string) => sourceFields.get(name)?.readOnly?.() ?? false,
      submitDisabled: submit?.binding.disabled,
      submitHidden: submit?.binding.hidden,
      choices: Object.fromEntries(
        fields.flatMap(({ field }) =>
          field.type === 'select' ? [[field.name, () => field.choices]] : [],
        ),
      ),
      fields: Object.fromEntries(
        fields.flatMap(({ field, renderer }) =>
          renderer ? [[field.name, renderer]] : [],
        ),
      ),
      actions: actionBindings,
    },
    // Pass 2 checks each value against its specific field before the existing
    // renderer erases field types. The index signature cannot express that pair.
  } as unknown as FormViewProps<ScreenValues, FormDescription<ScreenValues>>

  return (
    <>
      <Show
        keyed
        when={props.agent}
        fallback={<GeneratedFormView {...formProps} />}
      >
        {(agent) => <AgentFormView {...formProps} {...agent} />}
      </Show>
      {View && <View />}
    </>
  )
}

/** Validate both passes before mounting a form or any named view. */
export function ScreenView(props: ScreenViewProps) {
  const result = createMemo(() => {
    const shape = validateScreenShape(props.document)
    return shape.ok ? resolveScreenBindings(shape.value, props.catalog) : shape
  })
  return (
    <Show keyed when={result()}>
      {(resolved) => {
        if (resolved.ok)
          return <ResolvedForm screen={resolved.value} agent={props.agent} />
        const Fallback = props.fallback ?? ValidationReport
        return <Fallback errors={resolved.errors} />
      }}
    </Show>
  )
}
