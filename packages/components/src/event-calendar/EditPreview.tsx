import type { JSX } from '@solidjs/web'

export function CalendarEditPreview(props: {
  part: 'month' | 'strip' | 'time' | 'agenda'
  selection?: boolean
  overflow?: boolean
  style?: JSX.CSSProperties
}) {
  return (
    <div
      class={
        props.part === 'time'
          ? 'ui-event-calendar-preview ui-event-calendar-timed-chip'
          : 'ui-event-calendar-preview'
      }
      data-has-overflow={props.overflow ? '' : undefined}
      data-calendar-preview={props.selection ? undefined : props.part}
      data-calendar-range={props.selection ? props.part : undefined}
      aria-hidden="true"
      style={props.style}
    />
  )
}
