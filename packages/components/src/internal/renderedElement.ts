export function isRenderedElement(element: Element) {
  if (!element.isConnected || element.closest('[hidden]')) return false

  if (typeof element.checkVisibility === 'function') {
    if (!element.checkVisibility({ visibilityProperty: true })) return false
  } else {
    const view = element.ownerDocument.defaultView
    if (view) {
      const visibility = view.getComputedStyle(element).visibility
      if (visibility === 'hidden' || visibility === 'collapse') return false
      for (
        let ancestor: Element | null = element;
        ancestor;
        ancestor = ancestor.parentElement
      ) {
        const style = view.getComputedStyle(ancestor)
        if (style.display === 'none' || style.contentVisibility === 'hidden')
          return false
      }
    }
  }

  // DOM implementations without layout return an empty rect list for every node.
  return (
    element.getClientRects().length > 0 ||
    element.ownerDocument.documentElement.getClientRects().length === 0
  )
}

export function isKeyboardReachable(element: Element | undefined) {
  return !!element && !element.closest('[inert]') && isRenderedElement(element)
}
