import { useLocaleScope } from '../internal/locale'
import { formatCalendarDay, localeTimeFormat } from '../internal/dateLocale'
import {
  createEditableDraft,
  createDraftValidity,
} from '../internal/editableDraft'
import {
  resolveDateTimePickerMessages,
  dateTimePickerMessages,
  type DateTimePickerMessages,
} from './dateMessages'
import {
  ControlSurface,
  type ControlDecorationProps,
} from '../internal/controlDecoration'
import {
  createEffect,
  createMemo,
  createSignal,
  createUniqueId,
  onCleanup,
  useContext,
  Show,
} from 'solid-js'
import { createPickerFormEvents } from '../internal/pickerFormEvents'
import { CalendarView } from './Calendar'
import {
  TimeSelection,
  type ClockValue,
  type TimeSelectionProps,
} from './TimeSelection'
import { Popover } from './Popover'
import { PopupCaret } from './PopupCaret'
import { usePopperContext } from '../vendor/kobalte/core/src/popper'
import { Button, IconButton, Input } from './NativeFields'
import { Icon } from './Icon'
import { createTimeZone } from '../internal/timeZone'
import { FieldContext } from '../internal/fieldContext'
import { ownsFocus } from '../internal/ownedFocus'
import { getElementDirection } from '../internal/renderedElement'
import { nativeEvents } from '../utils/nativeEvents'
import {
  dateTimeParts,
  formatTimeInput,
  normalizeInstant,
  parseTimeInput,
  resolveDateTimeInput,
  timeInputPattern,
} from '../utils/dateTime'
import {
  dateInputPattern,
  formatDateInput,
  parseDateInput,
  type DateInputFormat,
} from '../utils/dateFormat'
import { parseDate } from '../utils/date'
import type { TimeInputFormat, DateTimeDisambiguation } from '../utils/dateTime'

export type DateTimePickerProps = ControlDecorationProps & {
  messages?: Partial<DateTimePickerMessages>
  label: string
  /** Replaces the text field with a button that opens the picker. */
  triggerText?: string
  /** Accessible label for the clock inside the combined popup. */
  timeLabel?: string
  id?: string
  name?: string
  value?: string
  onValueChange: (value: string | undefined) => void
  onValidityChange?: (valid: boolean) => void
  dateFormat?: DateInputFormat
  timeFormat?: TimeInputFormat
  /** Defaults to a staged calendar and analog clock. The 'columns' view is deprecated. */
  timeView?: TimeSelectionProps['timeView']
  locale?: string
  direction?: 'ltr' | 'rtl'
  timeZone?: 'browser' | (string & {})
  /** Hide the time zone captions and the clear button beside the text input. */
  compact?: boolean
  disambiguation?: DateTimeDisambiguation
  min?: string
  max?: string
  startOfWeek?: number
  disabled?: boolean
  readonly?: boolean
  required?: boolean
  invalid?: boolean
  'aria-describedby'?: string
}

function DateTimeStagePosition(props: {
  open: boolean
  step?: 'date' | 'time'
}) {
  const { updatePosition } = usePopperContext()
  createEffect(
    () => props.step,
    (step, previous) => {
      if (!step || !previous) return
      let active = true
      // Reposition after the render flush and before the next paint.
      queueMicrotask(() => {
        if (active && props.open) void updatePosition()
      })
      return () => {
        active = false
      }
    },
  )
  return null
}

/** One instant input; calendar and clock edit a staged value until Apply. */
export function DateTimePicker(props: DateTimePickerProps) {
  const scope = useLocaleScope()
  const locale = () => props.locale ?? scope.locale()
  const dir = () => props.direction ?? scope.dir()
  const dateFormat = () =>
    props.dateFormat ?? (scope.localizedDefaults() ? 'locale' : undefined)
  const timeFormat = () =>
    props.timeFormat ??
    (scope.localizedDefaults() ? localeTimeFormat(locale()!) : undefined)
  const messages = resolveDateTimePickerMessages(() => props.messages)
  const field = useContext(FieldContext)
  const generated = createUniqueId()
  const errorId = createUniqueId()
  const popupErrorId = createUniqueId()
  const id = () => props.id ?? field?.baseControlId() ?? generated
  const disabled = () => props.disabled ?? field?.disabled()
  const readonly = () => props.readonly ?? field?.readonly()
  const zone = createTimeZone(() => props.timeZone, 'browser')
  const locked = createMemo(() => Boolean(disabled() || readonly() || !zone()))
  const datePattern = () => dateInputPattern(dateFormat(), locale())
  const timePattern = () => timeInputPattern(timeFormat())
  const accepted = createMemo(() =>
    props.value ? normalizeInstant(props.value) : undefined,
  )
  const bounds = createMemo(() => ({
    min: props.min ? normalizeInstant(props.min) : undefined,
    max: props.max ? normalizeInstant(props.max) : undefined,
  }))
  const display = () => {
    const value = accepted(),
      timeZone = zone()
    if (!value || !timeZone) return ''
    const parts = dateTimeParts(value, timeZone)
    return `${formatDateInput(parts.date, dateFormat(), locale())} ${formatTimeInput(parts, timeFormat(), locale())}`
  }
  const [draft, setDraft, presentation] = createEditableDraft(() => [
    display(),
    accepted(),
    zone(),
    datePattern(),
    timePattern(),
    locale(),
  ])
  const [open, setOpen] = createSignal(() => {
    // Close on a lock change or when the accepted presentation changes.
    locked()
    presentation()
    return false
  })
  const [step, setStep] = createSignal<'date' | 'time'>('date')
  const [stagePlacement, setStagePlacement] = createSignal<'top' | 'bottom'>()
  const [popupDate, setPopupDate] = createSignal('1970-01-01')
  const popupDateLabel = () =>
    formatCalendarDay(parseDate(popupDate())!, locale())
  const [clock, setClock] = createSignal<ClockValue>({
    hour: 0,
    minute: 0,
    second: 0,
  })
  function parseDraft(value: string) {
    const text = value.trim()
    // The supported numeric date grammar has a fixed width, including literals.
    // Splitting at its width also supports date patterns containing spaces.
    const width = datePattern().length
    if (!/\s/.test(text.charAt(width))) return undefined
    const date = parseDateInput(text.slice(0, width), dateFormat(), locale())
    const time = text.slice(width).trim()
    const parts = parseTimeInput(time, timeFormat(), locale())
    return date && parts ? { date, time, parts } : undefined
  }
  function candidate(date: string, time: string) {
    const timeZone = zone()
    return timeZone
      ? resolveDateTimeInput(
          date,
          time,
          timeZone,
          timeFormat(),
          locale(),
          props.disambiguation,
          accepted(),
        )
      : undefined
  }
  function inRange(value: string) {
    const { min, max } = bounds()
    return (!min || value >= min) && (!max || value <= max)
  }
  const invalid = createMemo(() => {
    if (!zone() || !draft().trim()) return false
    const parsed = parseDraft(draft())
    const value = parsed && candidate(parsed.date, parsed.time)
    return !value || !inRange(value)
  })
  let root: HTMLDivElement | undefined
  let input: HTMLInputElement | undefined
  let valueInput: HTMLInputElement | undefined
  const formEvents = createPickerFormEvents(
    () => input,
    () => valueInput,
  )
  let trigger: HTMLButtonElement | undefined
  let popup: HTMLDivElement | undefined
  let openingFocus: Element | null | undefined
  const [calendarRoot, setCalendarRoot] = createSignal<HTMLDivElement>()
  const [clockRoot, setClockRoot] = createSignal<HTMLDivElement>()
  const columns = () => props.timeView === 'columns'
  const direction = createMemo(
    () =>
      dir() ??
      (open() && !columns() && trigger
        ? getElementDirection(trigger)
        : undefined),
  )
  const showingTime = () => columns() || step() === 'time'
  const stageRoot = () =>
    !columns() && step() === 'time' ? clockRoot() : calendarRoot()
  createEffect(
    () => open() && !columns(),
    (staged) => {
      const view = trigger?.ownerDocument.defaultView
      if (!staged || !view) return
      let dayClick:
        Pick<MouseEvent, 'clientX' | 'clientY' | 'timeStamp'> | undefined
      let blockClick = false
      const prevent = (event: MouseEvent) => {
        event.preventDefault()
        event.stopImmediatePropagation()
      }
      const onPointerDown = (event: PointerEvent) => {
        // A second press can reach the dial or leave the popup while it
        // repositions. Consume that press before either surface sees it.
        blockClick = Boolean(
          dayClick &&
          step() === 'time' &&
          event.isPrimary &&
          event.button === 0 &&
          event.timeStamp - dayClick.timeStamp <= 500 &&
          Math.abs(event.clientX - dayClick.clientX) <= 4 &&
          Math.abs(event.clientY - dayClick.clientY) <= 4,
        )
        dayClick = undefined
        if (blockClick) prevent(event)
      }
      const onClick = (event: MouseEvent) => {
        if (event.detail === 0) return
        if (blockClick) {
          blockClick = false
          prevent(event)
          return
        }
        const target = event.target
        if (
          step() === 'date' &&
          target instanceof Element &&
          popup?.contains(target) &&
          target.closest('button[data-date]:not(:disabled)')
        )
          dayClick = {
            clientX: event.clientX,
            clientY: event.clientY,
            timeStamp: event.timeStamp,
          }
      }
      view.addEventListener('pointerdown', onPointerDown, true)
      view.addEventListener('click', onClick, true)
      return () => {
        view.removeEventListener('pointerdown', onPointerDown, true)
        view.removeEventListener('click', onClick, true)
      }
    },
  )
  let alive = true
  onCleanup(() => {
    alive = false
  })
  createDraftValidity({
    input: () => input,
    invalid,
    locked: () => Boolean(disabled() || readonly()),
    message: () =>
      messages.invalidDateTime || dateTimePickerMessages.invalidDateTime,
    nativeWhenLocked: 'preserve',
    onValidityChange: (valid) => props.onValidityChange?.(valid),
  })
  function restoreOutside(event: FocusEvent) {
    const next = event.relatedTarget
    if (next instanceof Node) {
      if (ownsFocus(root, next) || ownsFocus(popup, next)) return
    } else if (open()) {
      // Calendar redraws can remove the focused day before its replacement
      // receives focus. A null relatedTarget is not yet an outside transition.
      const previous = event.target instanceof Node ? event.target : undefined
      const document = previous?.ownerDocument
      queueMicrotask(() => {
        if (!alive || !document) return
        const active = document.activeElement
        if (ownsFocus(root, active) || ownsFocus(popup, active)) return
        if (
          open() &&
          previous &&
          !previous.isConnected &&
          active === document.body
        )
          return
        if (!invalid()) setDraft(display())
      })
      return
    }
    if (!invalid()) setDraft(display())
  }
  const events = nativeEvents<HTMLDivElement>({ focusout: restoreOutside })
  function change(value: string) {
    if (locked()) return
    setDraft(value)
    if (!value.trim()) {
      props.onValueChange(undefined)
      return
    }
    const parsed = parseDraft(value)
    const next = parsed && candidate(parsed.date, parsed.time)
    if (next && inRange(next)) props.onValueChange(next)
  }
  function changeOpen(value: boolean) {
    openingFocus = undefined
    if (value) {
      if (locked()) return
      // An adornment can open the popup while focus stays in the parent Sheet.
      if (!columns()) openingFocus = trigger?.ownerDocument.activeElement
      const timeZone = zone()!
      const base = dateTimeParts(
        accepted() ?? bounds().min ?? new Date().toISOString(),
        timeZone,
      )
      const parsed = parseDraft(draft())
      setPopupDate(parsed?.date ?? base.date)
      setClock({
        hour: parsed?.parts.hour ?? base.hour,
        minute: parsed?.parts.minute ?? base.minute,
        second: parsed?.parts.second ?? base.second,
      })
      setStagePlacement(undefined)
      setStep('date')
    }
    setOpen(value)
  }
  const popupCandidate = createMemo(() =>
    candidate(
      popupDate(),
      formatTimeInput(
        { date: popupDate(), ...clock(), millisecond: 0 },
        timeFormat(),
        locale(),
      ),
    ),
  )
  const popupValid = () => {
    const value = popupCandidate()
    return Boolean(value && inRange(value))
  }
  const boundDate = (side: 'min' | 'max') => {
    const value = bounds()[side],
      timeZone = zone()
    return value && timeZone ? dateTimeParts(value, timeZone).date : undefined
  }
  createEffect(
    () => ({ open: open(), step: step(), root: stageRoot() }),
    ({ open: isOpen, step: activeStep, root }) => {
      if (!isOpen || !root) return
      const beforeOpen = openingFocus
      openingFocus = undefined
      queueMicrotask(() => {
        if (
          !alive ||
          !open() ||
          locked() ||
          !root.isConnected ||
          step() !== activeStep
        )
          return
        const active = root.ownerDocument.activeElement
        if (
          active !== root.ownerDocument.body &&
          active !== trigger &&
          active !== input &&
          active !== beforeOpen &&
          !popup?.contains(active)
        )
          return
        const target =
          activeStep === 'date'
            ? (root.querySelector<HTMLElement>(
                `button[data-date="${popupDate()}"]:not(:disabled)`,
              ) ?? root.querySelector<HTMLElement>('[tabindex="0"]'))
            : root.querySelector<HTMLElement>(
                '[role="slider"], [role="option"][tabindex="0"]',
              )
        target?.focus({ preventScroll: !columns() })
      })
    },
  )
  function apply() {
    const value = popupCandidate()
    if (locked() || !value || !inRange(value)) return
    commit(value)
  }
  function commit(value: string | undefined) {
    const previous = popup?.ownerDocument.activeElement
    const owned = Boolean(previous && popup?.contains(previous))
    formEvents.commit(() => {
      props.onValueChange(value)
      setDraft(display())
    })
    const active = trigger?.ownerDocument.activeElement
    if (
      alive &&
      trigger?.isConnected &&
      !trigger.disabled &&
      owned &&
      (popup?.contains(active ?? null) ||
        (active === trigger.ownerDocument.body && !previous?.isConnected))
    )
      trigger.focus({ preventScroll: true })
    setOpen(false)
  }
  const zoneId = `${errorId}-zone`
  const zoneLabel = () => zone() ?? messages.pendingTimezone
  return (
    <div
      dir={dir()}
      class="ui-date-picker ui-datetime-picker"
      data-ui=""
      role="group"
      aria-label={props.label}
      ref={(node) => {
        root = node
        events(node)
      }}
    >
      <Show when={!field && props.triggerText === undefined}>
        <label for={id()} class="ui-label">
          {props.label}
        </label>
      </Show>
      <Popover
        locale={locale()}
        dir={dir()}
        open={open()}
        onOpenChange={changeOpen}
        placement={stagePlacement() ?? 'bottom'}
        flip={stagePlacement() === undefined}
      >
        <Show
          when={props.triggerText !== undefined}
          fallback={
            <ControlSurface
              class="ui-input-affix"
              decoration={props.decoration}
            >
              <Input
                id={id()}
                type="text"
                value={draft()}
                placeholder={`${datePattern()} ${timePattern()}`}
                disabled={disabled() || !zone()}
                readonly={readonly()}
                required={props.required}
                invalid={invalid() || (props.invalid ?? field?.invalid())}
                data-ui-invalid-input={invalid() ? '' : undefined}
                data-date-invalid={invalid() ? '' : undefined}
                aria-describedby={
                  [
                    props['aria-describedby'],
                    props.compact ? undefined : zoneId,
                    invalid() ? errorId : undefined,
                  ]
                    .filter(Boolean)
                    .join(' ') || undefined
                }
                ref={(node) => {
                  input = node
                }}
                onValueChange={(value, event) => {
                  if (!formEvents.isNotification(event)) change(value)
                }}
                onBlur={restoreOutside}
                onKeyDown={(event) => {
                  if (event.isComposing) return
                  if (event.key === 'ArrowDown' && event.altKey) {
                    event.preventDefault()
                    changeOpen(true)
                  }
                  if (event.key === 'Escape' && !open()) {
                    event.preventDefault()
                    event.stopPropagation()
                    setDraft(display())
                  }
                }}
              />
              <Show when={!props.compact}>
                <bdi
                  id={zoneId}
                  class="ui-input-affix-text"
                  title={zoneLabel()}
                >
                  {zoneLabel()}
                </bdi>
                <Button
                  kind="icon"
                  type="button"
                  class="ui-input-clear"
                  data-ui-action="adornment"
                  aria-label={messages.clearDate(props.label)}
                  disabled={locked() || (!draft() && !accepted())}
                  onClick={() => {
                    if (!locked()) {
                      input?.focus({ preventScroll: true })
                      formEvents.commit(() => change(''))
                    }
                  }}
                >
                  <Icon name="cross" />
                </Button>
              </Show>
              <Popover.Trigger
                kind="icon"
                type="button"
                class="ui-date-trigger"
                data-ui-action="adornment"
                disabled={locked()}
                aria-label={messages.openDateTimePicker(props.label)}
                ref={(node) => {
                  trigger = node
                }}
              >
                <PopupCaret>
                  <Icon name="calendar" />
                </PopupCaret>
              </Popover.Trigger>
            </ControlSurface>
          }
        >
          <Popover.Trigger
            kind="embedded"
            class="ui-date-trigger"
            id={id()}
            variant="ghost"
            data-ui-text="value"
            aria-label={props.label}
            aria-description={props.triggerText}
            aria-describedby={props['aria-describedby']}
            disabled={locked()}
            ref={(node) => {
              trigger = node
            }}
          >
            <span class="ui-truncate">{props.triggerText}</span>
            <PopupCaret automatic />
          </Popover.Trigger>
        </Show>
        <Popover.Portal>
          <Popover.Content
            class="ui-date-popup ui-datetime-popup"
            dir={direction()}
            data-time-view={props.timeView ?? 'clock'}
            ref={(node) => {
              popup = node
            }}
            onFocusOut={restoreOutside}
            onOpenAutoFocus={(event) => event.preventDefault()}
          >
            <Popover.Title class="sr-only">
              {messages.dateTimePickerTitle(props.label)}
            </Popover.Title>
            <DateTimeStagePosition
              open={open()}
              step={columns() ? undefined : step()}
            />
            <FieldContext value={null}>
              <div
                class="ui-datetime-stages"
                data-time-view={props.timeView ?? 'clock'}
              >
                <div hidden={!columns() && step() === 'time'}>
                  <CalendarView
                    messages={props.messages}
                    value={popupDate()}
                    initialMonth={popupDate()}
                    min={boundDate('min')}
                    max={boundDate('max')}
                    disabled={locked()}
                    locale={locale()}
                    timeZone={zone()}
                    startOfWeek={props.startOfWeek}
                    direction={direction()}
                    ref={setCalendarRoot}
                    onValueChange={(value) => {
                      if (!locked()) {
                        setPopupDate(value)
                        if (!columns()) {
                          if (!stagePlacement() && popup && trigger) {
                            const above =
                              popup.getBoundingClientRect().top <
                              trigger.getBoundingClientRect().top
                            setStagePlacement(above ? 'top' : 'bottom')
                          }
                          setStep('time')
                        }
                      }
                    }}
                  />
                </div>
                <div class="ui-datetime-time-stage" hidden={!showingTime()}>
                  <Show when={!columns() && step() === 'time'}>
                    <Button
                      type="button"
                      class="ui-datetime-date"
                      aria-label={`${messages.backToDate}, ${popupDateLabel()}`}
                      onClick={() => setStep('date')}
                    >
                      {popupDateLabel()}
                    </Button>
                  </Show>
                  <Show when={columns() ? 'columns' : step()} keyed>
                    {(stage) => (
                      <TimeSelection
                        value={clock()}
                        onValueChange={(value) => {
                          if (!locked()) setClock(value)
                        }}
                        timeView={stage === 'columns' ? 'columns' : 'clock'}
                        timeFormat={timeFormat()}
                        locale={locale()}
                        messages={props.messages}
                        label={props.timeLabel ?? messages.time}
                        disabled={locked()}
                        ref={setClockRoot}
                      />
                    )}
                  </Show>
                </div>
              </div>
              <Show when={!props.compact}>
                <span class="ui-help ui-datetime-zone">{zoneLabel()}</span>
              </Show>
              <span
                id={popupErrorId}
                class="ui-field-error"
                hidden={!showingTime() || popupValid()}
              >
                {messages.invalidDateTime}
              </span>
              <div class="ui-form-actions">
                <Show when={props.triggerText !== undefined && accepted()}>
                  <IconButton
                    type="button"
                    aria-label={messages.clearDate(props.label)}
                    onClick={() => {
                      if (!locked()) commit(undefined)
                    }}
                  >
                    <Icon name="cross" />
                  </IconButton>
                </Show>
                <Button type="button" onClick={() => setOpen(false)}>
                  {messages.cancelDateTime}
                </Button>
                <Button
                  type="button"
                  disabled={!showingTime() || locked() || !popupValid()}
                  aria-hidden={!showingTime() ? 'true' : undefined}
                  aria-describedby={!popupValid() ? popupErrorId : undefined}
                  onClick={apply}
                >
                  {messages.applyDateTime}
                </Button>
              </div>
            </FieldContext>
          </Popover.Content>
        </Popover.Portal>
      </Popover>
      <span id={errorId} class="ui-field-error" hidden={!invalid()}>
        {messages.invalidDateTime}
      </span>
      <Show when={props.name}>
        <input
          type="hidden"
          name={props.name}
          value={accepted() ?? ''}
          disabled={disabled()}
          ref={(node) => {
            valueInput = node
          }}
        />
      </Show>
    </div>
  )
}
