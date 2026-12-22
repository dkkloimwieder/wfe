import {
  createEffect,
  createSignal,
  onCleanup,
  onSettled,
  untrack,
} from 'solid-js'
import { elementCenter } from '../createSpatialFocus'
import { isCompositionKey } from '../internal/textComposition'
import { setDragDropInternal } from './internal'
import { collisionTarget, dragRectangle } from './geometry'
import {
  keyboardDestination,
  dragArrowDirection,
  isPickupKey,
} from './keyboard'
import { createPointerDrag, preventDragSelection } from './pointer'
import type { Point, Rect } from '@solid-primitives/drag-drop'
import type {
  DragDropInternal,
  Registration,
  SourceRegistration,
} from './internal'
import type {
  DragDropId,
  DragDropEvent,
  DropRequest,
  DragDropOptions,
  DragDropScope,
  DragOperation,
} from './types'

// One bubbling press may pass through multiple registered drag surfaces.
const claimedPresses = new WeakSet<PointerEvent>()

export function createDragDrop<D = unknown>(
  options: DragDropOptions<D> = {},
): DragDropScope<D> {
  return createScopedDragDrop(options)
}

/** Limit edge scrolling to a caller's viewport when one is supplied. */
export function createScopedDragDrop<D>(
  options: DragDropOptions<D>,
  scrollElement?: () => HTMLElement | undefined,
): DragDropScope<D> {
  const [operation, setOperation] = createSignal<DragOperation<D> | null>(
    null,
    { ownedWrite: true },
  )
  const [ready, setReady] = createSignal(false, { ownedWrite: true })
  const sources = new Map<DragDropId, SourceRegistration<D>>()
  const targets = new Map<DragDropId, Registration<D>>()
  let alive = true
  let disabled = false
  let current: DragOperation<D> | null = null
  let source: SourceRegistration<D> | undefined
  let pointer: ReturnType<typeof createPointerDrag> | undefined
  let keyboard: AbortController | undefined
  let observer: MutationObserver | undefined
  let resize: ResizeObserver | undefined
  const listeners = new Set<(event: DragDropEvent<D>) => void>()

  function notify(event: DragDropEvent<D>, callback: () => void) {
    let failed = false
    let failure: unknown
    for (const run of [...listeners]
      .map((listener) => () => listener(event))
      .concat(callback)) {
      try {
        untrack(run)
      } catch (error) {
        if (!failed) {
          failed = true
          failure = error
        }
      }
    }
    if (failed) throw failure
  }
  function notifyIntermediate(event: DragDropEvent<D>, callback: () => void) {
    try {
      notify(event, callback)
    } catch (error) {
      try {
        cancel()
      } finally {
        throw error
      }
    }
  }
  function validate(sourceId: DragDropId, targetId?: DragDropId) {
    const entry = sources.get(sourceId)
    if (
      !alive ||
      disabled ||
      !entry ||
      entry.disabled ||
      !entry.element.isConnected ||
      !entry.handle.isConnected
    )
      return false
    if (targetId === undefined) return true
    const target = targets.get(targetId)
    return (
      !!target &&
      !target.disabled &&
      target.element.isConnected &&
      untrack(() => target.accepts?.(entry.item) ?? true)
    )
  }
  function publish(value: DragOperation<D> | null) {
    current = value
    setOperation(value)
  }
  function finish(canceled: boolean) {
    observer?.disconnect()
    observer = undefined
    resize?.disconnect()
    resize = undefined
    keyboard?.abort()
    keyboard = undefined
    pointer = undefined
    source = undefined
    const value = current
    if (!value) return
    publish(null)
    if (
      !canceled &&
      value.target &&
      validate(value.source.id, value.target.id)
    ) {
      const request = { ...value, target: value.target }
      notify({ type: 'drop', operation: request }, () =>
        options.onDrop?.(request),
      )
    } else
      notify({ type: 'cancel', operation: value }, () =>
        options.onCancel?.(value),
      )
  }
  function cancel() {
    if (pointer) pointer.cancel()
    else finish(true)
  }
  function invalidate() {
    try {
      if (
        source &&
        (sources.get(source.item.id) !== source ||
          !validate(source.item.id, current?.target?.id))
      )
        cancel()
      else if (resize) {
        for (const target of targets.values()) resize.observe(target.element)
      }
    } catch (error) {
      try {
        cancel()
      } finally {
        throw error
      }
    }
  }
  function watch(entry: SourceRegistration<D>) {
    if (typeof MutationObserver === 'undefined') return
    observer = new MutationObserver(invalidate)
    observer.observe(entry.element.ownerDocument.documentElement, {
      childList: true,
      subtree: true,
    })
  }
  function begin(
    entry: SourceRegistration<D>,
    input: 'pointer' | 'keyboard',
    point: Point,
  ) {
    if (!validate(entry.item.id)) {
      cancel()
      return
    }
    const value: DragOperation<D> = {
      source: { ...entry.item },
      target: null,
      input,
      point,
    }
    publish(value)
    notifyIntermediate({ type: 'start', operation: value }, () =>
      options.onStart?.(value),
    )
  }
  function move(
    entry: SourceRegistration<D>,
    target: Registration<D> | undefined,
    point: Point,
  ) {
    if (source !== entry || !current) return
    const changed = target?.item.id !== current.target?.id
    const value: DragOperation<D> = {
      source: { ...entry.item },
      target: target ? { ...target.item } : null,
      input: current.input,
      point,
    }
    publish(value)
    if (changed)
      notifyIntermediate({ type: 'over', operation: value }, () =>
        options.onOver?.(value),
      )
  }

  const scope: DragDropScope<D> = {
    operation,
    cancel,
    subscribe(listener) {
      if (!alive) return () => {}
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    requestDrop(sourceId, targetId) {
      if (!validate(sourceId, targetId) || source) return false
      const request: DropRequest<D> = {
        source: { ...sources.get(sourceId)!.item },
        target: { ...targets.get(targetId)!.item },
        input: 'menu',
        point: null,
      }
      notify({ type: 'drop', operation: request }, () =>
        options.onDrop?.(request),
      )
      return true
    },
  }
  const internal: DragDropInternal<D> = {
    sources,
    targets,
    alive: () => alive,
    ready,
    validate,
    invalidate,
    startPointer(entry, event) {
      if (source || claimedPresses.has(event) || !validate(entry.item.id))
        return
      claimedPresses.add(event)
      source = entry
      const start = { x: event.clientX, y: event.clientY }
      let origin: Rect
      pointer = createPointerDrag(event, {
        element: entry.element,
        explicitHandle: entry.explicitHandle,
        activation: entry.activation,
        autoScroll: untrack(() => options.autoScroll ?? 'both'),
        scrollElement,
        valid: () =>
          source === entry && validate(entry.item.id, current?.target?.id),
        onStart(point) {
          origin = entry.element.getBoundingClientRect()
          begin(entry, 'pointer', point)
          if (source === entry && typeof ResizeObserver !== 'undefined') {
            resize = new ResizeObserver(() => pointer?.refresh())
            resize.observe(entry.element)
            for (const target of targets.values())
              resize.observe(target.element)
          }
        },
        onMove(point) {
          const candidates = [...targets.values()].filter((target) =>
            validate(entry.item.id, target.item.id),
          )
          const dragged = dragRectangle(
            entry.item.id,
            origin,
            start,
            point,
            entry.element,
          )
          move(entry, collisionTarget(dragged, candidates, point), point)
        },
        onFinish: finish,
      })
      watch(entry)
      pointer.start()
    },
    startKeyboard(entry, event) {
      if (
        source ||
        event.defaultPrevented ||
        isCompositionKey(event) ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        event.repeat ||
        (!isPickupKey(event.key) &&
          (entry.spaceOnly || event.key !== 'Enter')) ||
        !validate(entry.item.id)
      )
        return
      event.preventDefault()
      event.stopImmediatePropagation()
      source = entry
      const doc = entry.element.ownerDocument
      const controller = new AbortController()
      keyboard = controller
      const settings = { capture: true, signal: controller.signal }
      const handleKey = (key: KeyboardEvent) => {
        if (isCompositionKey(key) || !current) return
        if (
          key.key === 'Escape' ||
          isPickupKey(key.key) ||
          (!entry.spaceOnly && (key.key === 'Enter' || key.key === 'Tab'))
        ) {
          key.preventDefault()
          key.stopImmediatePropagation()
          if (!key.repeat) finish(key.key === 'Escape')
          return
        }
        const direction = dragArrowDirection(key.key)
        if (!direction) return
        key.preventDefault()
        key.stopImmediatePropagation()
        try {
          const destination = keyboardDestination(
            internal,
            entry,
            current.target?.id,
            direction,
            untrack(() => options.navigate),
          )
          if (destination) {
            const target = targets.get(destination.id)
            move(entry, target, destination.point ?? current.point!)
          }
        } catch (error) {
          try {
            cancel()
          } finally {
            throw error
          }
        }
      }
      doc.addEventListener('keydown', handleKey, settings)
      doc.addEventListener(
        'visibilitychange',
        () => {
          if (doc.hidden) cancel()
        },
        settings,
      )
      doc.defaultView?.addEventListener('blur', cancel, {
        signal: controller.signal,
      })
      preventDragSelection(doc, controller.signal)
      watch(entry)
      entry.element.scrollIntoView?.({
        block: 'nearest',
        inline: 'nearest',
        behavior: 'instant',
      })
      const rect = entry.element.getBoundingClientRect()
      begin(
        entry,
        'keyboard',
        elementCenter(entry.element) ?? { x: rect.left, y: rect.top },
      )
    },
  }
  setDragDropInternal(scope, internal)
  createEffect(
    () => ({
      disabled: !!options.disabled,
      revision: options.revision,
      autoScroll: options.autoScroll ?? 'both',
    }),
    (next, previous) => {
      disabled = next.disabled
      if (
        disabled ||
        (previous &&
          (next.revision !== previous.revision ||
            next.autoScroll !== previous.autoScroll))
      )
        cancel()
    },
  )
  onSettled(() => {
    if (alive) setReady(true)
  })
  onCleanup(() => {
    alive = false
    try {
      cancel()
    } finally {
      listeners.clear()
      sources.clear()
      targets.clear()
    }
  })
  return scope
}
