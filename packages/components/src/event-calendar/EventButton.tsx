import { createMemo, createUniqueId, For, Show } from 'solid-js'
import { Dynamic } from '@solidjs/web'
import {
  iconChevronLeft,
  iconChevronRight,
  iconGripVertical,
  iconLock,
} from '../icons'
import { Icon } from '../components/Icon'
import { eventResizeKinds } from './editSpan'
import type { ResizeKind } from './editSpan'
import type { CalendarInteraction } from './interaction'
import { parseDate } from '../utils/date'
import { dateFormatter } from '../utils/intlFormat'
import type { useCalendarContext } from './EventCalendar'
import type { CalendarPlacement } from './month'
import { formatZonedRange } from './period'

type Calendar = ReturnType<typeof useCalendarContext>
type Placement = CalendarPlacement<unknown>

interface EventButtonProps {
  calendar: Calendar
  placement: Placement
  day: string
  tabindex?: number
  showTime?: boolean
}

export function EventButton(props: EventButtonProps) {
  const editor = () =>
    props.calendar.edits() && !props.placement.event.readOnly
      ? props.calendar.interaction()
      : undefined
  return (
    <Show when={editor()} keyed fallback={<EventFace {...props} />}>
      {(interaction) => <EditableEvent {...props} interaction={interaction} />}
    </Show>
  )
}

function EventFace(
  props: EventButtonProps & {
    interaction?: CalendarInteraction
    ref?: (node: HTMLElement) => void
  },
) {
  const event = () => props.placement.event
  const { messages } = props.calendar
  const readOnly = () => props.calendar.readOnly() || event().readOnly
  const actionable = () =>
    Boolean(props.interaction) ||
    props.calendar.view() === 'month' ||
    props.calendar.hasActivation()
  let touch = false
  let lastTap: number | undefined
  function activate() {
    props.calendar.activate(event())
  }
  function click(event: MouseEvent) {
    if (event.defaultPrevented) return
    if (!props.interaction) {
      activate()
      return
    }
    props.interaction.retryEditRuntime()
    const element = event.currentTarget as HTMLElement
    element.focus({ preventScroll: true })
    touch = 'pointerType' in event && event.pointerType === 'touch'
    if (!touch) {
      lastTap = undefined
      return
    }
    const second = lastTap !== undefined && event.timeStamp - lastTap <= 300
    lastTap = second ? undefined : event.timeStamp
    if (second) activate()
  }
  function keydown(event: KeyboardEvent & { currentTarget: HTMLElement }) {
    if (
      !event.defaultPrevented &&
      !event.isComposing &&
      (event.key === 'Enter' || event.key === 'F2')
    ) {
      event.preventDefault()
      props.interaction?.cancelKeyboardMove(event.currentTarget)
      activate()
    }
  }
  const time = () => {
    const current = event()
    return current.allDay || props.showTime === false
      ? undefined
      : dateFormatter(props.calendar.locale(), {
          hour: 'numeric',
          minute: 'numeric',
          timeZone: props.calendar.zone(),
        }).format(current.start)
  }
  const label = () => {
    const current = event()
    const locale = props.calendar.locale()
    const period = current.allDay
      ? dateFormatter(locale, {
          calendar: 'gregory',
          timeZone: 'UTC',
          dateStyle: 'full',
        }).formatRange(
          parseDate(current.start)!,
          new Date(parseDate(current.end)!.getTime() - 1),
        )
      : formatZonedRange(
          dateFormatter(locale, {
            calendar: 'gregory',
            timeZone: props.calendar.zone(),
            weekday: 'long',
            year: 'numeric',
            month: 'long',
            day: 'numeric',
            hour: 'numeric',
            minute: 'numeric',
            timeZoneName: 'shortOffset',
          }),
          current.start,
          current.end,
        )
    return [
      current.label,
      period,
      current.allDay ? messages.allDay : messages.timed,
      readOnly() ? messages.readOnly : undefined,
      props.placement.continuesBefore ? messages.continuesBefore : undefined,
      props.placement.continuesAfter ? messages.continuesAfter : undefined,
    ]
      .filter(Boolean)
      .join(', ')
  }
  return (
    <Dynamic
      component={actionable() ? 'button' : 'span'}
      type={actionable() ? 'button' : undefined}
      role={actionable() ? undefined : 'group'}
      class="ui-event-calendar-event"
      data-slot="event-calendar-event"
      data-event-id={event().id}
      data-ui-text="value"
      data-readonly={readOnly() ? '' : undefined}
      data-tone={event().tone ?? 'neutral'}
      data-all-day={event().allDay ? '' : undefined}
      data-continues-before={props.placement.continuesBefore ? '' : undefined}
      data-continues-after={props.placement.continuesAfter ? '' : undefined}
      ref={props.ref}
      aria-label={label()}
      tabindex={props.tabindex ?? (actionable() ? undefined : 0)}
      aria-keyshortcuts={
        props.interaction
          ? props.calendar.hasActivation()
            ? 'Space Enter F2'
            : 'Space'
          : undefined
      }
      aria-describedby={
        props.interaction ? props.calendar.editHelpId : undefined
      }
      onBlur={
        props.interaction
          ? (event: FocusEvent & { currentTarget: HTMLElement }) =>
              props.interaction?.cancelKeyboardMove(event.currentTarget)
          : undefined
      }
      onClick={actionable() ? click : undefined}
      onDblClick={
        props.interaction
          ? () => {
              if (!touch) activate()
            }
          : undefined
      }
      onKeyDown={props.interaction ? keydown : undefined}
    >
      <Show when={readOnly()}>
        <Icon glyph={iconLock} class="ui-gantt-lock" />
      </Show>
      <Show when={props.placement.continuesBefore}>
        <Icon glyph={iconChevronLeft} class="ui-event-calendar-continuation" />
      </Show>
      <span class="ui-gantt-bar-label" data-value>
        {props.calendar.renderEvent(event(), {
          view: props.calendar.view(),
          day: props.day,
          continuesBefore: props.placement.continuesBefore,
          continuesAfter: props.placement.continuesAfter,
        })}
      </span>
      <Show when={time()}>
        {(text) => (
          <span
            class="ui-gantt-bar-label ui-event-calendar-event-time"
            aria-hidden="true"
          >
            {text()}
          </span>
        )}
      </Show>
      <Show when={props.placement.continuesAfter}>
        <Icon glyph={iconChevronRight} class="ui-event-calendar-continuation" />
      </Show>
    </Dynamic>
  )
}

function EditableEvent(
  props: EventButtonProps & { interaction: CalendarInteraction },
) {
  const event = () => props.placement.event
  const day = () => props.day
  const id = createUniqueId()
  const { messages } = props.calendar
  const handles = createMemo(() =>
    eventResizeKinds(
      event(),
      props.calendar.view(),
      props.placement.continuesBefore,
      props.placement.continuesAfter,
    ),
  )
  let node: HTMLElement | undefined
  const move = props.interaction.register(id, event, 'move', day, () => node)
  const label = (kind: ResizeKind) =>
    kind === 'resize-start' ? messages.resizeStart : messages.resizeEnd
  function Handle(propsHandle: { kind: ResizeKind }) {
    const kind = propsHandle.kind
    const handle = props.interaction.register(
      `${id}-${kind}`,
      event,
      kind,
      day,
      () => node,
      id,
    )
    return (
      <button
        type="button"
        class="ui-gantt-resize ui-event-calendar-edit-handle"
        data-kind={kind}
        data-slot="event-calendar-edit-handle"
        tabindex={props.tabindex}
        aria-disabled={props.interaction.dragReady() ? undefined : 'true'}
        aria-label={`${label(kind)} ${event().label}`}
        ref={handle}
        onPointerDown={props.interaction.retryEditRuntime}
        onKeyDown={props.interaction.retryEditRuntime}
      >
        <Icon glyph={iconGripVertical} class="ui-event-calendar-resize-grip" />
      </button>
    )
  }
  return (
    <div
      data-calendar-editable=""
      data-dragging={props.interaction.dragging(id) ? '' : undefined}
      class="ui-event-calendar-editable"
    >
      <EventFace
        {...props}
        interaction={props.interaction}
        ref={(element) => {
          node = element
          move(element)
        }}
      />
      <For each={handles()}>{(kind) => <Handle kind={kind} />}</For>
    </div>
  )
}
