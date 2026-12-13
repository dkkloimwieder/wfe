import { Show } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { styledClasses, type ClassValue } from '../internal/classes'

/** Shared triangle for a popup or disclosure. Presets can retain the supplied glyph. */
export function PopupCaret(props: {
  children?: JSX.Element
  automatic?: boolean
  class?: ClassValue
}) {
  return (
    <>
      <span
        class={styledClasses('ui-popup-caret', props.class)}
        data-popup-caret-auto={props.automatic ? '' : undefined}
        aria-hidden="true"
      />
      <Show when={!props.automatic}>
        <span class="ui-popup-caret-fallback">{props.children}</span>
      </Show>
    </>
  )
}
