import {
  createEffect,
  createMemo,
  createSignal,
  For,
  onSettled,
  Show,
  untrack,
} from 'solid-js'
import type { JSX } from '@solidjs/web'
import { EmptyState } from '../components/Display'
import { Popover } from '../components/Popover'
import { isKeyboardReachable } from '../internal/renderedElement'
import { createTableVirtualizer } from '../virtual/createVirtualizer'
import { VirtualRows } from '../virtual/VirtualRows'
import type { useCalendarContext } from './EventCalendar'
import type { CalendarPlacement } from './month'
import { CalendarEditPreview } from './EditPreview'
import { spanIntersects } from './editSpan'
import type { EventCalendarSpan } from './types'
import { EventButton } from './EventButton'

type Calendar = ReturnType<typeof useCalendarContext>
type Placement = CalendarPlacement<unknown>
type ListRow = { day: string; placement: Placement; heading?: string }

export function DayEvents(props: {
  calendar: Calendar
  day: string
  events: readonly Placement[]
  label: string
}) {
  const rows = createMemo(
    () =>
      new Map(
        props.events.map((placement) => [
          placement.event.id,
          { day: props.day, placement },
        ]),
      ),
  )
  return (
    <EventList calendar={props.calendar} rows={rows()} label={props.label} />
  )
}

export function EventList(props: {
  calendar: Calendar
  rows: ReadonlyMap<string, ListRow>
  label: string
  dayHeading?: (day: string) => string
}) {
  const keys = createMemo(() => [...props.rows.keys()])
  const content = (row: () => ListRow) => (
    <EventButton
      placement={row().placement}
      calendar={props.calendar}
      day={row().day}
    />
  )
  return (
    <Show
      when={props.dayHeading || keys().length}
      fallback={<EmptyState>{props.calendar.messages.empty}</EmptyState>}
    >
      <Show
        when={props.dayHeading || keys().length > 48}
        fallback={
          <ul class="ui-event-calendar-list" aria-label={props.label}>
            <For each={keys()}>
              {(key) => (
                <Show when={props.rows.get(key)}>
                  {(row) => <li>{content(row)}</li>}
                </Show>
              )}
            </For>
          </ul>
        }
      >
        <WindowedEventList
          keys={keys()}
          rows={props.rows}
          label={props.label}
          render={content}
          dayHeading={props.dayHeading}
          emptyMessage={props.calendar.messages.empty}
          calendar={props.calendar}
        />
      </Show>
    </Show>
  )
}

function WindowedEventList(props: {
  keys: string[]
  rows: ReadonlyMap<string, ListRow>
  label: string
  render: (row: () => ListRow) => JSX.Element
  dayHeading?: (day: string) => string
  emptyMessage: string
  calendar: Calendar
}) {
  let list!: HTMLDivElement
  let probe!: HTMLSpanElement
  let pending: string | undefined
  let previous: { element: HTMLElement; index: number; key: string } | undefined
  const [rowHeight, setRowHeight] = createSignal(26)
  const [offset, setOffset] = createSignal(0)
  const indexes = createMemo(
    () => new Map(props.keys.map((key, index) => [key, index])),
  )
  const virtual = createTableVirtualizer({
    mode: 'measured',
    get keys() {
      return props.keys
    },
    get measurementVersion() {
      return rowHeight()
    },
    get estimateSize() {
      const height = rowHeight()
      const rows = props.rows
      return (key: string) => height * (rows.get(key)?.heading ? 2 : 1)
    },
    get scrollMargin() {
      return props.dayHeading ? rowHeight() : 0
    },
    initialRect: { width: 0, height: 156 },
    getScrollElement: () => list,
  })
  const mounted = (key: string) =>
    Array.from(list.querySelectorAll<HTMLElement>('[data-calendar-row]'))
      .find((row) => row.dataset.calendarRow === key)
      ?.querySelector<HTMLElement>('[data-event-id]')
  function focusRow(key: string) {
    pending = key
    virtual.scrollToKey(key)
    const target = mounted(key)
    if (target) {
      pending = undefined
      target.focus({ preventScroll: true })
    }
  }
  createEffect(
    () => props.dayHeading && props.calendar.interaction(),
    (interaction) =>
      interaction?.registerAgendaFocus((id) => {
        const key = props.keys.find(
          (key) => props.rows.get(key)?.placement.event.id === id,
        )
        if (key === undefined) return false
        focusRow(key)
        return true
      }),
  )
  function rangeRows(span: EventCalendarSpan, eventId?: string) {
    const byDay = new Map<string, string>()
    let source: string | undefined
    for (const key of props.keys) {
      const row = props.rows.get(key)!
      const matches = row.placement.event.id === eventId
      if (matches) source ??= key
      if (
        spanIntersects(span, { day: row.day }, props.calendar.zone(), true) &&
        (!byDay.has(row.day) || matches)
      )
        byDay.set(row.day, key)
    }
    return new Set(byDay.size ? byDay.values() : source ? [source] : [])
  }
  const previewRows = createMemo(() => {
    const proposal = props.calendar.preview()
    if (props.dayHeading && proposal)
      return rangeRows(proposal.next, proposal.id)
    return undefined
  })
  const selectedRows = createMemo(() => {
    const span = props.calendar.displayedSelection()
    if (props.dayHeading && span) return rangeRows(span)
    return undefined
  })
  const firstVisible = () =>
    virtual
      .getItems()
      .find(
        (item) => item.end > offset() + (props.dayHeading ? rowHeight() : 0),
      )
  const visibleDay = () => {
    const key = firstVisible()?.key ?? props.keys[0]
    return key === undefined ? undefined : props.rows.get(String(key))?.day
  }
  onSettled(() => {
    const measure = () => {
      const height = probe.getBoundingClientRect().height
      if (height) setRowHeight(height)
    }
    const observer =
      typeof ResizeObserver === 'undefined'
        ? undefined
        : new ResizeObserver(measure)
    observer?.observe(probe)
    measure()
    return () => observer?.disconnect()
  })
  createEffect(
    () => [virtual.getKeys(), props.keys],
    () => {
      queueMicrotask(() => {
        if (!list.isConnected) return
        if (pending !== undefined) {
          const target = mounted(pending)
          if (target) {
            pending = undefined
            target.focus({ preventScroll: true })
            return
          }
          if (!untrack(() => indexes().has(pending!))) pending = undefined
        }
        if (
          previous &&
          !previous.element.isConnected &&
          list.ownerDocument.activeElement === list.ownerDocument.body
        ) {
          const keys = untrack(() => props.keys)
          if (!keys.length && props.dayHeading) {
            previous = undefined
            list.focus({ preventScroll: true })
            return
          }
          if (
            props.dayHeading &&
            !untrack(() => indexes().has(previous!.key))
          ) {
            const id = previous.element.dataset.eventId
            const moved = untrack(() =>
              keys.find(
                (key) => props.rows.get(key)?.placement.event.id === id,
              ),
            )
            if (moved !== undefined) {
              focusRow(moved)
              return
            }
          }
          const fallback = keys[Math.min(previous.index, keys.length - 1)]
          const nearby =
            untrack(firstVisible)?.key ?? untrack(virtual.getKeys)[0]
          const target =
            mounted(previous.key) ??
            (fallback !== undefined ? mounted(fallback) : undefined) ??
            (nearby !== undefined ? mounted(String(nearby)) : undefined)
          target?.focus({ preventScroll: true })
        }
      })
    },
  )
  return (
    <div
      class="ui-event-calendar-list ui-event-calendar-window"
      data-slot={props.dayHeading ? 'event-calendar-viewport' : undefined}
      role={props.keys.length ? 'list' : 'region'}
      tabindex={props.dayHeading ? -1 : undefined}
      aria-label={props.label}
      ref={(node) => {
        list = node
      }}
      onScroll={(event) => setOffset(event.currentTarget.scrollTop)}
      onFocusIn={(event) => {
        const element = (event.target as HTMLElement).closest<HTMLElement>(
          '[data-event-id]',
        )
        const key = element?.closest<HTMLElement>('[data-calendar-row]')
          ?.dataset.calendarRow
        const index = key === undefined ? undefined : indexes().get(key)
        if (element && key !== undefined && index !== undefined)
          previous = { element, key, index }
      }}
      onFocusOut={(event) => {
        if (
          event.relatedTarget &&
          !list.contains(event.relatedTarget as Node)
        ) {
          previous = undefined
          pending = undefined
        }
      }}
      onKeyDown={(event) => {
        if (event.defaultPrevented) return
        const focused = event.target as HTMLElement
        if (focused.closest('input, textarea, [contenteditable]')) return
        const editor = focused.closest('[data-calendar-editable]')
        if (event.key === 'Tab' && editor) {
          const controls = [...editor.querySelectorAll('button')]
          if (controls.at(event.shiftKey ? 0 : -1) !== focused) return
        }
        const key = (event.target as HTMLElement).closest<HTMLElement>(
          '[data-calendar-row]',
        )?.dataset.calendarRow
        const index = key === undefined ? undefined : indexes().get(key)
        if (index === undefined) return
        let next: number
        switch (event.key) {
          case 'Home':
            next = 0
            break
          case 'End':
            next = props.keys.length - 1
            break
          case 'ArrowUp':
            next = index - 1
            break
          case 'ArrowDown':
            next = index + 1
            break
          case 'Tab':
            next = index + (event.shiftKey ? -1 : 1)
            break
          default:
            return
        }
        const nextKey = props.keys[next]
        if (nextKey === undefined) return
        const target = mounted(nextKey)
        if (event.key === 'Tab' && target && !props.dayHeading) return
        event.preventDefault()
        if (target && !props.dayHeading) {
          target.focus()
          return
        }
        focusRow(nextKey)
      }}
    >
      <span
        class="ui-event-calendar-measure"
        aria-hidden="true"
        ref={(node) => {
          probe = node
        }}
      />
      <Show when={props.dayHeading && visibleDay()}>
        {(day) => (
          <h3 class="ui-event-calendar-agenda-heading ui-event-calendar-agenda-sticky">
            {props.dayHeading?.(day())}
          </h3>
        )}
      </Show>
      <Show when={!props.keys.length}>
        <EmptyState>{props.emptyMessage}</EmptyState>
      </Show>
      <VirtualRows
        window={virtual}
        layout="block"
        renderRow={(key) => (
          <Show when={props.rows.get(key)}>
            {(row) => (
              <div
                role="listitem"
                data-calendar-row={key}
                data-calendar-day={
                  props.dayHeading && props.calendar.edits()
                    ? row().day
                    : undefined
                }
                data-calendar-edit-cell={
                  props.dayHeading && props.calendar.edits() ? '' : undefined
                }
                data-heading={row().heading ? '' : undefined}
                aria-posinset={(indexes().get(key) ?? 0) + 1}
                aria-setsize={props.keys.length}
                aria-label={props.dayHeading?.(row().day)}
              >
                <Show when={row().heading}>
                  {(heading) => (
                    <h3 class="ui-event-calendar-agenda-heading">
                      {heading()}
                    </h3>
                  )}
                </Show>
                <div class="ui-event-calendar-list-event">
                  {props.render(row)}
                  <Show when={selectedRows()?.has(key)}>
                    <CalendarEditPreview part="agenda" selection />
                  </Show>
                  <Show when={previewRows()?.has(key)}>
                    <CalendarEditPreview part="agenda" />
                  </Show>
                </div>
              </div>
            )}
          </Show>
        )}
      />
    </div>
  )
}

export function EventOverflow(props: {
  id: string
  calendar: Calendar
  anchor: HTMLButtonElement | undefined
  day: string | undefined
  label: string
  events: readonly Placement[] | undefined
  onClose: () => void
  fallbackFocus: (day: string) => HTMLElement | null
}) {
  let content: HTMLElement | undefined
  let opener: { anchor: HTMLButtonElement; day: string } | undefined
  return (
    <Popover
      open={Boolean(props.anchor && props.events)}
      anchorRef={() => props.anchor}
      locale={props.calendar.locale()}
      dir={props.calendar.direction()}
      onOpenChange={(open) => {
        if (!open) props.onClose()
      }}
    >
      <Popover.Portal>
        <Popover.Content
          id={props.id}
          aria-label={props.label || props.calendar.messages.calendar}
          class="ui-event-calendar-popover"
          ref={(node) => {
            content = node
          }}
          onOpenAutoFocus={(event) => {
            if (props.anchor && props.day)
              opener = { anchor: props.anchor, day: props.day }
            const first = content?.querySelector<HTMLElement>('[data-event-id]')
            if (!first) return
            event.preventDefault()
            first.focus({ preventScroll: true })
          }}
          onCloseAutoFocus={(event) => {
            if (event.defaultPrevented || !opener) return
            const { anchor, day } = opener
            const doc = anchor.ownerDocument
            const focused = doc.activeElement
            if (focused && focused !== doc.body && !content?.contains(focused))
              return
            const target = isKeyboardReachable(anchor)
              ? anchor
              : props.fallbackFocus(day)
            if (target) {
              event.preventDefault()
              target.focus({ preventScroll: true })
            }
          }}
          onInteractOutside={(event) => {
            if (props.anchor?.contains(event.target as Node))
              event.preventDefault()
          }}
        >
          <div data-slot="event-calendar-more-content">
            <Show when={props.events}>
              {(entries) => (
                <>
                  <Popover.Title>{props.label}</Popover.Title>
                  <DayEvents
                    calendar={props.calendar}
                    day={props.day ?? ''}
                    label={props.label}
                    events={entries()}
                  />
                </>
              )}
            </Show>
            <Popover.CloseButton aria-label={props.calendar.messages.close}>
              {props.calendar.messages.close}
            </Popover.CloseButton>
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover>
  )
}
