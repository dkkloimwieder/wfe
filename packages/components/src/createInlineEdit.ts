import { createSignal, latest, onSettled } from 'solid-js'
import type { Accessor } from 'solid-js'
import { isCompositionKey } from './internal/textComposition'

export type InlineEditSession<T> = Readonly<{
  item: T
  text: string
  replace: boolean
}>

export interface InlineEditOptions<T> {
  getText: (item: T) => string
  /** Allow a plain Space to start a replacement draft. */
  startOnSpace?: boolean
  canEdit?: (item: T) => boolean
  onSave: (item: T, text: string) => void
  restoreFocus: (item: T) => void
}

export interface InlineEdit<T> {
  session: Accessor<InlineEditSession<T> | undefined>
  start(item: T, text?: string): boolean
  onKeyDown(event: KeyboardEvent, item: T): boolean
  bindInput(session: InlineEditSession<T>): (input: HTMLInputElement) => void
  cancel(): void
}

/** One text draft. The application accepts or rejects the reported value. */
export function createInlineEdit<T>(
  options: InlineEditOptions<T>,
): InlineEdit<T> {
  const [session, setSession] = createSignal<InlineEditSession<T> | undefined>(
    undefined,
    { ownedWrite: true },
  )
  function start(item: T, text?: string) {
    if (latest(session) || options.canEdit?.(item) === false) return false
    setSession({
      item,
      text: text ?? options.getText(item),
      replace: text !== undefined,
    })
    return true
  }
  function finish(current: InlineEditSession<T>, text?: string, focus = false) {
    if (latest(session) !== current) return
    setSession(undefined)
    try {
      if (text !== undefined && options.canEdit?.(current.item) !== false)
        options.onSave(current.item, text)
    } finally {
      if (focus)
        onSettled(() => {
          if (!latest(session)) options.restoreFocus(current.item)
        })
    }
  }
  function onKeyDown(event: KeyboardEvent, item: T) {
    if (
      event.defaultPrevented ||
      isCompositionKey(event) ||
      event.ctrlKey ||
      event.metaKey ||
      event.altKey ||
      event.repeat
    )
      return false
    // Card and calendar gestures reserve Space by default.
    const typing =
      [...event.key].length === 1 && (event.key !== ' ' || options.startOnSpace)
    if (event.key !== 'Enter' && !typing) return false
    if (!start(item, typing ? event.key : undefined)) return false
    event.preventDefault()
    event.stopPropagation()
    return true
  }
  function bindInput(current: InlineEditSession<T>) {
    let input: HTMLInputElement | undefined
    function keydown(event: KeyboardEvent) {
      if (!input || isCompositionKey(event)) return
      if (event.key !== 'Enter' && event.key !== 'Escape') return
      event.preventDefault()
      event.stopPropagation()
      finish(current, event.key === 'Enter' ? input.value : undefined, true)
    }
    const blur = () => {
      if (input) finish(current, input.value)
    }
    onSettled(() => {
      const node = input
      if (latest(session) !== current || !node?.isConnected) return
      node.addEventListener('keydown', keydown)
      node.addEventListener('blur', blur)
      node.focus({ preventScroll: true })
      if (current.replace)
        node.setSelectionRange(node.value.length, node.value.length)
      else node.select()
      return () => {
        node.removeEventListener('keydown', keydown)
        node.removeEventListener('blur', blur)
        input = undefined
        if (latest(session) === current) setSession(undefined)
      }
    })
    return (node: HTMLInputElement) => {
      input = node
    }
  }
  return {
    session,
    start,
    onKeyDown,
    bindInput,
    cancel() {
      const current = latest(session)
      if (current) finish(current, undefined, true)
    },
  }
}
