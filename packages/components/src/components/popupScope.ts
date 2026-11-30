import { createAnchorLocale } from '../internal/locale'
import type { LocalePreferences } from '../internal/locale'
import { portalMount } from '../internal/portalMount'
import { createContext, onCleanup, useContext } from 'solid-js'

export type PopupFamily =
  'popover' | 'tooltip' | 'dropdown-menu' | 'context-menu'

export function createPopupScope(
  family: PopupFamily,
  anchor?: () => HTMLElement | undefined,
  preferences?: LocalePreferences,
) {
  const reading = createAnchorLocale(preferences, anchor)
  let trigger: HTMLElement | undefined
  onCleanup(() => {
    trigger = undefined
  })
  return {
    family,
    reading,
    setTrigger: (node: HTMLElement) => {
      trigger = node
      reading.setAnchor(node)
    },
    mount: () => portalMount(trigger ?? anchor?.()),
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
