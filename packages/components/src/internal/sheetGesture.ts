import { createEffect, createSignal } from 'solid-js'
import { createPointerGesture } from './columnPointer'
import { layerStack } from '../vendor/kobalte/core/src/dismissable-layer/layer-stack'
import type { SheetSide } from '../components/Sheet'

const intentDistance = 8
const flickDistance = 20
const flickSpeed = 0.5
const velocityWindow = 100

const interactive = [
  'a[href], button, input, textarea, select, label, summary',
  '[contenteditable]:not([contenteditable="false"]), [draggable="true"], [tabindex]',
  '[role="button"], [role="checkbox"], [role="combobox"], [role="slider"], [role="switch"]',
  '[role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"]',
  '[data-slot$="-portal"], [data-popper-positioner], .ui-table, .ui-toast',
  '[data-sheet-gesture-ignore]',
].join(', ')

type Sample = { position: number; time: number }
type Drag = {
  pointerId: number
  node: HTMLElement
  axis: 'x' | 'y'
  sign: number
  start: number
  size: number
  points: SnapPoint[]
  samples: Sample[]
}
type SnapPoint = { value: number; height: number }

export function sheetSnapPoints(points: readonly number[] | undefined) {
  return [
    ...new Set(points?.filter((point) => Number.isFinite(point) && point > 0)),
  ]
}

export function sheetSnapHeight(point: number) {
  return point <= 1 ? `${point * 100}dvh` : `${point}px`
}

export function resolveSheetSnapPoints(
  points: readonly number[],
  node: HTMLElement,
) {
  const viewport = node.ownerDocument.defaultView?.innerHeight ?? 0
  return points
    .map((value) => ({
      value,
      height: value <= 1 ? value * viewport : Math.min(value, viewport),
    }))
    .sort((left, right) => left.height - right.height)
}

function atScrollEdge(node: HTMLElement, side: SheetSide) {
  if (side === 'bottom') return node.scrollTop <= 1
  if (side === 'top')
    return node.scrollTop + node.clientHeight >= node.scrollHeight - 1
  return true
}

function canDragFromSurface(path: EventTarget[], node: HTMLElement) {
  const win = node.ownerDocument.defaultView
  if (!win) return false
  for (const target of path.slice(0, path.indexOf(node))) {
    if (!(target instanceof win.Element)) continue
    if (target.matches(interactive)) return false
    const overflow = win.getComputedStyle(target)
    if (
      (/auto|scroll/.test(overflow.overflowX) &&
        target.scrollWidth > target.clientWidth) ||
      (/auto|scroll/.test(overflow.overflowY) &&
        target.scrollHeight > target.clientHeight)
    )
      return false
  }
  return true
}

function selectingText(node: HTMLElement) {
  const selection = node.ownerDocument.getSelection()
  return (
    selection && !selection.isCollapsed && node.contains(selection.anchorNode)
  )
}

function position(event: PointerEvent, axis: Drag['axis']) {
  return axis === 'x' ? event.clientX : event.clientY
}

function trackSample(drag: Drag, event: PointerEvent) {
  const point = position(event, drag.axis)
  const time = event.timeStamp
  drag.samples = drag.samples.filter(
    (sample) => time - sample.time <= velocityWindow,
  )
  drag.samples.push({ position: point, time })
  return (point - drag.start) * drag.sign
}

function releaseSpeed(drag: Drag) {
  const first = drag.samples[0]!
  const last = drag.samples.at(-1)!
  const elapsed = last.time - first.time
  return elapsed > 0
    ? ((last.position - first.position) * drag.sign) / elapsed
    : 0
}

function passesDismissThreshold(distance: number, size: number, speed: number) {
  return (
    distance >= Math.min(120, size * 0.3) ||
    (distance >= flickDistance && speed >= flickSpeed)
  )
}

export function createSheetGesture(options: {
  node: () => HTMLElement | undefined
  side: () => SheetSide
  swipe: () => boolean
  points: () => readonly number[]
  snap: () => number | undefined
  changeSnap: (value: number) => void
  close: () => void
}) {
  const [dragging, setDragging] = createSignal(false, { ownedWrite: true })
  const pointer = createPointerGesture<Drag>({
    disabled: () => !options.node(),
    prepareStart: false,
    escape: false,
    cleanup: ({ node }) => {
      setDragging(false)
      node.removeAttribute('data-sheet-dragging')
      node.style.removeProperty('--_ui-sheet-drag-x')
      node.style.removeProperty('--_ui-sheet-drag-y')
      node.style.removeProperty('--_ui-sheet-drag-size')
    },
  })

  const gestureTarget = () => ({ node: options.node(), side: options.side() })
  createEffect(gestureTarget, ({ node, side }) => {
    if (!node) return
    const ownerDocument = node.ownerDocument
    const listeners = new AbortController()
    const signal = listeners.signal
    let pending: { event: PointerEvent; handle?: HTMLElement } | undefined
    let suppressClick = false

    const updateScrollEdge = () => {
      node.toggleAttribute(
        'data-sheet-at-scroll-edge',
        atScrollEdge(node, side),
      )
    }

    node.addEventListener('scroll', updateScrollEdge, {
      passive: true,
      signal,
    })
    updateScrollEdge()

    node.addEventListener(
      'pointerdown',
      (event) => {
        if (!pointer.canStart(event)) return
        suppressClick = false
        pending = undefined
        if (!layerStack.isTopMostLayer(node)) return
        const path = event.composedPath()
        const handle = path.find(
          (target): target is HTMLElement =>
            target instanceof HTMLElement &&
            target.matches('[data-slot="sheet-handle"]'),
        )
        if (
          !handle &&
          (!atScrollEdge(node, side) ||
            event.pointerType !== 'touch' ||
            selectingText(node) ||
            !canDragFromSurface(path, node))
        )
          return
        pending = { event, handle }
      },
      { signal },
    )

    // A mouse or pen can leave the panel before its first movement crosses the intent threshold.
    ownerDocument.addEventListener(
      'pointermove',
      (event) => {
        if (
          !pointer.matches(event) &&
          pending?.event.pointerId !== event.pointerId
        )
          return
        if (!layerStack.isTopMostLayer(node)) {
          pointer.cancelPointer(event)
          pending = undefined
          return
        }
        if (pending?.event.pointerId === event.pointerId) {
          const { event: down, handle } = pending
          const axis = side === 'left' || side === 'right' ? 'x' : 'y'
          const sign = side === 'left' || side === 'top' ? -1 : 1
          const start = position(down, axis)
          const along = position(event, axis) - start
          const crossAxis = axis === 'x' ? 'y' : 'x'
          const across = position(event, crossAxis) - position(down, crossAxis)
          if (Math.max(Math.abs(along), Math.abs(across)) < intentDistance)
            return
          pending = undefined
          if (
            Math.abs(across) >= Math.abs(along) ||
            (!handle && (along * sign < 0 || selectingText(node)))
          )
            return
          const bounds = node.getBoundingClientRect()
          const points = resolveSheetSnapPoints(options.points(), node)
          if (
            (!points.length && along * sign < 0) ||
            (!handle && !options.swipe() && points[0]?.value === options.snap())
          )
            return
          const size = axis === 'x' ? bounds.width : bounds.height
          if (size <= 0) return
          const captured = pointer.start(down, handle ?? node, () => ({
            pointerId: event.pointerId,
            node,
            axis,
            sign,
            start,
            size,
            points,
            samples: [{ position: start, time: down.timeStamp }],
          }))
          if (!captured) return
          suppressClick = true
          node.setAttribute('data-sheet-dragging', '')
          setDragging(true)
        }

        const drag = pointer.current
        if (!drag || !pointer.matches(event)) return
        const distance = trackSample(drag, event)
        const lowest = drag.points[0]
        let offset = Math.max(0, distance)
        if (lowest) {
          const highest = drag.points.at(-1)!
          const height = Math.min(
            highest.height,
            Math.max(lowest.height, drag.size - distance),
          )
          node.style.setProperty('--_ui-sheet-drag-size', `${height}px`)
          offset = options.swipe()
            ? Math.max(0, distance - (drag.size - lowest.height))
            : 0
        }
        node.style.setProperty(
          `--_ui-sheet-drag-${drag.axis}`,
          `${offset * drag.sign}px`,
        )
      },
      { signal },
    )

    ownerDocument.addEventListener(
      'pointerup',
      (event) => {
        if (pending?.event.pointerId === event.pointerId) pending = undefined
        const drag = pointer.current
        if (!drag || !pointer.matches(event)) return
        const distance = trackSample(drag, event)
        const speed = releaseSpeed(drag)
        pointer.finish()
        if (!layerStack.isTopMostLayer(node)) return
        const lowest = drag.points[0]
        if (!lowest) {
          if (
            options.swipe() &&
            passesDismissThreshold(distance, drag.size, speed)
          )
            options.close()
          return
        }
        const height = drag.size - distance
        if (
          options.swipe() &&
          passesDismissThreshold(lowest.height - height, lowest.height, speed)
        ) {
          options.close()
          return
        }
        const current = options.snap()
        let next = drag.points.reduce(
          (nearest, point) =>
            Math.abs(point.height - height) < Math.abs(nearest.height - height)
              ? point
              : nearest,
          drag.points.find((point) => point.value === current) ?? lowest,
        )
        if (
          next.value === current &&
          Math.abs(distance) >= flickDistance &&
          Math.abs(speed) >= flickSpeed
        ) {
          const index = drag.points.indexOf(next)
          next = drag.points[index - Math.sign(speed)] ?? next
        }
        options.changeSnap(next.value)
      },
      { signal },
    )

    function cancel(event: PointerEvent) {
      if (pending?.event.pointerId === event.pointerId) pending = undefined
      pointer.cancelPointer(event)
    }

    ownerDocument.addEventListener('pointercancel', cancel, { signal })
    node.addEventListener(
      'lostpointercapture',
      (event) => {
        // A touch can transfer implicit capture from its original target to the sheet.
        if (
          event.target === node ||
          (event.target instanceof HTMLElement &&
            event.target.matches('[data-slot="sheet-handle"]'))
        )
          cancel(event)
      },
      { signal },
    )
    node.addEventListener(
      'keydown',
      (event) => {
        if (
          event.key !== 'Escape' ||
          event.isComposing ||
          !layerStack.isTopMostLayer(node)
        )
          return
        pending = undefined
        pointer.cancel()
      },
      { signal },
    )
    node.addEventListener(
      'click',
      (event) => {
        if (!suppressClick || event.detail === 0) return
        suppressClick = false
        event.preventDefault()
        event.stopImmediatePropagation()
      },
      { capture: true, signal },
    )

    return () => {
      listeners.abort()
      pointer.cancel()
      node.removeAttribute('data-sheet-at-scroll-edge')
    }
  })
  return dragging
}
