import { useLocaleScope } from '../internal/locale'
import { warnMixedControlProps } from '../internal/controlDiagnostics'
import {
  createEditableDraft,
  createDraftValidity,
} from '../internal/editableDraft'
import {
  resolveDatePickerMessages,
  datePickerMessages,
  type DatePickerMessages,
} from './dateMessages'
import type { ControlDecorationProps } from '../internal/controlDecoration'
import { ControlSurface } from '../internal/controlDecoration'
import { Icon } from './Icon'
import {
  createSignal,
  createMemo,
  onCleanup,
  createUniqueId,
  untrack,
  useContext,
  Show,
} from 'solid-js'
import { Calendar } from './Calendar'
import { Popover } from './Popover'
import { PopupCaret } from './PopupCaret'
import { Button, Input } from './NativeFields'
import { FieldContext } from '../internal/fieldContext'
import { createPickerFormEvents } from '../internal/pickerFormEvents'
import {
  dateInputPattern,
  formatDateInput,
  parseDateInput,
} from '../utils/dateFormat'
import type { DateInputFormat } from '../utils/dateFormat'
import { isDateWithinBounds, parseDate } from '../utils/date'
import type { CalendarProps } from './Calendar'

export type DatePickerProps = Pick<
  CalendarProps,
  | 'value'
  | 'min'
  | 'max'
  | 'isDateDisabled'
  | 'locale'
  | 'direction'
  | 'startOfWeek'
  | 'initialMonth'
> &
  ControlDecorationProps & {
    messages?: Partial<DatePickerMessages>
    label: string
    id?: string
    name?: string
    onValidityChange?: (valid: boolean) => void
    dateFormat?: DateInputFormat
    readonly?: boolean
    required?: boolean
    invalid?: boolean
    'aria-describedby'?: string
    clearLabel?: string
    disabled?: boolean
    onValueChange: (value: string | undefined) => void
  }

export function DatePicker(props: DatePickerProps) {
  const scope = useLocaleScope()
  const locale = () => props.locale ?? scope.locale()
  const dir = () => props.direction ?? scope.dir()
  const dateFormat = () =>
    props.dateFormat ?? (scope.localizedDefaults() ? 'locale' : undefined)
  warnMixedControlProps('DatePicker', props, ['value', 'defaultValue'])
  const messages = resolveDatePickerMessages(() => props.messages)
  const field = useContext(FieldContext)
  const generated = createUniqueId()
  const id = () => props.id ?? field?.baseControlId() ?? generated
  const disabled = () => props.disabled ?? field?.disabled()
  const readonly = () => props.readonly ?? field?.readonly()
  const display = () => formatDateInput(props.value, dateFormat(), locale())
  const pattern = () => dateInputPattern(dateFormat(), locale())
  const errorId = createUniqueId()
  const [draft, setDraft] = createEditableDraft(() => [
    display(),
    dateFormat(),
    locale(),
  ])
  const invalid = createMemo(() => {
    if (!draft().trim()) return false
    const parsed = parseDateInput(draft(), dateFormat(), locale())
    return !parsed || !accepted(parsed)
  })
  const locked = () => Boolean(disabled() || readonly())
  const [open, setOpen] = createSignal<boolean>((previous) =>
    locked() ? false : (previous ?? false),
  )
  const [initialMonth, setInitialMonth] = createSignal(
    untrack(() => props.value ?? props.initialMonth ?? '1970-01-01'),
  )
  let input: HTMLInputElement | undefined
  let valueInput: HTMLInputElement | undefined
  const formEvents = createPickerFormEvents(
    () => input,
    () => valueInput,
  )
  let trigger: HTMLButtonElement | undefined
  let alive = true
  onCleanup(() => {
    alive = false
  })
  let calendar: HTMLDivElement | undefined
  const displayPattern = () =>
    pattern().replace(/yyyy|dd/g, (token) => token.toUpperCase())
  const errorMessage = () => messages.invalidDate(displayPattern())
  createDraftValidity({
    input: () => input,
    invalid,
    locked: () => Boolean(disabled() || readonly()),
    message: () =>
      errorMessage() || datePickerMessages.invalidDate(displayPattern()),
    nativeWhenLocked: 'preserve',
    onValidityChange: (valid) => props.onValidityChange?.(valid),
  })
  function accepted(value: string) {
    return Boolean(
      parseDate(value) &&
      isDateWithinBounds(value, props.min, props.max) &&
      !props.isDateDisabled?.(value),
    )
  }
  function change(value: string) {
    if (disabled() || readonly()) return
    setDraft(value)
    const parsed = parseDateInput(value, dateFormat(), locale())
    const empty = !value.trim()
    const valid = empty || Boolean(parsed && accepted(parsed))
    if (valid) props.onValueChange(empty ? undefined : parsed)
  }
  return (
    <div
      dir={dir()}
      data-slot="date-picker-root"
      class="ui-date-picker"
      data-ui=""
    >
      <Show when={!field}>
        <label data-slot="date-picker-label" for={id()} class="ui-label">
          {props.label}
        </label>
      </Show>
      <Popover
        locale={locale()}
        dir={dir()}
        open={open()}
        onOpenChange={(value) => {
          if (disabled() || readonly()) return
          if (value) {
            const today = new Date()
            setInitialMonth(
              props.value ??
                props.initialMonth ??
                `${String(today.getFullYear()).padStart(4, '0')}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`,
            )
          }
          setOpen(value)
        }}
      >
        <ControlSurface
          data-slot="date-picker-surface"
          class="ui-input-affix"
          decoration={props.decoration}
        >
          <Input
            data-slot="date-picker-input"
            id={id()}
            type="text"
            data-date-invalid={invalid() ? '' : undefined}
            data-ui-invalid-input={invalid() ? '' : undefined}
            value={draft()}
            placeholder={pattern().replace(/yyyy|dd/g, (token) =>
              token.toUpperCase(),
            )}
            invalid={invalid() || (props.invalid ?? field?.invalid())}
            aria-describedby={
              [props['aria-describedby'], invalid() ? errorId : undefined]
                .filter(Boolean)
                .join(' ') || undefined
            }
            disabled={disabled()}
            readonly={readonly()}
            required={props.required}
            ref={(node) => {
              input = node
            }}
            onValueChange={(value, event) => {
              if (!formEvents.isNotification(event)) change(value)
            }}
            onBlur={() => {
              if (!invalid()) setDraft(display())
            }}
            onKeyDown={(event) => {
              if (event.isComposing) return
              if (event.key === 'Escape' && !open()) {
                event.preventDefault()
                event.stopPropagation()
                setDraft(display())
              }
            }}
          />
          <Button
            kind="icon"
            data-slot="date-picker-clear-button"
            type="button"
            class="ui-input-clear"
            data-ui-action="adornment"
            aria-label={props.clearLabel ?? messages.clearDate(props.label)}
            disabled={disabled() || readonly() || (!draft() && !props.value)}
            onClick={() => {
              if (disabled() || readonly()) return
              input?.focus({ preventScroll: true })
              formEvents.commit(() => change(''))
            }}
          >
            <Icon name="cross" />
          </Button>
          <Popover.Trigger
            kind="icon"
            data-slot="date-picker-trigger"
            ref={(node) => {
              trigger = node
            }}
            type="button"
            disabled={disabled() || readonly()}
            class="ui-date-trigger"
            data-ui-action="adornment"
            aria-label={messages.openCalendar(props.label)}
          >
            <PopupCaret>
              <Icon name="calendar" />
            </PopupCaret>
          </Popover.Trigger>
        </ControlSurface>
        <Popover.Portal>
          <Popover.Content
            data-slot="date-picker-content"
            class="ui-date-popup"
            onOpenAutoFocus={(event) => {
              event.preventDefault()
              queueMicrotask(() => {
                if (!alive || !open() || disabled() || readonly()) return
                const target =
                  calendar?.querySelector<HTMLButtonElement>(
                    '[tabindex="0"]',
                  ) ?? calendar
                if (target?.isConnected) target.focus()
              })
            }}
          >
            <Popover.Title data-slot="date-picker-title" class="sr-only">
              {messages.calendarTitle(props.label)}
            </Popover.Title>
            <Calendar
              messages={props.messages}
              value={props.value}
              initialMonth={initialMonth()}
              min={props.min}
              max={props.max}
              disabled={disabled()}
              isDateDisabled={props.isDateDisabled}
              locale={locale()}
              direction={dir()}
              startOfWeek={props.startOfWeek}
              ref={(node) => {
                calendar = node
              }}
              onValueChange={(value) => {
                if (disabled() || readonly()) return
                if (!accepted(value)) return
                const previousFocus = calendar?.ownerDocument.activeElement
                const ownedFocus = Boolean(
                  previousFocus && calendar?.contains(previousFocus),
                )
                formEvents.commit(() => {
                  props.onValueChange(value)
                  // Keep owned focus inside the parent before the selected day disappears.
                  // A caller that focuses another control keeps that explicit choice.
                  const active = trigger?.ownerDocument.activeElement
                  if (
                    alive &&
                    trigger?.isConnected &&
                    !trigger.disabled &&
                    ownedFocus &&
                    (calendar?.contains(active ?? null) ||
                      (active === trigger.ownerDocument.body &&
                        !previousFocus?.isConnected))
                  )
                    trigger.focus({ preventScroll: true })
                  setDraft(display())
                  setOpen(false)
                })
              }}
            />
          </Popover.Content>
        </Popover.Portal>
      </Popover>
      <Show when={props.name}>
        <input
          data-slot="date-picker-hidden-input"
          type="hidden"
          name={props.name}
          value={props.value ?? ''}
          disabled={disabled()}
          ref={(node) => {
            valueInput = node
          }}
        />
      </Show>
      <span
        data-slot="date-picker-error"
        id={errorId}
        class="ui-field-error"
        hidden={!invalid()}
      >
        {errorMessage()}
      </span>
    </div>
  )
}
