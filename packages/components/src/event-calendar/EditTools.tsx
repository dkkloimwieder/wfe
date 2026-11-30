import { Show } from 'solid-js'
import { Button } from '../components/NativeFields'
import { parseDate } from '../utils/date'
import { dateFormatter } from '../utils/intlFormat'
import type { useCalendarContext } from './EventCalendar'
import type { CalendarInteraction } from './interaction'
import { formatZonedRange } from './period'
import type { EventCalendarSpan } from './types'

export function CalendarEditTools(props: {
  calendar: ReturnType<typeof useCalendarContext>
  interaction: CalendarInteraction
}) {
  const { messages } = props.calendar
  let selectionOrigin: HTMLElement | undefined
  let selectionTools: HTMLDivElement | undefined
  function describe(span: EventCalendarSpan | undefined) {
    if (!span) return ''
    if (span.allDay) {
      return dateFormatter(props.calendar.locale(), {
        timeZone: 'UTC',
        dateStyle: 'medium',
      }).formatRange(
        parseDate(span.start)!,
        new Date(+parseDate(span.end)! - 1),
      )
    }
    return formatZonedRange(
      dateFormatter(props.calendar.locale(), {
        timeZone: props.calendar.zone(),
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: 'numeric',
        timeZoneName: 'shortOffset',
      }),
      span.start,
      span.end,
    )
  }
  const draft = () => props.interaction.selectionDraft()
  const accepted = () => props.interaction.acceptedSelection()
  const preview = () => describe(props.interaction.candidate()?.next)
  const input = (event: MouseEvent) => (event.detail ? 'pointer' : 'keyboard')
  function restoreSelectionFocus() {
    const panel = selectionTools
    const origin = selectionOrigin
    queueMicrotask(() => {
      if (
        origin?.isConnected &&
        origin.ownerDocument.activeElement === origin.ownerDocument.body &&
        !panel?.isConnected
      )
        origin.focus({ preventScroll: true })
    })
  }
  return (
    <>
      <div class="sr-only" aria-live="polite" aria-atomic="true">
        {props.interaction.announcement()}
      </div>
      <div class="sr-only" aria-live="polite" aria-atomic="true">
        {preview()}
      </div>
      <Show when={props.interaction.showSelectionTools()}>
        <div
          ref={(node) => {
            selectionTools = node
          }}
          class="ui-card ui-event-calendar-selection-tools"
          data-slot="event-calendar-selection-tools"
          role="group"
          aria-label={messages.selectRange}
          onFocusIn={(event) => {
            const origin = event.relatedTarget
            if (
              origin instanceof HTMLElement &&
              !event.currentTarget.contains(origin)
            )
              selectionOrigin = origin
          }}
          onKeyDown={(event) => {
            if (event.key === 'Escape' && props.interaction.cancelDraft()) {
              event.preventDefault()
              event.stopPropagation()
              restoreSelectionFocus()
            }
          }}
        >
          <span>{describe(draft() ?? accepted() ?? undefined)}</span>
          <Show when={props.interaction.draft()}>
            <Button
              type="button"
              onClick={(event) => {
                props.interaction.commitDraft(input(event))
                restoreSelectionFocus()
              }}
            >
              {props.interaction.showSelectionCommit()
                ? messages.selectRange
                : messages.create}
            </Button>
            <Button
              type="button"
              onClick={() => {
                props.interaction.cancelDraft()
                restoreSelectionFocus()
              }}
            >
              {messages.cancel}
            </Button>
          </Show>
          <Show when={props.interaction.showCreate()}>
            <Button
              type="button"
              disabled={!accepted() || Boolean(props.interaction.draft())}
              onClick={(event) =>
                props.interaction.createFromSelection(input(event))
              }
            >
              {messages.create}
            </Button>
          </Show>
          <Show
            when={
              accepted() &&
              !props.interaction.draft() &&
              props.interaction.showSelectionCommit()
            }
          >
            <Button
              type="button"
              onClick={() => {
                props.interaction.clearSelection()
                restoreSelectionFocus()
              }}
            >
              {messages.clearSelection}
            </Button>
          </Show>
        </div>
      </Show>
    </>
  )
}
