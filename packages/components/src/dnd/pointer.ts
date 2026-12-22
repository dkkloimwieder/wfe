import { makeDraggable } from '@solid-primitives/drag-drop'
import type { Point } from '@solid-primitives/drag-drop'
import type { DraggableOptions, DragDropOptions } from './types'
import { scrollDragAtEdge } from './autoScroll'
import { dragActivationDistance } from './internal'

const mouseDelay = 200
const touchDelay = 250
const mouseTolerance = 10
const touchTolerance = 5

export function preventDragSelection(doc: Document, signal: AbortSignal) {
  const clear = () => {
    const selection = doc.getSelection()
    if (selection?.rangeCount) selection.removeAllRanges()
  }
  clear()
  doc.addEventListener('selectstart', (event) => event.preventDefault(), {
    capture: true,
    signal,
  })
  doc.addEventListener('selectionchange', clear, { capture: true, signal })
}

type PointerOptions = {
  element: HTMLElement
  explicitHandle: boolean
  activation?: DraggableOptions['activation']
  autoScroll: DragDropOptions['autoScroll']
  scrollElement?: () => HTMLElement | undefined
  valid(): boolean
  onStart(point: Point): void
  onMove(point: Point): void
  onFinish(canceled: boolean): void
}

/**
 * The primitive owns pointer tracking. The adapter supplies activation, pointer
 * identity, capture, cancellation, interaction isolation and container scrolling.
 */
export function createPointerDrag(down: PointerEvent, options: PointerOptions) {
  const doc = options.element.ownerDocument
  const view = doc.defaultView!
  const controller = new AbortController()
  const listeners = { capture: true, signal: controller.signal }
  const start = { x: down.clientX, y: down.clientY }
  let point = start
  let active = false
  let timer: ReturnType<typeof setTimeout> | undefined
  let frame = 0
  let layer: HTMLElement | undefined
  let capture: HTMLElement | undefined
  const sensor = doc.createElement('span')
  const press = () => sensor.dispatchEvent(new MouseEvent('pointerdown', down))
  const touch = down.pointerType === 'touch'
  const custom =
    options.activation?.distance !== undefined ||
    options.activation?.delay !== undefined
  const textInput =
    down.target instanceof Element &&
    down.target.matches(
      'input, textarea, [contenteditable]:not([contenteditable="false"])',
    )
  const immediate =
    !custom && down.pointerType === 'mouse' && options.explicitHandle
  const distance = custom
    ? options.activation?.distance
    : touch || textInput
      ? undefined
      : dragActivationDistance
  const delay = custom
    ? options.activation?.delay
    : touch
      ? touchDelay
      : mouseDelay
  const tolerance = custom
    ? (options.activation?.tolerance ?? touchTolerance)
    : touch
      ? touchTolerance
      : textInput
        ? 0
        : mouseTolerance

  function finish(canceled: boolean) {
    if (controller.signal.aborted) return
    controller.abort()
    clearTimeout(timer)
    view.cancelAnimationFrame(frame)
    stopSensor()
    try {
      if (capture?.hasPointerCapture?.(down.pointerId))
        capture.releasePointerCapture(down.pointerId)
    } finally {
      layer?.remove()
      options.onFinish(canceled || !active)
    }
  }

  function update() {
    if (!active || controller.signal.aborted) return
    try {
      if (!options.valid()) finish(true)
      else options.onMove(point)
    } catch (error) {
      try {
        finish(true)
      } finally {
        throw error
      }
    }
  }
  function scroll() {
    if (controller.signal.aborted) return
    try {
      if (!options.valid()) finish(true)
      else {
        const viewport = options.scrollElement?.()
        if (
          (!options.scrollElement || viewport) &&
          scrollDragAtEdge(options.element, point, options.autoScroll, viewport)
        )
          update()
      }
      if (!controller.signal.aborted && options.autoScroll !== false)
        frame = view.requestAnimationFrame(scroll)
    } catch (error) {
      try {
        finish(true)
      } finally {
        throw error
      }
    }
  }
  function activate() {
    if (active || controller.signal.aborted) return
    if (!options.valid()) {
      finish(true)
      return
    }
    active = true
    clearTimeout(timer)
    // The layer is transparent and suppresses unrelated hover and interactions.
    layer = doc.createElement('div')
    layer.setAttribute('data-dnd-cursor-layer', '')
    layer.setAttribute('aria-hidden', 'true')
    let dialog = options.element.closest('dialog[open]')
    if (!dialog) {
      try {
        dialog = doc.querySelector('dialog:modal')
      } catch {
        // Older DOM implementations do not support the modal pseudo-class.
      }
    }
    const parent = dialog ?? doc.body
    parent.append(layer)
    // Keep delivery independent of the source's descendants and transfer
    // implicit touch capture to the same element used for mouse and pen.
    capture = doc.body
    try {
      capture.setPointerCapture?.(down.pointerId)
    } catch {
      finish(true)
      return
    }
    preventDragSelection(doc, controller.signal)
    const block = (event: Event) => {
      event.preventDefault()
      event.stopImmediatePropagation()
    }
    for (const name of [
      'click',
      'dblclick',
      'contextmenu',
      'wheel',
      'touchmove',
    ])
      doc.addEventListener(name, block, { ...listeners, passive: false })
    doc.addEventListener('scroll', update, { ...listeners, passive: true })
    view.addEventListener('resize', update, listeners)
    try {
      options.onStart(start)
      if (!controller.signal.aborted) update()
      if (!controller.signal.aborted && options.autoScroll !== false)
        frame = view.requestAnimationFrame(scroll)
    } catch (error) {
      try {
        finish(true)
      } finally {
        throw error
      }
    }
  }
  const stopSensor = makeDraggable(sensor, {
    onMove: (_, event) => {
      if (event.pointerId !== down.pointerId) return
      point = { x: event.clientX, y: event.clientY }
      if (active) {
        event.preventDefault()
        event.stopPropagation()
        update()
      } else {
        const moved = Math.hypot(point.x - start.x, point.y - start.y)
        if (distance !== undefined && moved > distance) {
          event.preventDefault()
          activate()
        } else if (delay !== undefined && moved > tolerance) {
          clearTimeout(timer)
          if (distance === undefined) finish(true)
        }
      }
    },
    onEnd: (_, event) => {
      if (event.pointerId !== down.pointerId) {
        // The primitive ends on any release; keep the initiating pointer tracked.
        press()
        return
      }
      if (active && event.type === 'pointerup') {
        event.preventDefault()
        event.stopPropagation()
        point = { x: event.clientX, y: event.clientY }
        update()
        // Suppress the click generated by a completed drag even when capture
        // retargeted the release to the original button.
        const suppress = (click: MouseEvent) => {
          if (click.detail !== 0) {
            click.preventDefault()
            click.stopImmediatePropagation()
          }
        }
        view.addEventListener('click', suppress, { capture: true, once: true })
        view.setTimeout(
          () => view.removeEventListener('click', suppress, true),
          0,
        )
        finish(false)
      } else finish(true)
    },
  })
  return {
    cancel: () => finish(true),
    refresh: update,
    start() {
      doc.addEventListener(
        'keydown',
        (event) => {
          if (event.key === 'Escape' && !event.isComposing) {
            event.preventDefault()
            event.stopImmediatePropagation()
            finish(true)
          } else if (active) {
            event.preventDefault()
            event.stopImmediatePropagation()
          }
        },
        listeners,
      )
      doc.addEventListener(
        'lostpointercapture',
        (event) => {
          if (
            event.pointerId === down.pointerId &&
            active &&
            event.target === capture
          )
            finish(true)
        },
        listeners,
      )
      doc.addEventListener(
        'visibilitychange',
        () => {
          if (doc.hidden) finish(true)
        },
        listeners,
      )
      doc.addEventListener(
        'dragstart',
        (event) => {
          if (
            event.target instanceof HTMLElement &&
            event.target.getAttribute('draggable') === 'true'
          )
            finish(true)
          else event.preventDefault()
        },
        listeners,
      )
      view.addEventListener('blur', () => finish(true), {
        signal: controller.signal,
      })
      press()
      if (immediate || (distance === undefined && delay === undefined)) {
        down.preventDefault()
        activate()
      } else if (delay !== undefined) timer = setTimeout(activate, delay)
    },
  }
}
