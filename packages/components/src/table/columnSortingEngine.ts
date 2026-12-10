import {
  makeDraggable,
  pointerWithin,
  rectIntersection,
} from '@solid-primitives/drag-drop'
import { moveSortableItem, type SortableMove } from '../sortable/move'
import type { SortableOptions } from '../sortable/types'
import type { ColumnDestination } from './TableColumnMove'

type Drop = { target: ColumnDestination; move: SortableMove }

export type ColumnPointerGesture = {
  down: PointerEvent
  move: PointerEvent
  up?: PointerEvent
  id: string
  header: HTMLElement
  headers: () => HTMLElement[]
  valid: () => boolean
  onStart: () => void
  onPreview: (target?: ColumnDestination) => void
  onFinish: (target?: ColumnDestination) => void
}

function scrollParent(header: HTMLElement, view: Window) {
  for (
    let element = header.parentElement;
    element;
    element = element.parentElement
  ) {
    if (element === header.ownerDocument.body) break
    if (
      element.scrollWidth > element.clientWidth &&
      /auto|scroll/.test(view.getComputedStyle(element).overflowX)
    )
      return element
  }
  return undefined
}

export function createColumnDrag(
  options: SortableOptions,
  gesture: ColumnPointerGesture,
  release: () => void,
) {
  const { down, header, id } = gesture
  const doc = header.ownerDocument
  const view = doc.defaultView!
  const controller = new AbortController()
  const listeners = { capture: true, signal: controller.signal }
  const scroll =
    options.autoScroll === false ? undefined : scrollParent(header, view)
  // Feed the original press to the sensor after WFE's activation distance.
  // This element keeps the replay away from the real handle's click and keys.
  const sensor = doc.createElement('span')
  const press = () => sensor.dispatchEvent(new MouseEvent('pointerdown', down))
  let point = { x: gesture.move.clientX, y: gesture.move.clientY }
  let marker: HTMLElement | undefined
  let previous: ColumnDestination | undefined
  let frame = 0

  function destination(): Drop | undefined {
    const containers = options.containers
    const container = containers.find(({ items }) => items.includes(id))
    if (!container) return undefined
    const source = header.getBoundingClientRect()
    const bounds = scroll?.getBoundingClientRect()
    const targets = gesture.headers().flatMap((element) => {
      const key = element.dataset.columnHeader
      const rect = element.getBoundingClientRect()
      return key !== undefined &&
        key !== id &&
        container.items.includes(key) &&
        rect.width > 0 &&
        (!bounds || (rect.right > bounds.left && rect.left < bounds.right))
        ? [{ id: key, rect }]
        : []
    })
    const dx = point.x - down.clientX
    const dy = point.y - down.clientY
    const dragged = {
      id,
      rect: new DOMRect(
        source.left + dx,
        source.top + dy,
        source.width,
        source.height,
      ),
    }
    const targetId =
      pointerWithin(dragged, targets, point) ??
      rectIntersection(dragged, targets, point)
    const target = targets.find((entry) => entry.id === targetId)
    if (!target) return undefined
    const side =
      point.x > target.rect.left + target.rect.width / 2 ? 'after' : 'before'
    const { items } = container
    const beforeId =
      side === 'before'
        ? target.id
        : (items
            .slice(items.indexOf(target.id) + 1)
            .find((key) => key !== id) ?? null)
    const move: SortableMove = {
      itemId: id,
      source: { containerId: container.id, index: items.indexOf(id) },
      destination: { containerId: container.id, beforeId },
    }
    if (
      moveSortableItem(containers, move) === containers ||
      options.canMove?.(move) === false
    )
      return undefined
    return { target: { id: target.id, side }, move }
  }

  function update() {
    const target = destination()?.target
    if (target?.id === previous?.id && target?.side === previous?.side) return
    marker?.removeAttribute('data-column-drop')
    marker =
      target &&
      gesture.headers().find((node) => node.dataset.columnHeader === target.id)
    if (marker && target) marker.dataset.columnDrop = target.side
    previous = target
    gesture.onPreview(target)
  }

  function scrollAtEdge() {
    frame = 0
    if (!scroll || controller.signal.aborted) return
    const rect = scroll.getBoundingClientRect()
    if (
      point.y < rect.top ||
      point.y > rect.bottom ||
      point.x < rect.left ||
      point.x > rect.right
    )
      return
    const edge = Math.min(48, rect.width / 4)
    const delta =
      point.x < rect.left + edge ? -12 : point.x > rect.right - edge ? 12 : 0
    if (!delta) return
    const before = scroll.scrollLeft
    scroll.scrollLeft += delta
    if (scroll.scrollLeft === before) return
    update()
    frame = view.requestAnimationFrame(scrollAtEdge)
  }

  function move(event: PointerEvent) {
    point = { x: event.clientX, y: event.clientY }
    if (!gesture.valid() || options.disabled) {
      finish()
      return
    }
    update()
    if (scroll && !frame && !controller.signal.aborted)
      frame = view.requestAnimationFrame(scrollAtEdge)
  }

  function finish(drop?: Drop) {
    if (controller.signal.aborted) return
    controller.abort()
    stopSensor()
    view.cancelAnimationFrame(frame)
    marker?.removeAttribute('data-column-drop')
    header.removeAttribute('data-column-moving')
    release()
    try {
      if (drop) options.onMove(drop.move)
    } finally {
      gesture.onFinish(drop?.target)
    }
  }

  function drop(event: PointerEvent) {
    point = { x: event.clientX, y: event.clientY }
    finish(gesture.valid() && !options.disabled ? destination() : undefined)
  }

  const stopSensor = makeDraggable(sensor, {
    onMove: (_, event) => {
      if (event.pointerId === down.pointerId) move(event)
    },
    onEnd: (_, event) => {
      // The primitive stops on any release. Keep the tracked pointer active.
      if (event.pointerId !== down.pointerId) press()
      else if (event.type === 'pointerup') drop(event)
      else finish()
    },
  })
  const cancel = () => finish()

  return {
    cancel,
    start() {
      doc.addEventListener(
        'keydown',
        (event) => {
          if (event.key === 'Escape' && !event.isComposing) {
            event.preventDefault()
            event.stopPropagation()
            cancel()
          }
        },
        listeners,
      )
      doc.addEventListener(
        'lostpointercapture',
        (event) => {
          if (event.pointerId === down.pointerId) cancel()
        },
        listeners,
      )
      doc.addEventListener(
        'visibilitychange',
        () => {
          if (doc.visibilityState === 'hidden' || doc.hidden) cancel()
        },
        listeners,
      )
      scroll?.addEventListener('scroll', update, listeners)
      view.addEventListener('blur', cancel, { signal: controller.signal })
      header.dataset.columnMoving = 'true'
      try {
        gesture.onStart()
        if (controller.signal.aborted) return
        press()
        move(gesture.move)
        if (gesture.up) drop(gesture.up)
      } catch (error) {
        cancel()
        throw error
      }
    },
  }
}
