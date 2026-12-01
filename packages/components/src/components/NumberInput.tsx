import { useLocale } from '../internal/locale'
import { warnMixedControlProps } from '../internal/controlDiagnostics'
import {
  resolveNumberInputMessages,
  numberInputMessages,
  type NumberInputMessages,
} from './inputMessages'
import {
  createEffect,
  createMemo,
  createRenderEffect,
  createSignal,
  createUniqueId,
  omit,
  onCleanup,
  untrack,
  useContext,
  Show,
} from 'solid-js'
import type { JSX } from '@solidjs/web'
import { Button, Input } from './NativeFields'
import { Icon } from './Icon'
import { iconChevronDown, iconChevronUp } from '../icons'
import { ControlSurface } from '../internal/controlDecoration'
import { styledClasses } from '../internal/classes'
import { stepNumber } from '../internal/numberStep'
import { localizedNumber } from '../utils/localizedNumber'
import type { NumberInputFormat } from '../utils/localizedNumber'
import type { InputProps } from './NativeFields'
import { callHandler } from '../internal/events'
import { FieldContext } from '../internal/fieldContext'
import { createNativeFormResetListener } from '../internal/formReset'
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
  const field = useContext(FieldContext)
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
  const [inputRef, setInputRef] = createSignal<HTMLInputElement | undefined>(
    undefined,
    { ownedWrite: true },
  )
  const input = () => untrack(inputRef)
  const focused = () => {
    const node = input()
    return node !== undefined && node.ownerDocument.activeElement === node
  }
  type Edit = {
    text: string
    visible: boolean
    request?: { value: number | undefined; format: ReturnType<typeof codec> }
  }
  const [edit, setEdit] = createSignal<Edit>((previous) => {
    const value = canonical()
    const format = codec()
    const request = previous?.request
    const echo =
      request && request.format === format && Object.is(request.value, value)
    return {
      text: echo ? previous.text : draftText(value),
      visible: echo || !format ? (previous?.visible ?? false) : focused(),
    }
  })
  const draft = () => edit().text
  const displayed = () => (codec() && !edit().visible ? formatted() : draft())
  createRenderEffect(
    () => [inputRef(), formatted()] as const,
    ([node, text]) => {
      if (node && node.defaultValue !== text) node.defaultValue = text
    },
  )
  createNativeFormResetListener(inputRef, () => {
    setEdit({ text: draftText(canonical()), visible: false })
  })
  const disabled = () => props.disabled ?? field?.disabled()
  const readonly = () => props.readonly ?? field?.readonly()
  const required = () => props.required ?? field?.required()
  const dir = () => props.dir ?? scope.dir()
  const errorId = `number-error-${createUniqueId()}`
  let stepRequest: { value: number; event: InputEvent } | undefined
  let cancelRepeat: (() => void) | undefined
  const locked = () => disabled() || readonly() || input()?.matches(':disabled')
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
  const issue = createMemo(() => {
    const text = draft()
    return draftIssue(text, parse(text))
  })
  function describe(
    value: Issue | undefined,
    catalog: Readonly<NumberInputMessages>,
  ): string {
    if (!value) return ''
    return 'limit' in value
      ? catalog[value.kind](value.limit)
      : catalog[value.kind]
  }
  const message = () => describe(issue(), messages)
  const nativeMessage = () =>
    disabled() || readonly()
      ? ''
      : message() || describe(issue(), numberInputMessages)
  createRenderEffect(
    () => [inputRef(), nativeMessage()] as const,
    ([node, text]) => node?.setCustomValidity(text),
  )
  const valid = createMemo(() => Boolean(disabled() || readonly() || !issue()))
  createEffect(valid, (value) => {
    untrack(() => props.onValidityChange?.(value))
  })
  function reset() {
    setEdit({ text: draftText(canonical()), visible: focused() })
  }
  function change(text: string, event: InputEvent) {
    if (disabled() || readonly()) return
    if (stepRequest?.event === event) {
      setEdit((previous) =>
        previous.request
          ? { text: previous.text, visible: previous.visible }
          : previous,
      )
      props.onValueChange(stepRequest.value, event)
      return
    }
    const empty = !text.trim()
    const local = empty ? '' : text
    const format = codec()
    const value = empty ? undefined : parse(text)
    const valid = !draftIssue(local, value)
    setEdit((previous) => ({
      text: local,
      visible: Boolean(format) || previous.visible,
      request: valid ? { value, format } : undefined,
    }))
    if (valid) props.onValueChange(value, event)
  }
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
    const event = new view.InputEvent('input', {
      bubbles: true,
      cancelable: true,
      composed: true,
      inputType: 'insertReplacementText',
      data: text,
    })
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
    'messages',
    'value',
    'defaultValue',
    'type',
    'step',
    'largeStep',
    'stepOnWheel',
    'steppers',
    'incrementLabel',
    'decrementLabel',
    'locale',
    'format',
    'min',
    'max',
    'name',
    'allowEmpty',
    'onValueChange',
    'onValidityChange',
    'onBlur',
    'onFocus',
    'onWheel',
    'onKeyDown',
    'ref',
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
        type="text"
        dir={dir()}
        inputmode={props.inputmode ?? 'decimal'}
        value={displayed()}
        role={stepping() ? 'spinbutton' : props.role}
        aria-valuenow={stepping() ? canonical() : props['aria-valuenow']}
        aria-valuemin={stepping() ? bounds().min : props['aria-valuemin']}
        aria-valuemax={stepping() ? bounds().max : props['aria-valuemax']}
        aria-valuetext={
          stepping() ? formatted() || undefined : props['aria-valuetext']
        }
        disabled={disabled()}
        readonly={readonly()}
        required={required()}
        data-ui-invalid-input={issue() ? '' : undefined}
        invalid={Boolean(issue()) || (props.invalid ?? field?.invalid())}
        aria-invalid={issue() ? 'true' : props['aria-invalid']}
        aria-describedby={
          [props['aria-describedby'], issue() ? errorId : undefined]
            .filter(Boolean)
            .join(' ') || undefined
        }
        ref={[props.ref, setInputRef]}
        onValueChange={change}
        onFocus={(event) => {
          if (
            !callHandler(
              event,
              props.onFocus as JSX.EventHandlerUnion<
                HTMLInputElement,
                FocusEvent
              >,
            ) &&
            codec()
          )
            setEdit((previous) => ({ ...previous, visible: true }))
        }}
        onBlur={(event) => {
          stopRepeat()
          if (
            callHandler(
              event,
              props.onBlur as JSX.EventHandlerUnion<
                HTMLInputElement,
                FocusEvent
              >,
            )
          )
            return
          const node = event.currentTarget
          // A keyed DOM move can blur a control before its owner restores focus.
          queueMicrotask(() =>
            untrack(() => {
              if (
                input() !== node ||
                !node.isConnected ||
                node.ownerDocument.activeElement === node ||
                issue()
              )
                return
              reset()
            }),
          )
        }}
        onKeyDown={(event) => {
          if (callHandler(event, props.onKeyDown) || event.isComposing) return
          if (event.key === 'Escape') {
            event.preventDefault()
            event.stopPropagation()
            stopRepeat()
            reset()
            return
          }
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
              step(
                (event.key === 'ArrowUp' ? 1 : -1) * (event.shiftKey ? 10 : 1),
              )
              break
            case 'PageUp':
            case 'PageDown':
              event.preventDefault()
              step(event.key === 'PageUp' ? 1 : -1, true)
              break
            case 'Home':
            case 'End': {
              const boundary =
                event.key === 'Home' ? bounds().min : bounds().max
              if (boundary === undefined) break
              event.preventDefault()
              requestStep(boundary)
              break
            }
          }
        }}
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
      <span
        data-slot="number-input-error"
        id={errorId}
        class="ui-field-error"
        hidden={!issue()}
      >
        {message()}
      </span>
      <Show when={props.name}>
        <input
          data-slot="number-input-hidden-input"
          type="hidden"
          name={props.name}
          form={props.form}
          value={canonical() ?? ''}
          disabled={disabled()}
        />
      </Show>
    </>
  )
}

export type { NumberInputMessages } from './inputMessages'

export type { NumberInputFormat } from '../utils/localizedNumber'
