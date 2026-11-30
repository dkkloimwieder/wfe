import { createNativeListenerRef } from '../internal/nativeListenerLifetime'

type Handlers<T extends HTMLElement> = {
  [K in keyof HTMLElementEventMap]?: (
    event: HTMLElementEventMap[K] & { currentTarget: T },
  ) => void
}

/** Attach native listeners to one element and release them when the owner disposes. */
export function nativeEvents<T extends HTMLElement>(handlers: Handlers<T>) {
  return createNativeListenerRef<T>(
    () => () => Object.entries(handlers) as Array<[string, EventListener]>,
  )
}
