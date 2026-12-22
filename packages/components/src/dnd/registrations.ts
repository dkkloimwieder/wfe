import { createEffect, createMemo, createSignal, onCleanup } from 'solid-js'
import { getDragDropInternal } from './internal'
import type {
  CollisionPolicy,
  Registration,
  SourceRegistration,
} from './internal'
import type {
  DragDropScope,
  DraggableOptions,
  DroppableOptions,
  DraggableRegistration,
  DroppableRegistration,
} from './types'

export function createDraggable<D>(
  scope: DragDropScope<D>,
  options: DraggableOptions<D>,
): DraggableRegistration {
  return createDraggableRegistration(scope, options)
}

/** Apply internal pointer and keyboard policies without exposing engine types. */
export function createDraggableRegistration<D>(
  scope: DragDropScope<D>,
  options: DraggableOptions<D>,
  sensorOptions?: {
    allowPointer?: (event: PointerEvent) => boolean
    spaceOnly?: boolean
  },
): DraggableRegistration {
  const internal = getDragDropInternal(scope)
  const [element, setElement] = createSignal<HTMLElement | undefined>(
    undefined,
    {
      ownedWrite: true,
    },
  )
  const [handle, setHandle] = createSignal<HTMLElement | undefined>(undefined, {
    ownedWrite: true,
  })
  let alive = true
  let registration: SourceRegistration<D> | undefined
  let unbind: (() => void) | undefined

  function remove() {
    const previous = registration
    registration = undefined
    unbind?.()
    unbind = undefined
    if (!previous) return
    if (internal.sources.get(previous.item.id) === previous)
      internal.sources.delete(previous.item.id)
    internal.invalidate()
  }

  createEffect(
    () => ({
      ready: internal.ready(),
      element: element(),
      handle: handle() ?? element(),
      explicitHandle: !!handle(),
      id: options.id,
      label: options.label,
      data: options.data,
      disabled: !!options.disabled,
      keyboard: options.keyboard !== false,
      activation: options.activation && {
        distance: options.activation.distance,
        delay: options.activation.delay,
        tolerance: options.activation.tolerance,
      },
    }),
    (next) => {
      if (!alive || !internal.alive()) return
      if (
        registration &&
        (registration.item.id !== next.id ||
          registration.element !== next.element ||
          registration.handle !== next.handle ||
          registration.explicitHandle !== next.explicitHandle ||
          registration.keyboard !== next.keyboard ||
          JSON.stringify(registration.activation) !==
            JSON.stringify(next.activation))
      )
        remove()
      if (
        !next.ready ||
        !next.element?.isConnected ||
        !next.handle?.isConnected
      ) {
        remove()
        return
      }
      if (!registration) {
        if (internal.sources.has(next.id))
          throw new Error(`Duplicate draggable id: ${next.id}`)
        const source: SourceRegistration<D> = {
          item: { id: next.id, label: next.label, data: next.data },
          element: next.element,
          handle: next.handle,
          explicitHandle: next.explicitHandle,
          disabled: next.disabled,
          keyboard: next.keyboard,
          spaceOnly: sensorOptions?.spaceOnly,
          activation: next.activation,
        }
        registration = source
        internal.sources.set(next.id, source)
        const activator = source.handle
        const pointerdown = (event: PointerEvent) => {
          if (event.defaultPrevented || !event.isPrimary || event.button !== 0)
            return
          if (sensorOptions?.allowPointer) {
            if (!sensorOptions.allowPointer(event)) return
          } else if (
            !source.explicitHandle &&
            event.target instanceof Element
          ) {
            const control = event.target.closest(
              'button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), a[href], [contenteditable]:not([contenteditable="false"])',
            )
            if (control && control !== activator && activator.contains(control))
              return
          }
          internal.startPointer(source, event)
        }
        const keydown = (event: KeyboardEvent) => {
          if (event.target === activator && source.keyboard)
            internal.startKeyboard(source, event)
        }
        activator.addEventListener('pointerdown', pointerdown)
        activator.addEventListener('keydown', keydown)
        unbind = () => {
          activator.removeEventListener('pointerdown', pointerdown)
          activator.removeEventListener('keydown', keydown)
        }
      }
      registration.item = { id: next.id, label: next.label, data: next.data }
      registration.disabled = next.disabled
      internal.invalidate()
    },
  )
  onCleanup(() => {
    alive = false
    remove()
  })
  return {
    ref: (value) => {
      if (alive) setElement(value)
    },
    handleRef: (value) => {
      if (alive) setHandle(value)
    },
    dragging: () => {
      const operation = scope.operation()
      return !!registration && operation?.source.id === registration.item.id
    },
  }
}

export function createDroppable<D>(
  scope: DragDropScope<D>,
  options: DroppableOptions<D>,
): DroppableRegistration {
  return createDroppableRegistration(scope, options)
}

/** Internal composition seam; collision policies stay out of the public API. */
export function createDroppableRegistration<D>(
  scope: DragDropScope<D>,
  options: DroppableOptions<D>,
  collision: CollisionPolicy = 'default',
): DroppableRegistration {
  const internal = getDragDropInternal(scope)
  const activeSourceId = createMemo(() => scope.operation()?.source.id)
  const [element, setElement] = createSignal<HTMLElement | undefined>(
    undefined,
    {
      ownedWrite: true,
    },
  )
  let alive = true
  let registration: Registration<D> | undefined
  function remove() {
    const previous = registration
    registration = undefined
    if (!previous) return
    if (internal.targets.get(previous.item.id) === previous)
      internal.targets.delete(previous.item.id)
    internal.invalidate()
  }

  createEffect(
    () => {
      const id = activeSourceId()
      const active =
        id === undefined ? undefined : internal.sources.get(id)?.item
      return {
        ready: internal.ready(),
        element: element(),
        id: options.id,
        label: options.label,
        data: options.data,
        disabled: !!options.disabled,
        accepts: options.accepts,
        priority: options.priority,
        allowed: !active || (options.accepts?.(active) ?? true),
      }
    },
    (next) => {
      if (!alive || !internal.alive()) return
      if (
        registration &&
        (registration.item.id !== next.id ||
          registration.element !== next.element)
      )
        remove()
      if (!next.ready || !next.element?.isConnected) {
        remove()
        return
      }
      if (!registration) {
        if (internal.targets.has(next.id))
          throw new Error(`Duplicate droppable id: ${next.id}`)
        registration = {
          item: { id: next.id, label: next.label, data: next.data },
          element: next.element,
          disabled: next.disabled,
          collision,
        }
        internal.targets.set(next.id, registration)
      }
      registration.item = { id: next.id, label: next.label, data: next.data }
      registration.disabled = next.disabled
      registration.accepts = next.accepts
      registration.priority = next.priority
      internal.invalidate()
    },
  )
  onCleanup(() => {
    alive = false
    remove()
  })
  return {
    ref: (value) => {
      if (alive) setElement(value)
    },
    targeted: () => {
      const operation = scope.operation()
      return !!registration && operation?.target?.id === registration.item.id
    },
  }
}
