import type { DragDirection } from './dnd/keyboard'
import { isCompositionKey } from './internal/textComposition'

type Point = Readonly<{ x: number; y: number }>

export function spatialDirection(
  event: KeyboardEvent,
): DragDirection | undefined {
  if (
    event.defaultPrevented ||
    isCompositionKey(event) ||
    event.altKey ||
    event.ctrlKey ||
    event.metaKey ||
    event.shiftKey
  )
    return undefined
  switch (event.key) {
    case 'ArrowLeft':
      return 'left'
    case 'ArrowRight':
      return 'right'
    case 'ArrowUp':
      return 'up'
    case 'ArrowDown':
      return 'down'
    default:
      return undefined
  }
}

/** Find the closest candidate in the requested half-plane, favoring alignment. */
export function nearestSpatialItem<T>(
  origin: Point,
  direction: DragDirection,
  items: readonly T[],
  point: (item: T) => Point | undefined,
): T | undefined {
  const horizontal = direction === 'left' || direction === 'right'
  const sign = direction === 'left' || direction === 'up' ? -1 : 1
  let nearest: T | undefined
  let best = Infinity
  for (const item of items) {
    const position = point(item)
    if (!position) continue
    const dx = position.x - origin.x
    const dy = position.y - origin.y
    const forward = (horizontal ? dx : dy) * sign
    if (forward <= 1) continue
    const score = forward + Math.abs(horizontal ? dy : dx) * 2
    if (score < best) {
      best = score
      nearest = item
    }
  }
  return nearest
}

export function elementCenter(element: Element): Point | undefined {
  const box = element.getBoundingClientRect()
  if (!box.width || !box.height) return undefined
  return { x: box.left + box.width / 2, y: box.top + box.height / 2 }
}

export interface SpatialFocusOptions {
  /** Enabled focus stops in the current region. */
  items: () => readonly HTMLElement[]
  disabled?: boolean
  /** Override focus to reveal an item in a transformed viewport. */
  focus?: (element: HTMLElement) => void
}

export interface SpatialFocus {
  onKeyDown(event: KeyboardEvent): boolean
}

/** Arrow navigation between focus stops, before any pickup. */
export function createSpatialFocus(options: SpatialFocusOptions): SpatialFocus {
  return {
    onKeyDown(event) {
      const direction = spatialDirection(event)
      if (!direction || options.disabled) return false
      const items = options.items().filter((item) => item.isConnected)
      const origin = items.find((item) => item === event.target)
      if (!origin) return false
      const center = elementCenter(origin)
      if (!center) return false
      event.preventDefault()
      const next = nearestSpatialItem(center, direction, items, elementCenter)
      if (next) {
        if (options.focus) options.focus(next)
        else next.focus()
      }
      return true
    },
  }
}
