import { getElementDirection, useLocaleScope } from '../internal/locale'
import { localeTimeFormat } from '../internal/dateLocale'
import { warnMixedControlProps } from '../internal/controlDiagnostics'
import {
  createEditableDraft,
  createDraftValidity,
} from '../internal/editableDraft'
import {
  createMemo,
  createSignal,
  createUniqueId,
  onCleanup,
  Show,
  useContext,
} from 'solid-js'
import { createPickerFormEvents } from '../internal/pickerFormEvents'
import {
  ControlSurface,
  type ControlDecorationProps,
} from '../internal/controlDecoration'
import { FieldContext } from '../internal/fieldContext'
import { iconClock } from '../icons/controls'
import {
  formatTimeInput,
  parseTimeInput,
  timeInputPattern,
  type TimeInputFormat,
} from '../utils/dateTime'
import { Button, Input } from './NativeFields'
import { Icon } from './Icon'
import { Popover } from './Popover'
import { PopupCaret } from './PopupCaret'
import { TimeSelection, type TimeSelectionProps } from './TimeSelection'
import {
  resolveTimePickerMessages,
  timePickerMessages,
  type TimePickerMessages,
} from './dateMessages'

export type TimePickerProps = ControlDecorationProps & {
  messages?: Partial<TimePickerMessages>
  label: string
  id?: string
  name?: string
  value?: string
  onValueChange: (value: string | undefined) => void
  onValidityChange?: (valid: boolean) => void
  /** Defaults to 'clock'. The 'columns' view is deprecated. */
  timeView?: TimeSelectionProps['timeView']
  timeFormat?: TimeInputFormat
  locale?: string
  direction?: 'ltr' | 'rtl'
  min?: string
  max?: string
  disabled?: boolean
  readonly?: boolean
  required?: boolean
  invalid?: boolean
  'aria-describedby'?: string
  clearLabel?: string
}

const pad = (value: number) => String(value).padStart(2, '0')
type Clock = { hour: number; minute: number; second?: number }
function canonicalParts(value: string | undefined): Clock | undefined {
  if (value === undefined) return undefined
  if (!/^[0-9]{2}:[0-9]{2}(?::[0-9]{2})?$/.test(value))
    throw new RangeError(
      'Time value requires HH:mm or HH:mm:ss without a timezone',
    )
  const parsed = parseTimeInput(
    value,
    value.length === 8 ? 'HH:mm:ss' : 'HH:mm',
  )
  if (!parsed)
    throw new RangeError('Time value must contain a valid clock time')
  return parsed
}
function seconds(value: Clock) {
  return value.hour * 3600 + value.minute * 60 + (value.second ?? 0)
}
function format(value: Clock, pattern: TimeInputFormat, locale?: string) {
  return formatTimeInput(
    { date: '1970-01-01', ...value, second: value.second ?? 0, millisecond: 0 },
    pattern,
    locale,
  )
}

export function TimePicker(props: TimePickerProps) {
  const scope = useLocaleScope()
  const locale = () => props.locale ?? scope.locale()
  const dir = () => props.direction ?? scope.dir()
  const timeFormat = () =>
    props.timeFormat ??
    (scope.localizedDefaults() ? localeTimeFormat(locale()!) : undefined)
  warnMixedControlProps('TimePicker', props, ['value', 'defaultValue'])
  const messages = resolveTimePickerMessages(() => props.messages)
  const field = useContext(FieldContext)
  const generated = createUniqueId()
  const errorId = createUniqueId()
  const id = () => props.id ?? field?.baseControlId() ?? generated
  const disabled = () => props.disabled ?? field?.disabled()
  const readonly = () => props.readonly ?? field?.readonly()
  const pattern = () => timeInputPattern(timeFormat())
  const accepted = createMemo(() => canonicalParts(props.value))
  const bounds = createMemo(() => ({
    min: canonicalParts(props.min),
    max: canonicalParts(props.max),
  }))
  const display = () => {
    const value = accepted()
    return value ? format(value, pattern(), locale()) : ''
  }
  const [draft, setLocalDraft] = createEditableDraft(() => [
    display(),
    timeFormat(),
    locale(),
  ])
  function withPrecision(value: Clock): Clock {
    return { ...value, second: value.second ?? accepted()?.second }
  }
  function inRange(value: Clock) {
    const { min, max } = bounds()
    return (
      (!min || seconds(value) >= seconds(min)) &&
      (!max || seconds(value) <= seconds(max))
    )
  }
  const invalid = createMemo(() => {
    if (!draft().trim()) return false
    const parsed = parseTimeInput(draft(), pattern(), locale())
    return !parsed || !inRange(withPrecision(parsed))
  })
  const localInvalid = invalid
  const error = () => messages.invalidTime(pattern())
  let input: HTMLInputElement | undefined
  let valueInput: HTMLInputElement | undefined
  const formEvents = createPickerFormEvents(
    () => input,
    () => valueInput,
  )
  let trigger: HTMLButtonElement | undefined
  let popup: HTMLDivElement | undefined
  let alive = true
  onCleanup(() => {
    alive = false
  })
  createDraftValidity({
    input: () => input,
    invalid: localInvalid,
    locked: () => Boolean(disabled() || readonly()),
    message: () => error() || timePickerMessages.invalidTime(pattern()),
    nativeWhenLocked: 'preserve',
    onValidityChange: (valid) => props.onValidityChange?.(valid),
  })
  const locked = () => Boolean(disabled() || readonly())
  const [open, setOpen] = createSignal<boolean>((previous) =>
    locked() ? false : (previous ?? false),
  )
  const [hour, setHour] = createSignal(0)
  const [minute, setMinute] = createSignal(0)
  const [second, setSecond] = createSignal(0)
  function change(value: string) {
    if (disabled() || readonly()) return
    setLocalDraft(value)
    if (!value.trim()) {
      props.onValueChange(undefined)
      return
    }
    const parsed = parseTimeInput(value, pattern(), locale())
    if (!parsed) return
    const next = withPrecision(parsed)
    if (!inRange(next)) return
    props.onValueChange(
      `${pad(next.hour)}:${pad(next.minute)}${next.second === undefined ? '' : ':' + pad(next.second)}`,
    )
  }
  function changeOpen(value: boolean) {
    if (value && (disabled() || readonly())) return
    if (value) {
      const seed = parseTimeInput(draft(), pattern(), locale()) ??
        accepted() ??
        bounds().min ?? { hour: 0, minute: 0 }
      setHour(seed.hour)
      setMinute(seed.minute)
      setSecond(seed.second ?? accepted()?.second ?? 0)
    }
    setOpen(value)
  }
  const selected = () => ({
    hour: hour(),
    minute: minute(),
    second: pattern().includes(':ss') ? second() : accepted()?.second,
  })
  function apply() {
    if (disabled() || readonly() || !inRange(selected())) return
    const previousFocus = popup?.ownerDocument.activeElement
    const owned = Boolean(previousFocus && popup?.contains(previousFocus))
    formEvents.commit(() => {
      change(format(selected(), pattern(), locale()))
      setLocalDraft(display())
    })
    const active = trigger?.ownerDocument.activeElement
    if (
      alive &&
      trigger?.isConnected &&
      !trigger.disabled &&
      owned &&
      (popup?.contains(active ?? null) ||
        (active === trigger.ownerDocument.body && !previousFocus?.isConnected))
    )
      trigger.focus({ preventScroll: true })
    setOpen(false)
  }
  return (
    <div
      dir={dir()}
      data-slot="time-picker-root"
      class="ui-date-picker ui-time-picker"
      data-ui=""
    >
      <Show when={!field}>
        <label data-slot="time-picker-label" for={id()} class="ui-label">
          {props.label}
        </label>
      </Show>
      <Popover
        locale={locale()}
        dir={dir()}
        open={open()}
        onOpenChange={changeOpen}
        overlap={props.timeView !== 'columns'}
      >
        <ControlSurface
          data-slot="time-picker-surface"
          class="ui-input-affix"
          decoration={props.decoration}
        >
          <Input
            data-slot="time-picker-input"
            id={id()}
            type="text"
            value={draft()}
            placeholder={pattern()}
            disabled={disabled()}
            readonly={readonly()}
            required={props.required ?? field?.required()}
            invalid={localInvalid() || (props.invalid ?? field?.invalid())}
            data-ui-invalid-input={localInvalid() ? '' : undefined}
            data-date-invalid={localInvalid() ? '' : undefined}
            aria-describedby={
              [props['aria-describedby'], localInvalid() ? errorId : undefined]
                .filter(Boolean)
                .join(' ') || undefined
            }
            ref={(node) => {
              input = node
            }}
            onValueChange={(value, event) => {
              if (!formEvents.isNotification(event)) change(value)
            }}
            onBlur={() => {
              if (!invalid()) setLocalDraft(display())
            }}
            onKeyDown={(event) => {
              if (event.isComposing) return
              if (
                event.key === 'ArrowDown' &&
                event.altKey &&
                !disabled() &&
                !readonly()
              ) {
                event.preventDefault()
                changeOpen(true)
              }
              if (event.key === 'Escape' && !open()) {
                event.preventDefault()
                event.stopPropagation()
                setLocalDraft(display())
              }
            }}
          />
          <Button
            kind="icon"
            data-slot="time-picker-clear-button"
            type="button"
            class="ui-input-clear"
            data-ui-action="adornment"
            aria-label={props.clearLabel ?? messages.clearTime(props.label)}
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
            data-slot="time-picker-trigger"
            type="button"
            class="ui-date-trigger"
            data-ui-action="adornment"
            disabled={disabled() || readonly()}
            aria-label={messages.openTimePicker(props.label)}
            ref={(node) => {
              trigger = node
            }}
          >
            <PopupCaret>
              <Icon glyph={iconClock} />
            </PopupCaret>
          </Popover.Trigger>
        </ControlSurface>
        <Popover.Portal>
          <Popover.Content
            data-slot="time-picker-content"
            data-time-view={props.timeView ?? 'clock'}
            dir={
              dir() ??
              (props.timeView !== 'columns' && trigger
                ? getElementDirection(trigger)
                : undefined)
            }
            class="ui-date-popup ui-time-popup"
            ref={(node) => {
              popup = node
            }}
            onOpenAutoFocus={(event) => {
              event.preventDefault()
              queueMicrotask(() => {
                if (alive && open() && !disabled() && !readonly())
                  popup
                    ?.querySelector<HTMLElement>(
                      '[role=slider], [role=option][tabindex="0"]',
                    )
                    ?.focus({ preventScroll: props.timeView !== 'columns' })
              })
            }}
          >
            <Popover.Title data-slot="time-picker-title">
              {messages.timePickerTitle(props.label)}
            </Popover.Title>
            <FieldContext value={null}>
              <TimeSelection
                value={{ hour: hour(), minute: minute(), second: second() }}
                timeView={props.timeView}
                timeFormat={timeFormat()}
                locale={locale()}
                messages={props.messages}
                disabled={disabled()}
                readonly={readonly()}
                label={props.label}
                onValueChange={(value) => {
                  setHour(value.hour)
                  setMinute(value.minute)
                  setSecond(value.second)
                }}
              />
              <Button
                data-slot="time-picker-apply-button"
                type="button"
                disabled={disabled() || readonly() || !inRange(selected())}
                onClick={apply}
              >
                {messages.applyTime}
              </Button>
            </FieldContext>
          </Popover.Content>
        </Popover.Portal>
      </Popover>
      <Show when={props.name}>
        <input
          data-slot="time-picker-hidden-input"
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
        data-slot="time-picker-error"
        id={errorId}
        class="ui-field-error"
        hidden={!localInvalid()}
      >
        {error()}
      </span>
    </div>
  )
}
