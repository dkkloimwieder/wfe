export * from '../../vendor/kobalte/core/src/tooltip/index.tsx'
import { getTooltipSafeArea } from '../../vendor/kobalte/core/src/tooltip/utils'
import { isPointInPolygon } from '../../vendor/kobalte/utils/src'
import type { Placement } from '../../vendor/kobalte/core/src/popper/utils'

/** The pointer can cross the gap between an anchor and its popup. */
export function pointerInTooltipSafeArea(
  event: PointerEvent,
  placement: Placement,
  anchor: HTMLElement,
  content: HTMLElement,
) {
  return isPointInPolygon(
    [event.clientX, event.clientY],
    getTooltipSafeArea(placement, anchor, content),
  )
}
