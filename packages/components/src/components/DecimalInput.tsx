import { createMemo, omit } from 'solid-js'
import { warnMixedControlProps } from '../internal/controlDiagnostics'
import { useLocale } from '../internal/locale'
import { compareDecimalText, parseDecimalInput } from '../utils/decimalInput'
import { Input, type InputProps } from './NativeFields'
import { createNumericInput, numericInputKeys } from './numericInput'

export type DecimalInputProps = Omit<
  InputProps,
  'value' | 'defaultValue' | 'onValueChange' | 'type' | 'min' | 'max' | 'step'
> & {
  value?: string
  defaultValue?: never
  type?: never
  step?: never
  min?: string
  max?: string
  maxFractionDigits?: number
  allowEmpty?: boolean
  onValueChange: (value: string | undefined, event: InputEvent) => void
  onValidityChange?: (valid: boolean) => void
}

function decimalBound(text: string | undefined) {
  if (text === undefined) return undefined
  const value = typeof text === 'string' ? parseDecimalInput(text) : undefined
  if (value === undefined)
    throw new Error('DecimalInput bounds must be decimal text')
  return { text, value }
}

/** A controlled decimal value stored as text. */
export function DecimalInput(props: DecimalInputProps) {
  warnMixedControlProps('DecimalInput', props, ['value', 'defaultValue'])
  const scope = useLocale()
  const accepted = createMemo(() => {
    const value = props.value
    if (value !== undefined && typeof value !== 'string')
      throw new Error('DecimalInput value must be decimal text or undefined')
    return value
  })
  const min = createMemo(() => decimalBound(props.min))
  const max = createMemo(() => decimalBound(props.max))
  const fractionLimit = createMemo(() => {
    const limit = props.maxFractionDigits
    if (limit !== undefined && (!Number.isSafeInteger(limit) || limit < 0))
      throw new RangeError(
        'DecimalInput maxFractionDigits must be a nonnegative integer',
      )
    return limit
  })

  const { inputProps, renderFeedback } = createNumericInput(props, {
    slot: 'decimal-input',
    errorIdPrefix: 'decimal-error',
    direction: scope.dir,
    accepted,
    draftText: (value) =>
      value === undefined ? '' : (parseDecimalInput(value) ?? value),
    parse: parseDecimalInput,
    validate(text, value) {
      if (!text.trim())
        return props.allowEmpty === false ? 'Enter a decimal.' : undefined
      if (value === undefined) return 'Enter a complete decimal.'
      const minimum = min()
      const maximum = max()
      if (minimum && compareDecimalText(value, minimum.value) < 0)
        return `Enter a decimal greater than or equal to ${minimum.text}.`
      if (maximum && compareDecimalText(value, maximum.value) > 0)
        return `Enter a decimal less than or equal to ${maximum.text}.`
      const limit = fractionLimit()
      const period = value.indexOf('.')
      if (
        limit !== undefined &&
        period >= 0 &&
        value.length - period - 1 > limit
      )
        return `Use at most ${limit} digits after the period.`
      return undefined
    },
    message: (issue) => issue,
    completeOnBlur: (text) => {
      const trimmed = text.trim()
      return /^-?\d+\.$/.test(trimmed)
        ? parseDecimalInput(trimmed.slice(0, -1))
        : undefined
    },
  })
  const attributes = omit(props, ...numericInputKeys, 'maxFractionDigits')

  return (
    <>
      <Input data-slot="decimal-input-root" {...attributes} {...inputProps} />
      {renderFeedback()}
    </>
  )
}
