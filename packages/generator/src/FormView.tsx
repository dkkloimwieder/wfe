import { isFormColumnCount, isFormSpan } from './guards'
import { invalidInput, invalidInputs } from './formValidation'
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
  RowErrorMap,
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
import {
  DEV,
  For,
  Show,
  createEffect,
  createMemo,
  createSignal,
  createUniqueId,
  flush,
  untrack,
} from 'solid-js'
import { InlineAlert } from '@wfe/components/display'
import {
  FormGrid,
  FieldGroup,
  FormActions,
  FormFieldColumns,
} from '@wfe/components/form-layout'
import { nativeEvents } from '@wfe/components/events'
import type { Accessor, Component } from 'solid-js'
import { isServer } from '@solidjs/web'
import type { JSX } from '@solidjs/web'
import type { FormContract, FormErrors, FormScalar, FormShape } from '@wfe/form'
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
  validation?: Accessor<FormErrors<T>>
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

const fieldPath = (key: string) => JSON.stringify(['field', key])
const rowPath = (key: string, row: string, child: string) =>
  JSON.stringify(['row', key, row, child])
const ownValue = <Value,>(
  record: Readonly<Record<string, Value>> | undefined,
  key: string,
) => (record && Object.hasOwn(record, key) ? record[key] : undefined)
function hasValidationErrors(value: unknown) {
  const errors = value as
    Readonly<{ fields?: object; form?: string; rows?: object }> | undefined
  if (!errors) return false
  const rows = errors.rows as
    Readonly<Record<string, RowErrorMap | undefined>> | undefined
  return (
    Boolean(errors.form) ||
    Object.values(errors.fields ?? {}).some(Boolean) ||
    Object.values(rows ?? {}).some((field) =>
      Object.values(field ?? {}).some(
        (row) => row.row || Object.values(row.fields ?? {}).some(Boolean),
      ),
    )
  )
}
/** The first control in a marked field or the first invalid draft, in document order. */
function firstInvalidControl(
  element: HTMLFormElement,
  draft: HTMLInputElement | undefined,
) {
  const field = Array.from(
    element.querySelectorAll<HTMLElement>(
      '.ui-field[data-invalid], [data-generator-field][aria-invalid="true"]',
    ),
  ).find((node) => node.closest('form') === element && outsideEntryRow(node))
  const control = Array.from(
    field?.querySelectorAll<HTMLElement>(
      'input, select, textarea, button, [tabindex]',
    ) ?? [],
  ).find(
    (node) =>
      node.tabIndex >= 0 &&
      !node.matches(':disabled, [type="hidden"]') &&
      !node.closest('[aria-hidden="true"]'),
  )
  if (!control || !draft)
    return (
      control ??
      draft ??
      field ??
      element.querySelector<HTMLElement>('[data-generator-form-error]')
    )
  return control.compareDocumentPosition(draft) &
    Node.DOCUMENT_POSITION_PRECEDING
    ? draft
    : control
}

const outsideEntryRow = (element: Element) =>
  !element.closest('[data-generator-entry-row]')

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
  const generatedId = `generated-form-${createUniqueId()}`
  const domId = untrack(() => props.id ?? generatedId)
  let regions = new Map<string, string | number | undefined>()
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
    const { groups, fieldColumns } = value.layout ?? {}
    const nextRegions = new Map<string, string | number | undefined>()
    if (groups !== undefined) {
      requireValue(
        fieldColumns === undefined,
        'form groups and field columns cannot be combined',
      )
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
    } else {
      for (const field of value.fields) nextRegions.set(field.field, undefined)
      if (fieldColumns !== undefined) {
        requireValue(
          Array.isArray(fieldColumns) &&
            fieldColumns.length === 2 &&
            fieldColumns.every(
              (column) => Array.isArray(column) && column.length > 0,
            ),
          'form field columns require two nonempty lists of fields',
        )
        uniqueIds(fieldColumns.flat(), 'column field')
        for (const [column, keys] of fieldColumns.entries()) {
          for (const key of keys) {
            requireValue(nextRegions.has(key), `unknown column field "${key}"`)
            nextRegions.set(key, column)
          }
        }
      }
    }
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
      const region = nextRegions.get(field.field)
      const groupColumns =
        region === undefined
          ? columns
          : (groups?.find((group) => group.id === region)?.columns ?? 1)
      requireValue(
        typeof region !== 'number' || runtime.control !== 'repeat',
        `field columns require scalar fields ("${field.field}")`,
      )
      requireValue(
        isFormSpan(field.span, groupColumns),
        `unsupported span for field "${field.field}"`,
      )
      requireValue(
        !regions.has(field.field) || regions.get(field.field) === region,
        `remount the form view to move field "${field.field}" between groups or columns`,
      )
    }
    regions = nextRegions
    validateActions(value.actions ?? [], bindings().actions, value.submit)
    return value
  })
  // A supplied ID list replaces the title as the form's name. It must name something.
  const labelledBy = createMemo(() => {
    const value: unknown = props['aria-labelledby']
    requireValue(
      value === undefined ||
        (typeof value === 'string' && Boolean(value.trim())),
      'invalid aria-labelledby for the form',
    )
    return value
  })
  // Bound validation stays hidden until the user leaves a field or tries to submit.
  const [touched, setTouched] = createSignal<ReadonlySet<string>>(new Set())
  const [attempted, setAttempted] = createSignal(false)
  const shown = (path: string) => attempted() || touched().has(path)
  const validation = () => bindings().validation?.()
  const fieldError = (key: keyof T) => {
    const submitted = ownValue(
      form.errors.fields as Readonly<Record<string, string>> | undefined,
      key as string,
    )
    if (submitted) return submitted
    const checked = ownValue(
      validation()?.fields as Readonly<Record<string, string>> | undefined,
      key as string,
    )
    return checked && shown(fieldPath(key as string)) ? checked : undefined
  }
  const formError = () =>
    form.errors.form || (attempted() ? validation()?.form : undefined)
  // Submission errors win. Bound row errors follow each row field's visibility.
  const rowErrors = (key: string): RowErrorMap | undefined => {
    const submitted = ownValue(
      form.errors.rows as Readonly<Record<string, RowErrorMap>> | undefined,
      key,
    )
    const checked = ownValue(
      validation()?.rows as Readonly<Record<string, RowErrorMap>> | undefined,
      key,
    )
    if (!checked) return submitted
    const rows = new Set([
      ...Object.keys(checked),
      ...Object.keys(submitted ?? {}),
    ])
    return Object.fromEntries(
      Array.from(rows, (row) => {
        const own = ownValue(submitted, row)
        const bound = ownValue(checked, row)
        const fields = Object.fromEntries([
          ...Object.entries(bound?.fields ?? {}).filter(
            ([child, message]) => message && shown(rowPath(key, row, child)),
          ),
          ...Object.entries(own?.fields ?? {}).filter(([, message]) => message),
        ])
        return [
          row,
          { fields, row: own?.row || (attempted() ? bound?.row : undefined) },
        ]
      }),
    )
  }
  function touch(event: FocusEvent & { currentTarget: HTMLFormElement }) {
    const element = event.currentTarget
    const next = event.relatedTarget as Node | null
    // Focus in a popup outside the form, such as a list box, keeps the field active.
    if (next && !element.contains(next)) return
    // A form action decides on its own. A message must not move the button under the pointer.
    if (
      next instanceof Element &&
      next.closest('.ui-form-actions')?.closest('form') === element
    )
      return
    const target = event.target as Element | null
    if (!target || !outsideEntryRow(target)) return
    const field = target.closest<HTMLElement>('[data-generator-field]')
    if (!field || field.closest('form') !== element || field.contains(next))
      return
    const key = field.dataset.generatorField!
    const row = field.closest<HTMLElement>('[data-generator-row]')
    const group = row?.parentElement?.closest<HTMLElement>(
      '[data-generator-field]',
    )
    const paths =
      row && group && group.closest('form') === element
        ? [
            rowPath(
              group.dataset.generatorField!,
              row.dataset.generatorRow!,
              key,
            ),
            fieldPath(group.dataset.generatorField!),
          ]
        : [fieldPath(key)]
    setTouched((previous) =>
      paths.every((path) => previous.has(path))
        ? previous
        : new Set([...previous, ...paths]),
    )
  }
  agent?.form(() => ({
    name: description().title ?? identity,
    error: formError(),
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
  async function submitChecked() {
    const outcome = await submit()
    // A successful submission starts the next draft without visible validation.
    if (outcome.status === 'success') {
      setTouched(new Set<string>())
      setAttempted(false)
    } else if (
      element?.isConnected &&
      (outcome.status === 'invalid' ||
        outcome.status === 'rejected' ||
        outcome.status === 'error')
    ) {
      flush()
      firstInvalidControl(
        element,
        invalidInput(element, outsideEntryRow),
      )?.focus()
    }
  }
  if (DEV && !isServer)
    createEffect(
      labelledBy,
      (value) => {
        const missing = (value?.trim().split(/\s+/) ?? []).filter(
          (id) => !element?.ownerDocument.getElementById(id),
        )
        if (missing.length)
          console.warn(
            `[wfe] FormView: aria-labelledby names no element with ID ${missing.map((id) => `"${id}"`).join(', ')}. Render the named element or remove aria-labelledby.`,
          )
      },
      // This client-only check must leave the server's hydration IDs intact.
      { transparent: true },
    )
  const formEvents = nativeEvents<HTMLFormElement>({
    submit: (event) => {
      event.preventDefault()
      if (!description().submit || submitDisabled() || submitHidden()) return
      setAttempted(true)
      flush()
      const drafts = invalidInputs(event.currentTarget, outsideEntryRow)
      // The browser does not check this form, so each control shows its fault now.
      for (const input of drafts) input.checkValidity()
      const [draft] = drafts
      if (draft || hasValidationErrors(validation())) {
        firstInvalidControl(event.currentTarget, draft)?.focus()
        return
      }
      void submitChecked()
    },
    focusout: touch,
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
          errors: () => rowErrors(key),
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
  const ungroupedFields = createMemo(() => {
    const { fields, layout } = description()
    if (!layout?.fieldColumns) return fields
    const columnKeys = new Set(layout.fieldColumns.flat())
    return fields.filter((field) => !columnKeys.has(field.field))
  })
  preserveReorderFocus(domId, () => {
    const current = description()
    const keys = current.layout?.groups?.flatMap((group) => group.fields) ?? [
      ...(current.layout?.fieldColumns?.flat() ?? []),
      ...ungroupedFields().map((field) => field.field),
    ]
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
      invalidInput: () => Boolean(invalidInput(element, outsideEntryRow)),
      run: submit,
    })
    return (
      <Show when={!submitHidden()}>
        <ActionButton
          description={{
            ...buttonProps.description,
            variant: buttonProps.description.variant ?? 'filled',
            tone: buttonProps.description.tone ?? 'primary',
          }}
          icon={bindings().submitIcon}
          disabled={submitDisabled()}
          type="submit"
        />
      </Show>
    )
  }
  const fields = () => (
    <>
      <Show when={!labelledBy() && description().title}>
        <h2 data-ui-text="system">{description().title}</h2>
      </Show>
      <Show
        when={description().layout?.groups !== undefined}
        fallback={
          <FormGrid
            columns={description().layout?.columns}
            spacing={props.spacing}
          >
            <Show when={description().layout?.fieldColumns}>
              {(columns) => (
                <FormFieldColumns columns={columns()}>
                  {(column: Accessor<readonly string[]>) => (
                    <For each={column()}>
                      {(key) => <FieldView field={groupedFields().get(key)!} />}
                    </For>
                  )}
                </FormFieldColumns>
              )}
            </Show>
            <For each={ungroupedFields()} keyed={(field) => field.field}>
              {(field) => <FieldView field={field()} />}
            </For>
          </FormGrid>
        }
      >
        <FormGrid
          columns={description().layout?.columns}
          spacing={props.spacing}
        >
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
      <Show when={formError()}>
        {(error) => (
          <InlineAlert
            announce="assertive"
            tone="error"
            data-generator-form-error=""
            tabindex={-1}
          >
            {error()}
          </InlineAlert>
        )}
      </Show>
      <Show when={form.phase === 'error'}>
        <InlineAlert
          announce="assertive"
          tone="error"
          data-generator-form-error=""
          tabindex={-1}
        >
          {messages.formActionFailed}
        </InlineAlert>
      </Show>
      <StatusView messages={props.messages} status={bindings().status} />
    </>
  )
  return (
    <form
      data-ui=""
      class="ui-form"
      id={domId}
      data-generator-view={description().id}
      data-form-panels={description().layout?.groups?.length ? '' : undefined}
      data-form-spacing={props.spacing}
      aria-label={
        labelledBy()
          ? undefined
          : (props['aria-label'] ?? description().title ?? description().id)
      }
      aria-labelledby={labelledBy()}
      aria-busy={
        form.pending || bindings().status?.().loading ? 'true' : 'false'
      }
      novalidate
      ref={(node) => {
        element = node
        formEvents(node)
      }}
    >
      {fields()}
      <Show
        fallback={props.footer}
        when={
          props.footer === undefined &&
          (description().submit || description().actions?.length)
        }
      >
        <FormActions>
          <ActionsView
            descriptions={description().actions ?? []}
            bindings={bindings().actions}
            register={agent?.action}
          />
          <Show
            when={
              description().submit && (agent ? description().submit!.id : true)
            }
            keyed
          >
            {(_id) => <SubmitButton description={description().submit!} />}
          </Show>
        </FormActions>
      </Show>
    </form>
  )
}
