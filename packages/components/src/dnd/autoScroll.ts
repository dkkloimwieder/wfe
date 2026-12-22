import type { Point } from '@solid-primitives/drag-drop'
import type { DragDropOptions } from './types'

// Use the established proportional edge zone. Cap it on large viewports so
// scrolling remains local to the edge of the container.
const edgeRatio = 0.2
const maxEdge = 48
const maxSpeed = 12

function edgeDelta(value: number, min: number, max: number) {
  const edge = Math.min(maxEdge, (max - min) * edgeRatio)
  if (value < min || value > max || edge <= 0) return 0
  if (value < min + edge) return -maxSpeed * (1 - (value - min) / edge)
  if (value > max - edge) return maxSpeed * (1 - (max - value) / edge)
  return 0
}

/** Scroll the nearest eligible container for each permitted axis. */
export function scrollDragAtEdge(
  source: HTMLElement,
  point: Point,
  axes: DragDropOptions['autoScroll'],
  scoped?: HTMLElement,
) {
  const doc = source.ownerDocument
  const view = doc.defaultView
  if (!view || axes === false) return false
  const hit = doc
    .elementsFromPoint?.(point.x, point.y)
    .find(
      (node) =>
        node instanceof HTMLElement &&
        !node.hasAttribute('data-dnd-cursor-layer'),
    ) as HTMLElement | undefined
  let horizontal = axes !== 'vertical'
  let vertical = axes !== 'horizontal'
  let changed = false
  const scrolling = doc.scrollingElement
  for (
    let node: HTMLElement | null = scoped ?? hit ?? source;
    node && (horizontal || vertical);
    node = scoped ? null : node.parentElement
  ) {
    const page = node === scrolling
    const rect = page
      ? { left: 0, top: 0, right: view.innerWidth, bottom: view.innerHeight }
      : node.getBoundingClientRect()
    if (
      point.x < rect.left ||
      point.x > rect.right ||
      point.y < rect.top ||
      point.y > rect.bottom
    )
      continue
    const dx = horizontal ? edgeDelta(point.x, rect.left, rect.right) : 0
    const dy = vertical ? edgeDelta(point.y, rect.top, rect.bottom) : 0
    if (!dx && !dy) continue
    const style = view.getComputedStyle(node)
    const x = node.scrollLeft
    const y = node.scrollTop
    if (
      dx !== 0 &&
      (page || /auto|scroll/.test(style.overflowX)) &&
      node.scrollWidth > node.clientWidth
    ) {
      node.scrollLeft += dx
      horizontal = false
    }
    if (
      dy !== 0 &&
      (page || /auto|scroll/.test(style.overflowY)) &&
      node.scrollHeight > node.clientHeight
    ) {
      node.scrollTop += dy
      vertical = false
    }
    changed ||= node.scrollLeft !== x || node.scrollTop !== y
  }
  return changed
}
