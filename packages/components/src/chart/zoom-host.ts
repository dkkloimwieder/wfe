import type { ChartHostControlExtension } from '../vendor/charts/charts-core/src/dom-types'
import type { ChartScene } from '../vendor/charts/charts-core/src/types'
import { isCompositionKey } from '../internal/textComposition'
import { formatChartValue } from './format'
import { clamp } from '../vendor/kobalte/utils/src/number'
import {
  constrainPixels,
  frameWindow,
  isFrameZoomed,
  sameZoomWindow,
  transformWindow,
  zoomCoordinates,
  type ChartZoomValue,
  type ChartZoomWindow,
  type ZoomFrame,
  type ZoomPoint,
} from './zoom'

const dragDistance = 4
const wheelDelay = 150
const namespace = 'http://www.w3.org/2000/svg'
type Handle = 'start' | 'end'
type Gesture = {
  input: 'pointer' | 'touch'
  pointer?: number
  frame: ZoomFrame
  scene: ChartScene
  origin: ChartZoomWindow
  window: ChartZoomWindow
  start: ZoomPoint
  client: ZoomPoint
  mode: 'pan' | 'select' | 'pinch'
  distance?: number
  moved: boolean
  handle?: Handle
  moveSelection?: boolean
  selection?: ChartZoomWindow
}

export const zoomHostExtension: ChartHostControlExtension = {
  id: 'chart-zoom',
  create({ container, surface }) {
    const document = container.ownerDocument
    const view = document.defaultView!
    const listeners = new AbortController()
    const signal = listeners.signal
    const overlay = document.createElementNS(namespace, 'svg')
    const rectangle = document.createElementNS(namespace, 'rect')
    overlay.classList.add('ui-chart-zoom-overlay')
    rectangle.classList.add('ui-chart-zoom-selection')
    rectangle.setAttribute('aria-hidden', 'true')
    overlay.append(rectangle)
    const handles = {
      start: makeHandle('start'),
      end: makeHandle('end'),
    }
    overlay.append(handles.start, handles.end)
    let frame: ZoomFrame | undefined
    let scene: ChartScene | undefined
    let gesture: Gesture | undefined
    let suppressClick = false
    let wheel:
      | { origin: ChartZoomWindow; timer: ReturnType<typeof setTimeout> }
      | undefined
    let lastWindow: ChartZoomWindow | undefined
    let ownedDescription: string | undefined

    function makeHandle(handle: Handle) {
      const element = document.createElementNS(namespace, 'rect')
      element.classList.add('ui-chart-zoom-handle')
      element.dataset.chartZoomHandle = handle
      element.setAttribute('role', 'slider')
      element.setAttribute('aria-orientation', 'horizontal')
      element.setAttribute(
        'aria-label',
        handle === 'start' ? 'Range start' : 'Range end',
      )
      element.addEventListener('keydown', (event) => handleKey(handle, event), {
        signal,
      })
      return element
    }

    function ownsTarget(target: EventTarget | null) {
      return (
        target instanceof view.Node &&
        (surface.element.contains(target) || overlay.contains(target))
      )
    }

    function pointAt(client: ZoomPoint, currentScene = scene) {
      return (
        currentScene &&
        surface.clientToScene?.(currentScene, client.x, client.y)
      )
    }

    function inside(point: ZoomPoint, current = frame) {
      if (!current) return false
      const { x, y, width, height } = current.bounds
      return (
        point.x >= x &&
        point.x <= x + width &&
        point.y >= y &&
        point.y <= y + height
      )
    }

    function change(window: ChartZoomWindow) {
      if (!frame || sameZoomWindow(lastWindow ?? frameWindow(frame), window))
        return
      lastWindow = window
      frame.options.onWindowChange(window)
      queueMicrotask(() => {
        // If the application rejected the proposal, use its accepted window
        // for the next input. A synchronous host update replaces lastWindow.
        if (lastWindow === window && frame) lastWindow = frameWindow(frame)
      })
    }

    function currentWindow() {
      return lastWindow ?? frameWindow(frame!)
    }

    function center() {
      const { x, y, width, height } = frame!.bounds
      return { x: x + width / 2, y: y + height / 2 }
    }

    const navigation = {
      zoom(factor: number) {
        if (!frame) return
        const point = center()
        change(transformWindow(frame, currentWindow(), point, point, factor))
      },
      constrain(window: ChartZoomWindow) {
        if (!frame) return window
        const next = { ...currentWindow(), ...window }
        for (const coordinate of zoomCoordinates) {
          const axis = frame.axes[coordinate]
          const range = next[coordinate]
          if (axis && range)
            next[coordinate] = constrainPixels(
              axis,
              axis.scale.map(range[0]),
              axis.scale.map(range[1]),
              frame.maxZoom,
            )
        }
        return next
      },
    }

    function selectAt(active: Gesture, point: ZoomPoint) {
      const result: ChartZoomWindow = {}
      for (const coordinate of zoomCoordinates) {
        const axis = active.frame.axes[coordinate]
        if (!axis) continue
        const [low, high] = axis.pixels
        const current = clamp(point[coordinate], low, high)
        let first = clamp(active.start[coordinate], low, high)
        let second = current
        const previous = active.frame.options.selection?.[coordinate]
        if (previous && active.handle && coordinate === 'x') {
          const direction = Math.sign(
            axis.scale.map(axis.extent[1]) - axis.scale.map(axis.extent[0]),
          )
          const other = axis.scale.map(
            previous[active.handle === 'start' ? 1 : 0],
          )
          const handlePosition = axis.scale.map(
            previous[active.handle === 'start' ? 0 : 1],
          )
          const proposed =
            point[coordinate] - active.start[coordinate] + handlePosition
          const minSpan =
            Math.abs(
              axis.scale.map(axis.extent[1]) - axis.scale.map(axis.extent[0]),
            ) / active.frame.maxZoom
          first = other
          second = clamp(
            active.handle === 'start'
              ? direction > 0
                ? Math.min(proposed, other - minSpan)
                : Math.max(proposed, other + minSpan)
              : direction > 0
                ? Math.max(proposed, other + minSpan)
                : Math.min(proposed, other - minSpan),
            low,
            high,
          )
        } else if (previous && active.moveSelection) {
          const delta = current - active.start[coordinate]
          first = axis.scale.map(previous[0])
          second = axis.scale.map(previous[1])
          const offset = clamp(
            delta,
            low - Math.min(first, second),
            high - Math.max(first, second),
          )
          first += offset
          second += offset
        }
        const a = axis.scale.invert(first) as ChartZoomValue
        const b = axis.scale.invert(second) as ChartZoomValue
        const ascending = +axis.extent[0] < +axis.extent[1]
        const ordered = +a <= +b
        result[coordinate] = ordered === ascending ? [a, b] : [b, a]
      }
      return result
    }

    function paintSelection(
      selection = gesture?.selection ?? frame?.options.selection,
    ) {
      if (!frame || !scene) return
      overlay.setAttribute('viewBox', `0 0 ${scene.width} ${scene.height}`)
      const { x, y, width, height } = frame.bounds
      let left = x
      let top = y
      let right = x + width
      let bottom = y + height
      if (selection?.x && frame.axes.x) {
        const scale = frame.axes.x.scale
        const a = scale.map(selection.x[0])
        const b = scale.map(selection.x[1])
        left = clamp(Math.min(a, b), x, x + width)
        right = clamp(Math.max(a, b), x, x + width)
      }
      if (selection?.y && frame.axes.y) {
        const scale = frame.axes.y.scale
        const a = scale.map(selection.y[0])
        const b = scale.map(selection.y[1])
        top = clamp(Math.min(a, b), y, y + height)
        bottom = clamp(Math.max(a, b), y, y + height)
      }
      rectangle.style.display = selection ? '' : 'none'
      rectangle.setAttribute('x', String(left))
      rectangle.setAttribute('y', String(top))
      rectangle.setAttribute('width', String(right - left))
      rectangle.setAttribute('height', String(bottom - top))
      const accessible = !!(
        frame.axes.x &&
        selection?.x &&
        frame.options.handles
      )
      overlay.setAttribute('aria-hidden', String(!accessible))
      if (accessible) {
        overlay.setAttribute('role', 'group')
        overlay.setAttribute('aria-label', 'Range selection')
      } else {
        overlay.removeAttribute('role')
        overlay.removeAttribute('aria-label')
      }
      for (const handle of ['start', 'end'] as const) {
        const element = handles[handle]
        const axis = frame.axes.x
        const range = selection?.x
        const visible = !!(axis && range && frame.options.handles)
        element.style.display = visible ? '' : 'none'
        element.setAttribute('tabindex', visible ? '0' : '-1')
        if (!visible || !axis || !range) continue
        const value = range[handle === 'start' ? 0 : 1]
        element.setAttribute(
          'x',
          String(clamp(axis.scale.map(value), x, x + width)),
        )
        element.setAttribute('y', String(y))
        element.setAttribute('height', String(height))
        element.setAttribute(
          'aria-valuemin',
          String(Math.min(...axis.extent.map(Number))),
        )
        element.setAttribute(
          'aria-valuemax',
          String(Math.max(...axis.extent.map(Number))),
        )
        element.setAttribute('aria-valuenow', String(+value))
        element.setAttribute(
          'aria-valuetext',
          frame.options.format?.(value) ?? formatChartValue(value),
        )
      }
    }

    function endWheel(cancel = false) {
      if (!wheel) return
      const origin = wheel.origin
      clearTimeout(wheel.timer)
      wheel = undefined
      if (cancel) change(origin)
    }

    function handleWheel(event: WheelEvent) {
      if (
        !frame ||
        !scene ||
        gesture ||
        !ownsTarget(event.target) ||
        (!event.ctrlKey && !event.metaKey)
      )
        return
      const point = pointAt({ x: event.clientX, y: event.clientY })
      if (!point || !inside(point)) return
      event.preventDefault()
      const delta =
        event.deltaY *
        (event.deltaMode === 1
          ? 16
          : event.deltaMode === 2
            ? frame.bounds.height
            : 1)
      const factor = Math.exp(clamp(-delta * 0.002, -8, 8))
      const origin = wheel?.origin ?? currentWindow()
      if (wheel) clearTimeout(wheel.timer)
      const value = transformWindow(
        frame,
        currentWindow(),
        point,
        point,
        factor,
      )
      wheel = { origin, timer: setTimeout(endWheel, wheelDelay) }
      change(value)
    }

    function begin(
      input: Gesture['input'],
      client: ZoomPoint,
      target: EventTarget | null,
      pointer?: number,
    ) {
      if (!frame || !scene) return false
      const point = pointAt(client)
      const handle =
        target === handles.start
          ? 'start'
          : target === handles.end
            ? 'end'
            : undefined
      if (!point || (!inside(point) && !handle)) return false
      endWheel()
      const selection = frame.options.selection
      const range = selection?.x
      const axis = frame.axes.x
      const moveSelection = !!(
        frame.options.handles &&
        range &&
        axis &&
        Math.abs(axis.scale.map(range[1]) - axis.scale.map(range[0])) <
          frame.bounds.width - 1 &&
        point.x >
          Math.min(axis.scale.map(range[0]), axis.scale.map(range[1])) &&
        point.x < Math.max(axis.scale.map(range[0]), axis.scale.map(range[1]))
      )
      gesture = {
        input,
        pointer,
        frame,
        scene,
        start: point,
        client,
        origin: currentWindow(),
        window: currentWindow(),
        moved: false,
        mode: handle || frame.options.mode === 'select' ? 'select' : 'pan',
        handle,
        moveSelection,
      }
      return true
    }

    function focusSurface() {
      const element = surface.element as HTMLElement | SVGElement
      element.focus?.({ preventScroll: true })
    }

    function pointerDown(event: PointerEvent) {
      if (
        event.pointerType === 'touch' ||
        event.button !== 0 ||
        gesture ||
        !ownsTarget(event.target)
      )
        return
      suppressClick = false
      if (
        begin(
          'pointer',
          { x: event.clientX, y: event.clientY },
          event.target,
          event.pointerId,
        ) &&
        event.target !== handles.start &&
        event.target !== handles.end
      )
        focusSurface()
    }

    function move(active: Gesture, client: ZoomPoint, factor = 1) {
      const point = pointAt(client, active.scene)
      if (!point) return false
      if (
        !active.moved &&
        active.mode !== 'pinch' &&
        Math.hypot(client.x - active.client.x, client.y - active.client.y) <
          dragDistance
      )
        return false
      active.moved = true
      suppressClick = true
      if (active.mode === 'select') {
        active.selection = selectAt(active, point)
        paintSelection()
      } else {
        change(
          transformWindow(
            active.frame,
            active.window,
            active.start,
            point,
            factor,
          ),
        )
      }
      return true
    }

    function pointerMove(event: PointerEvent) {
      const active = gesture
      if (active?.input !== 'pointer' || active.pointer !== event.pointerId)
        return
      if (!move(active, { x: event.clientX, y: event.clientY })) return
      event.preventDefault()
      event.stopPropagation()
      // Capture only after the click threshold, preserving normal chart clicks.
      if (!container.hasPointerCapture(event.pointerId)) {
        try {
          container.setPointerCapture(event.pointerId)
        } catch {
          /* Pointer already ended. */
        }
      }
    }

    function finish(cancel = false) {
      const active = gesture
      if (!active) return
      gesture = undefined
      if (
        active.pointer !== undefined &&
        container.hasPointerCapture(active.pointer)
      )
        container.releasePointerCapture(active.pointer)
      if (cancel && active.moved && active.mode !== 'select')
        change(active.origin)
      else if (!cancel && active.selection)
        frame?.options.onSelect?.(active.selection)
      paintSelection()
    }

    function pointerUp(event: PointerEvent) {
      if (gesture?.input === 'pointer' && gesture.pointer === event.pointerId) {
        if (event.type === 'pointerup')
          move(gesture, { x: event.clientX, y: event.clientY })
        finish(event.type !== 'pointerup')
      }
    }

    function touchPoints(event: TouchEvent) {
      return Array.from(event.touches)
        .filter((touch) => ownsTarget(touch.target))
        .map((touch) => ({ x: touch.clientX, y: touch.clientY }))
    }

    function pinch(points: ZoomPoint[]) {
      const [a, b] = points
      if (!a || !b) return
      return {
        client: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
        distance: Math.hypot(a.x - b.x, a.y - b.y),
      }
    }

    function touchStart(event: TouchEvent) {
      if (!frame || !scene || !ownsTarget(event.target)) return
      const points = touchPoints(event)
      if (!points.length) return
      if (!gesture) {
        suppressClick = false
        begin('touch', points[0]!, event.target)
      }
      const active = gesture
      const pair = pinch(points)
      if (!active || active.input !== 'touch' || !pair || !pair.distance) return
      const point = pointAt(pair.client)
      if (!point) return
      active.mode = 'pinch'
      active.frame = frame
      active.scene = scene
      active.start = point
      active.window = currentWindow()
      active.distance = pair.distance
      active.selection = undefined
      paintSelection()
    }

    function touchMove(event: TouchEvent) {
      const active = gesture
      if (active?.input !== 'touch') return
      const points = touchPoints(event)
      const pair = pinch(points)
      if (active.mode === 'pinch') {
        if (!pair || !active.distance) return
        if (
          move(
            active,
            pair.client,
            Math.max(0.001, pair.distance / active.distance),
          )
        )
          event.preventDefault()
      } else if (
        (active.handle || isFrameZoomed(active.frame)) &&
        points[0] &&
        move(active, points[0])
      ) {
        event.preventDefault()
      }
    }

    function touchEnd(event: TouchEvent) {
      if (gesture?.input !== 'touch') return
      if (event.type === 'touchcancel') finish(true)
      else if (gesture.mode === 'pinch' || !touchPoints(event).length) finish()
    }

    function click(event: MouseEvent) {
      if (!suppressClick || event.detail === 0) return
      suppressClick = false
      event.preventDefault()
      event.stopImmediatePropagation()
    }

    function handleKey(handle: Handle, event: KeyboardEvent) {
      const axis = frame?.axes.x
      const range = frame?.options.selection?.x
      if (!frame || !scene || !axis || !range || isCompositionKey(event)) return
      const index = handle === 'start' ? 0 : 1
      const [low, high] = axis.pixels
      const start = axis.scale.map(range[index])
      let next: number
      if (event.key === 'Home') next = axis.scale.map(axis.extent[0])
      else if (event.key === 'End') next = axis.scale.map(axis.extent[1])
      else if (
        [
          'ArrowLeft',
          'ArrowRight',
          'ArrowUp',
          'ArrowDown',
          'PageUp',
          'PageDown',
        ].includes(event.key)
      ) {
        const positive =
          Math.sign(
            axis.scale.map(axis.extent[1]) - axis.scale.map(axis.extent[0]),
          ) * Math.sign(+axis.extent[1] - +axis.extent[0])
        const direction =
          event.key === 'ArrowLeft'
            ? -1
            : event.key === 'ArrowRight'
              ? 1
              : event.key === 'ArrowDown' || event.key === 'PageDown'
                ? -positive
                : positive
        next =
          start +
          direction * (high - low) * (event.key.startsWith('Page') ? 0.1 : 0.01)
      } else return
      event.preventDefault()
      event.stopPropagation()
      const active: Gesture = {
        input: 'pointer',
        frame,
        scene,
        mode: 'select',
        handle,
        origin: currentWindow(),
        window: currentWindow(),
        start: { x: start, y: frame.bounds.y },
        client: { x: 0, y: 0 },
        moved: true,
      }
      frame.options.onSelect?.(selectAt(active, { x: next, y: frame.bounds.y }))
    }

    function keyDown(event: KeyboardEvent) {
      if (!frame || event.defaultPrevented || isCompositionKey(event)) return
      if (event.key === 'Escape' && (gesture || wheel)) {
        finish(true)
        endWheel(true)
      } else {
        if (
          event.target !== surface.element ||
          event.altKey ||
          event.ctrlKey ||
          event.metaKey
        )
          return
        if (event.key === '+' || event.key === '=') navigation.zoom(1.25)
        else if (event.key === '-') navigation.zoom(0.8)
        else if (event.key === '0') {
          change({
            ...currentWindow(),
            ...(frame.axes.x ? { x: frame.axes.x.extent } : {}),
            ...(frame.axes.y ? { y: frame.axes.y.extent } : {}),
          })
        } else if (event.shiftKey && event.key.startsWith('Arrow')) {
          const point = center()
          const target = { ...point }
          if (event.key === 'ArrowLeft') target.x += frame.bounds.width / 8
          else if (event.key === 'ArrowRight')
            target.x -= frame.bounds.width / 8
          else if (event.key === 'ArrowUp') target.y += frame.bounds.height / 8
          else if (event.key === 'ArrowDown')
            target.y -= frame.bounds.height / 8
          change(transformWindow(frame, currentWindow(), point, target, 1))
        } else return
      }
      event.preventDefault()
      event.stopImmediatePropagation()
    }

    const capture = { capture: true, signal }
    container.addEventListener('wheel', handleWheel, {
      ...capture,
      passive: false,
    })
    container.addEventListener('pointerdown', pointerDown, capture)
    view.addEventListener('pointermove', pointerMove, capture)
    view.addEventListener('pointerup', pointerUp, capture)
    view.addEventListener('pointercancel', pointerUp, capture)
    container.addEventListener('lostpointercapture', pointerUp, capture)
    container.addEventListener('touchstart', touchStart, {
      ...capture,
      passive: true,
    })
    container.addEventListener('touchmove', touchMove, {
      ...capture,
      passive: false,
    })
    container.addEventListener('touchend', touchEnd, capture)
    container.addEventListener('touchcancel', touchEnd, capture)
    container.addEventListener('click', click, capture)
    container.addEventListener('keydown', keyDown, capture)
    document.addEventListener(
      'keydown',
      (event) => {
        if (event.key === 'Escape' && (gesture || wheel)) keyDown(event)
      },
      capture,
    )

    return {
      update(control, nextScene) {
        const next = control as ZoomFrame
        const accepted = frameWindow(next)
        if (
          frame &&
          !sameZoomWindow(frameWindow(frame), accepted) &&
          lastWindow &&
          !sameZoomWindow(lastWindow, accepted)
        ) {
          // The application replaced the accepted window during a gesture.
          const active = gesture
          gesture = undefined
          if (
            active?.pointer !== undefined &&
            container.hasPointerCapture(active.pointer)
          )
            container.releasePointerCapture(active.pointer)
          endWheel()
        }
        if (frame?.options.navigationRef !== next.options.navigationRef) {
          frame?.options.navigationRef?.(undefined)
          next.options.navigationRef?.(navigation)
        }
        frame = next
        scene = nextScene
        lastWindow = accepted
        container.dataset.chartZoom = next.key
        container.dataset.chartZoomed = String(isFrameZoomed(next))
        container.dataset.chartZoomMode = next.options.mode ?? 'pan'
        surface.element.setAttribute(
          'aria-keyshortcuts',
          '+ - 0 Shift+ArrowLeft Shift+ArrowRight Shift+ArrowUp Shift+ArrowDown',
        )
        if (!surface.element.hasAttribute('aria-description')) {
          ownedDescription = `Hold Control or Command and use the wheel to zoom. Drag to ${next.options.mode === 'select' ? 'select' : 'pan'}. Use plus, minus, zero and Shift with arrows. Escape cancels a gesture.`
          surface.element.setAttribute('aria-description', ownedDescription)
        }
        if (overlay.parentElement !== container) container.append(overlay)
        paintSelection()
      },
      contains(target) {
        return target === handles.start || target === handles.end
      },
      destroy() {
        listeners.abort()
        endWheel()
        const active = gesture
        gesture = undefined
        if (
          active?.pointer !== undefined &&
          container.hasPointerCapture(active.pointer)
        )
          container.releasePointerCapture(active.pointer)
        frame?.options.navigationRef?.(undefined)
        overlay.remove()
        delete container.dataset.chartZoom
        delete container.dataset.chartZoomed
        delete container.dataset.chartZoomMode
        surface.element.removeAttribute('aria-keyshortcuts')
        if (
          surface.element.getAttribute('aria-description') === ownedDescription
        )
          surface.element.removeAttribute('aria-description')
      },
    }
  },
}
