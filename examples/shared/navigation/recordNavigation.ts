import { createEffect, onSettled } from 'solid-js'

export function recordState(): Record<string, unknown> {
  const state: unknown = history.state
  return state && typeof state === 'object'
    ? (state as Record<string, unknown>)
    : {}
}

// Popstate already points to the destination. Save changes while this entry is current.
const beforePush = new Set<() => void>()
export function rememberEntry(
  key: string,
  capture: () => object | undefined,
  scroll?: () => HTMLElement | null | undefined,
) {
  const position = recordState().workspacePosition
  let latest: object | undefined
  let previous = ''
  let element: HTMLElement | null | undefined
  function save() {
    const state = recordState()
    if (!latest || position !== state.workspacePosition) return
    const value = element
      ? { ...latest, top: element.scrollTop, left: element.scrollLeft }
      : latest
    const text = JSON.stringify(value)
    if (text === previous) return
    previous = text
    try {
      history.replaceState({ ...state, [key]: value }, '')
    } catch {
      // History size and write limits must not prevent navigation.
    }
  }
  createEffect(capture, (value) => {
    latest = value
    if (!scroll || element) save()
  })
  onSettled(() => {
    if (!scroll) return
    element = scroll()
    if (!element) return
    const saved = recordState()[key]
    const top =
      saved && typeof saved === 'object' && 'top' in saved && saved.top
    const left =
      saved && typeof saved === 'object' && 'left' in saved && saved.left
    // Wait for the virtual rows to set the table height.
    const frame = requestAnimationFrame(() => {
      if (!element?.isConnected) return
      if (typeof top === 'number') element.scrollTop = top
      if (typeof left === 'number') element.scrollLeft = left
      save()
    })
    beforePush.add(save)
    element.addEventListener('scrollend', save)
    window.addEventListener('pagehide', save)
    return () => {
      cancelAnimationFrame(frame)
      beforePush.delete(save)
      element?.removeEventListener('scrollend', save)
      window.removeEventListener('pagehide', save)
    }
  })
}

export function createRecordNavigation(
  onLocation: () => void,
  canLeave?: () => boolean,
) {
  // Keep the current entry when a user cancels Back or Forward.
  const position = () => Number(recordState().workspacePosition ?? 0)
  let current = position()
  let restoring = false
  function pop() {
    if (restoring) {
      restoring = false
      return
    }
    const next = position()
    if (canLeave && !canLeave()) {
      if (current === next) return
      restoring = true
      history.go(current - next)
      return
    }
    current = next
    onLocation()
  }
  onSettled(() => {
    window.addEventListener('popstate', pop)
    return () => window.removeEventListener('popstate', pop)
  })
  return {
    write(path: string, state: object | null, replace = false) {
      if (canLeave) {
        if (!canLeave()) return
        if (!replace) current++
        state = { ...state, workspacePosition: current }
      }
      if (replace) history.replaceState(state, '', path)
      else {
        for (const save of beforePush) save()
        history.pushState(state, '', path)
      }
      onLocation()
    },
    back: () => history.back(),
  }
}
