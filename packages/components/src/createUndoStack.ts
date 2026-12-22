import { createSignal, latest, untrack } from 'solid-js'
import type { Accessor } from 'solid-js'
import { isCompositionKey } from './internal/textComposition'

export type UndoDirection = 'undo' | 'redo'

export interface UndoStackOptions<T> {
  /** Apply a recorded value. Return false if the application declines it. */
  apply: (value: T, previous: T, direction: UndoDirection) => boolean | void
  /** Temporarily prevent replay, for example while a gesture or save is active. */
  disabled?: boolean
}

export interface UndoStack<T> {
  canUndo: Accessor<boolean>
  canRedo: Accessor<boolean>
  /** Record one already accepted change, using immutable values. */
  record(before: T, after: T): boolean
  undo(this: void): boolean
  redo(this: void): boolean
  clear(): void
  /** Attach to the application region that owns this history. */
  onKeyDown(this: void, event: KeyboardEvent): void
}

type Entry<T> = { before: T; after: T }

/** History of explicit, application-accepted transactions. */
export function createUndoStack<T>(options: UndoStackOptions<T>): UndoStack<T> {
  const [history, setHistory] = createSignal<{
    undo: readonly Entry<T>[]
    redo: readonly Entry<T>[]
  }>({ undo: [], redo: [] }, { ownedWrite: true })
  let applying = false

  function record(before: T, after: T) {
    if (applying || Object.is(before, after)) return false
    setHistory((current) => ({
      undo: [...current.undo, { before, after }],
      redo: [],
    }))
    return true
  }

  function travel(direction: UndoDirection) {
    return untrack(() => {
      if (applying || options.disabled) return false
      const current = latest(history)
      const entry = current[direction].at(-1)
      if (!entry) return false
      const undoing = direction === 'undo'
      applying = true
      try {
        if (
          options.apply(
            undoing ? entry.before : entry.after,
            undoing ? entry.after : entry.before,
            direction,
          ) === false
        )
          return false
        setHistory(
          undoing
            ? {
                undo: current.undo.slice(0, -1),
                redo: [...current.redo, entry],
              }
            : {
                undo: [...current.undo, entry],
                redo: current.redo.slice(0, -1),
              },
        )
        return true
      } finally {
        applying = false
      }
    })
  }

  const canUndo = () => !options.disabled && latest(history).undo.length > 0
  const canRedo = () => !options.disabled && latest(history).redo.length > 0
  function onKeyDown(event: KeyboardEvent) {
    if (
      event.defaultPrevented ||
      isCompositionKey(event) ||
      event.repeat ||
      event.altKey ||
      event.ctrlKey === event.metaKey
    )
      return
    const target = (event.composedPath()[0] ??
      event.target) as HTMLElement | null
    if (
      target?.isContentEditable ||
      target?.closest?.('input, textarea, select, [role="textbox"]')
    )
      return
    const key = event.key.toLowerCase()
    const undo = key === 'z' && !event.shiftKey
    const redo =
      (key === 'z' && event.shiftKey) ||
      (key === 'y' && event.ctrlKey && !event.shiftKey)
    if (!undo && !redo) return
    const direction = redo ? 'redo' : 'undo'
    untrack(() => {
      if (!(direction === 'undo' ? canUndo() : canRedo())) return
      event.preventDefault()
      travel(direction)
    })
  }

  return {
    canUndo,
    canRedo,
    record,
    undo: () => travel('undo'),
    redo: () => travel('redo'),
    clear: () => {
      if (!applying) setHistory({ undo: [], redo: [] })
    },
    onKeyDown,
  }
}
