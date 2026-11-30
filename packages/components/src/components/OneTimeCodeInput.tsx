import {
  createEffect,
  createMemo,
  createSignal,
  createUniqueId,
  onCleanup,
  onFlush,
  onSettled,
  Repeat,
  Show,
  untrack,
  useContext,
} from 'solid-js'
import type { JSX } from '@solidjs/web'
import { ControlFrame } from '../internal/controlDecoration'
import { restoreTextValue } from '../internal/controlledText'
import { FieldContext } from '../internal/fieldContext'
import { createNativeFormResetListener } from '../internal/formReset'
import { createTextComposition } from '../internal/textComposition'
import { Field, FieldError, HelpText, Input, Label } from './NativeFields'

export type OneTimeCodeInputProps = {
  length: number
  value?: string
  defaultValue?: string
  onChange?: (value: string) => void | boolean
  onComplete?: (value: string) => void
  type?: 'numeric' | 'alphanumeric'
  name?: string
  disabled?: boolean
  readOnly?: boolean
  invalid?: boolean
  label: JSX.Element
  description?: JSX.Element
  error?: JSX.Element
  groups?: readonly number[]
  autoFocus?: boolean
}

type Selection = {
  start: number
  end: number
  direction: 'forward' | 'backward' | 'none'
}

function readSelection(input: HTMLInputElement): Selection {
  return {
    start: input.selectionStart ?? 0,
    end: input.selectionEnd ?? 0,
    direction: input.selectionDirection ?? 'none',
  }
}

/** One native field with a visual cell for each character of a short code. */
export function OneTimeCodeInput(props: OneTimeCodeInputProps) {
  const parent = useContext(FieldContext)
  const disabled = () => props.disabled ?? parent?.disabled()
  const readOnly = () => props.readOnly ?? parent?.readonly()
  const invalid = () => props.invalid ?? parent?.invalid()
  const id = createUniqueId()
  const descriptionId = `code-description-${id}`
  const errorId = `code-error-${id}`
  const description = createMemo(() => props.description)
  const error = createMemo(() => props.error)
  const describedBy = () =>
    [
      parent?.describedBy(),
      description() ? descriptionId : undefined,
      invalid() && error() ? errorId : undefined,
    ]
      .filter(Boolean)
      .join(' ') || undefined
  const length = createMemo(() => {
    if (!Number.isSafeInteger(props.length) || props.length < 1)
      throw new RangeError('OneTimeCodeInput length must be a positive integer')
    return props.length
  })
  const separators = createMemo(() => {
    const breaks = new Set<number>()
    const groups = props.groups
    if (!groups?.length) return breaks
    let total = 0
    for (const count of groups) {
      if (!Number.isSafeInteger(count) || count < 1)
        throw new RangeError(
          'OneTimeCodeInput groups must be positive integers',
        )
      if (total) breaks.add(total)
      total += count
    }
    if (total !== length())
      throw new RangeError('OneTimeCodeInput groups must add up to length')
    return breaks
  })
  const numeric = () => props.type !== 'alphanumeric'
  const accepts = (text: string) =>
    text.length <= length() &&
    (numeric() ? /^[0-9]*$/ : /^[0-9A-Za-z]*$/).test(text)
  const initial = untrack(() => props.value ?? props.defaultValue ?? '')
  const [local, setLocal] = createSignal(
    untrack(() => props.defaultValue ?? ''),
  )
  const value = () => props.value ?? local()
  const [focused, setFocused] = createSignal(false)
  const [selection, setSelection] = createSignal<Selection>({
    start: 0,
    end: 0,
    direction: 'none',
  })
  const [resetTarget, setResetTarget] = createSignal<HTMLInputElement>()
  let input: HTMLInputElement | undefined
  let beforeEdit: Selection | undefined

  function synchronize(
    node: HTMLInputElement,
    text: string,
    range?: Selection,
  ) {
    restoreTextValue(node, text)
    if (range) node.setSelectionRange(range.start, range.end, range.direction)
    setSelection(readSelection(node))
  }

  function commit(next: string) {
    const node = input
    if (!node) return
    const previous = value()
    const previousRange = beforeEdit ?? selection()
    beforeEdit = undefined
    if (next === previous) return
    if (node.matches(':disabled, [readonly]') || !accepts(next)) {
      synchronize(node, previous, previousRange)
      return
    }
    const nextRange = readSelection(node)
    const controlled = props.value !== undefined
    if (props.onChange?.(next) === false) {
      synchronize(node, previous, previousRange)
      return
    }
    if (!controlled) setLocal(next)
    onFlush(() => {
      if (input !== node) return
      const accepted = value()
      synchronize(node, accepted, accepted === next ? nextRange : previousRange)
      if (accepted === next && next.length === length())
        props.onComplete?.(next)
    })
  }

  const editor = createTextComposition(value, commit, false)
  createEffect(editor.value, (text) => {
    if (input && input.value !== text) synchronize(input, text)
  })
  createNativeFormResetListener(resetTarget, () => {
    if (!input) return
    if (props.value === undefined) setLocal(initial)
    synchronize(input, props.value ?? initial)
  })
  onSettled(() => {
    const node = input
    setResetTarget(node)
    if (node && node.ownerDocument.activeElement === node) {
      setFocused(true)
      setSelection(readSelection(node))
    }
  })
  onCleanup(() => {
    input = undefined
  })

  function paste(event: ClipboardEvent & { currentTarget: HTMLInputElement }) {
    const node = event.currentTarget
    const raw = event.clipboardData?.getData('text/plain')
    if (raw === undefined || node.matches(':disabled, [readonly]')) return
    event.preventDefault()
    const text = raw.replace(/[\s-]/g, '')
    if (!text || !accepts(text)) return
    const range = readSelection(node)
    const start = text.length === length() ? 0 : range.start
    const end = text.length === length() ? node.value.length : range.end
    if (!accepts(node.value.slice(0, start) + text + node.value.slice(end)))
      return
    beforeEdit = range
    node.setRangeText(text, start, end, 'end')
    const InputEvent = node.ownerDocument.defaultView!.InputEvent
    node.dispatchEvent(
      new InputEvent('input', {
        inputType: 'insertFromPaste',
        data: text,
        bubbles: true,
        composed: true,
      }),
    )
  }

  function active(index: number) {
    const { start, end } = selection()
    return focused() && index === Math.min(start, length() - 1) && start === end
  }

  return (
    <Field disabled={disabled()} readonly={readOnly()} invalid={invalid()}>
      <Label>{props.label}</Label>
      <div data-slot="one-time-code-root" class="ui-code" dir="ltr">
        <div class="ui-code-cells" aria-hidden="true">
          <Repeat count={length()}>
            {(index) => (
              <>
                <Show when={separators().has(index)}>
                  <span class="ui-code-separator">-</span>
                </Show>
                <ControlFrame frameClass="ui-code-cell">
                  <span
                    class="ui-code-cell-face"
                    data-active={active(index) ? '' : undefined}
                    data-selected={
                      focused() &&
                      index >= selection().start &&
                      index < selection().end
                        ? ''
                        : undefined
                    }
                    data-invalid={invalid() ? '' : undefined}
                  >
                    {editor.value()[index]}
                  </span>
                </ControlFrame>
              </>
            )}
          </Repeat>
        </div>
        <Input
          ref={(node) => {
            input = node
          }}
          frameClass="ui-code-editor"
          decoration={false}
          type="text"
          name={props.name}
          defaultValue={initial}
          autocomplete="one-time-code"
          inputmode={numeric() ? 'numeric' : 'text'}
          autocapitalize="off"
          spellcheck={false}
          maxlength={length()}
          autofocus={props.autoFocus}
          required={parent?.required()}
          aria-describedby={describedBy()}
          onFocus={(event) => {
            setFocused(true)
            setSelection(readSelection(event.currentTarget))
          }}
          onBlur={() => setFocused(false)}
          onSelect={(event) => setSelection(readSelection(event.currentTarget))}
          onKeyUp={(event) => setSelection(readSelection(event.currentTarget))}
          onClick={(event) => {
            const node = event.currentTarget
            const range = readSelection(node)
            if (
              event.detail === 1 &&
              !event.shiftKey &&
              range.start === range.end
            ) {
              const cells = node
                .closest('.ui-code')
                ?.querySelectorAll('.ui-code-cell')
              const index =
                cells &&
                Array.from(cells).findIndex((cell) => {
                  const box = cell.getBoundingClientRect()
                  return (
                    event.clientX <= box.right && event.clientY <= box.bottom
                  )
                })
              if (index !== undefined && index >= 0) {
                const offset = Math.min(index, node.value.length)
                node.setSelectionRange(offset, offset)
              }
            }
            setSelection(readSelection(node))
          }}
          onBeforeInput={(event) => {
            if (!event.isComposing)
              beforeEdit = readSelection(event.currentTarget)
          }}
          onInput={(event) => {
            editor.edit(event.currentTarget, event)
            setSelection(readSelection(event.currentTarget))
          }}
          onCompositionStart={(event) => {
            beforeEdit = readSelection(event.currentTarget)
            editor.start(event.currentTarget)
          }}
          onCompositionEnd={(event) => editor.end(event.currentTarget)}
          onPaste={paste}
        />
      </div>
      {/* Resolve optional slots once. Link them before SSR writes the input. */}
      <FieldContext value={null}>
        <Show when={description()}>
          {(text) => <HelpText id={descriptionId}>{text()}</HelpText>}
        </Show>
        <Show when={error()}>
          {(text) => (
            <FieldError id={errorId} hidden={!invalid()}>
              {text()}
            </FieldError>
          )}
        </Show>
      </FieldContext>
    </Field>
  )
}
