import { getFocusableTreeWalker } from '@solid-primitives/focus'
import {
  createEffect,
  flush,
  onCleanup,
  untrack,
  type Accessor,
} from 'solid-js'
import { isKeyboardReachable } from '../renderedElement'

type FocusRecovery = {
  element: Accessor<HTMLElement | undefined>
  trigger: Accessor<HTMLElement | undefined>
  open: Accessor<boolean>
  modal: Accessor<boolean>
  onClose: () => ((event: Event) => void) | undefined
  nested?: Accessor<Array<Element>>
  parentOpen?: Accessor<boolean>
  triggerOnly?: boolean
  focusTrigger?: () => void
  nonModalEventName?: string
  restoreFrom?: Accessor<Element | null | undefined>
  choice?: boolean
}

const activePopups = new WeakMap<Document, Set<number>>()
const latestTriggerOpenings = new WeakMap<HTMLElement, number>()
let lastOpening = 0

function newerPopupIsOpen(document: Document, opening: number) {
  const active = activePopups.get(document)
  return active ? [...active].some((id) => id > opening) : false
}

function focusChanged(document: Document, previous: Element | null) {
  const current = document.activeElement
  return (
    current !== previous &&
    (current !== document.body || Boolean(previous?.isConnected))
  )
}

export function changeComboboxSelection(
  input: HTMLInputElement | undefined,
  open: Accessor<boolean>,
  change: () => void,
  focusInput: () => void,
) {
  const document = input?.ownerDocument
  const previous = document?.activeElement ?? null
  const wasOpen = open()
  const opening = input && latestTriggerOpenings.get(input)
  const session = (wasOpen ? opening : undefined) ?? lastOpening
  change()
  if (!input || !document || focusChanged(document, previous)) return

  // The selection and open callbacks have queued their updates ahead of us.
  queueMicrotask(() => {
    // An accepted close has its own recovery, including the close event.
    if (
      (wasOpen && !open()) ||
      latestTriggerOpenings.get(input) !== opening ||
      newerPopupIsOpen(document, session) ||
      focusChanged(document, previous)
    )
      return
    focusElement(input, focusInput)
  })
}

function locationBefore(element: Element) {
  const range = element.ownerDocument.createRange()
  range.setStartBefore(element)
  range.collapse(true)
  return range
}

function focusElement(element: Element | null | undefined, focus?: () => void) {
  const view = element?.ownerDocument.defaultView
  if (
    !view ||
    !(
      element instanceof view.HTMLElement || element instanceof view.SVGElement
    ) ||
    element.matches(':disabled, [aria-disabled="true"]') ||
    element.closest('[aria-hidden="true"]') ||
    !isKeyboardReachable(element)
  )
    return false
  if (focus) focus()
  else element.focus({ preventScroll: true })
  return element.ownerDocument.activeElement === element
}

function focusBranch(
  root: Element,
  backwards: boolean,
  outside: (element: Element) => boolean,
) {
  const walker = getFocusableTreeWalker(root as HTMLElement, {
    tabbable: true,
    accept: outside,
  })
  const targets: Element[] = []
  if (
    outside(root) &&
    'tabIndex' in root &&
    typeof root.tabIndex === 'number' &&
    root.tabIndex >= 0
  ) {
    targets.push(root)
  }
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    targets.push(node as Element)
  }
  if (backwards) targets.reverse()
  return targets.some((target) => focusElement(target))
}

function focusNeighbor(place: Range, outside: (element: Element) => boolean) {
  let parent = place.startContainer as Element
  let following = parent.childNodes[place.startOffset] ?? null
  let preceding =
    place.startOffset > 0
      ? (parent.childNodes[place.startOffset - 1] ?? null)
      : null
  while (
    parent.nodeType === 1 &&
    parent !== parent.ownerDocument.documentElement
  ) {
    while (following || preceding) {
      while (following && following.nodeType !== 1)
        following = following.nextSibling
      while (preceding && preceding.nodeType !== 1)
        preceding = preceding.previousSibling
      if (following && focusBranch(following as Element, false, outside))
        return true
      if (preceding && focusBranch(preceding as Element, true, outside))
        return true
      following = following?.nextSibling ?? null
      preceding = preceding?.previousSibling ?? null
    }
    following = parent.nextSibling
    preceding = parent.previousSibling
    if (!parent.parentElement) break
    parent = parent.parentElement
  }
  return false
}

function focusRegion(element: Element | null) {
  if (!element) return false
  const temporary = !element.hasAttribute('tabindex')
  if (temporary) element.setAttribute('tabindex', '-1')
  if (focusElement(element)) {
    if (temporary) {
      element.addEventListener(
        'blur',
        () => {
          if (element.getAttribute('tabindex') === '-1')
            element.removeAttribute('tabindex')
        },
        { once: true },
      )
    }
    return true
  }
  if (temporary) element.removeAttribute('tabindex')
  return false
}

export function createPopupFocusRecovery(options: FocusRecovery) {
  let opening = 0
  let disposed = false
  onCleanup(() => {
    disposed = true
  })

  createEffect(
    () => (options.open() ? options.element() : undefined),
    (element) => {
      if (!element) return
      const document = element.ownerDocument
      const initialFocus = document.activeElement
      const trigger = untrack(options.trigger)
      const opener = trigger?.isConnected
        ? trigger
        : initialFocus &&
            initialFocus !== document.body &&
            !element.contains(initialFocus)
          ? initialFocus
          : element
      // A live Range keeps its position when the opener or an ancestor row is removed.
      const place = locationBefore(opener)
      const container = opener.parentElement?.closest(
        'main, section, article, aside, form, [role="region"], [role="main"]',
      )
      const eventName = untrack(options.modal)
        ? 'focusTrap.finalFocus'
        : (options.nonModalEventName ?? 'focusRestore.finalFocus')
      const session = ++lastOpening
      opening = session
      if (trigger) latestTriggerOpenings.set(trigger, session)
      let active = activePopups.get(document)
      if (!active) activePopups.set(document, (active = new Set()))
      active.add(session)

      return () => {
        active.delete(session)
        const restoreFrom = options.restoreFrom?.()
        const isCurrent = () =>
          opening === session &&
          (!trigger || latestTriggerOpenings.get(trigger) === session) &&
          ((!options.choice && disposed) || !options.open()) &&
          options.parentOpen?.() !== false
        const recover = () =>
          untrack(() => {
            if (!isCurrent()) return
            const outside = (target: Element) =>
              !element.contains(target) &&
              !options.nested?.().some((nested) => nested.contains(target))
            const FocusEvent = document.defaultView?.CustomEvent ?? CustomEvent
            const event = new FocusEvent(eventName, { cancelable: true })
            if (!options.choice && newerPopupIsOpen(document, session))
              event.preventDefault()
            const beforeCallback = document.activeElement
            const handler = options.onClose()
            if (handler)
              element.addEventListener(eventName, handler, { once: true })
            if (options.choice) {
              // Apply callback updates before deciding where the next key goes.
              const callerMovedFocus = flush(() => {
                element.dispatchEvent(event)
                return focusChanged(document, beforeCallback)
              })
              if (callerMovedFocus || focusChanged(document, beforeCallback))
                return
            } else {
              element.dispatchEvent(event)
            }
            if (!isCurrent() || newerPopupIsOpen(document, session)) return

            const current = document.activeElement
            if (
              current &&
              current !== document.body &&
              !(current === restoreFrom && current === beforeCallback) &&
              outside(current) &&
              isKeyboardReachable(current)
            )
              return

            if (
              !event.defaultPrevented &&
              focusElement(options.trigger(), options.focusTrigger)
            )
              return
            if (options.triggerOnly) return
            if (!event.defaultPrevented) {
              if (
                opener !== element &&
                opener !== trigger &&
                focusElement(opener)
              )
                return
              if (focusNeighbor(place, outside)) return
            }
            const parent =
              place.startContainer.nodeType === 1
                ? (place.startContainer as Element)
                : place.startContainer.parentElement
            const region = container?.isConnected ? container : parent
            if (region && region !== document.body && focusRegion(region))
              return
            if (focusRegion(document.querySelector('main, [role="main"]')))
              return
            focusRegion(document.documentElement)
          })
        if (options.choice) queueMicrotask(recover)
        else setTimeout(recover, 0)
      }
    },
  )
}
