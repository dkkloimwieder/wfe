import { pointerWithin, rectIntersection } from '@solid-primitives/drag-drop'
import type { DragRect, Point, Rect } from '@solid-primitives/drag-drop'
import type { Registration } from './internal'

/** A virtual dragged rectangle stays pinned to the pointer across scrolling. */
export function dragRectangle(
  id: DragRect['id'],
  origin: Rect,
  start: Point,
  point: Point,
  element: HTMLElement,
): DragRect {
  const { width, height } = element.getBoundingClientRect()
  const x = origin.left + point.x - start.x
  const y = origin.top + point.y - start.y
  return {
    id,
    rect: {
      x,
      y,
      left: x,
      top: y,
      width,
      height,
      right: x + width,
      bottom: y + height,
    },
  }
}

// Match the established priorities for pointer and shape collisions, including
// numeric overrides on public droppable registrations.
const pointerPriority = 3
const shapePriority = 2

// Offscreen entries in a scrolling list cannot become a visible destination.
// Keep the full rectangle for partially visible items so placement still uses
// the item's actual center.
type ScrollBounds = { rect: DOMRect; horizontal: boolean; vertical: boolean }
function visibleTarget(
  element: HTMLElement,
  rect: Rect,
  bounds: Map<HTMLElement, ScrollBounds | undefined>,
) {
  const view = element.ownerDocument.defaultView
  if (!view) return false
  for (
    let parent = element.parentElement;
    parent && parent !== element.ownerDocument.body;
    parent = parent.parentElement
  ) {
    if (!bounds.has(parent)) {
      const style = view.getComputedStyle(parent)
      const horizontal =
        /auto|scroll/.test(style.overflowX) &&
        parent.scrollWidth > parent.clientWidth
      const vertical =
        /auto|scroll/.test(style.overflowY) &&
        parent.scrollHeight > parent.clientHeight
      bounds.set(
        parent,
        horizontal || vertical
          ? { rect: parent.getBoundingClientRect(), horizontal, vertical }
          : undefined,
      )
    }
    const clip = bounds.get(parent)
    if (
      clip &&
      ((clip.horizontal &&
        (rect.right <= clip.rect.left || rect.left >= clip.rect.right)) ||
        (clip.vertical &&
          (rect.bottom <= clip.rect.top || rect.top >= clip.rect.bottom)))
    )
      return false
  }
  return true
}

export function collisionTarget<D>(
  dragged: DragRect,
  candidates: Iterable<Registration<D>>,
  point: Point,
) {
  const bounds = new Map<HTMLElement, ScrollBounds | undefined>()
  let best: Registration<D> | undefined
  let bestPriority = -Infinity
  let bestPointer = false
  let bestValue = -Infinity
  for (const candidate of candidates) {
    const rect = candidate.element.getBoundingClientRect()
    if (
      !rect.width ||
      !rect.height ||
      !visibleTarget(candidate.element, rect, bounds)
    )
      continue
    const target = { id: candidate.item.id, rect }
    const pointer = pointerWithin(dragged, [target], point) !== null
    const shape =
      !pointer &&
      candidate.collision !== 'pointer' &&
      rectIntersection(dragged, [target], point) !== null
    if (!pointer && !shape) continue
    let priority = pointer ? pointerPriority : shapePriority
    if (candidate.collision === 'item' || candidate.collision === 'container')
      priority = priority * 2 + Number(candidate.collision === 'item')
    priority = candidate.priority ?? priority
    const distance = Math.hypot(
      point.x - (rect.left + rect.width / 2),
      point.y - (rect.top + rect.height / 2),
    )
    const source = dragged.rect
    const area = pointer
      ? 0
      : (Math.min(source.right, rect.right) -
          Math.max(source.left, rect.left)) *
        (Math.min(source.bottom, rect.bottom) - Math.max(source.top, rect.top))
    const ratio = pointer
      ? 1
      : area / (source.width * source.height + rect.width * rect.height - area)
    const value = distance === 0 ? Infinity : ratio / distance
    if (
      priority > bestPriority ||
      (priority === bestPriority &&
        ((pointer && !bestPointer) ||
          (pointer === bestPointer && value > bestValue)))
    ) {
      best = candidate
      bestPriority = priority
      bestPointer = pointer
      bestValue = value
    }
  }
  return best
}
