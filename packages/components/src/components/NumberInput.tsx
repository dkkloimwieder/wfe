import { useLocale } from '../internal/locale'
import { warnMixedControlProps } from '../internal/controlDiagnostics'
import {
  resolveNumberInputMessages,
  numberInputMessages,
  type NumberInputMessages,
} from './inputMessages'
import { createEffect, createMemo, omit, onCleanup, Show } from 'solid-js'
import { Button, Input } from './NativeFields'
import { Icon } from './Icon'
import { iconChevronDown, iconChevronUp } from '../icons/controls'
import { ControlSurface } from '../internal/controlDecoration'
import { styledClasses } from '../internal/classes'
import { stepNumber } from '../internal/numberStep'
import { localizedNumber } from '../utils/localizedNumber'
import type { NumberInputFormat } from '../utils/localizedNumber'
import type { InputProps } from './NativeFields'
import { callHandler } from '../internal/events'
import {
  createNumericInput,
  numericInputKeys,
  numericReplacementEvent,
} from './numericInput'
import { parseNumberInput } from '../utils/numberInput'

export type NumberInputProps = Omit<
  InputProps,
  'value' | 'defaultValue' | 'onValueChange' | 'type' | 'min' | 'max' | 'step'
> & {
  messages?: Partial<NumberInputMessages>
  value?: number
  defaultValue?: never
  type?: never
  locale?: string
  format?: NumberInputFormat
  step?: number
  largeStep?: number
  stepOnWheel?: boolean
  steppers?: boolean
  incrementLabel?: string
  decrementLabel?: string
  min?: number
  max?: number
  allowEmpty?: boolean
  onValueChange: (value: number | undefined, event: InputEvent) => void
  onValidityChange?: (valid: boolean) => void
}

/** A controlled numeric value with a local text draft. */
export function NumberInput(props: NumberInputProps) {
  warnMixedControlProps('NumberInput', props, ['value', 'defaultValue'])
  const messages = resolveNumberInputMessages(() => props.messages)
  const scope = useLocale()
  const canonical = createMemo(() => {
    const value = props.value
    if (value !== undefined && !Number.isFinite(value))
      throw new Error('NumberInput value must be a finite number or undefined')
    return value
  })
  const codec = createMemo(() => {
    const locale = props.locale ?? scope.locale()
    const format = props.format
    return locale === undefined && format === undefined
      ? undefined
      : localizedNumber(locale ?? 'en-US', format)
  })
  function draftText(value: number | undefined) {
    return value === undefined ? '' : (codec()?.draft(value) ?? String(value))
  }
  const formatted = () => {
    const value = canonical()
    return value === undefined ? '' : (codec()?.format(value) ?? String(value))
  }
  let stepRequest: { value: number; event: InputEvent } | undefined
  let cancelRepeat: (() => void) | undefined
  const stepping = () =>
    props.step !== undefined ||
    props.largeStep !== undefined ||
    props.steppers ||
    props.stepOnWheel
  const increments = createMemo(() => {
    const step = props.step ?? 1
    const large = props.largeStep ?? step * 10
    if (!Number.isFinite(step) || step <= 0)
      throw new RangeError('NumberInput step must be a positive finite number')
    if (
      props.largeStep !== undefined &&
      (!Number.isFinite(large) || large <= 0)
    )
      throw new RangeError(
        'NumberInput largeStep must be a positive finite number',
      )
    return { step, large }
  })
  const bounds = createMemo<{
    min: number | undefined
    max: number | undefined
  }>((previous) => {
    const { min, max } = props
    if (
      previous &&
      Object.is(previous.min, min) &&
      Object.is(previous.max, max)
    )
      return previous
    if (
      (min !== undefined && !Number.isFinite(min)) ||
      (max !== undefined && !Number.isFinite(max))
    )
      throw new Error('NumberInput bounds must be finite numbers')
    return { min, max }
  })
  function parse(text: string) {
    const parser = codec()
    return parser ? parser.parse(text) : parseNumberInput(text)
  }
  type Issue =
    | { kind: 'requiredError' | 'invalidError' }
    | { kind: 'minimumError' | 'maximumError'; limit: number }
  function draftIssue(
    raw: string,
    value: number | undefined,
  ): Issue | undefined {
    if (!raw.trim())
      return props.allowEmpty === false ? { kind: 'requiredError' } : undefined
    if (value === undefined) return { kind: 'invalidError' }
    const { min, max } = bounds()
    if (min !== undefined && value < min)
      return { kind: 'minimumError', limit: min }
    if (max !== undefined && value > max)
      return { kind: 'maximumError', limit: max }
    return undefined
  }
  function describe(value: Issue, catalog: Readonly<NumberInputMessages>) {
    return 'limit' in value
      ? catalog[value.kind](value.limit)
      : catalog[value.kind]
  }
  const {
    inputProps,
    renderFeedback,
    input,
    focused,
    disabled,
    readonly,
    locked,
    dir,
  } = createNumericInput(props, {
    slot: 'number-input',
    errorIdPrefix: 'number-error',
    direction: scope.dir,
    accepted: canonical,
    format: codec,
    draftText,
    formatted,
    parse,
    validate: draftIssue,
    message: (issue) => describe(issue, messages),
    fallbackMessage: (issue) => describe(issue, numberInputMessages),
    interceptChange: (event) =>
      stepRequest?.event === event ? stepRequest : undefined,
    stopAction: stopRepeat,
    onKeyDown(event) {
      if (
        !stepping() ||
        locked() ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey
      )
        return
      switch (event.key) {
        case 'ArrowUp':
        case 'ArrowDown':
          event.preventDefault()
          step((event.key === 'ArrowUp' ? 1 : -1) * (event.shiftKey ? 10 : 1))
          break
        case 'PageUp':
        case 'PageDown':
          event.preventDefault()
          step(event.key === 'PageUp' ? 1 : -1, true)
          break
        case 'Home':
        case 'End': {
          const boundary = event.key === 'Home' ? bounds().min : bounds().max
          if (boundary === undefined) break
          event.preventDefault()
          requestStep(boundary)
          break
        }
      }
    },
  })
  function requestStep(value: number | undefined) {
    const node = input()
    const view = node?.ownerDocument.defaultView
    if (
      !node ||
      !view ||
      value === undefined ||
      locked() ||
      value === canonical()
    )
      return
    const text = draftText(value)
    if (draftIssue(text, value)) return
    const event = numericReplacementEvent(view, text)
    node.value = text
    const previous = stepRequest
    stepRequest = { value, event }
    try {
      node.dispatchEvent(event)
    } finally {
      stepRequest = previous
    }
  }
  function step(unit: number, large = false) {
    if (locked()) return
    const amounts = increments()
    requestStep(
      stepNumber(
        canonical(),
        unit * (large ? amounts.large : amounts.step),
        amounts.step,
        bounds(),
      ),
    )
  }
  function stopRepeat() {
    cancelRepeat?.()
    cancelRepeat = undefined
  }
  function startRepeat(event: PointerEvent, direction: number) {
    if (
      event.defaultPrevented ||
      locked() ||
      event.button !== 0 ||
      event.isPrimary === false
    )
      return
    const node = input()
    const view = node?.ownerDocument.defaultView
    if (!node || !view) return
    event.preventDefault()
    stopRepeat()
    const button = event.currentTarget
    if (
      button instanceof view.HTMLElement &&
      button.hasPointerCapture?.(event.pointerId)
    )
      button.releasePointerCapture(event.pointerId)
    node.focus({ preventScroll: true })
    const doc = node.ownerDocument
    const release = (up: PointerEvent) => {
      if (up.pointerId === event.pointerId) stopRepeat()
    }
    let timer: number
    const repeat = () => {
      if (!focused() || locked()) {
        stopRepeat()
        return
      }
      timer = view.setTimeout(repeat, 75)
      step(direction)
    }
    timer = view.setTimeout(repeat, 400)
    doc.addEventListener('pointerup', release, true)
    doc.addEventListener('pointercancel', release, true)
    view.addEventListener('blur', stopRepeat)
    cancelRepeat = () => {
      view.clearTimeout(timer)
      doc.removeEventListener('pointerup', release, true)
      doc.removeEventListener('pointercancel', release, true)
      view.removeEventListener('blur', stopRepeat)
    }
    step(direction)
  }
  createEffect(
    () => Boolean(props.steppers && !disabled() && !readonly()),
    (enabled) => {
      if (!enabled) stopRepeat()
    },
  )
  const attributes = omit(
    props,
    ...numericInputKeys,
    'messages',
    'largeStep',
    'stepOnWheel',
    'steppers',
    'incrementLabel',
    'decrementLabel',
    'locale',
    'format',
    'onWheel',
  )
  onCleanup(() => {
    stopRepeat()
    stepRequest = undefined
  })
  function renderInput() {
    return (
      <Input
        data-slot="number-input-root"
        {...attributes}
        {...inputProps}
        role={stepping() ? 'spinbutton' : props.role}
        aria-valuenow={stepping() ? canonical() : props['aria-valuenow']}
        aria-valuemin={stepping() ? bounds().min : props['aria-valuemin']}
        aria-valuemax={stepping() ? bounds().max : props['aria-valuemax']}
        aria-valuetext={
          stepping() ? formatted() || undefined : props['aria-valuetext']
        }
        onWheel={(event) => {
          if (
            callHandler(event, props.onWheel) ||
            !props.stepOnWheel ||
            !focused() ||
            locked() ||
            !event.deltaY ||
            event.ctrlKey
          )
            return
          event.preventDefault()
          step(event.deltaY < 0 ? 1 : -1)
        }}
      />
    )
  }

  function stepButton(direction: 1 | -1) {
    return (
      <Button
        kind="icon"
        type="button"
        class="ui-icon-button"
        data-slot="number-input-step"
        data-ui-action="adornment"
        aria-label={
          direction > 0
            ? (props.incrementLabel ?? 'Increase value')
            : (props.decrementLabel ?? 'Decrease value')
        }
        tabindex={-1}
        disabled={disabled() || readonly()}
        onPointerDown={(event) => startRepeat(event, direction)}
        onPointerLeave={stopRepeat}
        onClick={(event) => {
          // Assistive technology can activate the button without a pointer.
          if (event.detail === 0) step(direction)
        }}
      >
        <Icon glyph={direction > 0 ? iconChevronUp : iconChevronDown} />
      </Button>
    )
  }

  return (
    <>
      <Show when={props.steppers} fallback={renderInput()}>
        <ControlSurface
          data-slot="number-input-frame"
          class={styledClasses(
            'ui-control-frame ui-input-affix',
            props.frameClass,
          )}
          style={props.frameStyle}
          decoration={props.decoration}
          dir={dir()}
          hidden={Boolean(props.hidden && props.hidden !== 'until-found')}
        >
          {renderInput()}
          {stepButton(-1)}
          {stepButton(1)}
        </ControlSurface>
      </Show>
      {renderFeedback()}
    </>
  )
}

export type { NumberInputMessages } from './inputMessages'

export type { NumberInputFormat } from '../utils/localizedNumber'
