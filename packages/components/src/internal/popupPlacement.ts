import {
  autoUpdate,
  computePosition,
  flip,
  offset,
  shift,
} from '@floating-ui/dom'

export function popupSpacing(element: HTMLElement) {
  // Registered length properties resolve em, rem and calculated clearances to pixels.
  const style = element.ownerDocument.defaultView!.getComputedStyle(element)
  return {
    inset:
      Number.parseFloat(style.getPropertyValue('--_ui-popup-viewport-inset')) ||
      0,
    gap:
      Number.parseFloat(style.getPropertyValue('--_ui-popup-anchor-gap')) || 0,
  }
}

/** A theme or inherited font can change without moving the anchor. */
export function observePopupTheme(anchor: HTMLElement, update: () => void) {
  const observer = new MutationObserver(update)
  for (let node: HTMLElement | null = anchor; node; node = node.parentElement) {
    observer.observe(node, { attributes: true })
  }
  return () => observer.disconnect()
}

/** Native top-layer popups use the same measured bounds and theme spacing as menus. */
export function positionNativePopup(anchor: HTMLElement, popup: HTMLElement) {
  let revision = 0
  const update = () => {
    const current = ++revision
    const { inset, gap } = popupSpacing(popup)
    const collision = { padding: inset, boundary: [] }
    void computePosition(anchor, popup, {
      placement: 'bottom-start',
      strategy: 'fixed',
      middleware: [
        offset(gap),
        flip(collision),
        shift({ ...collision, crossAxis: true }),
      ],
    }).then(({ x, y }) => {
      if (current !== revision || !popup.matches(':popover-open')) return
      popup.style.left = `${x}px`
      popup.style.top = `${y}px`
    })
  }
  const stopLayout = autoUpdate(anchor, popup, update)
  const stopTheme = observePopupTheme(anchor, update)
  return () => {
    revision++
    stopLayout()
    stopTheme()
  }
}
