import { useLocale } from '../internal/locale'
import {
  createRenderEffect,
  createMemo,
  createSignal,
  createUniqueId,
  omit,
  onSettled,
  untrack,
} from 'solid-js'
import { Button } from './NativeFields'
import { Icon } from './Icon'
import { Popover } from './Popover'
import { RangeCalendar } from './Calendar'
import type { RangeCalendarProps, CalendarRange } from './Calendar'
import { calendarRangeValue } from '../internal/calendarRange'
import { createPickerFormEvents } from '../internal/pickerFormEvents'
import {
  createCompoundField,
  createCompoundFieldTarget,
} from '../internal/compoundField'
import {
  renderAfterRegistration,
  renderCompoundFieldRoot,
} from '../internal/fieldRendering'
import { resolveDatePickerMessages } from './dateMessages'
import type { DatePickerMessages } from './dateMessages'
import { dateFormatter } from '../utils/intlFormat'
import { parseDate } from '../utils/date'

export type DateRangePickerProps = Omit<
  RangeCalendarProps,
  'onValueChange' | 'ref' | 'label' | 'messages'
> & {
  label: string
  messages?: Partial<DatePickerMessages>
  name?: string
  id?: string
  invalid?: boolean
  clearLabel?: string
  'aria-describedby'?: string
  /** Format the accepted range, including a start with no end yet. */
  formatRange?: (range: CalendarRange, locale: string) => string
  onValueChange: (value: CalendarRange | undefined) => void
  ref?: (node: HTMLButtonElement) => void
}

/** One range grid inside the shared popup, with application-owned acceptance. */
export function DateRangePicker(props: DateRangePickerProps) {
  const scope = useLocale()
  const dir = () => props.direction ?? scope.dir()
  const messages = resolveDatePickerMessages(() => props.messages)
  const state = createCompoundField(props)
  const target = createCompoundFieldTarget({
    get id() {
      return props.id
    },
    get 'aria-label'() {
      return props.label
    },
    get 'aria-describedby'() {
      return props['aria-describedby']
    },
  })
  const generated = createUniqueId()
  const id = () => target.id ?? props.id ?? `date-range-${generated}`
  const value = createMemo(() => calendarRangeValue(props.value))
  const completed = createMemo(() => {
    const range = value()
    return range?.end ? `${range.start}/${range.end}` : undefined
  })
  const locked = () => state.disabled() || state.readonly()
  const [open, setOpen] = createSignal<boolean>((previous) => {
    const range = completed()
    return locked() || range ? false : (previous ?? false)
  })
  let trigger: HTMLButtonElement | undefined
  let calendar: HTMLDivElement | undefined
  let startInput: HTMLInputElement | undefined
  let endInput: HTMLInputElement | undefined
  const formEvents = createPickerFormEvents(
    undefined,
    () => startInput,
    () => endInput,
  )
  let alive = true
  let pendingFocus: { owned: boolean; previous: Element | null } | undefined
  onSettled(() => () => {
    alive = false
    pendingFocus = undefined
  })
  const display = createMemo(() => {
    const range = value()
    if (!range) return ''
    const locale = props.locale ?? scope.locale() ?? 'en-US'
    if (props.formatRange) return props.formatRange(range, locale)
    const formatter = dateFormatter(locale, {
      calendar: 'gregory',
      dateStyle: 'medium',
      timeZone: 'UTC',
    })
    return range.end
      ? formatter.formatRange(parseDate(range.start)!, parseDate(range.end)!)
      : `${formatter.format(parseDate(range.start))}…`
  })
  function focusAfterAcceptance() {
    const active = trigger?.ownerDocument.activeElement
    const owned =
      pendingFocus?.owned ?? Boolean(calendar?.contains(active ?? null))
    if (
      alive &&
      trigger?.isConnected &&
      !trigger.disabled &&
      owned &&
      (calendar?.contains(active ?? null) ||
        (active === trigger.ownerDocument.body &&
          pendingFocus?.previous &&
          !pendingFocus.previous.isConnected))
    )
      trigger.focus({ preventScroll: true })
    pendingFocus = undefined
  }
  createRenderEffect(completed, (range, previous) => {
    if (range && range !== previous) focusAfterAcceptance()
  })
  createRenderEffect(locked, (blocked) => {
    if (blocked) pendingFocus = undefined
  })
  const calendarProps = omit(
    props,
    'id',
    'name',
    'label',
    'messages',
    'invalid',
    'clearLabel',
    'aria-describedby',
    'ref',
    'onValueChange',
    'formatRange',
    'value',
  )
  return renderCompoundFieldRoot(() =>
    renderAfterRegistration(() => (
      <span
        dir={dir()}
        class="ui-date-range-picker ui-input-affix"
        data-ui=""
        data-ui-control-surface=""
        data-invalid={state.validationState() === 'invalid' ? '' : undefined}
        data-readonly={state.readonly() ? '' : undefined}
        data-disabled={state.disabled() ? '' : undefined}
      >
        <Popover
          locale={props.locale}
          dir={dir()}
          open={open()}
          onOpenChange={(next) =>
            untrack(() => {
              if (!next) {
                pendingFocus = undefined
                setOpen(false)
              } else if (!state.disabled() && !state.readonly()) setOpen(true)
            })
          }
        >
          <Popover.Trigger
            kind="embedded"
            as={Button}
            class="ui-affix-trigger"
            {...target}
            id={id()}
            aria-label={[props.label, display()].filter(Boolean).join(': ')}
            disabled={state.disabled()}
            aria-disabled={state.readonly() ? 'true' : undefined}
            aria-invalid={
              state.validationState() === 'invalid' ? 'true' : undefined
            }
            data-readonly={state.readonly() ? '' : undefined}
            ref={[
              untrack(() => props.ref),
              (node: HTMLButtonElement) => {
                trigger = node
              },
            ]}
          >
            <span>
              {props.label}
              {display() ? `: ${display()}` : ''}
            </span>
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Content
              class="ui-date-popup ui-date-range-popup"
              style={{ '--ui-calendar-month-count': props.numberOfMonths ?? 2 }}
              onOpenAutoFocus={(event) => {
                event.preventDefault()
                queueMicrotask(() =>
                  untrack(() => {
                    if (
                      alive &&
                      open() &&
                      !state.disabled() &&
                      !state.readonly()
                    )
                      (
                        calendar?.querySelector<HTMLElement>(
                          '[data-date][tabindex="0"]',
                        ) ?? calendar
                      )?.focus()
                  }),
                )
              }}
              onCloseAutoFocus={(event) => {
                const active = trigger?.ownerDocument.activeElement
                if (
                  active &&
                  active !== trigger?.ownerDocument.body &&
                  active !== trigger &&
                  !calendar?.contains(active)
                )
                  event.preventDefault()
              }}
            >
              <Popover.Title class="sr-only">
                {messages.calendarTitle(props.label)}
              </Popover.Title>
              <RangeCalendar
                {...calendarProps}
                messages={props.messages}
                value={value()}
                label={messages.calendarTitle(props.label)}
                disabled={state.disabled()}
                readonly={state.readonly()}
                ref={(node) => {
                  calendar = node
                }}
                onValueChange={(next) =>
                  untrack(() => {
                    if (state.disabled() || state.readonly()) return
                    const previous =
                      calendar?.ownerDocument.activeElement ?? null
                    pendingFocus = next.end
                      ? {
                          previous,
                          owned: Boolean(
                            previous && calendar?.contains(previous),
                          ),
                        }
                      : undefined
                    formEvents.commit(() => props.onValueChange(next))
                  })
                }
              />
            </Popover.Content>
          </Popover.Portal>
        </Popover>
        <Button
          kind="icon"
          class="ui-input-clear"
          data-ui-action="adornment"
          aria-label={props.clearLabel ?? messages.clearDate(props.label)}
          disabled={state.disabled() || state.readonly() || !value()}
          onClick={() => {
            if (state.disabled() || state.readonly()) return
            trigger?.focus({ preventScroll: true })
            formEvents.commit(() => props.onValueChange(undefined))
          }}
        >
          <Icon name="cross" />
        </Button>
        <input
          type="hidden"
          name={props.name}
          value={value()?.start ?? ''}
          disabled={state.disabled() || !value()}
          ref={(node) => {
            startInput = node
          }}
        />
        <input
          type="hidden"
          name={props.name}
          value={value()?.end ?? ''}
          disabled={state.disabled() || !value()}
          ref={(node) => {
            endInput = node
          }}
        />
      </span>
    )),
  )
}
