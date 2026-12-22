import { useLocale } from '../internal/locale'
import {
  inspectComposition,
  warnMixedControlProps,
} from '../internal/controlDiagnostics'
import { resolveMessages } from '../internal/messages'
import type { ValueDisplayMessages } from './ValueDisplay'
import { CompoundControl, ControlFrame } from '../internal/controlDecoration'
import type {
  ControlDecorationProps,
  NativeControlFrameProps,
} from '../internal/controlDecoration'
import { Show } from 'solid-js'
import { ValueDisplay, valueDisplayMessages } from './ValueDisplay'
import { PopupCaret } from './PopupCaret'
import { IconGraphic } from '../internal/IconGraphic'
import { iconSearch } from '../icons'
import type { ValueFormat, ValueFormatOptions } from '../utils/valueFormat'
import { styledClasses } from '../internal/classes'
import { restoreTextValue } from '../internal/controlledText'
import { buttonAttributes } from '../internal/buttonPresentation'
import type { ButtonAppearanceProps } from '../internal/buttonPresentation'
export { Button, IconButton } from '../internal/Button'
export type { ButtonProps, IconButtonProps } from '../internal/Button'
export {
  BUTTON_TONES,
  BUTTON_VARIANTS,
  isButtonTone,
  isButtonVariant,
} from '../internal/buttonPresentation'
export type {
  ButtonKind,
  ButtonTone,
  ButtonVariant,
} from '../internal/buttonPresentation'
import { FieldContext } from '../internal/fieldContext'
import type { FieldState } from '../internal/fieldContext'
import { renderAfterRegistration } from '../internal/fieldRendering'
import {
  callHandler,
  nativeEventProps,
  ownedElementEvents,
} from '../internal/events'
import {
  createMemo,
  createSignal,
  createUniqueId,
  merge,
  omit,
  onCleanup,
  untrack,
  useContext,
} from 'solid-js'
import { isServer } from '@solidjs/web'
import type { ComponentProps, JSX } from '@solidjs/web'

export type FieldProps = JSX.HTMLAttributes<HTMLDivElement> &
  ControlDecorationProps & {
    controlId?: string
    disabled?: boolean
    readonly?: boolean
    required?: boolean
    invalid?: boolean
  }
export function Field(props: FieldProps) {
  const generated = `field-${createUniqueId()}`
  const [control, setControl] = createSignal<(() => string) | undefined>(
    undefined,
    { ownedWrite: true },
  )
  const [descriptions, setDescriptions] = createSignal<
    Array<{ id: () => string; error: boolean }>
  >([], { ownedWrite: true })
  const [labels, setLabels] = createSignal<Array<() => string>>([], {
    ownedWrite: true,
  })
  const [labelable, setLabelable] = createSignal(true, { ownedWrite: true })
  const compoundRoots: Array<() => unknown> = []
  let preparedRoots = 0
  const prepareCompoundRoots = () => {
    if (!isServer) return
    while (preparedRoots < compoundRoots.length)
      compoundRoots[preparedRoots++]!()
  }
  const serverLabels: Array<() => string> = []
  let serverLabelable = true
  let serverControl: (() => string) | undefined
  const serverDescriptions: Array<{ id: () => string; error: boolean }> = []
  const baseId = () => props.controlId ?? `${props.id || generated}-control`
  const state: FieldState = {
    controlId: () => (isServer ? serverControl : control())?.() ?? baseId(),
    baseControlId: baseId,
    disabled: () => props.disabled,
    readonly: () => props.readonly,
    required: () => props.required,
    invalid: () => props.invalid,
    labelledBy: () =>
      (isServer ? serverLabels : labels()).map((id) => id()).join(' ') ||
      undefined,
    labelable: () => (isServer ? serverLabelable : labelable()),
    registerCompoundRoot(resolve) {
      if (isServer) compoundRoots.push(resolve)
    },
    registerLabel(id) {
      if (isServer) {
        serverLabels.push(id)
        return
      }
      setLabels((old) => [...old, id])
      onCleanup(() => setLabels((old) => old.filter((entry) => entry !== id)))
    },
    describedBy: () =>
      (isServer ? serverDescriptions : descriptions())
        .filter((entry) => !entry.error || props.invalid)
        .map((entry) => entry.id())
        .join(' ') || undefined,
    registerControl(id, acceptsLabel = true) {
      // Server field metadata is collected once without reactive writes.
      if (isServer) {
        serverControl = id
        serverLabelable = acceptsLabel
        return
      }
      setControl(() => id)
      setLabelable(acceptsLabel)
      onCleanup(() => {
        if (untrack(control) === id) {
          setControl(undefined)
          setLabelable(true)
        }
      })
    },
    registerDescription(id, error) {
      const entry = { id, error }
      if (isServer) {
        serverDescriptions.push(entry)
        return
      }
      setDescriptions((old) => [...old, entry])
      onCleanup(() =>
        setDescriptions((old) => old.filter((item) => item !== entry)),
      )
    },
  }
  const attributes = omit(
    props,
    'children',
    'controlId',
    'disabled',
    'readonly',
    'required',
    'invalid',
    'decoration',
    'ref',
    ...nativeEventProps,
  )
  const events = ownedElementEvents(props)
  return (
    <FieldContext value={state}>
      <div
        {...attributes}
        id={props.id || generated}
        data-ui=""
        data-ui-control-decoration={
          props.decoration === false ? 'none' : props.decoration
        }
        data-invalid={props.invalid ? '' : undefined}
        class={styledClasses('ui-field', props.class)}
        ref={[props.ref, events]}
      >
        <RegisteredFieldChildren prepare={prepareCompoundRoots}>
          {props.children}
        </RegisteredFieldChildren>
      </div>
    </FieldContext>
  )
}

function RegisteredFieldChildren(props: {
  children?: JSX.Element
  prepare: () => void
}) {
  // Read the original children once without flattening their deferred views.
  const body = createMemo(() => props.children)
  return renderAfterRegistration(() => {
    const value = body()
    props.prepare()
    return value
  })
}

export type LabelProps = JSX.LabelHTMLAttributes<HTMLLabelElement>
export function Label(props: LabelProps) {
  const field = useContext(FieldContext)
  const generated = `label-${createUniqueId()}`
  const id = () => props.id || generated
  field?.registerLabel(id)
  const attributes = omit(props, 'ref', ...nativeEventProps)
  const events = ownedElementEvents(props)
  return renderAfterRegistration(() => (
    <label
      {...attributes}
      id={field ? id() : props.id}
      for={props.for ?? (field?.labelable() ? field.controlId() : undefined)}
      class={styledClasses('ui-label', props.class)}
      ref={[props.ref, events]}
    />
  ))
}
export type HelpTextProps = JSX.HTMLAttributes<HTMLDivElement>
export function HelpText(props: HelpTextProps) {
  const field = useContext(FieldContext)
  const generated = `help-${createUniqueId()}`
  const id = () => props.id || generated
  field?.registerDescription(id, false)
  const attributes = omit(props, 'ref', ...nativeEventProps)
  const events = ownedElementEvents(props)
  return (
    <div
      {...attributes}
      id={id()}
      class={styledClasses('ui-help', props.class)}
      ref={[props.ref, events]}
    />
  )
}
export type FieldErrorProps = JSX.HTMLAttributes<HTMLDivElement>
export function FieldError(props: FieldErrorProps) {
  const field = useContext(FieldContext)
  const generated = `error-${createUniqueId()}`
  const id = () => props.id || generated
  field?.registerDescription(id, true)
  const attributes = omit(props, 'ref', ...nativeEventProps)
  const events = ownedElementEvents(props)
  return (
    <div
      {...attributes}
      id={id()}
      hidden={props.hidden ?? (field ? !field.invalid() : undefined)}
      class={styledClasses('ui-field-error', props.class)}
      ref={[props.ref, events]}
    />
  )
}

export type InputProps = JSX.InputHTMLAttributes<HTMLInputElement> &
  NativeControlFrameProps & {
    invalid?: boolean
    onValueChange?: (value: string, event: InputEvent) => void
  }
export type TextareaProps = JSX.TextareaHTMLAttributes<HTMLTextAreaElement> &
  NativeControlFrameProps & {
    invalid?: boolean
    onValueChange?: (value: string, event: InputEvent) => void
  }
type TextElement = HTMLInputElement | HTMLTextAreaElement
type TextProps<T extends TextElement> = JSX.HTMLAttributes<T> &
  NativeControlFrameProps & {
    value?: InputProps['value']
    disabled?: InputProps['disabled']
    readonly?: InputProps['readonly']
    required?: InputProps['required']
    invalid?: boolean
    onValueChange?: (value: string, event: InputEvent) => void
  }
function textControl<T extends TextElement>(props: TextProps<T>) {
  const field = useContext(FieldContext)
  const generated = `input-${createUniqueId()}`
  const id = () => props.id || field?.baseControlId() || generated
  field?.registerControl(id)
  const attributes = omit(
    props,
    'ref',
    'invalid',
    'decoration',
    'frameClass',
    'frameStyle',
    'onValueChange',
    ...nativeEventProps,
  )
  const restoreValue = (element: T) => {
    restoreTextValue(
      element,
      untrack(() => props.value),
    )
  }
  const events = ownedElementEvents(
    merge(props, {
      onInput(event: InputEvent & { currentTarget: T; target: T & Element }) {
        if (
          !callHandler(
            event,
            props.onInput as JSX.EventHandlerUnion<T, InputEvent>,
          )
        )
          props.onValueChange?.(event.currentTarget.value, event)
        if (props.onInput || props.onValueChange)
          restoreValue(event.currentTarget)
      },
      onChange(event: Event & { currentTarget: T; target: T & Element }) {
        callHandler(event, props.onChange as JSX.EventHandlerUnion<T, Event>)
        restoreValue(event.currentTarget)
      },
    }),
  )
  return {
    attributes,
    events,
    id,
    disabled: () => props.disabled ?? field?.disabled(),
    readonly: () => props.readonly ?? field?.readonly(),
    required: () => props.required ?? field?.required(),
    invalid: () => props.invalid ?? field?.invalid(),
    describedBy: () =>
      [field?.describedBy(), props['aria-describedby']]
        .filter(Boolean)
        .join(' ') || undefined,
  }
}
export function Input(props: InputProps) {
  warnMixedControlProps('Input', props, ['value', 'defaultValue'])
  const composition = inspectComposition(
    (node) => {
      switch (node.getAttribute('data-slot')) {
        case 'number-input-root':
          return 'NumberInput'
        case 'decimal-input-root':
          return 'DecimalInput'
        case 'date-picker-input':
          return 'DatePicker'
        case 'time-picker-input':
          return 'TimePicker'
        default:
          return 'Input'
      }
    },
    { name: true },
  )
  const state = textControl<HTMLInputElement>(props)
  const frameSlot = () => {
    switch (Reflect.get(props, 'data-slot')) {
      case 'number-input-root':
        return 'number-input-frame'
      case 'decimal-input-root':
        return 'decimal-input-frame'
      default:
        return 'input-frame'
    }
  }
  return renderAfterRegistration(() => (
    <ControlFrame
      data-slot={frameSlot()}
      decoration={props.decoration}
      frameClass={props.frameClass}
      frameStyle={props.frameStyle}
      hidden={
        Boolean(props.hidden && props.hidden !== 'until-found') ||
        props.type === 'hidden'
      }
    >
      <Show when={props.type === 'search' && !props.hidden}>
        <IconGraphic class="ui-search-icon" glyph={iconSearch} />
      </Show>
      <input
        data-slot="input-root"
        {...state.attributes}
        id={state.id()}
        disabled={state.disabled()}
        readonly={state.readonly()}
        required={state.required()}
        aria-invalid={
          props['aria-invalid'] ?? (state.invalid() ? 'true' : undefined)
        }
        aria-describedby={state.describedBy()}
        class={styledClasses('ui-input', props.class)}
        ref={[props.ref, state.events, composition]}
      />
    </ControlFrame>
  ))
}
export function Textarea(props: TextareaProps) {
  warnMixedControlProps('Textarea', props, ['value', 'defaultValue'])
  const composition = inspectComposition('Textarea', { name: true })
  const state = textControl<HTMLTextAreaElement>(props)
  return renderAfterRegistration(() => (
    <ControlFrame
      data-slot="textarea-frame"
      decoration={props.decoration}
      frameClass={props.frameClass}
      frameStyle={props.frameStyle}
      hidden={Boolean(props.hidden && props.hidden !== 'until-found')}
      scrollable
    >
      <textarea
        data-slot="textarea-root"
        {...state.attributes}
        id={state.id()}
        disabled={state.disabled()}
        readonly={state.readonly()}
        required={state.required()}
        aria-invalid={
          props['aria-invalid'] ?? (state.invalid() ? 'true' : undefined)
        }
        aria-describedby={state.describedBy()}
        class={styledClasses('ui-textarea', props.class)}
        ref={[props.ref, state.events, composition]}
      />
    </ControlFrame>
  ))
}
export type ButtonLinkProps = Omit<ComponentProps<'a'>, 'href'> &
  ButtonAppearanceProps & { href: string }
export function ButtonLink(props: ButtonLinkProps) {
  const attributes = buttonAttributes(omit(props, 'ref', ...nativeEventProps))
  const events = ownedElementEvents(props)
  return <a {...attributes} ref={[props.ref, events]} />
}
export type FieldSetProps = JSX.FieldsetHTMLAttributes<HTMLFieldSetElement>
export function FieldSet(props: FieldSetProps) {
  const attributes = omit(props, 'ref', ...nativeEventProps)
  const events = ownedElementEvents(props)
  return (
    <fieldset
      {...attributes}
      data-ui=""
      class={styledClasses('ui-field-set', props.class)}
      ref={[props.ref, events]}
    />
  )
}
export type InputGroupProps = JSX.HTMLAttributes<HTMLDivElement> &
  ControlDecorationProps
export function InputGroup(props: InputGroupProps) {
  const attributes = omit(props, 'decoration', 'ref', ...nativeEventProps)
  const events = ownedElementEvents(props)
  return (
    <CompoundControl value={true}>
      <div
        {...attributes}
        data-ui-control-surface=""
        data-ui-control-decoration={
          props.decoration === false ? 'none' : props.decoration
        }
        class={styledClasses('ui-input-group', props.class)}
        ref={[props.ref, events]}
      />
    </CompoundControl>
  )
}

export type NativeSelectProps = JSX.SelectHTMLAttributes<HTMLSelectElement> &
  NativeControlFrameProps & {
    invalid?: boolean
    onValueChange?: (value: string, event: Event) => void
  }
/** Compatibility control for native browser integration. Use SelectField in normal interfaces. */
export function NativeSelect(props: NativeSelectProps) {
  const scope = useLocale()
  const field = useContext(FieldContext)
  const generated = `select-${createUniqueId()}`
  const id = () => props.id || field?.baseControlId() || generated
  field?.registerControl(id)
  const attributes = omit(
    props,
    'ref',
    'invalid',
    'decoration',
    'frameClass',
    'frameStyle',
    'onValueChange',
    ...nativeEventProps,
  )
  const events = ownedElementEvents(
    merge(props, {
      onKeyDown(
        event: KeyboardEvent & {
          currentTarget: HTMLSelectElement
          target: HTMLSelectElement
        },
      ) {
        callHandler(
          event,
          props.onKeyDown as JSX.EventHandlerUnion<
            HTMLSelectElement,
            KeyboardEvent
          >,
        )
        // The browser closes its picker. The same Escape must not close its parent.
        if (event.key === 'Escape' && event.target instanceof HTMLOptionElement)
          event.stopPropagation()
      },
      onChange(
        event: Event & {
          currentTarget: HTMLSelectElement
          target: HTMLSelectElement
        },
      ) {
        if (
          !callHandler(
            event,
            props.onChange as JSX.EventHandlerUnion<HTMLSelectElement, Event>,
          ) &&
          !event.currentTarget.matches(':disabled')
        )
          props.onValueChange?.(event.currentTarget.value, event)
        const value = props.value
        if (typeof value === 'string' || typeof value === 'number')
          event.currentTarget.value = String(value)
        else if (Array.isArray(value)) {
          const values = new Set(value.map(String))
          for (const option of event.currentTarget.options)
            option.selected = values.has(option.value)
        }
      },
    }),
  )
  return renderAfterRegistration(() => (
    <ControlFrame
      decoration={props.decoration}
      frameClass={props.frameClass}
      frameStyle={props.frameStyle}
      hidden={Boolean(props.hidden && props.hidden !== 'until-found')}
      scrollable={props.multiple || Number(props.size) > 1}
    >
      <select
        {...attributes}
        id={id()}
        disabled={props.disabled ?? field?.disabled()}
        required={props.required ?? field?.required()}
        aria-describedby={
          [field?.describedBy(), props['aria-describedby']]
            .filter(Boolean)
            .join(' ') || undefined
        }
        aria-invalid={
          props['aria-invalid'] ??
          ((props.invalid ?? field?.invalid()) ? 'true' : undefined)
        }
        dir={props.dir ?? scope.dir()}
        class={styledClasses('ui-native-select', props.class)}
        ref={[props.ref, events]}
      />
      <PopupCaret automatic choice class="ui-popup-caret-native" />
    </ControlFrame>
  ))
}

export type FieldValueProps = Omit<
  JSX.OutputHTMLAttributes<HTMLOutputElement>,
  'value' | 'children'
> &
  ValueFormatOptions & {
    value: unknown
    /** Custom content for an unformatted value, such as a record link. */
    renderValue?: () => JSX.Element
    format?: ValueFormat
    messages?: Partial<ValueDisplayMessages>
    /** The text alignment. Numbers and number formats align at the end. */
    align?: 'start' | 'end'
    /** Preserve line breaks and wrap long values. */
    multiline?: boolean
  }

/** A named read-only value that shares the surrounding Field associations. */
export function FieldValue(props: FieldValueProps) {
  const messages = resolveMessages(valueDisplayMessages, () => props.messages)
  const field = useContext(FieldContext)
  const generated = `field-value-${createUniqueId()}`
  const id = () => props.id || field?.baseControlId() || generated
  field?.registerControl(id)
  const rest = omit(
    props,
    'messages',
    'renderValue',
    'value',
    'format',
    'locale',
    'currency',
    'dateFormat',
    'timeFormat',
    'timeZone',
    'align',
    'multiline',
    'ref',
    ...nativeEventProps,
  )
  const events = ownedElementEvents(props)
  const align = () =>
    props.align ??
    (typeof props.value === 'number' ||
    typeof props.value === 'bigint' ||
    props.format?.startsWith('number-') ||
    props.format === 'currency'
      ? 'end'
      : undefined)
  return renderAfterRegistration(() => (
    <output
      {...rest}
      data-ui-align={align()}
      data-multiline={props.multiline ? '' : undefined}
      id={id()}
      aria-live={props['aria-live'] ?? 'off'}
      aria-invalid={
        props['aria-invalid'] ?? (field?.invalid() ? 'true' : undefined)
      }
      aria-describedby={
        [field?.describedBy(), props['aria-describedby']]
          .filter(Boolean)
          .join(' ') || undefined
      }
      class={styledClasses('ui-field-value', props.class)}
      ref={[props.ref, events]}
    >
      <Show
        when={props.format}
        keyed
        fallback={
          props.renderValue
            ? props.renderValue()
            : props.value == null || props.value === ''
              ? messages.emptyValue
              : // oxlint-disable-next-line typescript/no-base-to-string -- Unformatted values use the caller value's JavaScript string conversion.
                String(props.value)
        }
      >
        {(format) => (
          <ValueDisplay
            messages={props.messages}
            value={props.value}
            format={format}
            locale={props.locale}
            currency={props.currency}
            dateFormat={props.dateFormat}
            timeFormat={props.timeFormat}
            timeZone={props.timeZone}
          />
        )}
      </Show>
    </output>
  ))
}
