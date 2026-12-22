export * from '../../vendor/kobalte/core/src/tooltip/index.tsx'
import { getTooltipSafeArea } from '../../vendor/kobalte/core/src/tooltip/utils'
import { isPointInPolygon } from '../../vendor/kobalte/utils/src'
import type { Placement } from '../../vendor/kobalte/core/src/popper/utils'
import type { Polygon } from '../../vendor/kobalte/utils/src'

// At a corner the usual bridge between the facing edges narrows to a point.
// Join the outer corners so every straight path to a link stays in the polygon.
function cornerSafeArea(anchor: DOMRect, content: DOMRect): Polygon {
  const [upper, lower] =
    anchor.top < content.top ? [anchor, content] : [content, anchor]
  return [
    [upper.left, upper.top],
    [upper.right, upper.top],
    upper.right > lower.right
      ? [upper.right, upper.bottom]
      : [lower.right, lower.top],
    [lower.right, lower.bottom],
    [lower.left, lower.bottom],
    upper.left < lower.left
      ? [upper.left, upper.bottom]
      : [lower.left, lower.top],
  ]
}

/** The pointer can cross the gap between an anchor and its popup. */
export function pointerInTooltipSafeArea(
  event: PointerEvent,
  placement: Placement,
  anchor: HTMLElement,
  content: HTMLElement,
  corner = false,
) {
  return isPointInPolygon(
    [event.clientX, event.clientY],
    corner
      ? cornerSafeArea(
          anchor.getBoundingClientRect(),
          content.getBoundingClientRect(),
        )
      : getTooltipSafeArea(placement, anchor, content),
  )
}
