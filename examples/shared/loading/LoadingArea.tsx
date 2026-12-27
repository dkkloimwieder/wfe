import './loading-area.css'
import { createEffect, createUniqueId, Show } from 'solid-js'
import { EmptyState, Spinner } from '@wfe/components/display'

/** The company name bent into a spinner. It takes the text color around it. */
function LoadingRing() {
  const path = `loading-ring-${createUniqueId()}`
  return (
    <svg
      class="loading-ring"
      viewBox="0 0 100 100"
      aria-hidden="true"
      // All rings share one start time. A ring that replaces another one goes on
      // from the same angle.
      style={{ 'animation-delay': `-${Math.round(performance.now())}ms` }}
    >
      {/* A circle of radius 36, so 226.2 around. It runs clockwise from the
          bottom. The text takes 190 in every font. The other 36.2 is the
          spinner gap, half of it on each side of the start. */}
      <path
        id={path}
        fill="none"
        d="M50 86a36 36 0 1 1 0-72a36 36 0 1 1 0 72"
      />
      <text font-size="14" textLength="190" lengthAdjust="spacing">
        <textPath href={`#${path}`} startOffset="18.1">
          WAMN INDUSTRIES...
        </textPath>
      </text>
    </svg>
  )
}

const overlays = new WeakMap<Element, number>()

function changeOverlayCount(parent: Element, delta: 1 | -1) {
  const count = (overlays.get(parent) ?? 0) + delta
  if (count) overlays.set(parent, count)
  else overlays.delete(parent)
  parent.toggleAttribute('data-loading-over', count > 0)
}

/** Every example app shows this while its content loads. */
export function LoadingArea(props: {
  /** Small is for an area that is lower than the ring. A line is for one field,
      a toolbar or a footer, where a ring is unreadable. */
  size?: 'small' | 'line'
  /** Shows the ring over the old content, which fades and does not move. */
  over?: boolean
  /** Another status in the same area already tells screen readers. */
  silent?: boolean
  /** Names what loads. A ring gives it only to screen readers. */
  label?: string
}) {
  let area: HTMLDivElement | undefined
  createEffect(
    () => props.size !== 'line' && props.over,
    (over) => {
      const parent = over && area?.parentElement
      if (!parent) return
      changeOverlayCount(parent, 1)
      return () => changeOverlayCount(parent, -1)
    },
  )
  return (
    <Show
      when={props.size === 'line'}
      fallback={
        <EmptyState
          ref={(element) => (area = element)}
          class="loading-area"
          data-size={props.size}
          data-over={props.over ? '' : undefined}
        >
          <LoadingRing />
          <Show when={!props.silent}>
            <span class="sr-only" role="status">
              {props.label ?? 'Loading'}
            </span>
          </Show>
        </EmptyState>
      }
    >
      <span role={props.silent ? undefined : 'status'}>
        <Spinner /> {props.label ?? 'Loading…'}
      </span>
    </Show>
  )
}
