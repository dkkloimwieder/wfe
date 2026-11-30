import type { Component } from 'solid-js'

/** Add a slot to a primitive while retaining its generic public signature. */
export function withSlot<T>(primitive: T, slot: string | (() => string)): T {
  const Part = primitive as Component<Record<string, unknown>>
  return ((props: Record<string, unknown>) => {
    const value = typeof slot === 'string' ? slot : slot()
    return <Part data-slot={value} {...props} />
  }) as T
}
