import { Show, untrack } from 'solid-js'
import { Checkbox } from '@wfe/components/checkbox'
import { DatePicker } from '@wfe/components/calendar'
import { DateTimePicker } from '@wfe/components/date-time-picker'
import { Input, Textarea } from '@wfe/components/fields'
import { NumberInput } from '@wfe/components/number-input'
import { SelectField } from '@wfe/components/select'
import { Switch } from '@wfe/components/switch'
import { TimePicker } from '@wfe/components/time-picker'
import { DecimalInput } from '@wfe/components/decimal-input'
import { ReferenceSelect } from '@wfe/components/reference-select'
import type { ScalarRendererProps } from './scalarField'

function stringField(props: ScalarRendererProps<'text' | 'password'>) {
  return (
    <Input
      type={props.field.control === 'password' ? 'password' : undefined}
      value={String(props.value)}
      onValueChange={props.setValue}
    />
  )
}

export { stringField as textField, stringField as passwordField }

export function textareaField(props: ScalarRendererProps<'textarea'>) {
  return <Textarea value={String(props.value)} onValueChange={props.setValue} />
}

function allowNumericEmpty(props: ScalarRendererProps<'number' | 'decimal'>) {
  return (
    props.field.empty === 'blank' ||
    props.field.empty === 'null' ||
    props.field.empty === 'undefined'
  )
}

function setNumericValue(
  props: ScalarRendererProps<'number' | 'decimal'>,
  value: number | string | undefined,
) {
  if (value !== undefined) props.setValue(value)
  else if (props.field.empty === 'blank') props.setValue('')
  else if (props.field.empty === 'null') props.setValue(null)
  else if (props.field.empty === 'undefined') props.setValue(undefined)
}

export function numberField(props: ScalarRendererProps<'number'>) {
  return (
    <NumberInput
      messages={props.controlMessages?.numberInput}
      value={(props.value as number | null | undefined) ?? undefined}
      min={props.field.min}
      max={props.field.max}
      allowEmpty={allowNumericEmpty(props)}
      onValueChange={(value) => setNumericValue(props, value)}
    />
  )
}

export function decimalField(props: ScalarRendererProps<'decimal'>) {
  return (
    <DecimalInput
      value={(props.value as string | null | undefined) ?? undefined}
      min={props.field.min}
      max={props.field.max}
      maxFractionDigits={props.field.maxFractionDigits}
      allowEmpty={allowNumericEmpty(props)}
      onValueChange={(value) => setNumericValue(props, value)}
    />
  )
}

export function dateField(props: ScalarRendererProps<'date'>) {
  return (
    <DatePicker
      messages={props.controlMessages?.datePicker}
      label={props.label}
      value={String(props.value) || undefined}
      dateFormat={props.field.dateFormat}
      locale={props.field.locale}
      min={props.field.min}
      max={props.field.max}
      startOfWeek={props.field.startOfWeek}
      onValueChange={(value) => props.setValue(value ?? '')}
    />
  )
}

export function dateTimeField(props: ScalarRendererProps<'datetime'>) {
  return (
    <DateTimePicker
      messages={props.controlMessages?.dateTimePicker}
      label={props.label}
      value={String(props.value) || undefined}
      dateFormat={props.field.dateFormat}
      timeFormat={props.field.timeFormat}
      timeView={props.field.timeView ?? 'clock'}
      locale={props.field.locale}
      timeZone={props.field.timeZone}
      compact={props.field.compact}
      disambiguation={props.field.disambiguation}
      min={props.field.min}
      max={props.field.max}
      startOfWeek={props.field.startOfWeek}
      onValueChange={(value) => props.setValue(value ?? '')}
    />
  )
}

export function timeField(props: ScalarRendererProps<'time'>) {
  return (
    <TimePicker
      messages={props.controlMessages?.timePicker}
      label={props.label}
      value={String(props.value) || undefined}
      timeFormat={props.field.timeFormat}
      timeView={props.field.timeView ?? 'clock'}
      locale={props.field.locale}
      min={props.field.min}
      max={props.field.max}
      onValueChange={(value) => props.setValue(value ?? '')}
    />
  )
}

export function selectField(
  props: ScalarRendererProps<'select'> & {
    triggerRef?: (node: HTMLButtonElement) => void
  },
) {
  return (
    <SelectField
      ref={(node) => props.triggerRef?.(node)}
      label={props.label}
      choices={props.choices}
      value={String(props.value)}
      placeholder={props.selectedChoice?.label}
      onValueChange={(value) => {
        if (
          props.choices.some(
            (choice) => choice.value === value && !choice.disabled,
          )
        )
          props.setValue(value)
      }}
    />
  )
}

export function referenceField(props: ScalarRendererProps<'reference'>) {
  const source = () => props.reference!
  return (
    <ReferenceSelect
      options={source().options}
      value={props.selectedReference}
      pending={source().pending}
      hasMore={source().hasMore}
      pageSize={source().pageSize}
      minSearchLength={source().minSearchLength}
      searchDelay={source().searchDelay}
      onSearch={(query, request) => source().onSearch(query, request)}
      onLoadMore={(request) => source().onLoadMore(request)}
      onValueChange={(option) => props.setValue(option?.value ?? '')}
    />
  )
}

export function checkboxField(props: ScalarRendererProps<'checkbox'>) {
  return (
    <Checkbox
      id={`${props.id}-toggle`}
      checked={props.value === true}
      disabled={props.disabled}
      readOnly={props.readOnly}
      required={props.field.required}
      validationState={props.error ? 'invalid' : undefined}
      onChange={props.setValue}
    >
      <Checkbox.Input id={props.id} />
      <Checkbox.Control>
        <Checkbox.Indicator />
      </Checkbox.Control>
      <Checkbox.Label data-ui-text="system">{props.label}</Checkbox.Label>
      <Show when={props.field.help}>
        <Checkbox.Description>{props.field.help}</Checkbox.Description>
      </Show>
      <Checkbox.ErrorMessage>{props.error}</Checkbox.ErrorMessage>
    </Checkbox>
  )
}

export function switchField(props: ScalarRendererProps<'switch'>) {
  return (
    <Switch
      id={`${props.id}-toggle`}
      checked={props.value === true}
      disabled={props.disabled}
      readOnly={props.readOnly}
      required={props.field.required}
      validationState={props.error ? 'invalid' : undefined}
      onChange={props.setValue}
    >
      <Switch.Input id={props.id} />
      <Switch.Control>
        <Switch.Thumb />
      </Switch.Control>
      <Switch.Label data-ui-text="system">{props.label}</Switch.Label>
      <Show when={props.field.help}>
        <Switch.Description>{props.field.help}</Switch.Description>
      </Show>
      <Switch.ErrorMessage>{props.error}</Switch.ErrorMessage>
    </Switch>
  )
}

export function customField(props: ScalarRendererProps<'custom'>) {
  const Custom = props.custom!
  const key = untrack(() => props.field.field)
  const element = (
    <Custom
      id={props.id}
      field={key}
      value={props.value}
      row={props.row}
      onValueChange={props.setValue}
      disabled={props.disabled}
      readOnly={props.readOnly}
    />
  )
  // Keep custom fields with several roots in one compact grid cell.
  return untrack(() => props.row) ? (
    <div class="ui-form-repeat-custom">{element}</div>
  ) : (
    element
  )
}
