import { children, createMemo } from 'solid-js'
import { LocaleContext } from '../internal/locale'
import type { LocalePreferences } from '../internal/locale'
import type { PopupFamily } from './popupScope'
import { PopupScope, createPopupScope } from './popupScope'
import type { JSX } from '@solidjs/web'

/** Share only the identical scope; callers retain their typed family primitive. */
export function popupRoot(
  render: () => JSX.Element,
  family: PopupFamily,
  anchor?: () => HTMLElement | undefined,
  preferences?: LocalePreferences,
) {
  const scope = createPopupScope(family, anchor, preferences)
  return (
    <PopupScope value={scope}>
      <LocaleContext value={scope.reading}>{render()}</LocaleContext>
    </PopupScope>
  )
}

/** Share the existing frame without adding another owner or portal. */
export function popupPortalFrame(
  props: { children?: JSX.Element },
  family: PopupFamily,
) {
  return (
    <div
      data-slot={`${family}-portal`}
      data-ui=""
      class="ui-popup-portal"
      style={{ display: 'contents' }}
    >
      {props.children}
    </div>
  )
}

// Give bare text a face while leaving explicit item labels and icons in place.
export function PopupRowLabel(props: { children?: JSX.Element }) {
  const parts = children(() => props.children)
  const labels = createMemo(() => {
    const result: JSX.Element[] = []
    let text = ''
    const appendLabel = (label: string) => {
      if (label) result.push(<span class="ui-action-label">{label}</span>)
    }
    for (const part of parts.toArray()) {
      if (typeof part === 'string' || typeof part === 'number') {
        text += part
      } else {
        appendLabel(text)
        text = ''
        result.push(part)
      }
    }
    appendLabel(text)
    return result
  })
  return <>{labels()}</>
}
