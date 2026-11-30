import { createAnchorLocale } from '../internal/locale'
import type { LocalePreferences } from '../internal/locale'
import { PortalOwner } from '../internal/portalOwner'
import { portalMount } from '../internal/portalMount'
import { createContext, onCleanup, useContext } from 'solid-js'

const dialogNames = {
  dialog: 'Dialog',
  'alert-dialog': 'AlertDialog',
  sheet: 'Sheet',
} as const
export type DialogFamily = keyof typeof dialogNames

export function createDialogScope(
  family: DialogFamily,
  preferences: LocalePreferences,
) {
  const owner = useContext(PortalOwner)
  let trigger: HTMLElement | undefined
  let content: HTMLElement | undefined
  let cancel: HTMLElement | undefined
  let alertClose: HTMLElement | undefined
  let origin =
    typeof document === 'undefined'
      ? undefined
      : (document.activeElement as HTMLElement | null)
  const reading = createAnchorLocale(preferences, () => owner?.() ?? origin)
  onCleanup(() => {
    trigger = content = cancel = alertClose = undefined
    origin = undefined
  })
  return {
    family,
    reading,
    name: dialogNames[family],
    setTrigger: (node: HTMLElement) => {
      trigger = node
      reading.setAnchor(node)
    },
    setContent: (node: HTMLElement) => {
      content = node
    },
    setCancel: (node: HTMLElement) => {
      cancel = node
    },
    setAlertClose: (node: HTMLElement) => {
      alertClose = node
    },
    activateAlertCancel: () => {
      const button = cancel?.isConnected ? cancel : alertClose
      if (
        button &&
        content?.contains(button) &&
        !button.matches(":disabled, [aria-disabled='true']")
      )
        button.click()
    },
    initialAlertFocus: (event: Event) => {
      if (event.defaultPrevented) return
      event.preventDefault()
      ;(cancel ?? content)?.focus({ preventScroll: true })
    },
    mount: () => {
      const mount = portalMount(trigger ?? owner?.() ?? origin)
      // A control boundary without a containing scope keeps the body fallback.
      return mount === trigger ? undefined : mount
    },
  }
}
export const DialogScope = createContext<ReturnType<
  typeof createDialogScope
> | null>(null)
export function useDialogScope() {
  const scope = useContext(DialogScope)
  if (!scope) throw new Error('Use dialog parts inside Dialog.Root')
  return scope
}
