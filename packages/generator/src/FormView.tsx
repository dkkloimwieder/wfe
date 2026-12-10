import { isFormColumnCount, isFormSpan } from './guards'
import { RepeatedField, validateRepeatedDescription } from './repeatedField'
import {
  checkboxField,
  customField,
  dateField,
  dateTimeField,
  decimalField,
  numberField,
  passwordField,
  referenceField,
  selectField,
  switchField,
  textField,
  textareaField,
  timeField,
} from './fieldRenderers'
import { resolveGeneratorMessages } from './messages'
import type {
  RuntimeRow,
  RuntimeRepeatedField,
  RuntimeRepeatedBinding,
} from './repeatedField'
import {
  ScalarField,
  requireFieldRenderer,
  validateScalarDescription,
} from './scalarField'
import type {
  RuntimeCustomField,
  RuntimeScalarField,
  ScalarFieldRenderers,
} from './scalarField'
import { preserveReorderFocus } from './reorderFocus'
import { For, Show, createMemo, createUniqueId, untrack } from 'solid-js'
import { FormGrid, FieldGroup, FormActions } from '@wfe/components/form-layout'
import { nativeEvents } from '@wfe/components/events'
import type { Accessor, Component } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type {
  FormContract,
  FormScalar,
  FormShape,
  FormRowErrors,
} from '@wfe/form'
import type {
  CustomFieldProps,
  FormChoice,
  FormDescription,
  FormFieldDescription,
  FormViewProps,
  ReferenceBinding,
  ViewStatus,
} from './types'
import {
  ActionsView,
  ActionButton,
  StatusView,
  requireValue,
  uniqueIds,
  validateActions,
  keyPart,
  ownProperty,
  descriptionLabel,
} from './shared'
import type { Actions } from './shared'
import type { AgentFormBinding, ObserveValue } from './agent/binding'

export type FormFieldRenderers = ScalarFieldRenderers & {
  readonly repeat?: typeof RepeatedField
}

const allRenderers = {
  checkbox: checkboxField,
  custom: customField,
  date: dateField,
  datetime: dateTimeField,
  decimal: decimalField,
  number: numberField,
  password: passwordField,
  reference: referenceField,
  repeat: RepeatedField,
  select: selectField,
  switch: switchField,
  text: textField,
  textarea: textareaField,
  time: timeField,
} satisfies Required<FormFieldRenderers>

export function GeneratedFormView<
  T extends object & FormShape<T>,
  D extends FormDescription<T>,
>(props: FormViewProps<T, D>, agent?: AgentFormBinding) {
  return renderFormView(props, allRenderers, agent)
}

export function createFormView(renderers: FormFieldRenderers) {
  const registered = { ...renderers }
  return function FormView<
    T extends object & FormShape<T>,
    D extends FormDescription<T>,
  >(props: FormViewProps<T, D>): JSX.Element {
    return renderFormView(props, registered)
  }
}

type RuntimeBindings<T extends object & FormShape<T>> = {
  form: FormContract<T>
  submitDisabled?: Accessor<boolean>
  submitHidden?: Accessor<boolean>
  submitIcon?: Component
  choices?: Partial<
    Record<keyof T, Accessor<readonly FormChoice<FormScalar>[]>>
  >
  references?: Partial<Record<keyof T, ReferenceBinding>>
  fields?: Partial<Record<keyof T, Component<CustomFieldProps<T, keyof T>>>>
  repeated?: Partial<Record<keyof T, RuntimeRepeatedBinding>>
  actions?: Actions
  disabled?: (field: Extract<keyof T, string>) => boolean
  readOnly?: (field: Extract<keyof T, string>) => boolean
  status?: Accessor<ViewStatus>
}

function invalidInput(element: HTMLFormElement | undefined) {
  return Array.from(
    element?.querySelectorAll<HTMLInputElement>(
      'input[data-ui-invalid-input]',
    ) ?? [],
  ).find(
    (input) =>
      input.isConnected &&
      !input.matches(':disabled') &&
      !input.readOnly &&
      input.form === element,
  )
}

function renderFormView<
  T extends object & FormShape<T>,
  D extends FormDescription<T>,
>(
  props: FormViewProps<T, D>,
  renderers: FormFieldRenderers,
  agent?: AgentFormBinding,
) {
  // Runtime dispatch erases each field's value type. Descriptions and guards select its control.
  const messages = resolveGeneratorMessages(() => props.messages)
  const bindings = () => props.bindings as unknown as RuntimeBindings<T>
  const form = untrack(() => bindings().form)
  const submitDisabled = () => form.pending || !!bindings().submitDisabled?.()
  const submitHidden = () => !!bindings().submitHidden?.()
  const identity = untrack(() => props.description.id)
  const domId = `generated-form-${createUniqueId()}`
  let regions = new Map<string, string | undefined>()
  const description = createMemo(() => {
    const value = props.description
    requireValue(
      value.id === identity && bindings().form === form,
      'remount the form view to replace its identity or form instance',
    )
    uniqueIds([value.id], 'form')
    uniqueIds(
      value.fields.map((field) => field.field),
      'field',
    )
    const columns = value.layout?.columns ?? 1
    requireValue(isFormColumnCount(columns), 'unsupported form column count')
    const groups = value.layout?.groups
    const nextRegions = new Map<string, string | undefined>()
    if (groups !== undefined) {
      uniqueIds(
        groups.map((group) => group.id),
        'form group',
      )
      const references = groups.flatMap((group) => group.fields)
      uniqueIds(references, 'grouped field')
      requireValue(
        references.length === value.fields.length &&
          references.every((key) =>
            value.fields.some((field) => field.field === key),
          ),
        'form groups must reference every described field exactly once',
      )
      for (const group of groups) {
        requireValue(
          typeof group.title === 'string' && Boolean(group.title.trim()),
          'form groups require a title',
        )
        requireValue(
          isFormColumnCount(group.columns ?? 1),
          'unsupported group column count',
        )
        requireValue(
          isFormSpan(group.span, columns),
          'unsupported form group span',
        )
        for (const key of group.fields) nextRegions.set(key, group.id)
      }
    } else
      for (const field of value.fields) nextRegions.set(field.field, undefined)
    for (const field of value.fields) {
      // Validate all metadata before any custom component or repeated-row callback runs.
      const runtime = field as unknown as
        RuntimeScalarField | RuntimeRepeatedField
      if (runtime.control === 'repeat') {
        validateRepeatedDescription(runtime)
        for (const child of runtime.fields)
          requireFieldRenderer(child, renderers[child.control])
      } else validateScalarDescription(runtime)
      requireFieldRenderer(runtime, renderers[runtime.control])
      const groupId = nextRegions.get(field.field)
      const groupColumns =
        groups === undefined
          ? columns
          : (groups.find((group) => group.id === groupId)?.columns ?? 1)
      requireValue(
        isFormSpan(field.span, groupColumns),
        `unsupported span for field "${field.field}"`,
      )
      requireValue(
        !regions.has(field.field) || regions.get(field.field) === groupId,
        `remount the form view to move field "${field.field}" between groups`,
      )
    }
    regions = nextRegions
    validateActions(value.actions ?? [], bindings().actions, value.submit)
    return value
  })
  const fieldError = (key: keyof T) =>
    form.errors.fields && Object.hasOwn(form.errors.fields, key)
      ? form.errors.fields[key]
      : undefined
  agent?.form(() => ({
    name: description().title ?? identity,
    error: form.errors.form,
    phase: form.phase,
    pending: form.pending || !!bindings().status?.().loading,
    hasSecrets: description().fields.some((description) => {
      const field = description as unknown as
        RuntimeScalarField | RuntimeRepeatedField
      return (
        field.secret ||
        field.control === 'password' ||
        (field.control === 'repeat' &&
          field.fields.some(
            (child) => child.secret || child.control === 'password',
          ))
      )
    }),
  }))
  let element: HTMLFormElement | undefined
  const submit = () => form.submit()
  const formEvents = nativeEvents<HTMLFormElement>({
    submit: (event) => {
      event.preventDefault()
      if (!description().submit || submitDisabled() || submitHidden()) return
      const invalid = invalidInput(event.currentTarget)
      if (invalid) {
        invalid.focus()
        return
      }
      void submit()
    },
  })
  function FieldView(fieldProps: { field: FormFieldDescription<T> }) {
    const field = () =>
      fieldProps.field as unknown as RuntimeScalarField | RuntimeRepeatedField
    const key = untrack(() => field().field) as Extract<keyof T, string>
    const control = untrack(() => field().control)
    const checked = createMemo(() => {
      requireValue(
        field().control === control,
        `remount field "${key}" to replace its control`,
      )
      return field()
    })
    const id = `${domId}-field-${keyPart(key)}`
    const disabled = () => Boolean(bindings().disabled?.(key))
    const readOnly = () => Boolean(bindings().readOnly?.(key))
    function request<Value extends FormScalar | readonly RuntimeRow[]>(
      value: Value,
      observe?: ObserveValue<Value>,
    ) {
      const typed = value as unknown as T[typeof key]
      if (!observe || !form.setValueObserved) {
        form.setValue(key, typed)
        return
      }
      const read = (accepted: Readonly<T>) => accepted[key] as unknown as Value
      const { before, update, complete } = observe
      form.setValueObserved(key, typed, {
        before: before && ((accepted) => before(read(accepted))),
        update:
          update &&
          ((accepted) => update(read(accepted)) as unknown as T[typeof key]),
        complete: (values) =>
          complete(values && [read(values[0]), read(values[1])]),
      })
    }
    const fieldAgent = agent?.field(key)
    const Repeat = renderers.repeat!
    return control === 'repeat' ? (
      <Repeat
        renderers={renderers}
        controlMessages={props.controlMessages}
        messages={props.messages}
        field={checked() as RuntimeRepeatedField}
        id={id}
        agent={fieldAgent}
        adapter={{
          rows: () => form.values[key] as readonly RuntimeRow[],
          error: () => fieldError(key),
          errors: () => {
            const rows = form.errors.rows as
              | Readonly<
                  Record<
                    string,
                    Readonly<Record<string, FormRowErrors<RuntimeRow>>>
                  >
                >
              | undefined
            return rows && Object.hasOwn(rows, key) ? rows[key] : undefined
          },
          binding: () => ownProperty(bindings().repeated, key),
          request,
          disabled,
          readOnly,
        }}
      />
    ) : (
      <ScalarField
        renderers={renderers}
        controlMessages={props.controlMessages}
        field={checked() as RuntimeScalarField}
        id={id}
        agent={fieldAgent}
        adapter={{
          value: () => form.values[key] as FormScalar,
          error: () => fieldError(key),
          setValue: request,
          custom: () =>
            ownProperty(bindings().fields, key) as
              RuntimeCustomField | undefined,
          choices: () => {
            const choices = ownProperty(bindings().choices, key)
            return typeof choices === 'function' ? choices() : undefined
          },
          reference: () => {
            const source = ownProperty(bindings().references, key)
            return typeof source === 'function' ? source() : source
          },
          disabled,
          readOnly,
        }}
      />
    )
  }
  const groupedFields = createMemo(
    () =>
      new Map(
        description().fields.map((field) => [field.field as string, field]),
      ),
  )
  preserveReorderFocus(domId, () => {
    const current = description()
    const keys =
      current.layout?.groups?.flatMap((group) => group.fields) ??
      current.fields.map((field) => field.field)
    return keys.flatMap((key) => {
      const field = groupedFields().get(key)! as unknown as
        RuntimeScalarField | RuntimeRepeatedField
      const order = [JSON.stringify(['field', key])]
      if (field.control !== 'repeat') return order
      const values = form.values[key as keyof T]
      const binding = ownProperty(bindings().repeated, key as keyof T)
      if (!Array.isArray(values) || typeof binding?.rowKey !== 'function')
        return order
      const rows = values as readonly RuntimeRow[]
      const group = field
      return [
        ...order,
        ...rows.flatMap((row) =>
          group.fields.map((child) =>
            JSON.stringify(['row', key, binding.rowKey(row), child.field]),
          ),
        ),
      ]
    })
  })
  function SubmitButton(buttonProps: {
    description: NonNullable<D['submit']>
  }) {
    agent?.action({
      id: untrack(() => buttonProps.description.id),
      name: () =>
        descriptionLabel(
          buttonProps.description.label,
          buttonProps.description.id,
        ),
      disabled: submitDisabled,
      hidden: submitHidden,
      submit: true,
      invalidInput: () => !!invalidInput(element),
      run: submit,
    })
    return (
      <Show when={!submitHidden()}>
        <ActionButton
          description={buttonProps.description}
          icon={bindings().submitIcon}
          disabled={submitDisabled()}
          type="submit"
        />
      </Show>
    )
  }
  return (
    <form
      data-ui=""
      class="ui-form"
      id={domId}
      data-generator-view={description().id}
      aria-label={description().title ?? description().id}
      aria-busy={
        form.pending || bindings().status?.().loading ? 'true' : 'false'
      }
      novalidate
      ref={
        agent
          ? (node) => {
              element = node
              formEvents(node)
            }
          : formEvents
      }
    >
      <Show when={description().title}>
        <h2 data-ui-text="system">{description().title}</h2>
      </Show>
      <Show
        when={description().layout?.groups !== undefined}
        fallback={
          <FormGrid columns={description().layout?.columns}>
            <For each={description().fields} keyed={(field) => field.field}>
              {(field) => <FieldView field={field()} />}
            </For>
          </FormGrid>
        }
      >
        <FormGrid columns={description().layout?.columns}>
          <For
            each={description().layout?.groups ?? []}
            keyed={(group) => group.id}
          >
            {(group) => (
              <FieldGroup
                data-generator-group={group().id}
                title={group().title}
                help={group().help}
                columns={group().columns}
                span={group().span}
              >
                <For each={group().fields}>
                  {(key) => <FieldView field={groupedFields().get(key)!} />}
                </For>
              </FieldGroup>
            )}
          </For>
        </FormGrid>
      </Show>
      <Show when={form.errors.form}>
        <p role="alert">{form.errors.form}</p>
      </Show>
      <Show when={form.phase === 'error'}>
        <p role="alert">{messages.formActionFailed}</p>
      </Show>
      <StatusView messages={props.messages} status={bindings().status} />
      <Show when={description().submit || description().actions?.length}>
        <FormActions>
          <Show
            when={
              description().submit && (agent ? description().submit!.id : true)
            }
            keyed
          >
            {(_id) => <SubmitButton description={description().submit!} />}
          </Show>
          <ActionsView
            descriptions={description().actions ?? []}
            bindings={bindings().actions}
            register={agent?.action}
          />
        </FormActions>
      </Show>
    </form>
  )
}
