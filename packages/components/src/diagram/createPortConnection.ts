import { dragActivationDistance } from '../dnd/internal'
import {
  createEffect,
  createMemo,
  createSignal,
  createUniqueId,
} from 'solid-js'
import type { Accessor } from 'solid-js'
import { createDragDrop } from '../dnd/createDragDrop'
import {
  createDraggable,
  createDroppableRegistration,
} from '../dnd/registrations'
import type { DragDropScope } from '../dnd'
import { nearestSpatialItem, spatialDirection } from '../createSpatialFocus'
import { isCompositionKey } from '../internal/textComposition'
import type { DiagramConnection, DiagramPortEndpoint } from './types'
import type { Port, Point } from './routing'

export type DiagramConnectionPort = DiagramPortEndpoint &
  Port & {
    direction: 'input' | 'output'
    label: string
  }

export interface PortConnectionOptions {
  ports: readonly DiagramConnectionPort[]
  disabled?: boolean
  revision?: unknown
  toGraphPoint(point: Point): Point
  canConnect?: (connection: DiagramConnection) => boolean
  onConnect(connection: DiagramConnection): void
  onStart?: () => void
  containsPoint?: (point: Point) => boolean
  reveal?: (port: DiagramConnectionPort) => void
}

export interface PortConnectionPreview {
  source: DiagramConnectionPort
  target: DiagramConnectionPort | undefined
  point: Point
}

export interface PortConnection {
  scope: DragDropScope<string>
  preview: Accessor<PortConnectionPreview | null>
  keyboardActive(): boolean
  cancel(): void
  onKeyDown(event: KeyboardEvent, nodeId?: string): boolean
  register(port: Accessor<DiagramConnectionPort | undefined>): {
    ref(this: void, element: HTMLElement | undefined): void
    role(): 'source' | 'target' | 'available' | undefined
  }
}

function portKey(port: DiagramPortEndpoint) {
  return JSON.stringify([port.node, port.port])
}

function request(
  source: DiagramConnectionPort,
  target: DiagramConnectionPort,
): DiagramConnection {
  return {
    source: { node: source.node, port: source.port },
    target: { node: target.node, port: target.port },
  }
}

/** Pointer and keyboard wire previews with one application-owned validity rule. */
export function createPortConnection(
  options: PortConnectionOptions,
): PortConnection {
  const [keyboard, setKeyboard] = createSignal<{
    source: string
    target?: string
  } | null>(null, { ownedWrite: true })
  const find = (key: string) =>
    options.ports.find((port) => portKey(port) === key)
  function allowed(
    source: DiagramConnectionPort,
    target: DiagramConnectionPort,
  ) {
    return (
      !options.disabled &&
      source.direction === 'output' &&
      target.direction === 'input' &&
      (options.canConnect?.(request(source, target)) ?? true)
    )
  }
  const scope = createDragDrop<string>({
    autoScroll: false,
    get disabled() {
      return options.disabled
    },
    get revision() {
      return options.revision
    },
    onStart() {
      setKeyboard(null)
      options.onStart?.()
    },
    onDrop(operation) {
      const source = find(operation.source.data)
      const target = find(operation.target.data)
      if (
        source &&
        target &&
        allowed(source, target) &&
        (operation.input !== 'pointer' ||
          (operation.point &&
            (options.containsPoint?.(operation.point) ?? true)))
      )
        options.onConnect(request(source, target))
    },
  })
  createEffect(
    () => [options.disabled, options.revision],
    () => {
      setKeyboard(null)
    },
    { defer: true },
  )
  const preview = createMemo<PortConnectionPreview | null>(() => {
    if (options.disabled) return null
    const draft = keyboard()
    const operation = scope.operation()
    const key = draft?.source ?? operation?.source.data
    const source = key && find(key)
    if (!source) return null
    const targetKey = draft ? draft.target : operation?.target?.data
    const candidate = targetKey && find(targetKey)
    const target =
      candidate && allowed(source, candidate) ? candidate : undefined
    const point =
      target ??
      (operation?.point && options.toGraphPoint(operation.point)) ??
      source
    return { source, target, point }
  })
  function cancel() {
    setKeyboard(null)
    scope.cancel()
  }
  function onKeyDown(event: KeyboardEvent, nodeId?: string) {
    if (
      event.defaultPrevented ||
      isCompositionKey(event) ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      options.disabled
    )
      return false
    const draft = keyboard()
    if (event.key === 'Escape' && (draft || scope.operation())) {
      event.preventDefault()
      cancel()
      const source = draft && find(draft.source)
      if (source) options.reveal?.(source)
      return true
    }
    if (event.key.toLowerCase() === 'c' && nodeId && !scope.operation()) {
      const outputs = options.ports.filter(
        (port) => port.node === nodeId && port.direction === 'output',
      )
      if (!outputs.length) return false
      event.preventDefault()
      if (event.repeat) return true
      const index = outputs.findIndex((port) => portKey(port) === draft?.source)
      const source = outputs[(index + 1) % outputs.length]!
      setKeyboard({ source: portKey(source) })
      options.onStart?.()
      return true
    }
    if (!draft) return false
    if (event.key === 'Tab') {
      cancel()
      return false
    }
    const source = find(draft.source)
    if (!source) {
      cancel()
      return false
    }
    const direction = spatialDirection(event)
    if (direction) {
      event.preventDefault()
      const current = preview()?.target
      const target = nearestSpatialItem(
        current ?? source,
        direction,
        options.ports.filter(
          (port) => port !== current && allowed(source, port),
        ),
        (port) => port,
      )
      if (target) {
        setKeyboard({ source: draft.source, target: portKey(target) })
        options.reveal?.(target)
      }
      return true
    }
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      const target = preview()?.target
      if (target && allowed(source, target)) {
        setKeyboard(null)
        options.reveal?.(source)
        scope.requestDrop(draft.source, portKey(target))
      }
      return true
    }
    return false
  }
  return {
    scope,
    preview,
    keyboardActive: () => !!keyboard(),
    cancel,
    onKeyDown,
    register(port) {
      const inactiveKey = createUniqueId()
      const [element, setElement] = createSignal<HTMLElement>()
      const key = () => {
        const value = port()
        return value ? portKey(value) : inactiveKey
      }
      const source = createDraggable(scope, {
        get id() {
          return key()
        },
        get label() {
          return port()?.label ?? ''
        },
        get data() {
          return key()
        },
        get disabled() {
          return options.disabled || port()?.direction !== 'output'
        },
        keyboard: false,
        activation: { distance: dragActivationDistance },
      })
      const target = createDroppableRegistration(
        scope,
        {
          get id() {
            return key()
          },
          get label() {
            return port()?.label ?? ''
          },
          get data() {
            return key()
          },
          get disabled() {
            return options.disabled || port()?.direction !== 'input'
          },
          accepts(item) {
            const from = find(item.data)
            const to = port()
            return !!from && !!to && allowed(from, to)
          },
        },
        'pointer',
      )
      createEffect(
        () => ({ direction: port()?.direction, element: element() }),
        ({ direction, element }) => {
          source.ref(direction === 'output' ? element : undefined)
          target.ref(direction === 'input' ? element : undefined)
        },
      )
      return {
        ref(node) {
          setElement(node)
        },
        role() {
          const value = port()
          const draft = preview()
          if (!value || !draft) return undefined
          const id = portKey(value)
          if (id === portKey(draft.source)) return 'source'
          if (draft.target && id === portKey(draft.target)) return 'target'
          return allowed(draft.source, value) ? 'available' : undefined
        },
      }
    },
  }
}
