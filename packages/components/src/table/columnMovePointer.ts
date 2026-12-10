import { createEffect, onCleanup } from 'solid-js'
import type { SortableOptions } from '../sortable'
import type { ColumnPointerGesture } from './columnSortingEngine'

const loadSorting = () => import('./columnSortingEngine')
type Sorting = Awaited<ReturnType<typeof loadSorting>>

export function createColumnSorting(options: SortableOptions) {
  let current: Sorting | undefined
  let loading: Promise<void> | undefined
  let active: (() => void) | undefined
  let alive = true
  onCleanup(() => {
    alive = false
    active?.()
  })
  function load() {
    return (loading ??= loadSorting().then(
      (sorting) => {
        if (!alive) return
        current = sorting
      },
      () => {
        loading = undefined
      },
    ))
  }
  function start(gesture: ColumnPointerGesture) {
    if (!alive || active || options.disabled || !current) return
    const drag = current.createColumnDrag(options, gesture, () => {
      active = undefined
    })
    active = drag.cancel
    drag.start()
    return drag.cancel
  }
  return {
    loaded: () => Boolean(current),
    load,
    start,
    active: () => Boolean(active),
  }
}

export type ColumnSorting = ReturnType<typeof createColumnSorting>
export const columnMoveDistance = 5

/** Hold the first gesture until the sensor can receive it. */
export function createColumnMovePointer(
  sorting: ColumnSorting,
  canStart: () => boolean,
  revision: () => string,
  suppressClick: () => void,
  announceCancel: () => void,
  source: () => Omit<ColumnPointerGesture, 'down' | 'move' | 'up' | 'valid'>,
) {
  let cancelPending: (() => void) | undefined
  let cancelActive: (() => void) | undefined
  function cancelGesture() {
    cancelPending?.()
    cancelActive?.()
    cancelActive = undefined
  }
  onCleanup(cancelGesture)
  createEffect(
    () => JSON.stringify([canStart(), revision()]),
    (_, previous) => {
      if (previous !== undefined) cancelGesture()
    },
  )
  return (down: PointerEvent & { currentTarget: HTMLButtonElement }) => {
    if (sorting.active() || !down.isPrimary || down.button !== 0 || !canStart())
      return
    cancelPending?.()
    const handle = down.currentTarget
    const target = down.target instanceof Element ? down.target : handle
    const doc = handle.ownerDocument
    const initialRevision = revision()
    const controller = new AbortController()
    const options = { capture: true, signal: controller.signal }
    let activated = false
    let move: PointerEvent | undefined
    let up: PointerEvent | undefined
    function cancel() {
      controller.abort()
      if (cancelPending === cancel) cancelPending = undefined
    }
    const valid = () =>
      target.isConnected &&
      handle.contains(target) &&
      canStart() &&
      revision() === initialRevision
    function handoff() {
      if (controller.signal.aborted || !sorting.loaded() || !activated || !move)
        return
      cancel()
      if (!valid()) return
      const gesture = source()
      let finished = false
      const stop = sorting.start({
        ...gesture,
        down,
        move,
        up,
        valid,
        onFinish(destination) {
          finished = true
          cancelActive = undefined
          gesture.onFinish(destination)
        },
      })
      if (!finished) cancelActive = stop
    }
    cancelPending = cancel
    doc.addEventListener(
      'pointermove',
      (event) => {
        if (event.pointerId !== down.pointerId || up) return
        move = event
        activated ||=
          Math.hypot(
            event.clientX - down.clientX,
            event.clientY - down.clientY,
          ) > columnMoveDistance
        if (activated) {
          suppressClick()
          handoff()
        }
      },
      options,
    )
    doc.addEventListener(
      'pointerup',
      (event) => {
        if (event.pointerId !== down.pointerId) return
        if (activated) up = event
        else cancel()
      },
      options,
    )
    doc.addEventListener(
      'pointercancel',
      (event) => {
        if (event.pointerId === down.pointerId) cancel()
      },
      options,
    )
    doc.addEventListener(
      'lostpointercapture',
      (event) => {
        if (event.pointerId === down.pointerId && !up) cancel()
      },
      options,
    )
    doc.addEventListener(
      'keydown',
      (event) => {
        if (event.key !== 'Escape' || event.isComposing) return
        cancel()
        if (activated) {
          event.preventDefault()
          event.stopPropagation()
          announceCancel()
        }
      },
      options,
    )
    doc.addEventListener(
      'visibilitychange',
      () => {
        if (doc.visibilityState === 'hidden' || doc.hidden) cancel()
      },
      options,
    )
    // Focusing the drag handle can blur another element in this window.
    doc.defaultView?.addEventListener('blur', cancel, {
      signal: controller.signal,
    })
    void sorting.load().then(() => {
      if (sorting.loaded()) handoff()
      else cancel()
    })
  }
}
