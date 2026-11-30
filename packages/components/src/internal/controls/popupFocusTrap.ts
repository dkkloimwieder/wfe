import { createFocusTrap } from '@solid-primitives/focus'
import {
  createEffect,
  createRoot,
  getOwner,
  runWithOwner,
  untrack,
  type Accessor,
} from 'solid-js'

export function createPopupFocusTrap(options: {
  element: Accessor<HTMLElement | undefined>
  enabled: Accessor<boolean>
  onInitialFocus: (event: Event) => void
}) {
  const owner = getOwner()
  createEffect(
    () => (options.enabled() ? options.element() : undefined),
    (element) => {
      if (!element) return
      let current = true
      let initial = true
      const dispose = runWithOwner(owner, () =>
        createRoot((dispose) => {
          createFocusTrap({
            element,
            restoreFocus: false,
            onInitialFocus: (event) =>
              untrack(() => {
                const document = element.ownerDocument
                const focus = document.activeElement
                // The trap schedules the same callback for opening and for
                // focus lost after a DOM mutation. A child popup can regain
                // focus between that mutation and the deferred callback.
                if (
                  !current ||
                  !element.isConnected ||
                  (!initial && focus && focus !== document.body)
                ) {
                  event.preventDefault()
                  return
                }
                initial = false
                options.onInitialFocus(event)
              }),
          })
          return dispose
        }),
      )
      return () => {
        current = false
        dispose()
      }
    },
  )
}
