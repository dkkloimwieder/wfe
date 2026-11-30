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

export { getElementDirection } from './locale'

export function getRenderedText(
  element: Element | undefined,
  skip: (element: Element) => boolean,
) {
  function read(node: Node): string {
    if (node.nodeType === Node.TEXT_NODE) return node.textContent ?? ''
    if (node.nodeType !== Node.ELEMENT_NODE) return ''
    const part = node as Element
    if (
      skip(part) ||
      part.matches('[hidden], [aria-hidden="true"], .sr-only, .visually-hidden')
    )
      return ''

    const style = part.ownerDocument.defaultView?.getComputedStyle(part)
    if (
      !isRenderedElement(part) &&
      !(style?.display === 'contents' && style.visibility === 'visible')
    )
      return ''
    if (
      style &&
      (style.opacity === '0' ||
        style.clipPath === 'inset(50%)' ||
        style.clipPath === 'inset(100%)' ||
        /^rect\(0px, 0px, 0px, 0px\)$/.test(style.clip))
    )
      return ''

    return Array.from(part.childNodes, read).join('')
  }
  return element ? read(element).replace(/\s+/g, ' ').trim() : ''
}
