import { children, Show } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { styledClasses, type ClassValue } from '../internal/classes'

/** Shared triangle for a popup or disclosure. Presets can retain the supplied glyph. */
export function PopupCaret(props: {
  children?: JSX.Element
  automatic?: boolean
  choice?: boolean
  class?: ClassValue
}) {
  const glyph = children(() => props.children)
  return (
    <>
      <span
        class={styledClasses('ui-popup-caret', props.class)}
        data-popup-caret-auto={props.automatic ? '' : undefined}
        data-popup-caret-choice={
          props.choice && glyph() == null ? '' : undefined
        }
        aria-hidden="true"
      />
      <Show when={!props.automatic}>
        <span class="ui-popup-caret-fallback">{glyph()}</span>
      </Show>
    </>
  )
}
