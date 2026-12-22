import { createAnchorLocale } from '../internal/locale'
import type { LocalePreferences } from '../internal/locale'
import { portalMount } from '../internal/portalMount'
import { createContext, untrack, useContext } from 'solid-js'

export type PopupFamily =
  'popover' | 'tooltip' | 'dropdown-menu' | 'context-menu'

export function createPopupScope(
  family: PopupFamily,
  anchor?: () => HTMLElement | undefined,
  preferences?: LocalePreferences,
) {
  const reading = createAnchorLocale(preferences, anchor)
  return {
    family,
    reading,
    setTrigger: reading.setAnchor,
    mount: () => portalMount(untrack(reading.anchor) ?? anchor?.()),
  }
}
export const PopupScope = createContext<ReturnType<
  typeof createPopupScope
> | null>(null)
export function usePopupScope() {
  const scope = useContext(PopupScope)
  if (!scope) throw new Error('Use popup parts inside their Root')
  return scope
}
