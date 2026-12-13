import {
  createEffect,
  createMemo,
  createSignal,
  onCleanup,
  onSettled,
  untrack,
} from 'solid-js'
import type { Accessor } from 'solid-js'
import type { DragDirection } from '../dnd/keyboard'
import {
  getElementDirection,
  isKeyboardReachable,
} from '../internal/renderedElement'
import { parseDate } from '../utils/date'
import {
  addCivilDays,
  editDay,
  isTimedStrip,
  proposeCalendarSpan,
  samePoint,
  sameSpan,
  selectionBetween,
} from './editSpan'
import type { EditKind, EditPoint } from './editSpan'
import type { RecordInterval } from './month'
import { zonedBoundary } from './period'
import { calendarSlots, matchingSlot } from './time'
import type { TimeSlot } from './time'
import type {
  EventCalendarCreate,
  EventCalendarEdit,
  EventCalendarEvent,
  EventCalendarInput,
  EventCalendarMessages,
  EventCalendarSpan,
  EventCalendarView,
} from './types'

type Source =
  | { kind: 'selection' }
  | {
      kind: EditKind
      event: EventCalendarEvent
      day: string
      node: () => HTMLElement | undefined
      faceId?: string
    }
  | null

type Pickup = {
  source: Exclude<Source, null | { kind: 'selection' }>
  anchor: EditPoint
  startSlot?: number
  sourceWidth?: number
  revision: unknown
  last?: {
    point: EditPoint
    input: EventCalendarInput
    proposal?: EventCalendarEdit
  }
}

type SelectionDraft = { anchor: EditPoint; point: EditPoint }

interface Options {
  root: () => HTMLElement | undefined
  view: Accessor<EventCalendarView>
  zone: Accessor<string>
  revision: Accessor<unknown>
  intervals: Accessor<readonly RecordInterval<unknown>[]>
  messages: Required<EventCalendarMessages>
  selection: Accessor<EventCalendarSpan | null>
  selects: Accessor<boolean>
  creates: Accessor<boolean>
  edits: Accessor<boolean>
  /** Return true when the calendar stores the selection locally. */
  requestSelection(span: EventCalendarSpan | null): boolean
  create(request: EventCalendarCreate): void
  change(request: EventCalendarEdit): void
  canEdit(request: EventCalendarEdit): boolean
}

const surface = 'calendar'
const selector = '[data-calendar-edit-cell]'
const loadEditRuntime = () => import('./editRuntime')
type CalendarEditRuntime = Awaited<ReturnType<typeof loadEditRuntime>>

function pointOf(cell: HTMLElement): EditPoint {
  const day = cell.dataset.calendarDay!
  const start = cell.dataset.slotInstant
  const end = cell.dataset.calendarSlotEnd
  return start !== undefined && end !== undefined
    ? { day, slot: { start: Number(start), end: Number(end) } }
    : { day }
}

export function createCalendarInteraction(options: Options) {
  const [geometry, setGeometry] = createSignal(0, { ownedWrite: true })
  const [scroll, setScroll] = createSignal(0)
  const [announcement, announce] = createSignal('', { ownedWrite: true })
  const [keyboardPoint, setKeyboardPoint] = createSignal<EditPoint>()
  const [draft, setDraft] = createSignal<SelectionDraft>()
  const [tapTools, setTapTools] = createSignal(false)
  const [pickup, setPickup] = createSignal<Pickup | undefined>(undefined, {
    ownedWrite: true,
  })
  const [selectionAnchor, setSelectionAnchor] = createSignal<
    EditPoint | undefined
  >(undefined, { ownedWrite: true })
  const revision = createMemo(() => [options.revision(), geometry()])
  let alive = true
  let focusAgenda: ((id: string) => boolean) | undefined
  let bookmark:
    { id: string; day: string; node: HTMLElement | undefined } | undefined

  const canSelect = () => options.selects() || options.creates()
  const viewport = () =>
    options
      .root()
      ?.querySelector<HTMLElement>('[data-slot="event-calendar-viewport"]') ??
    undefined
  const slotCache = createMemo(() => ({
    zone: options.zone(),
    dates: new Map<string, readonly TimeSlot[]>(),
  }))

  function slots(day: string) {
    const { dates, zone } = slotCache()
    const found = dates.get(day)
    if (found) return found
    const date = parseDate(day)
    const tomorrow = parseDate(addCivilDays(day, 1))
    if (!date || !tomorrow) return []
    const result = calendarSlots(
      {
        date,
        key: day,
        start: zonedBoundary(date, zone),
        end: zonedBoundary(tomorrow, zone),
      },
      zone,
    )
    dates.set(day, result)
    return result
  }

  function slotAt(day: string, instant: number) {
    return slots(day).find(
      (slot) => slot.start <= instant && instant < slot.end,
    )
  }

  function hit(point: Readonly<{ x: number; y: number }> | null) {
    const root = options.root()
    const view = viewport()
    if (!root || !point || !view) return
    const { x, y } = point
    const bounds = view.getBoundingClientRect()
    if (
      x < bounds.left ||
      x >= bounds.right ||
      y < bounds.top ||
      y >= bounds.bottom
    )
      return
    const stack = root.ownerDocument.elementsFromPoint(x, y)
    const top = stack.find(
      (node) => !node.hasAttribute('data-dnd-cursor-layer'),
    )
    if (!top || !view.contains(top)) return
    const header = top.closest('.ui-event-calendar-time-header')
    const cell = stack.find((node): node is HTMLElement => {
      if (
        !(node instanceof HTMLElement) ||
        !node.matches(selector) ||
        !view.contains(node) ||
        (header && !header.contains(node))
      )
        return false
      const { left, right, top, bottom } = node.getBoundingClientRect()
      return x >= left && x < right && y >= top && y < bottom
    })
    if (cell) return pointOf(cell)
    return undefined
  }

  function naturalPoint(event: EventCalendarEvent, kind: EditKind): EditPoint {
    const day = editDay(event, kind, options.zone())
    if (event.allDay || options.view() === 'month') return { day }
    const instant = kind === 'resize-end' ? +event.end - 1 : +event.start
    return { day, slot: slotAt(day, instant) }
  }

  function makePickup(
    source: Pickup['source'],
    from?: EditPoint,
  ): Pickup | undefined {
    const { event, kind } = source
    if (
      event.readOnly ||
      !options.edits() ||
      (event.resizable === false && kind !== 'move')
    )
      return
    const natural = naturalPoint(event, kind)
    if (from && !from.slot && natural.slot && options.view() === 'agenda') {
      const slot = slotAt(natural.day, natural.slot.start)
      from = {
        day: from.day,
        slot: slot && matchingSlot(slots(from.day), slot.wallTime, slot.offset),
      }
    }
    const view = options.view()
    const anchor = kind === 'move' ? (from ?? natural) : natural
    const pickedInStrip =
      kind === 'move' && from && !from.slot && isTimedStrip(event, view)
    const timed = !event.allDay && view !== 'month' && !pickedInStrip
    if (timed !== Boolean(anchor.slot)) return
    const startSlot = kind === 'move' ? natural.slot?.start : undefined
    return {
      source,
      anchor,
      startSlot,
      sourceWidth: source.node()?.getBoundingClientRect().width,
      revision: options.revision(),
    }
  }

  function propose(
    current: Pickup,
    point: EditPoint,
    input: EventCalendarInput,
  ) {
    if (
      current.revision !== options.revision() ||
      samePoint(current.anchor, point)
    )
      return
    if (
      current.last &&
      samePoint(current.last.point, point) &&
      current.last.input === input
    )
      return current.last.proposal
    const { event, kind } = current.source
    if (options.view() === 'agenda' && current.anchor.slot && !point.slot) {
      const anchorSlot = slotAt(current.anchor.day, current.anchor.slot.start)
      const slot =
        anchorSlot &&
        matchingSlot(slots(point.day), anchorSlot.wallTime, anchorSlot.offset)
      if (!slot) return
      point = { day: point.day, slot }
    }
    const anchor =
      point.slot && !current.anchor.slot && current.startSlot !== undefined
        ? { day: current.anchor.day, slot: slots(current.anchor.day)[0] }
        : current.anchor
    const next = proposeCalendarSpan(
      event,
      kind,
      options.view(),
      options.zone(),
      anchor,
      point,
      current.startSlot,
    )
    const proposal =
      next && !sameSpan(next, event)
        ? { id: event.id, previous: event, next, kind, input }
        : undefined
    const accepted =
      proposal && options.canEdit(proposal) ? proposal : undefined
    current.last = { point, input, proposal: accepted }
    return accepted
  }

  function stepPoint(
    point: EditPoint,
    direction: DragDirection,
    node = options.root(),
  ): EditPoint | undefined {
    const horizontal = direction === 'left' || direction === 'right'
    const rtl = node && getElementDirection(node) === 'rtl'
    const sign = horizontal
      ? (direction === 'right' ? 1 : -1) * (rtl ? -1 : 1)
      : direction === 'down'
        ? 1
        : -1
    if (!point.slot) {
      const day = addCivilDays(
        point.day,
        sign * (!horizontal && options.view() === 'month' ? 7 : 1),
      )
      return day ? { day } : undefined
    }
    const current = slots(point.day)
    const index = current.findIndex(({ start }) => start === point.slot!.start)
    const slot = current[index]
    if (!slot) return
    if (!horizontal && current[index + sign])
      return { day: point.day, slot: current[index + sign] }
    let day = point.day
    // A civil date can be skipped altogether in a named zone.
    for (let attempt = 0; attempt < 2; attempt++) {
      const next = addCivilDays(day, sign)
      if (!next) return
      day = next
      const neighbor = slots(day)
      const target = horizontal
        ? matchingSlot(neighbor, slot.wallTime, slot.offset)
        : sign > 0
          ? neighbor[0]
          : neighbor.at(-1)
      if (target) return { day, slot: target }
    }
    return undefined
  }

  function remember(source: Pickup['source']) {
    bookmark = { id: source.event.id, day: source.day, node: source.node() }
  }

  function stepEdit(
    current: Pickup,
    point: EditPoint,
    direction: DragDirection,
    node?: HTMLElement,
  ) {
    const { event, kind } = current.source
    const view = options.view()
    if (!isTimedStrip(event, view)) return stepPoint(point, direction, node)
    if (direction === 'left' || direction === 'right')
      return stepPoint({ day: point.day }, direction, node)
    if (point.slot) return stepPoint(point, direction, node)

    const span = proposeCalendarSpan(
      event,
      kind,
      view,
      options.zone(),
      current.anchor,
      point,
    )
    const slot =
      span &&
      !span.allDay &&
      slotAt(point.day, kind === 'resize-end' ? +span.end - 1 : +span.start)
    return slot
      ? stepPoint({ day: point.day, slot }, direction, node)
      : undefined
  }

  function reveal(node: HTMLElement) {
    const view = viewport()
    if (!view?.contains(node)) return
    const box = node.getBoundingClientRect()
    const bounds = view.getBoundingClientRect()
    const header = view.querySelector(
      '.ui-event-calendar-time-header, .ui-event-calendar-weekdays',
    )
    const top =
      header && !header.contains(node)
        ? header.getBoundingClientRect().bottom
        : bounds.top
    if (box.top < top) view.scrollTop += box.top - top
    else if (box.bottom > bounds.bottom)
      view.scrollTop += box.bottom - bounds.bottom
  }

  function revealPoint(point: EditPoint) {
    const day = `[data-calendar-day="${point.day}"]`
    const time = point.slot
      ? `[data-slot-instant="${point.slot.start}"]`
      : ':not([data-slot-instant])'
    const cell = viewport()?.querySelector<HTMLElement>(
      `${selector}${day}${time}`,
    )
    if (cell) reveal(cell)
  }

  function recoverFocus() {
    const saved = bookmark
    const root = options.root()
    if (!alive || !saved || !root?.isConnected) return
    const doc = root.ownerDocument
    const active = doc.activeElement
    if (
      active !== doc.body &&
      active !== saved.node &&
      !root.contains(active)
    ) {
      bookmark = undefined
      return
    }
    if (active === saved.node && isKeyboardReachable(saved.node)) return
    const matches = [
      ...root.querySelectorAll<HTMLElement>('[data-event-id]'),
    ].filter(
      (node) => node.dataset.eventId === saved.id && isKeyboardReachable(node),
    )
    if (
      !matches.length &&
      options.view() === 'agenda' &&
      focusAgenda?.(saved.id)
    )
      return
    const record = options
      .intervals()
      .find(({ event }) => event.id === saved.id)?.event
    const point = record && naturalPoint(record, 'move')
    const day = point?.day ?? saved.day
    const more = [
      ...root.querySelectorAll<HTMLElement>('[data-calendar-hidden]'),
    ].find(
      (node) =>
        isKeyboardReachable(node) &&
        (JSON.parse(node.dataset.calendarHidden!) as string[]).includes(
          saved.id,
        ),
    )
    const cell = [...root.querySelectorAll<HTMLElement>(selector)].find(
      (node) =>
        node.dataset.calendarDay === day &&
        (point?.slot?.start === undefined ||
          Number(node.dataset.slotInstant) === point.slot.start),
    )
    const focus =
      matches.find(
        (node) =>
          node
            .closest('[data-calendar-day]')
            ?.getAttribute('data-calendar-day') === day,
      ) ??
      matches[0] ??
      more ??
      cell?.querySelector<HTMLElement>('[data-date]') ??
      cell ??
      root.querySelector<HTMLElement>(
        `${selector}[tabindex="0"], ${selector} [data-date][tabindex="0"]`,
      ) ??
      root.querySelector<HTMLElement>(
        '[data-slot="event-calendar-today"]:not(:disabled), [data-slot="event-calendar-agenda"] [tabindex="-1"]',
      )
    if (focus && isKeyboardReachable(focus)) {
      saved.node = focus
      focus.focus({ preventScroll: true })
      reveal(focus)
    }
  }

  function restore() {
    queueMicrotask(recoverFocus)
  }

  function complete(
    current: Pickup,
    point: EditPoint | undefined,
    input: EventCalendarInput,
  ) {
    const label = current.source.event.label
    const proposal = point && propose(current, point, input)
    if (proposal) {
      announce(options.messages.editRequested(label))
      options.change(proposal)
    } else if (point && !samePoint(current.anchor, point)) {
      announce(options.messages.editRejected(label))
    } else if (!point) {
      announce(options.messages.editCanceled(label))
    }
    restore()
  }

  function commitSelection(
    span: EventCalendarSpan,
    input: EventCalendarInput,
    createOnCommit: boolean,
  ) {
    setDraft(undefined)
    const selects = options.selects()
    const acceptedLocally = selects && options.requestSelection(span)
    if (!alive || !createOnCommit || !options.creates()) return
    const request = { span, input }
    if (!selects || acceptedLocally) {
      options.create(request)
      return
    }
    // Solid applies the application's controlled value after the callback.
    queueMicrotask(() => {
      if (!alive || !options.creates()) return
      const accepted = options.selection()
      if (accepted && sameSpan(accepted, span)) options.create(request)
    })
  }

  const [editRuntime, setEditRuntime] = createSignal<CalendarEditRuntime>()
  let loadingRuntime = false
  function retryEditRuntime() {
    if (!alive || loadingRuntime || untrack(editRuntime)) return
    loadingRuntime = true
    void loadEditRuntime().then(
      (runtime) => {
        loadingRuntime = false
        if (alive) setEditRuntime(runtime)
      },
      () => {
        loadingRuntime = false
      },
    )
  }
  onSettled(retryEditRuntime)

  function createScope(runtime: CalendarEditRuntime) {
    const scope = runtime.createScopedDragDrop<Source>(
      {
        autoScroll: 'vertical',
        get revision() {
          return revision()
        },
        onStart(operation) {
          const source = operation.source.data
          const from =
            operation.input === 'pointer' ? hit(operation.point) : undefined
          if (source?.kind === 'selection') {
            if (!from || !canSelect()) scope.cancel()
            else {
              setSelectionAnchor(from)
              if (options.creates()) {
                setTapTools(false)
                setDraft(undefined)
              }
            }
            return
          }
          const next = source && makePickup(source, from)
          if (!next) {
            scope.cancel()
            return
          }
          remember(next.source)
          setKeyboardPoint(next.anchor)
          setPickup(next)
          announce(
            next.source.kind === 'move'
              ? `${options.messages.move} ${next.source.event.label}${operation.input === 'keyboard' ? `. ${options.messages.editHelp}` : ''}`
              : `${options.messages[next.source.kind === 'resize-start' ? 'resizeStart' : 'resizeEnd']} ${next.source.event.label}`,
          )
        },
        navigate({ direction }) {
          const point = keyboardPoint()
          const current = pickup()
          const next =
            point &&
            current &&
            stepEdit(current, point, direction, current.source.node())
          if (!next) return null
          setKeyboardPoint(next)
          revealPoint(next)
          return surface
        },
        onDrop(operation) {
          if (operation.input !== 'pointer' && operation.input !== 'keyboard')
            return
          const current = pickup()
          const anchor = selectionAnchor()
          const point =
            operation.input === 'keyboard'
              ? keyboardPoint()
              : hit(operation.point)
          setPickup(undefined)
          setSelectionAnchor(undefined)
          if (current) complete(current, point, operation.input)
          else if (point && anchor) {
            const span = selectionBetween(anchor, point)
            if (span && canSelect())
              commitSelection(span, operation.input, true)
          }
        },
        onCancel() {
          const current = pickup()
          setPickup(undefined)
          setSelectionAnchor(undefined)
          if (current && alive) {
            announce(options.messages.editCanceled(current.source.event.label))
            restore()
          }
        },
      },
      viewport,
    )
    const target = runtime.createDroppableRegistration(scope, {
      id: surface,
      label: options.messages.calendar,
      data: null,
    })
    const selectSource = runtime.createDraggableRegistration(
      scope,
      {
        id: 'selection',
        label: options.messages.selectRange,
        data: { kind: 'selection' },
        keyboard: false,
        get activation() {
          return options.creates() ? { distance: 5 } : undefined
        },
        get disabled() {
          return !canSelect()
        },
      },
      {
        allowPointer(event) {
          if (options.creates() && event.pointerType === 'touch') return false
          const node = event.target as HTMLElement
          return (
            Boolean(node.closest(selector)) &&
            !node.closest(
              '[data-event-id], [data-calendar-editable], [data-slot="event-calendar-more-trigger"], [data-slot="event-calendar-date-trigger"]',
            )
          )
        },
      },
    )

    onSettled(() => {
      const root = options.root()
      target.ref(root)
      selectSource.ref(root)
    })
    return scope
  }

  const scope = createMemo(() => {
    const runtime = editRuntime()
    return runtime && createScope(runtime)
  })

  const pointerPoint = createMemo(
    () => {
      const operation = scope()?.operation()
      if (operation?.input !== 'pointer') return
      scroll()
      return hit(operation.point)
    },
    { equals: (a, b) => a === b || Boolean(a && b && samePoint(a, b)) },
  )
  const candidate = createMemo(() => {
    const current = pickup()
    const operation = scope()?.operation()
    if (
      !current ||
      (operation?.input !== 'pointer' && operation?.input !== 'keyboard')
    )
      return
    const point =
      operation.input === 'keyboard' ? keyboardPoint() : pointerPoint()
    return point ? propose(current, point, operation.input) : undefined
  })
  const selectionDraft = createMemo(() => {
    const anchor = selectionAnchor()
    if (anchor) {
      const point = pointerPoint()
      return point && selectionBetween(anchor, point)
    }
    const local = draft()
    return local && selectionBetween(local.anchor, local.point)
  })

  onSettled(() => {
    const root = options.root()
    if (!root) return
    const doc = root.ownerDocument
    const onScroll = (event: Event) => {
      if (
        event.target === viewport() &&
        scope()?.operation()?.input === 'pointer'
      )
        setScroll((value) => value + 1)
    }
    const onFocus = (event: FocusEvent) => {
      const node = event.target as HTMLElement
      if (!bookmark) return
      if (!root.contains(node)) {
        bookmark = undefined
        return
      }
      if (node.dataset.eventId === bookmark.id) bookmark.node = node
      else if (
        node !== bookmark.node &&
        event.relatedTarget === bookmark.node &&
        isKeyboardReachable(bookmark.node)
      )
        bookmark = undefined
    }
    const onPointerDown = (event: PointerEvent) => {
      if (bookmark && !root.contains(event.target as Node)) bookmark = undefined
    }
    root.addEventListener('scroll', onScroll, { capture: true, passive: true })
    root.addEventListener('pointerdown', retryEditRuntime, true)
    root.addEventListener('keydown', retryEditRuntime, true)
    doc.addEventListener('focusin', onFocus)
    doc.addEventListener('pointerdown', onPointerDown, true)
    return () => {
      root.removeEventListener('scroll', onScroll, true)
      root.removeEventListener('pointerdown', retryEditRuntime, true)
      root.removeEventListener('keydown', retryEditRuntime, true)
      doc.removeEventListener('focusin', onFocus)
      doc.removeEventListener('pointerdown', onPointerDown, true)
    }
  })
  onCleanup(() => {
    alive = false
  })
  createEffect(options.revision, (_next, previous) => {
    if (!previous) return
    setDraft(undefined)
    restore()
  })
  createEffect(options.intervals, restore)

  function selectPoint(point: EditPoint, extend: boolean) {
    if (!canSelect() || !selectionBetween(point, point)) return false
    const previous = draft()
    const anchor = previous?.anchor
    setDraft({
      anchor:
        extend && anchor && Boolean(anchor.slot) === Boolean(point.slot)
          ? anchor
          : point,
      point,
    })
    return true
  }

  return {
    canSelect,
    retryEditRuntime,
    draft,
    candidate,
    sourceWidth: () => pickup()?.sourceWidth,
    dragReady: () => Boolean(scope()),
    dragging: (faceId: string) => pickup()?.source.faceId === faceId,
    cancelKeyboardMove(node: HTMLElement) {
      const current = pickup()
      const drag = scope()
      if (
        current?.source.kind === 'move' &&
        current.source.node() === node &&
        drag?.operation()?.input === 'keyboard'
      )
        drag.cancel()
    },
    announcement,
    selectionDraft,
    registerAgendaFocus(focus: (id: string) => boolean) {
      focusAgenda = focus
      return () => {
        if (focusAgenda === focus) focusAgenda = undefined
      }
    },
    acceptedSelection: options.selection,
    register(
      id: string,
      event: Accessor<EventCalendarEvent>,
      kind: EditKind,
      day: Accessor<string>,
      node: () => HTMLElement | undefined,
      faceId = id,
    ) {
      const [element, setElement] = createSignal<HTMLElement>()
      const registration = createMemo(() => {
        const runtime = editRuntime()
        const dragScope = scope()
        if (!runtime || !dragScope) return
        return runtime.createDraggableRegistration(
          dragScope,
          {
            id,
            get label() {
              return event().label
            },
            get data() {
              return { kind, event: event(), day: day(), node, faceId }
            },
            get disabled() {
              return event().readOnly || !options.edits()
            },
          },
          kind === 'move' ? { spaceOnly: true } : undefined,
        )
      })
      createEffect(
        () => ({ registration: registration(), element: element() }),
        (next) => next.registration?.ref(next.element),
      )
      return (node: HTMLElement | undefined) => {
        setElement(node)
      }
    },
    layoutChanged() {
      if (scope()?.operation()?.input === 'pointer')
        setGeometry((value) => value + 1)
    },
    selectPoint(point: EditPoint, extend: boolean) {
      if (!selectPoint(point, extend)) return false
      setTapTools(true)
      return true
    },
    selectionKey(event: KeyboardEvent, point: EditPoint) {
      if (event.defaultPrevented || !canSelect()) return false
      if (event.key === ' ') {
        setTapTools(false)
        selectPoint(point, false)
      } else if (event.key === 'Enter') {
        const current = draft()
        const span = current && selectionBetween(current.anchor, current.point)
        if (!span) return false
        setTapTools(false)
        commitSelection(span, 'keyboard', true)
      } else if (event.key === 'Escape' && draft()) setDraft(undefined)
      else return false
      event.preventDefault()
      event.stopPropagation()
      return true
    },
    extendSelection(from: EditPoint, next: EditPoint) {
      if (!canSelect() || Boolean(from.slot) !== Boolean(next.slot))
        return false
      const anchor = draft()?.anchor ?? from
      if (!selectionBetween(anchor, next)) return false
      setTapTools(false)
      setDraft({ anchor, point: next })
      return true
    },
    commitDraft(input: EventCalendarInput) {
      const value = draft()
      const span = value && selectionBetween(value.anchor, value.point)
      if (!span) return false
      commitSelection(span, input, !options.selects())
      return true
    },
    cancelDraft() {
      if (!draft()) return false
      setDraft(undefined)
      return true
    },
    createFromSelection(input: EventCalendarInput) {
      if (!options.creates() || draft()) return
      const span = options.selection()
      if (span) options.create({ span, input })
    },
    clearSelection() {
      options.requestSelection(null)
    },
    showSelectionTools: () =>
      (!options.creates() || tapTools()) &&
      Boolean(draft() || (options.selects() && options.selection())),
    showCreate: () => options.selects() && options.creates(),
    showSelectionCommit: options.selects,
  }
}

export type CalendarInteraction = ReturnType<typeof createCalendarInteraction>
