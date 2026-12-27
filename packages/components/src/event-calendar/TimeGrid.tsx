import {
  createEffect,
  createMemo,
  createSignal,
  createUniqueId,
  For,
  onSettled,
  Show,
  untrack,
} from 'solid-js'
import { Badge } from '../components/Display'
import { Button } from '../components/NativeFields'
import {
  getElementDirection,
  isKeyboardReachable,
} from '../internal/renderedElement'
import { dateValue } from '../utils/date'
import { dateFormatter, numberFormatter } from '../utils/intlFormat'
import { layerStack } from '../vendor/kobalte/core/src/dismissable-layer/layer-stack'
import type { useCalendarContext } from './EventCalendar'
import { CalendarEditPreview } from './EditPreview'
import { EventButton } from './EventButton'
import { EventOverflow } from './EventList'
import type { RecordInterval } from './month'
import { dayLabel, formatZonedRange, shortDayLabel, stepPeriod } from './period'
import type { CalendarDay } from './period'
import {
  calendarSlots,
  clipCalendarDay,
  isAllDayBar,
  matchingSlot,
  packAllDay,
  packTimedEvents,
  placeTimedOverflow,
  slotDuration,
  usesAllDayStrip,
} from './time'
import type { DayPlacement, TimeSlot } from './time'

type Calendar = ReturnType<typeof useCalendarContext>
type Overflow = { day: string; start?: number; anchor: HTMLButtonElement }
type Focus = { day: string; slot: TimeSlot }
type Band = ReturnType<typeof packTimedEvents<unknown>>[number]
type TimedOverflow = ReturnType<typeof placeTimedOverflow<unknown>>[number]
type TimedDay = {
  day: CalendarDay
  columns: number
  events: DayPlacement<unknown>[]
  overflow: TimedOverflow[]
  slots: Map<
    number,
    {
      overflow: TimedOverflow[]
      events: { band: Band; entry: Band['visible'][number] }[]
    }
  >
}

function sameIntervals<T extends RecordInterval<unknown>>(
  before: readonly T[],
  after: readonly T[],
) {
  return (
    before.length === after.length &&
    before.every((entry, index) => {
      const next = after[index]!
      return (
        entry.event === next.event &&
        entry.start === next.start &&
        entry.end === next.end
      )
    })
  )
}

function slotIndex(slots: readonly TimeSlot[], instant: number) {
  return slots.findIndex((slot) => slot.start <= instant && instant < slot.end)
}

function sameAxis(a: readonly TimeSlot[], b: readonly TimeSlot[]) {
  return (
    a.length === b.length &&
    a.every(
      (slot, index) =>
        slot.wallTime === b[index]!.wallTime &&
        slot.occurrence === b[index]!.occurrence &&
        slot.end - slot.start === b[index]!.end - b[index]!.start,
    )
  )
}

export function TimeGrid(props: {
  days: readonly CalendarDay[]
  calendar: Calendar
  help: string
}) {
  const { calendar } = props
  const { messages } = calendar
  const id = createUniqueId()
  const popupId = `event-calendar-more-${id}`
  const [compact, setCompact] = createSignal(false)
  const [columnLimit, setColumnLimit] = createSignal(4)
  const [focus, setFocus] = createSignal<Focus>()
  const [popup, setPopup] = createSignal<Overflow>()
  const [slotAnnouncement, setSlotAnnouncement] = createSignal('')
  let viewport!: HTMLDivElement
  let header!: HTMLDivElement
  let body!: HTMLDivElement
  let laneMeasure!: HTMLSpanElement
  let moreMeasure!: HTMLSpanElement
  let pending:
    | { date: string; day: string; slot: TimeSlot; origin: HTMLElement }
    | undefined
  let lastFocused: HTMLElement | undefined
  let alive = true
  let layout = ''
  const zone = createMemo(calendar.zone)
  const fullDay = (day: CalendarDay) => dayLabel(day.date, calendar.locale())
  const timeFormatter = createMemo(() =>
    dateFormatter(calendar.locale(), {
      timeZone: zone(),
      hour: 'numeric',
      minute: '2-digit',
    }),
  )
  const offsetFormatter = createMemo(() =>
    dateFormatter(calendar.locale(), {
      timeZone: zone(),
      timeZoneName: 'shortOffset',
    }),
  )
  const timeLabel = (instant: number) => timeFormatter().format(instant)
  const slotLabel = (slot: TimeSlot) =>
    slot.occurrence
      ? messages.repeatedTime(timeLabel(slot.start), slot.occurrence)
      : timeLabel(slot.start)
  const slotOffset = (slot: TimeSlot) =>
    slot.occurrence
      ? offsetFormatter()
          .formatToParts(slot.start)
          .find((part) => part.type === 'timeZoneName')?.value
      : undefined
  const days = createMemo(() =>
    props.days.map((day) => ({
      ...day,
      slots: calendarSlots(day, zone(), calendar.snapStep()),
    })),
  )
  const anchorDay = () =>
    days().find((day) => day.key === calendar.date()) ?? days()[0]!
  const narrowWeek = () => props.days.length > 1 && compact()
  const visibleDays = createMemo(() => (narrowWeek() ? [anchorDay()] : days()))
  const divergent = createMemo(() => {
    const first = visibleDays()[0]!.slots
    return visibleDays().some((day) => !sameAxis(first, day.slots))
  })
  const rowIndexes = createMemo(() =>
    Array.from(
      { length: Math.max(0, ...visibleDays().map((day) => day.slots.length)) },
      (_, index) => index,
    ),
  )
  const columnKeys = createMemo(() => visibleDays().map((day) => day.key))
  const allDayRecords = createMemo(
    () => calendar.intervals().filter(isAllDayBar),
    { equals: sameIntervals },
  )
  const timedRecords = createMemo(
    () => calendar.intervals().filter((interval) => !isAllDayBar(interval)),
    { equals: sameIntervals },
  )
  const strip = createMemo(() => packAllDay(visibleDays(), allDayRecords(), 2))
  const stripHeight = () =>
    Math.max(
      1,
      ...strip().map((item) =>
        Math.max(0, ...Array.from(item.lanes.keys(), (lane) => lane + 1)),
      ),
    ) + Number(strip().some((item) => item.hidden > 0))
  const timedDays = createMemo<Map<string, TimedDay>>((previous) => {
    const columns = Math.min(
      columnLimit(),
      visibleDays().length === 1 && !compact() ? 4 : 3,
    )
    const records = timedRecords()
    return new Map(
      visibleDays().map((day) => {
        const events = clipCalendarDay(day, records)
        const retained = previous?.get(day.key)
        if (
          retained?.day === day &&
          retained.columns === columns &&
          sameIntervals(retained.events, events) &&
          retained.events.every(
            (entry, index) =>
              entry.continuesBefore === events[index]!.continuesBefore &&
              entry.continuesAfter === events[index]!.continuesAfter,
          )
        )
          return [day.key, retained]
        const bands = packTimedEvents(events, day.end, columns)
        const overflow = placeTimedOverflow(bands, day.start, day.end)
        const slots: TimedDay['slots'] = new Map()
        function slotContents(instant: number) {
          const index = slotIndex(day.slots, instant)
          let contents = slots.get(index)
          if (!contents) {
            contents = { overflow: [], events: [] }
            slots.set(index, contents)
          }
          return contents
        }
        for (const band of bands)
          for (const entry of band.visible)
            slotContents(entry.placement.start).events.push({ band, entry })
        for (const control of overflow) {
          const anchor = Math.min(control.top, day.end - 1)
          slotContents(anchor).overflow.push(control)
        }
        return [day.key, { day, columns, events, overflow, slots }]
      }),
    )
  })
  const stripPreview = createMemo(() => {
    const proposal = calendar.preview()
    const intervals = calendar.previewIntervals()
    if (!proposal || !intervals || !usesAllDayStrip(proposal.next)) return
    const days = visibleDays()
    const packed = packAllDay(days, intervals.filter(isAllDayBar), 2)
    const lanes = new Map<string, number>()
    const sourceLane =
      strip()
        .flatMap(({ lanes }) => [...lanes])
        .find(([, { event }]) => event.id === proposal.id)?.[0] ?? 0
    packed.forEach((entry, index) => {
      for (const [lane, bar] of entry.lanes) {
        if (bar.event.id === proposal.id)
          for (const day of days.slice(index, index + bar.span))
            lanes.set(day.key, lane)
      }
      const key = days[index]!.key
      if (
        !lanes.has(key) &&
        entry.events.some(({ event }) => event.id === proposal.id)
      )
        lanes.set(key, sourceLane)
    })
    return lanes
  })
  const timedPreview = createMemo(() => {
    const proposal = calendar.preview()
    const intervals = calendar.previewIntervals()
    if (!proposal || !intervals || usesAllDayStrip(proposal.next)) return []
    const packed = timedDays()
    const sourceWidth = calendar.interaction()?.sourceWidth()
    const source = [...packed.values()]
      .flatMap(({ slots }) => [...slots.values()])
      .flatMap(({ events }) => events)
      .find(({ entry }) => entry.placement.event.id === proposal.id)
    return visibleDays().flatMap((day, index) => {
      const placements = clipCalendarDay(
        day,
        intervals.filter((entry) => !isAllDayBar(entry)),
      )
      const placement = placements.find(({ event }) => event.id === proposal.id)
      if (!placement) return []
      const cap = packed.get(day.key)!.columns
      const band = packTimedEvents(placements, day.end, cap).find(
        ({ placements }) => placements.includes(placement),
      )
      const target = band?.visible.find(
        (entry) => entry.placement === placement,
      )
      const geometry = target && band ? { entry: target, band } : source
      return [
        {
          column: index + 2,
          top: (placement.start - day.start) / slotDuration,
          length:
            ((target?.paintedEnd ??
              Math.min(
                day.end,
                Math.max(placement.end, placement.start + slotDuration / 2),
              )) -
              placement.start) /
            slotDuration,
          index: geometry?.entry.column ?? 0,
          columns: geometry?.band.columns ?? 1,
          overflow: Boolean(geometry?.band.hidden),
          sourceWidth:
            !geometry && sourceWidth ? `${sourceWidth}px` : undefined,
          selection: false,
        },
      ]
    })
  })
  const timedSelection = createMemo(() => {
    const span = calendar.displayedSelection()
    if (!span || span.allDay) return []
    return visibleDays().flatMap((day, index) => {
      const start = Math.max(day.start, +span.start)
      const end = Math.min(day.end, +span.end)
      return start < end
        ? [
            {
              column: index + 2,
              top: (start - day.start) / slotDuration,
              length: (end - start) / slotDuration,
              index: 0,
              columns: 1,
              overflow: false,
              sourceWidth: undefined,
              selection: true,
            },
          ]
        : []
    })
  })
  const blocks = createMemo(() => [...timedSelection(), ...timedPreview()])
  const openBand = createMemo(() => {
    const current = popup()
    const day = visibleDays().find((day) => day.key === current?.day)
    if (!current || !day) return
    if (current.start === undefined) {
      const entry = strip()[visibleDays().indexOf(day)]
      if (entry?.hidden)
        return {
          events: entry.events,
          label: fullDay(day),
        }
      return
    }
    const band = timedDays()
      .get(day.key)
      ?.overflow.find((band) => band.start === current.start)
    if (band)
      return {
        events: band.placements,
        label: bandTitle(day, band),
      }
    return undefined
  })
  function bandTitle(day: CalendarDay, band: TimedOverflow) {
    const format = dateFormatter(calendar.locale(), {
      timeZone: zone(),
      hour: 'numeric',
      minute: '2-digit',
      timeZoneName: 'shortOffset',
    })
    return messages.timeBand(
      fullDay(day),
      formatZonedRange(format, band.start, band.end),
    )
  }
  const now = createMemo(() => calendar.now()?.getTime())
  const firstSlot = (day: ReturnType<typeof visibleDays>[number]) => {
    const first = timedDays().get(day.key)?.events[0]
    return first && day.slots[slotIndex(day.slots, first.start)]
  }
  const initialFocus = () => {
    const day = anchorDay()
    const first = firstSlot(day)
    // An empty day starts at 8:00, or with the earliest event beside it.
    const slot =
      first ??
      matchingSlot(
        day.slots,
        Math.min(
          8 * 60,
          ...visibleDays().map((day) => firstSlot(day)?.wallTime ?? Infinity),
        ),
      )
    return slot ? { day: day.key, slot } : firstAvailable()
  }
  function firstAvailable() {
    const day = visibleDays().find((day) => day.slots.length)
    const slot = day && matchingSlot(day.slots, 8 * 60)
    return day && slot ? { day: day.key, slot } : undefined
  }
  const active = createMemo(() => {
    const current = focus()
    if (!current) return initialFocus()
    const day = visibleDays().find((day) => day.key === current.day)
    const slot =
      day && matchingSlot(day.slots, current.slot.wallTime, current.slot.offset)
    return day && slot ? { day: day.key, slot } : initialFocus()
  })
  function slotElement(target = active()) {
    return target
      ? (viewport?.querySelector<HTMLElement>(
          `[data-calendar-day="${target.day}"][data-slot-instant="${target.slot.start}"]`,
        ) ?? null)
      : null
  }
  function reveal(node: HTMLElement) {
    const rect = node.getBoundingClientRect()
    const top = header.getBoundingClientRect().bottom
    const bottom = viewport.getBoundingClientRect().bottom
    if (rect.top < top) viewport.scrollTop += rect.top - top
    else if (rect.bottom > bottom) viewport.scrollTop += rect.bottom - bottom
  }
  function focusSlot(day: string, slot: TimeSlot) {
    setFocus({ day, slot })
    queueMicrotask(() => {
      if (!alive || !viewport.isConnected) return
      const node = slotElement({ day, slot })
      if (node) {
        node.focus({ preventScroll: true })
        reveal(node)
      }
    })
  }
  function recoverFocus() {
    if (!alive || !viewport.isConnected) return
    const current = viewport.ownerDocument.activeElement
    if (pending && pending.date === calendar.date()) {
      const request = pending
      pending = undefined
      if (
        current === request.origin ||
        current === viewport.ownerDocument.body
      ) {
        const day = visibleDays().find((day) => day.key === request.day)
        const slot =
          day &&
          matchingSlot(day.slots, request.slot.wallTime, request.slot.offset)
        if (slot) {
          focusSlot(request.day, slot)
          return
        }
      }
    }
    if (
      lastFocused &&
      current === viewport.ownerDocument.body &&
      !isKeyboardReachable(lastFocused)
    )
      slotElement()?.focus({ preventScroll: true })
  }
  createEffect(
    () => [calendar.date(), columnKeys(), timedDays(), strip()],
    () =>
      queueMicrotask(() => {
        if (!alive) return
        const current = popup()
        if (current && (!openBand() || !isKeyboardReachable(current.anchor)))
          setPopup(undefined)
        recoverFocus()
      }),
  )
  onSettled(() => {
    const window = viewport.ownerDocument.defaultView
    let frame: number | undefined
    let initialized = false
    function measureColumns() {
      frame = undefined
      if (!alive || !viewport.isConnected || !viewport.offsetHeight) return
      const dayWidth =
        body
          .querySelector('.ui-event-calendar-slot-events')
          ?.getBoundingClientRect().width ?? 0
      const laneWidth = laneMeasure.getBoundingClientRect().width
      const moreShare = Number(
        getComputedStyle(moreMeasure).getPropertyValue('--_ui-time-more-share'),
      )
      const moreWidth = Math.max(
        dayWidth * moreShare,
        moreMeasure.getBoundingClientRect().width,
      )
      // Reserve room for overflow and keep the remaining event faces usable.
      if (dayWidth > 0 && laneWidth > 0)
        setColumnLimit(
          Math.max(
            1,
            Math.min(4, 1 + Math.floor((dayWidth - moreWidth) / laneWidth)),
          ),
        )
      if (initialized) return
      initialized = true
      if (viewport.scrollTop !== 0) return
      const entry = untrack(initialFocus)
      const node = slotElement(entry)
      if (node) {
        const rect = node.getBoundingClientRect()
        const origin = body.getBoundingClientRect()
        viewport.scrollTop = rect.top - origin.top
      }
    }
    function measure() {
      const size = `${viewport.offsetWidth}:${viewport.offsetHeight}:${header.offsetHeight}`
      if (layout !== size) {
        layout = size
        viewport.style.scrollPaddingBlockStart = `${header.offsetHeight}px`
        calendar.interaction()?.layoutChanged()
      }
      setCompact(viewport.offsetWidth < 600)
      // Let the compact columns settle. A panel can first attach while hidden.
      if (frame === undefined && viewport.offsetHeight)
        frame = window?.requestAnimationFrame(measureColumns)
    }
    const observer =
      typeof ResizeObserver === 'undefined'
        ? undefined
        : new ResizeObserver(measure)
    observer?.observe(viewport)
    observer?.observe(header)
    observer?.observe(laneMeasure)
    observer?.observe(moreMeasure)
    measure()
    return () => {
      alive = false
      observer?.disconnect()
      if (frame !== undefined) window?.cancelAnimationFrame(frame)
    }
  })

  function handleSlotKey(
    event: KeyboardEvent,
    day: ReturnType<typeof days>[number],
    index: number,
    cell: HTMLElement,
  ) {
    if (event.defaultPrevented) return
    const slot = day.slots[index]!
    const interaction = calendar.interaction()
    if (
      event.target === cell &&
      interaction?.selectionKey(event, { day: day.key, slot })
    )
      return
    const actions = Array.from(
      cell.querySelectorAll<HTMLElement>('button, [data-event-id]'),
    )
    if (event.target !== cell && event.key === 'Escape') {
      // A popup can open before its first focus target receives focus.
      const topLayer = layerStack.layers
        .filter(({ node }) => node.ownerDocument === cell.ownerDocument)
        .at(-1)?.node
      if (topLayer && !topLayer.contains(cell)) return
      event.preventDefault()
      event.stopPropagation()
      focusSlot(day.key, slot)
      return
    }
    if (event.key === 'Enter' || event.key === 'F2') {
      if (event.target !== cell || !actions[0]) return
      event.preventDefault()
      actions[0].focus({ preventScroll: true })
      reveal(actions[0])
      return
    }
    if (
      event.target !== cell &&
      (event.key === 'ArrowUp' || event.key === 'ArrowDown')
    ) {
      const next =
        actions[
          actions.indexOf(event.target as HTMLElement) +
            (event.key === 'ArrowUp' ? -1 : 1)
        ]
      if (next) {
        event.preventDefault()
        next.focus({ preventScroll: true })
        reveal(next)
        return
      }
    }
    let target = slot
    let key = day.key
    switch (event.key) {
      case 'ArrowUp':
        target = day.slots[index - 1] ?? slot
        break
      case 'ArrowDown':
        target = day.slots[index + 1] ?? slot
        break
      case 'Home':
        target = day.slots[0] ?? slot
        break
      case 'End':
        target = day.slots.at(-1) ?? slot
        break
      case 'ArrowLeft':
      case 'ArrowRight': {
        const rtl =
          (calendar.direction() ?? getElementDirection(cell)) === 'rtl'
        const step = (event.key === 'ArrowRight' ? 1 : -1) * (rtl ? -1 : 1)
        const all = days()
        const neighbor = all[all.indexOf(day) + step]
        if (!neighbor) break
        const match = matchingSlot(neighbor.slots, slot.wallTime, slot.offset)
        if (!match) break
        target = match
        key = neighbor.key
        if (target.wallTime !== slot.wallTime)
          setSlotAnnouncement(`${fullDay(neighbor)}, ${slotLabel(target)}`)
        else setSlotAnnouncement('')
        if (narrowWeek()) {
          event.preventDefault()
          if (calendar.canNavigate()) {
            pending = {
              date: key,
              day: key,
              slot,
              origin: event.target as HTMLElement,
            }
            calendar.goToDate(key)
          }
          return
        }
        break
      }
      case 'PageUp':
      case 'PageDown': {
        event.preventDefault()
        const delta = event.key === 'PageUp' ? -1 : 1
        const date = calendar.stepDate(delta)
        if (date && calendar.canNavigate()) {
          pending = {
            date,
            day: dateValue(stepPeriod(day.date, calendar.view(), delta)),
            slot,
            origin: event.target as HTMLElement,
          }
          calendar.goToDate(date)
        }
        return
      }
      default:
        return
    }
    event.preventDefault()
    if (
      event.shiftKey &&
      event.target === cell &&
      (target !== slot || key !== day.key)
    )
      interaction?.extendSelection(
        { day: day.key, slot },
        { day: key, slot: target },
      )
    if (target !== slot || key !== day.key) focusSlot(key, target)
  }

  function toggleOverflow(
    anchor: HTMLButtonElement,
    day: string,
    start?: number,
  ) {
    if (popup()?.anchor === anchor) setPopup(undefined)
    else {
      anchor.focus({ preventScroll: true })
      setPopup({ anchor, day, start })
    }
  }
  function More(props: {
    day: string
    start?: number
    hidden: number
    label: string
    tabindex?: number
    hiddenIds?: string[]
  }) {
    const count = () =>
      numberFormatter(calendar.locale(), {}).format(props.hidden)
    const open = () =>
      popup()?.day === props.day && popup()?.start === props.start
    return (
      <Button
        type="button"
        variant="ghost"
        class="ui-event-calendar-more"
        data-slot="event-calendar-more-trigger"
        data-calendar-hidden={
          calendar.edits() ? JSON.stringify(props.hiddenIds ?? []) : undefined
        }
        tabindex={props.tabindex}
        aria-haspopup="dialog"
        aria-expanded={open() ? 'true' : 'false'}
        aria-controls={open() ? popupId : undefined}
        aria-label={messages.moreLabel(count(), props.label, props.hidden)}
        onClick={(event) =>
          toggleOverflow(event.currentTarget, props.day, props.start)
        }
      >
        <Badge>{messages.more(count())}</Badge>
      </Button>
    )
  }
  function TimeLabel(props: { slot: TimeSlot }) {
    return (
      <>
        <span aria-hidden="true">{timeLabel(props.slot.start)}</span>
        <Show when={slotOffset(props.slot)}>
          {(offset) => (
            <span aria-hidden="true" class="ui-event-calendar-time-offset">
              {offset()}
            </span>
          )}
        </Show>
      </>
    )
  }
  function SlotCell(props: {
    day: ReturnType<typeof days>[number]
    row: number
    column: number
  }) {
    const slot = () => props.day.slots[props.row]
    const point = () => ({ day: props.day.key, slot: slot() })
    const selected = () => calendar.selectedCell(point())
    const contents = () => timedDays().get(props.day.key)?.slots.get(props.row)
    const tabIndex = () =>
      active()?.day === props.day.key && active()?.slot.start === slot()?.start
        ? 0
        : -1
    const top = () => (slot()!.start - props.day.start) / slotDuration
    const height = () => (slot()!.end - slot()!.start) / slotDuration
    const nowHere = () => {
      const instant = now()
      const time = slot()
      return time &&
        instant !== undefined &&
        time.start <= instant &&
        instant < time.end
        ? instant
        : undefined
    }
    return (
      <Show when={slot()}>
        {(current) => (
          <div
            role="gridcell"
            aria-colindex={props.column + 2}
            aria-label={`${fullDay(props.day)}, ${slotLabel(current())}`}
            tabindex={tabIndex()}
            class="ui-event-calendar-time-slot"
            data-slot="event-calendar-time-slot"
            data-calendar-day={props.day.key}
            data-slot-instant={current().start}
            data-hour-start={current().showLabel ? '' : undefined}
            data-calendar-edit-cell={calendar.interaction() ? '' : undefined}
            data-calendar-slot-end={
              calendar.interaction() ? current().end : undefined
            }
            aria-selected={
              selected() === undefined
                ? undefined
                : selected()
                  ? 'true'
                  : 'false'
            }
            data-calendar-selected={selected() ? '' : undefined}
            style={{
              'grid-column': props.column + 2,
              '--_ui-time-top': top(),
              '--_ui-time-length': height(),
            }}
            onFocusIn={() => setFocus({ day: props.day.key, slot: current() })}
            onClick={(event) => {
              if (event.defaultPrevented) return
              if (
                !(event.target as HTMLElement).closest(
                  'button, [data-calendar-editable]',
                )
              ) {
                event.currentTarget.focus({ preventScroll: true })
                if (!(event.target as HTMLElement).closest('[data-event-id]'))
                  calendar.interaction()?.selectPoint(point(), true)
              }
            }}
            onKeyDown={(event) =>
              handleSlotKey(event, props.day, props.row, event.currentTarget)
            }
          >
            <Show when={divergent() && current().showLabel}>
              <span class="ui-event-calendar-local-time" aria-hidden="true">
                <TimeLabel slot={current()} />
              </span>
            </Show>
            <div class="ui-event-calendar-slot-events">
              <For each={contents()?.events}>
                {({ band, entry }) => (
                  <div
                    class="ui-event-calendar-timed-chip"
                    data-has-overflow={band.hidden ? '' : undefined}
                    style={{
                      '--_ui-time-top':
                        (entry.placement.start - current().start) /
                        slotDuration,
                      '--_ui-time-length':
                        (entry.paintedEnd - entry.placement.start) /
                        slotDuration,
                      '--_ui-time-column': entry.column,
                      '--_ui-time-columns': band.columns,
                    }}
                  >
                    <EventButton
                      calendar={calendar}
                      day={props.day.key}
                      placement={entry.placement}
                      tabindex={tabIndex()}
                      showTime={false}
                    />
                  </div>
                )}
              </For>
              <For each={contents()?.overflow}>
                {(band) => (
                  <div
                    class="ui-event-calendar-timed-chip ui-event-calendar-timed-more"
                    data-has-overflow=""
                    style={{
                      '--_ui-time-top':
                        (band.top - current().start) / slotDuration,
                    }}
                  >
                    <More
                      day={props.day.key}
                      start={band.start}
                      hidden={band.hidden}
                      label={bandTitle(props.day, band)}
                      tabindex={tabIndex()}
                      hiddenIds={band.placements.map(({ event }) => event.id)}
                    />
                  </div>
                )}
              </For>
            </div>
            <Show when={nowHere() !== undefined}>
              <span
                aria-hidden="true"
                class="ui-event-calendar-now"
                data-slot="event-calendar-now-indicator"
                style={{
                  '--_ui-time-top':
                    (nowHere()! - current().start) / slotDuration,
                }}
              />
            </Show>
          </div>
        )}
      </Show>
    )
  }
  return (
    <>
      <Show when={narrowWeek()}>
        <div
          class="ui-event-calendar-week-strip"
          style={{ '--_ui-time-days': days().length }}
          role="group"
          aria-label={messages.weekDays}
        >
          <For each={days()}>
            {(day) => (
              <Button
                type="button"
                variant="ghost"
                aria-label={fullDay(day)}
                aria-current={
                  calendar.todayDate() === day.key ? 'date' : undefined
                }
                data-selected={day.key === anchorDay().key ? '' : undefined}
                aria-pressed={day.key === anchorDay().key ? 'true' : 'false'}
                disabled={
                  !calendar.canNavigate() && day.key !== anchorDay().key
                }
                onClick={() => calendar.goToDate(day.key)}
              >
                {day.date.getUTCDate().toLocaleString(calendar.locale())}
              </Button>
            )}
          </For>
        </div>
      </Show>
      <div
        class="ui-event-calendar-viewport ui-event-calendar-time"
        data-slot="event-calendar-viewport"
        ref={(node) => {
          viewport = node
        }}
        onFocusIn={(event) => {
          lastFocused = event.target as HTMLElement
        }}
        onFocusOut={(event) => {
          if (
            event.relatedTarget &&
            !viewport.contains(event.relatedTarget as Node)
          ) {
            lastFocused = undefined
            pending = undefined
          }
        }}
      >
        <div
          class="ui-event-calendar-time-grid"
          data-slot="event-calendar-time-grid"
          data-divergent={divergent() ? '' : undefined}
          role="grid"
          aria-multiselectable={
            calendar.interaction()?.canSelect() ? 'true' : undefined
          }
          aria-colcount={visibleDays().length + 1}
          aria-label={calendar.title()}
          aria-describedby={props.help}
          style={{ '--_ui-time-days': visibleDays().length }}
        >
          <span
            aria-hidden="true"
            class="ui-event-calendar-lane-measure"
            ref={(node) => {
              laneMeasure = node
            }}
          />
          <span
            aria-hidden="true"
            class="ui-event-calendar-more-measure"
            ref={(node) => {
              moreMeasure = node
            }}
          />
          <div
            class="ui-event-calendar-time-header"
            role="rowgroup"
            ref={(node) => {
              header = node
            }}
          >
            <div
              role="row"
              class="ui-event-calendar-time-row ui-event-calendar-time-dates"
              data-weekday-header={
                calendar.weekdayHeader() === 'weekday' ? '' : undefined
              }
            >
              <span
                role="columnheader"
                class={
                  divergent() || calendar.weekdayHeader() === 'weekday'
                    ? 'sr-only'
                    : 'ui-event-calendar-time-gutter'
                }
              >
                {messages.time}
              </span>
              <For each={visibleDays()}>
                {(day, index) => (
                  <span
                    role="columnheader"
                    aria-colindex={index() + 2}
                    style={{ 'grid-column': index() + 2 }}
                    class="ui-event-calendar-weekday"
                    data-slot="event-calendar-date-header"
                    aria-label={fullDay(day)}
                    aria-current={
                      calendar.todayDate() === day.key ? 'date' : undefined
                    }
                  >
                    {calendar.weekdayHeader() === 'weekday'
                      ? dateFormatter(calendar.locale(), {
                          weekday: 'short',
                          timeZone: 'UTC',
                        }).format(day.date)
                      : shortDayLabel(day.date, calendar.locale())}
                  </span>
                )}
              </For>
            </div>
            <div
              role="row"
              aria-label={messages.allDay}
              class="ui-event-calendar-time-row ui-event-calendar-all-day"
              data-slot="event-calendar-all-day"
              hidden={!calendar.showAllDay() && allDayRecords().length === 0}
              style={{ '--_ui-all-day-lines': stripHeight() }}
            >
              <span role="rowheader" class="ui-event-calendar-time-gutter">
                {messages.allDay}
              </span>
              <For each={columnKeys()}>
                {(key, index) => {
                  const day = () => visibleDays()[index()]!
                  const entry = () => strip()[index()]!
                  const lanes = createMemo(() => [...entry().lanes.keys()])
                  const point = { day: key }
                  const previewLane = () => stripPreview()?.get(key)
                  const selected = () => calendar.selectedCell(point)
                  let cell: HTMLDivElement
                  function click(event: MouseEvent) {
                    if (
                      !event.defaultPrevented &&
                      !(event.target as HTMLElement).closest(
                        'button, [data-event-id], [data-calendar-editable]',
                      )
                    ) {
                      cell.focus({ preventScroll: true })
                      calendar.interaction()?.selectPoint(point, true)
                    }
                  }
                  function keydown(event: KeyboardEvent) {
                    const interaction = calendar.interaction()
                    if (
                      event.target !== cell ||
                      interaction?.selectionKey(event, point)
                    )
                      return
                    if (
                      event.key !== 'ArrowLeft' &&
                      event.key !== 'ArrowRight' &&
                      event.key !== 'Home' &&
                      event.key !== 'End'
                    )
                      return
                    const rtl =
                      (calendar.direction() ?? getElementDirection(cell)) ===
                      'rtl'
                    const step =
                      (event.key === 'ArrowRight' ? 1 : -1) * (rtl ? -1 : 1)
                    const next =
                      event.key === 'Home'
                        ? visibleDays()[0]
                        : event.key === 'End'
                          ? visibleDays().at(-1)
                          : visibleDays()[index() + step]
                    if (!next) return
                    event.preventDefault()
                    if (event.shiftKey)
                      interaction?.extendSelection(point, { day: next.key })
                    cell.parentElement
                      ?.querySelector<HTMLElement>(
                        `[data-calendar-day="${next.key}"]`,
                      )
                      ?.focus()
                  }
                  createEffect(
                    () => calendar.interaction()?.canSelect(),
                    (enabled) => {
                      if (!enabled) return
                      cell.addEventListener('click', click)
                      cell.addEventListener('keydown', keydown)
                      return () => {
                        cell.removeEventListener('click', click)
                        cell.removeEventListener('keydown', keydown)
                      }
                    },
                  )
                  return (
                    <div
                      ref={(node) => {
                        cell = node
                      }}
                      role="gridcell"
                      aria-colindex={index() + 2}
                      style={{ 'grid-column': index() + 2 }}
                      data-calendar-day={key}
                      data-calendar-edit-cell={
                        calendar.interaction() ? '' : undefined
                      }
                      aria-selected={
                        selected() === undefined
                          ? undefined
                          : selected()
                            ? 'true'
                            : 'false'
                      }
                      data-calendar-selected={selected() ? '' : undefined}
                      tabindex={
                        calendar.interaction()?.canSelect()
                          ? 0
                          : calendar.edits()
                            ? -1
                            : undefined
                      }
                      aria-label={fullDay(day())}
                    >
                      <Show when={selected()}>
                        <CalendarEditPreview part="strip" selection />
                      </Show>
                      <Show when={previewLane() !== undefined}>
                        <CalendarEditPreview
                          part="strip"
                          style={{
                            '--_ui-preview-lane': previewLane(),
                          }}
                        />
                      </Show>
                      <For each={lanes()}>
                        {(lane) => (
                          <div
                            class="ui-event-calendar-all-day-chip"
                            style={{
                              '--_ui-event-lane': lane,
                              '--_ui-event-span': entry().lanes.get(lane)!.span,
                            }}
                          >
                            <EventButton
                              calendar={calendar}
                              day={key}
                              placement={entry().lanes.get(lane)!}
                              showTime={false}
                            />
                          </div>
                        )}
                      </For>
                      <Show when={entry().hidden}>
                        <div class="ui-event-calendar-more-cell">
                          <More
                            day={key}
                            hidden={entry().hidden}
                            label={fullDay(day())}
                            hiddenIds={entry().events.map(
                              ({ event }) => event.id,
                            )}
                          />
                        </div>
                      </Show>
                    </div>
                  )
                }}
              </For>
            </div>
            <Show when={divergent()}>
              <div role="row" class="ui-event-calendar-axis-help">
                <span role="gridcell" aria-colspan={visibleDays().length + 1}>
                  {messages.differentTimeScales}
                </span>
              </div>
            </Show>
          </div>
          <div
            class="ui-event-calendar-time-body"
            role="rowgroup"
            ref={(node) => {
              body = node
            }}
            style={{
              '--_ui-time-length': Math.max(
                ...visibleDays().map(
                  (day) =>
                    (Math.max(
                      day.end,
                      (timedDays().get(day.key)?.overflow.at(-1)?.top ??
                        day.start) +
                        slotDuration / 2,
                    ) -
                      day.start) /
                    slotDuration,
                ),
              ),
            }}
          >
            <For each={rowIndexes()}>
              {(row) => {
                const reference = () => visibleDays()[0]!.slots[row]
                return (
                  <div
                    role="row"
                    class="ui-event-calendar-time-row ui-event-calendar-timed-row"
                  >
                    <Show when={reference() && !divergent()}>
                      <span
                        role="rowheader"
                        aria-label={[
                          slotLabel(reference()!),
                          slotOffset(reference()!),
                        ]
                          .filter(Boolean)
                          .join(', ')}
                        class="ui-event-calendar-time-gutter ui-event-calendar-hour"
                        style={{
                          '--_ui-time-top':
                            (reference()!.start - visibleDays()[0]!.start) /
                            slotDuration,
                        }}
                      >
                        <Show when={reference()!.showLabel}>
                          <TimeLabel slot={reference()!} />
                        </Show>
                      </span>
                    </Show>
                    <Show when={divergent()}>
                      <span role="rowheader" class="sr-only">
                        {[
                          ...new Set(
                            visibleDays().flatMap((day) =>
                              day.slots[row] ? [slotLabel(day.slots[row])] : [],
                            ),
                          ),
                        ].join(', ')}
                      </span>
                    </Show>
                    <For each={visibleDays()}>
                      {(day, index) => (
                        <SlotCell day={day} row={row} column={index()} />
                      )}
                    </For>
                  </div>
                )
              }}
            </For>
            <Show when={blocks().length}>
              <div
                class="ui-event-calendar-time-row ui-event-calendar-time-preview"
                aria-hidden="true"
              >
                <For each={blocks()}>
                  {(segment) => (
                    <div
                      class="ui-event-calendar-preview-column"
                      style={{ 'grid-column': segment.column }}
                    >
                      <CalendarEditPreview
                        overflow={segment.overflow}
                        selection={segment.selection}
                        part="time"
                        style={{
                          '--_ui-time-top': segment.top,
                          '--_ui-time-length': segment.length,
                          '--_ui-time-column': segment.index,
                          '--_ui-time-columns': segment.columns,
                          '--_ui-preview-source-width': segment.sourceWidth,
                        }}
                      />
                    </div>
                  )}
                </For>
              </div>
            </Show>
          </div>
        </div>
      </div>
      <span class="sr-only" aria-live="polite">
        {slotAnnouncement()}
      </span>
      <EventOverflow
        id={popupId}
        calendar={calendar}
        anchor={popup()?.anchor}
        day={popup()?.day}
        label={openBand()?.label ?? ''}
        events={openBand()?.events}
        onClose={() => setPopup(undefined)}
        fallbackFocus={(day) => {
          if (!alive) return null
          const current = active()
          const slot = visibleDays().find((item) => item.key === day)
          const match =
            current &&
            slot &&
            matchingSlot(slot.slots, current.slot.wallTime, current.slot.offset)
          return (match && slotElement({ day, slot: match })) || slotElement()
        }}
      />
    </>
  )
}
