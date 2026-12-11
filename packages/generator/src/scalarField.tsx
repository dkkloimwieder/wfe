import type { GeneratorControlMessageProps } from './controlMessages'
import { Show, createMemo, untrack, onCleanup } from 'solid-js'
import {
  Field,
  FieldError,
  FieldValue,
  HelpText,
  Label,
} from '@wfe/components/fields'
import type { Accessor, Component } from 'solid-js'
import type { FormScalar } from '@wfe/form'
import type {
  CustomFieldProps,
  DateControlDescription,
  DateTimeControlDescription,
  TimeControlDescription,
  NumberControlDescription,
  DecimalControlDescription,
  FormChoice,
  FormReferenceSource,
  FieldPresentation,
} from './types'
import { descriptionLabel, requireValue, validatePresentation } from './shared'
import type { AgentFieldBinding, ObserveValue } from './agent/binding'

export type RuntimeScalarField = FieldPresentation & { field: string } & (
    | {
        control:
          | 'text'
          | 'textarea'
          | 'password'
          | 'select'
          | 'reference'
          | 'checkbox'
          | 'switch'
          | 'custom'
      }
    | DateControlDescription
    | DateTimeControlDescription
    | TimeControlDescription
    | ((NumberControlDescription | DecimalControlDescription) & {
        empty?: 'reject' | 'blank' | 'null' | 'undefined'
      })
  )
export type RuntimeCustomField = Component<
  CustomFieldProps<Record<string, FormScalar>, string>
>
export type ScalarFieldAdapter = {
  value: Accessor<FormScalar>
  error: Accessor<string | undefined>
  setValue: (value: FormScalar, observe?: ObserveValue<FormScalar>) => void
  choices: Accessor<readonly FormChoice<FormScalar>[] | undefined>
  reference: Accessor<FormReferenceSource | undefined>
  custom: Accessor<RuntimeCustomField | undefined>
  row?: Accessor<Readonly<Record<string, FormScalar>>>
  disabled: Accessor<boolean>
  readOnly: Accessor<boolean>
  rowReadOnly?: Accessor<boolean>
}
export type ScalarControl = RuntimeScalarField['control']
export type ScalarRendererProps<Control extends ScalarControl = ScalarControl> =
  GeneratorControlMessageProps & {
    field: RuntimeScalarField & { control: Control }
    id: string
    label: string
    value: FormScalar
    error: string | undefined
    disabled: boolean
    readOnly: boolean
    setValue: (value: FormScalar) => void
    choices: readonly FormChoice<string>[]
    selectedChoice: FormChoice<string> | undefined
    reference: FormReferenceSource | undefined
    selectedReference: FormChoice<string> | null | undefined
    custom: RuntimeCustomField | undefined
    row: Readonly<Record<string, FormScalar>> | undefined
  }
export type ScalarFieldRenderers = {
  readonly [Control in ScalarControl]?: Component<ScalarRendererProps<Control>>
}

export function requireFieldRenderer(
  field: { field: string; control: string },
  renderer: unknown,
) {
  requireValue(
    typeof renderer === 'function',
    `missing renderer for control "${field.control}" in field "${field.field}"`,
  )
}

function numericFieldError(field: {
  control: 'number' | 'decimal'
  field: string
}) {
  const kind = field.control === 'number' ? 'numeric' : 'decimal'
  return `incompatible ${kind} field "${field.field}"`
}

export function validateScalarDescription(field: RuntimeScalarField) {
  descriptionLabel(field.label, field.field)
  validatePresentation(field, `field "${field.field}"`)
  const control = field.control
  requireValue(
    [
      'text',
      'textarea',
      'password',
      'date',
      'datetime',
      'time',
      'number',
      'decimal',
      'select',
      'reference',
      'checkbox',
      'switch',
      'custom',
    ].includes(control),
    `unsupported control "${control}"`,
  )
  if (control === 'number' || control === 'decimal')
    requireValue(
      field.empty === undefined ||
        ['reject', 'null', 'undefined'].includes(field.empty) ||
        (control === 'decimal' && field.empty === 'blank'),
      numericFieldError(field),
    )
  if (control === 'decimal')
    requireValue(
      (field.min === undefined || typeof field.min === 'string') &&
        (field.max === undefined || typeof field.max === 'string') &&
        (field.maxFractionDigits === undefined ||
          (Number.isSafeInteger(field.maxFractionDigits) &&
            field.maxFractionDigits >= 0)),
      numericFieldError(field),
    )
}
export function validateScalarField(
  field: RuntimeScalarField,
  adapter: ScalarFieldAdapter,
) {
  validateScalarDescription(field)
  const control = field.control
  if (control === 'custom') {
    requireValue(
      typeof adapter.custom() === 'function',
      `missing custom field "${field.field}"`,
    )
    return
  }
  const current = adapter.value()
  if (control === 'number' || control === 'decimal') {
    const empty = field.empty ?? 'reject'
    const matches =
      control === 'number'
        ? typeof current === 'number' && Number.isFinite(current)
        : typeof current === 'string'
    requireValue(
      matches ||
        (empty === 'null' && current === null) ||
        (empty === 'undefined' && current === undefined),
      numericFieldError(field),
    )
  } else if (control === 'select') {
    requireValue(
      adapter.choices() !== undefined && typeof current === 'string',
      `missing choices or incompatible select field "${field.field}"`,
    )
  } else if (control === 'reference') {
    requireValue(
      typeof current === 'string',
      `incompatible reference field "${field.field}"`,
    )
  } else
    requireValue(
      typeof current ===
        (['text', 'textarea', 'password', 'date', 'datetime', 'time'].includes(
          control,
        )
          ? 'string'
          : 'boolean'),
      `incompatible control for field "${field.field}"`,
    )
}

export function ScalarField(
  props: GeneratorControlMessageProps & {
    field: RuntimeScalarField
    id: string
    adapter: ScalarFieldAdapter
    renderers: ScalarFieldRenderers
    agent?: AgentFieldBinding
  },
) {
  const field = () => props.field
  const key = untrack(() => field().field)
  const control = untrack(() => field().control)
  // The form validates registration and keeps this field's control fixed.
  const Renderer = props.renderers[control] as Component<ScalarRendererProps>
  const Custom = untrack(() => props.adapter.custom())
  const checkedField = createMemo(() => {
    requireValue(
      field().control === control && props.adapter.custom() === Custom,
      `remount field "${key}" to replace its control or custom component`,
    )
    validateScalarField(field(), props.adapter)
    return field()
  })
  const value = () => {
    checkedField()
    return props.adapter.value()
  }
  const label = () => descriptionLabel(checkedField().label, key)
  const booleanControl = control === 'checkbox' || control === 'switch'
  const id = untrack(() => props.id)
  const disabled = () => props.adapter.disabled()
  const rowReadOnly = () => props.adapter.rowReadOnly?.() ?? false
  const readOnly = () => props.adapter.readOnly() || rowReadOnly()
  const formatted = () =>
    readOnly() &&
    control !== 'custom' &&
    control !== 'password' &&
    (control === 'decimal' ||
      control === 'reference' ||
      checkedField().format !== undefined ||
      rowReadOnly())
  const separateLabel = () => !booleanControl || formatted()
  let alive = true
  onCleanup(() => {
    alive = false
  })
  const set = (value: FormScalar) => {
    if (!alive || disabled() || readOnly()) return
    if (humanSet) humanSet(value)
    else props.adapter.setValue(value)
  }
  const choices = () => {
    const current = props.adapter.choices() ?? []
    requireValue(
      new Set(current.map((choice) => choice.value)).size === current.length,
      `duplicate choice for field "${key}"`,
    )
    requireValue(
      current.every((choice) => typeof choice.value === 'string'),
      `non-string choice for field "${key}"`,
    )
    return current as readonly FormChoice<string>[]
  }
  const selectedChoice =
    control === 'select'
      ? createMemo<FormChoice<string> | undefined>((previous) => {
          if (!props.adapter.row) return undefined
          const value = String(props.adapter.value())
          return (
            choices().find((choice) => choice.value === value) ??
            (previous?.value === value ? previous : { value, label: value })
          )
        })
      : undefined
  const referenceSource =
    control === 'reference'
      ? createMemo(() => {
          const source = props.adapter.reference()
          requireValue(
            source &&
              Array.isArray(source.options) &&
              typeof source.onSearch === 'function' &&
              typeof source.onLoadMore === 'function',
            `missing or invalid reference source for field "${key}"`,
          )
          return source
        })
      : undefined
  const selectedReference =
    referenceSource &&
    createMemo(() => {
      const { selected } = referenceSource()
      const value = props.adapter.value() as string
      if (value === '') return null
      return selected?.value === value ? selected : { value, label: value }
    })
  const humanSet = untrack(() => props.agent)?.scalar(checkedField, {
    value: () => props.adapter.value(),
    error: () => props.adapter.error(),
    disabled,
    readOnly,
    choices,
    request: (value, observe) => props.adapter.setValue(value, observe),
  })
  return (
    <Field
      controlId={id}
      data-form-span={checkedField().span ?? 1}
      data-generator-field={key}
      required={checkedField().required}
      disabled={disabled()}
      readonly={readOnly()}
      invalid={Boolean(props.adapter.error())}
    >
      <Show when={separateLabel()}>
        <Label data-ui-text="system">{label()}</Label>
      </Show>
      <Show
        when={formatted()}
        fallback={
          <Renderer
            controlMessages={props.controlMessages}
            field={checkedField()}
            id={id}
            label={label()}
            value={value()}
            error={props.adapter.error()}
            disabled={disabled()}
            readOnly={readOnly()}
            setValue={set}
            choices={choices()}
            selectedChoice={selectedChoice?.()}
            reference={referenceSource?.()}
            selectedReference={selectedReference?.()}
            custom={Custom}
            row={props.adapter.row?.()}
          />
        }
      >
        <FieldValue
          messages={props.controlMessages?.valueDisplay}
          value={
            referenceSource
              ? selectedReference?.()?.label
              : props.adapter.value()
          }
          format={referenceSource ? undefined : checkedField().format}
          align={checkedField().align}
          locale={checkedField().formatOptions?.locale}
          dateFormat={checkedField().formatOptions?.dateFormat}
          timeFormat={checkedField().formatOptions?.timeFormat}
          timeZone={checkedField().formatOptions?.timeZone}
        />
      </Show>
      <Show when={separateLabel() && checkedField().help}>
        <HelpText>{checkedField().help}</HelpText>
      </Show>
      <Show when={separateLabel()}>
        <FieldError>{props.adapter.error()}</FieldError>
      </Show>
    </Field>
  )
}
