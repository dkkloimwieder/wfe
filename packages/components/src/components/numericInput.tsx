import {
  createEffect,
  createMemo,
  createRenderEffect,
  createSignal,
  createUniqueId,
  onCleanup,
  onFlush,
  Show,
  untrack,
  useContext,
} from 'solid-js'
import type { JSX } from '@solidjs/web'
import { callHandler } from '../internal/events'
import { FieldContext } from '../internal/fieldContext'
import { createNativeFormResetListener } from '../internal/formReset'
import type { InputProps } from './NativeFields'

export const numericInputKeys = [
  'value',
  'defaultValue',
  'type',
  'min',
  'max',
  'step',
  'name',
  'allowEmpty',
  'onValueChange',
  'onValidityChange',
  'onBlur',
  'onFocus',
  'onKeyDown',
  'ref',
] as const

type NumericInputProps<Value> = Pick<
  InputProps,
  | 'aria-describedby'
  | 'aria-invalid'
  | 'dir'
  | 'disabled'
  | 'form'
  | 'inputmode'
  | 'invalid'
  | 'name'
  | 'onBlur'
  | 'onFocus'
  | 'onKeyDown'
  | 'readonly'
  | 'ref'
  | 'required'
> & {
  onValueChange: (value: Value | undefined, event: InputEvent) => void
  onValidityChange?: (valid: boolean) => void
}

type NumericInputOptions<Value, Issue, Format> = {
  slot: 'number-input' | 'decimal-input'
  errorIdPrefix: string
  direction: () => InputProps['dir']
  accepted: () => Value | undefined
  format?: () => Format | undefined
  draftText: (value: Value | undefined) => string
  formatted?: () => string
  parse: (text: string) => Value | undefined
  validate: (text: string, value: Value | undefined) => Issue | undefined
  message: (issue: Issue) => string
  fallbackMessage?: (issue: Issue) => string
  completeOnBlur?: (text: string) => string | undefined
  interceptChange?: (event: InputEvent) => { value: Value } | undefined
  stopAction?: () => void
  onKeyDown?: JSX.EventHandler<HTMLInputElement, KeyboardEvent>
}

export function numericReplacementEvent(
  view: Window & typeof globalThis,
  text: string,
) {
  return new view.InputEvent('input', {
    bubbles: true,
    cancelable: true,
    composed: true,
    inputType: 'insertReplacementText',
    data: text,
  })
}

export function createNumericInput<
  Value extends string | number,
  Issue,
  Format,
>(
  props: NumericInputProps<Value>,
  options: NumericInputOptions<Value, Issue, Format>,
) {
  const field = useContext(FieldContext)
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
    finish?: string
    request?: { value: Value | undefined; format: Format | undefined }
  }
  const [edit, setEdit] = createSignal<Edit>((previous) => {
    const value = options.accepted()
    const format = options.format?.()
    const request = previous?.request
    const echo =
      request && request.format === format && Object.is(request.value, value)
    return {
      text: echo ? previous.text : options.draftText(value),
      visible: echo || !format ? (previous?.visible ?? false) : focused(),
    }
  })
  const draft = () => edit().text
  const formatted =
    options.formatted ?? (() => options.draftText(options.accepted()))
  const displayed = () =>
    options.format?.() && !edit().visible ? formatted() : draft()
  createRenderEffect(
    () => [inputRef(), formatted()] as const,
    ([node, text]) => {
      if (node && node.defaultValue !== text) node.defaultValue = text
    },
  )
  createNativeFormResetListener(inputRef, () => {
    setTouched(false)
    setEdit({ text: options.draftText(options.accepted()), visible: false })
  })
  const disabled = () => props.disabled ?? field?.disabled()
  const readonly = () => props.readonly ?? field?.readonly()
  const locked = () => disabled() || readonly() || input()?.matches(':disabled')
  const dir = () => props.dir ?? options.direction()
  const errorId = `${options.errorIdPrefix}-${createUniqueId()}`
  const [touched, setTouched] = createSignal(false)
  const issue = createMemo(() => {
    const text = draft()
    return options.validate(text, options.parse(text))
  })
  const visibleIssue = () => issue() && (touched() || Boolean(draft().trim()))
  const message = () => {
    const current = issue()
    return current === undefined ? '' : options.message(current)
  }
  const nativeMessage = () => {
    if (disabled() || readonly()) return ''
    const current = issue()
    return current === undefined
      ? ''
      : message() || options.fallbackMessage?.(current) || ''
  }
  createRenderEffect(
    () => [inputRef(), nativeMessage()] as const,
    ([node, text]) => node?.setCustomValidity(text),
  )
  const valid = createMemo(() => Boolean(disabled() || readonly() || !issue()))
  createEffect(valid, (value) => {
    untrack(() => props.onValidityChange?.(value))
  })
  function reset() {
    setEdit({ text: options.draftText(options.accepted()), visible: focused() })
  }
  function change(text: string, event: InputEvent) {
    if (disabled() || readonly()) return
    const override = options.interceptChange?.(event)
    if (override) {
      setEdit((previous) =>
        previous.request
          ? { text: previous.text, visible: previous.visible }
          : previous,
      )
      props.onValueChange(override.value, event)
      return
    }
    const empty = !text.trim()
    const local = empty ? '' : text
    const format = options.format?.()
    const value = empty ? undefined : options.parse(text)
    const valid = !options.validate(local, value)
    setEdit((previous) => ({
      text: local,
      visible: Boolean(format) || previous.visible,
      finish: valid ? undefined : options.completeOnBlur?.(local),
      request: valid ? { value, format } : undefined,
    }))
    if (valid) props.onValueChange(value, event)
  }
  let disposed = false
  onCleanup(() => {
    disposed = true
  })
  const inputProps: InputProps & {
    'data-ui-invalid-input': '' | undefined
    'data-ui-align': 'end'
  } = {
    type: 'text',
    // Numbers align at the end, as in table cells.
    'data-ui-align': 'end',
    get dir() {
      return dir()
    },
    get inputmode() {
      return props.inputmode ?? 'decimal'
    },
    get value() {
      return displayed()
    },
    get disabled() {
      return disabled()
    },
    get readonly() {
      return readonly()
    },
    get required() {
      return props.required ?? field?.required()
    },
    get 'data-ui-invalid-input'() {
      return issue() ? '' : undefined
    },
    get invalid() {
      return Boolean(visibleIssue()) || (props.invalid ?? field?.invalid())
    },
    get 'aria-invalid'() {
      return visibleIssue() ? 'true' : props['aria-invalid']
    },
    get 'aria-describedby'() {
      return (
        [props['aria-describedby'], visibleIssue() ? errorId : undefined]
          .filter(Boolean)
          .join(' ') || undefined
      )
    },
    get ref() {
      return [props.ref, setInputRef]
    },
    onValueChange: change,
    onInvalid() {
      setTouched(true)
    },
    onFocus(event) {
      if (
        !callHandler(
          event,
          props.onFocus as JSX.EventHandlerUnion<HTMLInputElement, FocusEvent>,
        ) &&
        options.format?.()
      )
        setEdit((previous) => ({ ...previous, visible: true }))
    },
    onBlur(event) {
      setTouched(true)
      options.stopAction?.()
      if (
        callHandler(
          event,
          props.onBlur as JSX.EventHandlerUnion<HTMLInputElement, FocusEvent>,
        )
      )
        return
      const node = event.currentTarget
      const canSettle = () =>
        !disposed && input() === node && node.isConnected && !focused()
      // A keyed DOM move can blur a control before its owner restores focus.
      queueMicrotask(() =>
        untrack(() => {
          if (!canSettle()) return
          if (!issue()) {
            reset()
            return
          }
          const view = node.ownerDocument.defaultView
          const finished = edit().finish
          if (
            finished === undefined ||
            !view ||
            locked() ||
            options.validate(finished, options.parse(finished))
          )
            return
          node.value = finished
          node.dispatchEvent(numericReplacementEvent(view, finished))
          onFlush(() => {
            if (canSettle() && !issue()) reset()
          })
        }),
      )
    },
    onKeyDown(event) {
      if (callHandler(event, props.onKeyDown) || event.isComposing) return
      if (event.key === 'Escape') {
        options.stopAction?.()
        // With no draft to restore, Escape reaches a parent such as a popover.
        // A valid draft that spells the accepted value, such as 27.0 for 27,
        // has nothing to restore.
        const text = draft()
        const accepted = options.draftText(options.accepted())
        if (
          text === accepted ||
          (!issue() && options.draftText(options.parse(text)) === accepted)
        )
          return
        event.preventDefault()
        event.stopPropagation()
        reset()
        return
      }
      options.onKeyDown?.(event)
    },
  }

  function renderFeedback() {
    return (
      <>
        <span
          data-slot={`${options.slot}-error`}
          id={errorId}
          class="ui-field-error"
          hidden={!visibleIssue()}
        >
          {message()}
        </span>
        <Show when={props.name}>
          <input
            data-slot={`${options.slot}-hidden-input`}
            type="hidden"
            name={props.name}
            form={props.form}
            value={options.accepted() ?? ''}
            disabled={disabled()}
          />
        </Show>
      </>
    )
  }

  return {
    inputProps,
    renderFeedback,
    input,
    focused,
    disabled,
    readonly,
    locked,
    dir,
  }
}
