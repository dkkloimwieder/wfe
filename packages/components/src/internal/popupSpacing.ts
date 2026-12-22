import { createEffect, createSignal } from 'solid-js'
import { observePopupTheme, popupSpacing } from './popupPlacement'

/**
 * Theme spacing around an open popup. The gap leaves room for the anchor's
 * ring or glow. Pass no anchor while the popup is closed.
 */
export function createPopupSpacing(anchor: () => HTMLElement | undefined) {
  const [spacing, setSpacing] = createSignal<ReturnType<typeof popupSpacing>>()
  createEffect(anchor, (node) => {
    if (!node) return
    let frame: number | undefined
    const measure = () => {
      const next = popupSpacing(node)
      setSpacing((previous) =>
        previous?.gap === next.gap && previous.inset === next.inset
          ? previous
          : next,
      )
    }
    const schedule = () => {
      if (frame !== undefined) return
      frame = requestAnimationFrame(() => {
        frame = undefined
        measure()
      })
    }
    measure()
    const stopTheme = observePopupTheme(node, schedule)
    const resize =
      typeof ResizeObserver === 'undefined'
        ? undefined
        : new ResizeObserver(schedule)
    resize?.observe(node)
    return () => {
      stopTheme()
      resize?.disconnect()
      if (frame !== undefined) cancelAnimationFrame(frame)
    }
  })
  return spacing
}
