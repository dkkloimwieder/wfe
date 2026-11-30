import { createHideOutside } from '@solid-primitives/interaction'
import { createEffect, createMemo, createSignal, untrack } from 'solid-js'
import type { Accessor } from 'solid-js'

export const nestedDismissableLayers = new WeakMap<
  HTMLElement,
  Accessor<readonly Element[]>
>()

/** Hide the background only after the focus primitive or caller enters the modal. */
export function createModalHideOutside(options: {
  element: Accessor<HTMLElement | undefined>
  enabled: Accessor<boolean>
  targets?: Accessor<Array<Element>>
}) {
  const session = createMemo(() => {
    const element = options.enabled() && options.element()
    return element ? { element } : undefined
  })
  const [enteredSession, setEnteredSession] =
    createSignal<ReturnType<typeof session>>()
  const [visibleDescendants, setVisibleDescendants] = createSignal<
    readonly Element[]
  >([], {
    ownedWrite: true,
    equals: (left, right) =>
      left.length === right.length &&
      left.every((element, index) => element === right[index]),
  })
  const targets = () =>
    options.targets?.() ?? (options.element() ? [options.element()!] : [])
  createEffect(session, (current) => {
    if (!current) return
    const document = current.element.ownerDocument
    const capture = () => {
      if (
        untrack(targets).some((target) =>
          target.contains(document.activeElement),
        )
      )
        setEnteredSession(current)
    }
    capture()
    document.addEventListener('focusin', capture, true)
    return () => document.removeEventListener('focusin', capture, true)
  })
  createEffect(
    () => {
      const element = options.enabled() ? options.element() : undefined
      const nested = element && nestedDismissableLayers.get(element)?.()
      return { element, nested: nested || [] }
    },
    ({ element, nested }) => {
      if (!element) {
        setVisibleDescendants([])
        return
      }
      const document = element.ownerDocument
      const portals = nested.filter((layer) => !element.contains(layer))
      // An exiting portal can still hold focus until its close task runs.
      const closing = untrack(visibleDescendants).filter(
        (layer) =>
          !portals.includes(layer) && layer.contains(document.activeElement),
      )
      setVisibleDescendants([...portals, ...closing])
      if (!closing.length) return

      let watching = true
      const refresh = () => {
        if (
          !watching ||
          closing.some((layer) => layer.contains(document.activeElement))
        )
          return
        release()
        setVisibleDescendants(portals)
      }
      // Removing a focused element does not always dispatch focusout.
      const observer = new MutationObserver(refresh)
      const afterFocusOut = () => queueMicrotask(refresh)
      function release() {
        watching = false
        observer.disconnect()
        document.removeEventListener('focusin', refresh, true)
        document.removeEventListener('focusout', afterFocusOut, true)
      }
      observer.observe(document.body, { childList: true, subtree: true })
      document.addEventListener('focusin', refresh, true)
      document.addEventListener('focusout', afterFocusOut, true)
      return release
    },
  )
  createHideOutside({
    disabled: () => !session() || enteredSession() !== session(),
    // The hide primitive must revisit already mounted portal ancestors.
    targets: () => [...targets(), ...visibleDescendants()],
    alwaysVisibleSelector: '[data-kb-top-layer], [data-live-announcer]',
  })
}
