import { createAnchorLocale } from '../internal/locale'
import { portalMount } from '../internal/portalMount'
import {
  createContext,
  createEffect,
  createSignal,
  onCleanup,
  untrack,
  useContext,
} from 'solid-js'
import { getFocusableTreeWalker } from '@solid-primitives/focus'
import type { ComboboxTriggerMode } from '../internal/controls/combobox'

export const defaultChoicePlacement = 'bottom-start'

export function createChoiceScope(props: {
  locale?: string
  dir?: 'ltr' | 'rtl' | 'auto' | false | null
  open?: boolean
  defaultOpen?: boolean
  disabled?: boolean
  sameWidth?: boolean
  onOpenChange?: (open: boolean, mode?: ComboboxTriggerMode) => void
}) {
  const reading = createAnchorLocale(props)
  const [localOpen, setLocalOpen] = createSignal(
    untrack(() => props.defaultOpen ?? false),
  )
  let control: HTMLElement | undefined
  let content: HTMLElement | undefined
  let disposed = false
  let restoreFocus = true
  const open = () => !props.disabled && (props.open ?? localOpen())
  onCleanup(() => {
    disposed = true
  })
  function changeOpen(value: boolean, mode?: ComboboxTriggerMode) {
    setLocalOpen(value)
    untrack(() => props.onOpenChange?.(value, mode))
  }
  createEffect(
    () => Boolean(props.disabled),
    (disabled) => {
      if (disabled && untrack(() => props.open ?? localOpen()))
        changeOpen(false)
    },
  )
  createEffect(open, (opened) => {
    if (opened) restoreFocus = true
  })
  return {
    reading,
    open,
    sameWidth: () => props.sameWidth === true,
    changeOpen,
    setControl: (node: HTMLElement) => {
      control = node
      reading.setAnchor(node)
    },
    setContent: (node: HTMLElement) => {
      content = node
    },
    mount: () => portalMount(control),
    outside: () => {
      restoreFocus = false
    },
    enterContent: (event: KeyboardEvent) => {
      if (
        event.key !== 'Tab' ||
        event.shiftKey ||
        event.defaultPrevented ||
        !content
      )
        return
      const target = getFocusableTreeWalker(content, {
        tabbable: true,
      }).nextNode() as HTMLElement | null
      if (target) {
        event.preventDefault()
        target.focus({ preventScroll: true })
      }
    },
    tab: (event: KeyboardEvent) => {
      if (event.key !== 'Tab' || event.defaultPrevented || !control || !content)
        return
      const active = control.ownerDocument.activeElement
      const inside = getFocusableTreeWalker(content, { tabbable: true })
      if (active && content.contains(active)) inside.currentNode = active
      if (event.shiftKey ? inside.previousNode() : inside.nextNode()) return
      const outside = getFocusableTreeWalker(control.ownerDocument.body, {
        tabbable: true,
        accept: (node) => !content?.contains(node),
      })
      outside.currentNode = control
      const next = (
        event.shiftKey && active?.closest('.choice-footer')
          ? control
          : event.shiftKey
            ? outside.previousNode()
            : outside.nextNode()
      ) as HTMLElement | null
      restoreFocus = false
      changeOpen(false)
      if (next) {
        event.preventDefault()
        queueMicrotask(() => {
          if (disposed || !next.isConnected || next.matches(':disabled')) return
          const doc = next.ownerDocument
          if (
            doc.activeElement === doc.body ||
            doc.activeElement === control ||
            (doc.activeElement && content?.contains(doc.activeElement))
          )
            next.focus({ preventScroll: true })
        })
      } else control.focus({ preventScroll: true })
    },
    closeAutoFocus: (event: Event, handler?: (event: Event) => void) => {
      if (disposed) {
        event.preventDefault()
        return
      }
      handler?.(event)
      if (props.disabled || !restoreFocus) event.preventDefault()
    },
  }
}
export const ChoiceScope = createContext<
  ReturnType<typeof createChoiceScope> | undefined
>(undefined)
export function useChoiceScope() {
  const value = useContext(ChoiceScope)
  if (!value)
    throw new Error('Use choice parts inside their Select or Combobox root')
  return value
}
