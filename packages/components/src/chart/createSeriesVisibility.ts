import { createMemo, createSignal, untrack, type Accessor } from 'solid-js'
import type { ChartKey } from '../vendor/charts/charts-core/src/types'

/** Keep color assignment stable while the application filters visible data. */
export function createSeriesVisibility<T extends ChartKey>(
  source: readonly T[] | Accessor<readonly T[]>,
  initialHidden: readonly T[] = [],
) {
  const domain = createMemo(() =>
    typeof source === 'function' ? source() : source,
  )
  const [hidden, setHidden] = createSignal<ReadonlySet<T>>(
    new Set(initialHidden),
  )
  const [highlighted, setHighlighted] = createSignal<T | null>(null)
  const isVisible = (id: T) => !hidden().has(id)
  const setVisible = (id: T, visible: boolean) => {
    setHidden((current) => {
      if (current.has(id) === !visible) return current
      const next = new Set(current)
      if (visible) next.delete(id)
      else next.add(id)
      return next
    })
    if (!visible && untrack(highlighted) === id) setHighlighted(null)
  }
  return {
    domain,
    hidden,
    isVisible,
    setVisible,
    toggle: (id: T) => setVisible(id, !untrack(() => isVisible(id))),
    visibleDomain: createMemo(() => domain().filter(isVisible)),
    highlighted,
    setHighlighted,
  }
}
