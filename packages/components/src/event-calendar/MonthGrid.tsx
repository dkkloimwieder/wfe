import {
  createEffect,
  createMemo,
  createSignal,
  createUniqueId,
  For,
  onSettled,
  Show,
} from 'solid-js'
import { Badge } from '../components/Display'
import { Button } from '../components/NativeFields'
import {
  getElementDirection,
  isKeyboardReachable,
} from '../internal/renderedElement'
import { dateValue, isSupportedDateYear } from '../utils/date'
import { dateFormatter, numberFormatter } from '../utils/intlFormat'
import { navigateDay } from '../vendor/corvu-calendar/navigation'
import type { useCalendarContext } from './EventCalendar'
import { layoutCalendarMonth } from './month'
import type { calendarMonth } from './month'
import { EventButton } from './EventButton'
import { CalendarEditPreview } from './EditPreview'
import { DayEvents, EventOverflow } from './EventList'
import { dayLabel } from './period'

type Calendar = ReturnType<typeof useCalendarContext>

const columns = [0, 1, 2, 3, 4, 5, 6]
const rows = [0, 1, 2, 3, 4, 5]

export function MonthGrid(props: {
  month: ReturnType<typeof calendarMonth>
  help: string
  calendar: Calendar
}) {
  const calendar = props.calendar
  const { messages } = calendar
  const [focus, setFocus] = createSignal<{ date: string; anchor?: string }>()
  const [budget, setBudget] = createSignal(1)
  const [compactMode, setCompactMode] = createSignal(false)
  const [gridFocused, setGridFocused] = createSignal(false)
  const [popup, setPopup] = createSignal<{
    day: string
    anchor: HTMLButtonElement
  }>()
  const popupId = `event-calendar-more-${createUniqueId()}`
  const weeks = createMemo(() =>
    layoutCalendarMonth(props.month, calendar.intervals(), budget()),
  )
  const previewLanes = createMemo(() => {
    const intervals = calendar.previewIntervals()
    const proposal = calendar.preview()
    if (!intervals || !proposal) return
    const layout = layoutCalendarMonth(props.month, intervals, budget())
    const lanes = new Map<string, number>()
    const sourceLane =
      weeks()
        .flat()
        .flatMap((day) => day.chips)
        .find((chip) => chip.event.id === proposal.id)?.lane ?? 0
    for (const week of layout) {
      week.forEach((day, index) => {
        const chip = day.chips.find(({ event }) => event.id === proposal.id)
        if (chip)
          for (const covered of week.slice(index, index + chip.span))
            lanes.set(covered.key, chip.lane)
        else if (
          !lanes.has(day.key) &&
          day.events.some(({ event }) => event.id === proposal.id)
        )
          lanes.set(day.key, sourceLane)
      })
    }
    return lanes
  })
  const days = createMemo(
    () =>
      new Map(
        weeks()
          .flat()
          .map((day) => [day.key, day]),
      ),
  )
  const focusedDate = () => {
    const current = focus()
    return current && current.anchor === calendar.date()
      ? current.date
      : calendar.date()
  }
  const listDay = () =>
    compactMode() && calendar.interaction()?.canSelect()
      ? focusedDate()
      : calendar.date()
  const selectedDay = () => days().get(listDay() ?? '')
  const openDay = () => days().get(popup()?.day ?? '')
  const formatDay = (day: Date) => dayLabel(day, calendar.locale())
  const number = (count: number) =>
    numberFormatter(calendar.locale(), {}).format(count)
  let viewport!: HTMLDivElement
  let row!: HTMLDivElement
  let measureUnit!: HTMLSpanElement
  let compactList!: HTMLElement
  let lastFocused: HTMLElement | undefined
  let pendingFocus: { day: string; origin: HTMLElement } | undefined
  let alive = true
  let layout = ''
  const compact = () =>
    compactList?.ownerDocument.defaultView
      ?.getComputedStyle(compactList)
      .getPropertyValue('--_ui-event-calendar-compact')
      .trim() === '1'
  const dayTarget = (day = focusedDate()) => {
    if (!day) return
    const cell = viewport.querySelector<HTMLElement>(
      `[data-calendar-day="${day}"]`,
    )
    return (
      cell?.querySelector<HTMLButtonElement>('button[data-date]:enabled') ??
      cell
    )
  }
  const hasDateButton = () =>
    Boolean(days().get(focusedDate() ?? '')?.events.length)
  function recoverFocus() {
    if (!alive || !lastFocused || !viewport.isConnected) return
    const doc = viewport.ownerDocument
    const active = doc.activeElement
    if (active !== doc.body && active !== lastFocused) return
    const request = pendingFocus
    if (request && request.day === calendar.date()) {
      pendingFocus = undefined
      if (active === request.origin || !request.origin.isConnected) {
        dayTarget(request.day)?.focus()
        return
      }
    }
    if (isKeyboardReachable(lastFocused)) return
    const calendarDay =
      lastFocused.dataset.date ??
      lastFocused.closest<HTMLElement>('[data-calendar-day]')?.dataset
        .calendarDay
    ;(dayTarget(calendarDay) ?? dayTarget())?.focus({ preventScroll: true })
  }
  onSettled(() => {
    const header = row.querySelector('.ui-event-calendar-day-header')!
    const measure = () => {
      if (!alive) return
      const height = row.getBoundingClientRect().height
      const unit = measureUnit.getBoundingClientRect().height
      const narrow = compact()
      const headerHeight = header.getBoundingClientRect().height
      const size = `${viewport.offsetWidth}:${height}:${unit}:${headerHeight}:${narrow}`
      if (layout !== size) {
        layout = size
        calendar.interaction()?.layoutChanged()
      }
      setCompactMode(narrow)
      if (height && unit && !narrow) {
        // The heading and a separate overflow line always get space.
        setBudget(Math.max(0, Math.floor((height - headerHeight) / unit) - 1))
      }
      recoverFocus()
    }
    const observer =
      typeof ResizeObserver === 'undefined'
        ? undefined
        : new ResizeObserver(measure)
    observer?.observe(row)
    observer?.observe(measureUnit)
    observer?.observe(header)
    observer?.observe(viewport)
    measure()
    return () => {
      alive = false
      observer?.disconnect()
    }
  })
  createEffect(weeks, () => {
    queueMicrotask(() => {
      if (!alive) return
      const current = popup()
      if (current && !isKeyboardReachable(current.anchor)) setPopup(undefined)
      recoverFocus()
    })
  })
  createEffect(
    () => props.month.range.active.start,
    () => setPopup(undefined),
  )

  function focusDay(value: string, anchor?: string) {
    setFocus({ date: value, anchor })
    queueMicrotask(() => {
      if (alive && focusedDate() === value) dayTarget(value)?.focus()
    })
  }
  function keydown(
    event: KeyboardEvent & { currentTarget: HTMLDivElement },
    day: Date,
  ) {
    if (
      event.target !== event.currentTarget &&
      !(
        event.target instanceof Element &&
        event.target.matches('button[data-date]')
      )
    )
      return
    const interaction = calendar.interaction()
    const point = { day: dateValue(day) }
    if (interaction?.selectionKey(event, point)) return
    if (
      !event.defaultPrevented &&
      event.target === event.currentTarget &&
      !interaction?.canSelect() &&
      (event.key === 'Enter' || event.key === ' ') &&
      isSupportedDateYear(day.getUTCFullYear())
    ) {
      event.preventDefault()
      calendar.goToDate(point.day)
      return
    }
    const next = navigateDay(
      day,
      event.key,
      event.shiftKey,
      calendar.firstDay(),
      (calendar.direction() ?? getElementDirection(event.currentTarget)) ===
        'rtl',
      (target) => !isSupportedDateYear(target.getUTCFullYear()),
    )
    if (!next) return
    event.preventDefault()
    pendingFocus = undefined
    const value = dateValue(next)
    if (
      event.shiftKey &&
      days().has(value) &&
      interaction?.extendSelection(point, { day: value })
    ) {
      focusDay(value, calendar.date())
      return
    }
    if (
      value.slice(0, 7) === calendar.date()?.slice(0, 7) ||
      ((event.key === 'Home' || event.key === 'End') && days().has(value))
    ) {
      focusDay(value, calendar.date())
      return
    }
    pendingFocus = { day: value, origin: event.target as HTMLElement }
    calendar.goToDate(value)
  }
  function toggleDay(anchor: HTMLButtonElement, day: string) {
    if (popup()?.anchor === anchor) {
      setPopup(undefined)
    } else {
      anchor.focus({ preventScroll: true })
      setPopup({ day, anchor })
    }
  }
  function selectDay(day: string) {
    calendar.goToDate(day)
    queueMicrotask(() => {
      if (!alive) return
      const target = dayTarget(day)
      if (target instanceof HTMLButtonElement) toggleDay(target, day)
    })
  }

  return (
    <div
      class="ui-event-calendar-viewport"
      data-slot="event-calendar-viewport"
      ref={(node) => {
        viewport = node
      }}
      onFocusIn={(event) => {
        // Solid also delivers focus events from the overflow portal here.
        const target = event.target as HTMLElement
        if (viewport.contains(target)) lastFocused = target
      }}
      onFocusOut={(event) => {
        if (
          event.relatedTarget &&
          !viewport.contains(event.relatedTarget as Node)
        ) {
          lastFocused = undefined
          pendingFocus = undefined
        }
      }}
    >
      <span
        class="ui-event-calendar-measure"
        aria-hidden="true"
        ref={(node) => {
          measureUnit = node
        }}
      />
      <div
        class="ui-event-calendar-grid"
        data-slot="event-calendar-month"
        role="grid"
        aria-multiselectable={
          calendar.interaction()?.canSelect() ? 'true' : undefined
        }
        aria-label={calendar.title()}
        aria-describedby={props.help}
        tabindex={hasDateButton() || gridFocused() ? undefined : 0}
        onFocusIn={(event) => {
          setGridFocused(true)
          if (event.target === event.currentTarget) dayTarget()?.focus()
        }}
        onFocusOut={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node | null))
            setGridFocused(false)
        }}
      >
        <div class="ui-event-calendar-weekdays" role="row">
          <For each={columns}>
            {(index) => (
              <div
                class="ui-event-calendar-weekday"
                data-slot="event-calendar-date-header"
                role="columnheader"
                aria-label={dateFormatter(calendar.locale(), {
                  weekday: 'long',
                  timeZone: 'UTC',
                }).format(props.month.weeks[0]![index])}
              >
                {dateFormatter(calendar.locale(), {
                  weekday: 'short',
                  timeZone: 'UTC',
                }).format(props.month.weeks[0]![index])}
              </div>
            )}
          </For>
        </div>
        <For each={rows}>
          {(index) => (
            <div
              class="ui-event-calendar-week"
              role="row"
              ref={(node) => {
                if (index === 0) row = node
              }}
            >
              <For each={props.month.weeks[index]}>
                {(date, column) => {
                  const key = dateValue(date)
                  const supported = isSupportedDateYear(date.getUTCFullYear())
                  const day = () => weeks()[index]![column()]!
                  const chips = createMemo(
                    () =>
                      new Map(day().chips.map((chip) => [chip.event.id, chip])),
                  )
                  const selected = () => listDay() === key
                  const selectedRange = () =>
                    calendar.selectedCell({ day: key })
                  const previewLane = () => previewLanes()?.get(key)
                  const today = () => calendar.todayDate() === key
                  const label = () => formatDay(date)
                  const count = () => day().events.length
                  const hasEventsButton = () => supported && count() > 0
                  const title = () =>
                    count()
                      ? `${label()}, ${messages.eventCount(number(count()))}`
                      : label()
                  return (
                    <div
                      role="gridcell"
                      tabindex={supported ? -1 : undefined}
                      aria-label={count() ? undefined : label()}
                      aria-current={
                        today() && !hasEventsButton() ? 'date' : undefined
                      }
                      onFocusIn={(event) => {
                        if (
                          event.target === event.currentTarget ||
                          (event.target instanceof Element &&
                            event.target.matches('button[data-date]'))
                        )
                          setFocus({ date: key, anchor: calendar.date() })
                      }}
                      onKeyDown={(event) => keydown(event, date)}
                      onClick={(event) => {
                        if (
                          !supported ||
                          event.defaultPrevented ||
                          event.target.closest(
                            'button, [data-event-id], [data-calendar-editable]',
                          )
                        )
                          return
                        if (
                          calendar
                            .interaction()
                            ?.selectPoint({ day: key }, true)
                        )
                          event.currentTarget.focus({ preventScroll: true })
                      }}
                      aria-selected={
                        (selectedRange() ?? selected()) ? 'true' : 'false'
                      }
                      data-slot="event-calendar-day"
                      data-calendar-day={key}
                      data-calendar-edit-cell={
                        calendar.interaction() ? '' : undefined
                      }
                      data-calendar-selected={selectedRange() ? '' : undefined}
                      class="ui-event-calendar-day"
                      data-outside={
                        date < props.month.start || date >= props.month.end
                          ? ''
                          : undefined
                      }
                    >
                      <Show when={selectedRange()}>
                        <CalendarEditPreview part="month" selection />
                      </Show>
                      <Show when={previewLane() !== undefined}>
                        <CalendarEditPreview
                          part="month"
                          style={{
                            '--_ui-preview-lane': previewLane(),
                          }}
                        />
                      </Show>
                      <div class="ui-event-calendar-day-header">
                        <Show
                          when={hasEventsButton()}
                          fallback={
                            <span
                              class="ui-event-calendar-date"
                              data-ui-action=""
                              data-selected={selected() ? '' : undefined}
                            >
                              {number(date.getUTCDate())}
                            </span>
                          }
                        >
                          <Button
                            kind="embedded"
                            type="button"
                            variant="ghost"
                            class="ui-event-calendar-date"
                            data-slot="event-calendar-date-trigger"
                            data-date={key}
                            data-selected={selected() ? '' : undefined}
                            tabindex={focusedDate() === key ? 0 : -1}
                            aria-label={title()}
                            aria-current={today() ? 'date' : undefined}
                            aria-haspopup="dialog"
                            aria-expanded={
                              popup()?.anchor.dataset.date === key
                                ? 'true'
                                : 'false'
                            }
                            aria-controls={
                              popup()?.anchor.dataset.date === key
                                ? popupId
                                : undefined
                            }
                            onClick={(event) => {
                              if (!event.defaultPrevented) selectDay(key)
                            }}
                          >
                            {number(date.getUTCDate())}
                          </Button>
                          <span
                            class="ui-event-calendar-dots"
                            aria-hidden="true"
                          >
                            <Badge>{number(count())}</Badge>
                          </span>
                        </Show>
                      </div>
                      <For each={[...chips().keys()]}>
                        {(id) => (
                          <div
                            class="ui-event-calendar-chip"
                            style={{
                              '--_ui-event-lane': chips().get(id)!.lane,
                              '--_ui-event-span': chips().get(id)!.span,
                            }}
                          >
                            <EventButton
                              calendar={calendar}
                              placement={chips().get(id)!}
                              day={key}
                              tabindex={focusedDate() === key ? 0 : -1}
                            />
                          </div>
                        )}
                      </For>
                      <Show when={day().hidden}>
                        <div class="ui-event-calendar-more-cell">
                          <Button
                            type="button"
                            variant="ghost"
                            class="ui-event-calendar-more"
                            data-slot="event-calendar-more-trigger"
                            data-calendar-hidden={
                              calendar.edits()
                                ? JSON.stringify(
                                    day()
                                      .events.filter(
                                        ({ event }) => !chips().has(event.id),
                                      )
                                      .map(({ event }) => event.id),
                                  )
                                : undefined
                            }
                            tabindex={focusedDate() === key ? 0 : -1}
                            aria-haspopup="dialog"
                            aria-expanded={
                              popup()?.day === key &&
                              popup()?.anchor.dataset.date !== key
                                ? 'true'
                                : 'false'
                            }
                            aria-controls={
                              popup()?.day === key ? popupId : undefined
                            }
                            aria-label={messages.moreLabel(
                              number(day().hidden),
                              label(),
                              day().hidden,
                            )}
                            onClick={(event) =>
                              toggleDay(event.currentTarget, key)
                            }
                          >
                            <Badge>{messages.more(number(day().hidden))}</Badge>
                          </Button>
                        </div>
                      </Show>
                    </div>
                  )
                }}
              </For>
            </div>
          )}
        </For>
      </div>
      <section
        class="ui-event-calendar-compact"
        data-slot="event-calendar-day-list"
        aria-label={selectedDay() ? formatDay(selectedDay()!.date) : undefined}
        ref={(node) => {
          compactList = node
        }}
      >
        <Show when={selectedDay()}>
          {(day) => (
            <>
              <h3>{formatDay(day().date)}</h3>
              <DayEvents
                calendar={calendar}
                day={day().key}
                events={day().events}
                label={formatDay(day().date)}
              />
            </>
          )}
        </Show>
      </section>
      <EventOverflow
        id={popupId}
        calendar={calendar}
        anchor={popup()?.anchor}
        day={openDay()?.key}
        label={openDay() ? formatDay(openDay()!.date) : ''}
        events={openDay()?.events}
        onClose={() => setPopup(undefined)}
        fallbackFocus={(day) => dayTarget(day) ?? dayTarget() ?? null}
      />
    </div>
  )
}
