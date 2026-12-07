import { onSettled } from 'solid-js'

export function recordState(): Record<string, unknown> {
  const state: unknown = history.state
  return state && typeof state === 'object'
    ? (state as Record<string, unknown>)
    : {}
}

export function createRecordNavigation(onLocation: () => void) {
  onSettled(() => {
    window.addEventListener('popstate', onLocation)
    return () => window.removeEventListener('popstate', onLocation)
  })
  return {
    write(path: string, state: object | null, replace = false) {
      if (replace) history.replaceState(state, '', path)
      else history.pushState(state, '', path)
      onLocation()
    },
    back: () => history.back(),
  }
}
