import type { DragDropId, DragDropItem, DragDropScope } from './types'
import type { DraggableOptions } from './types'

// The activation threshold shared by pointer handles that also support clicks.
export const dragActivationDistance = 5

export type CollisionPolicy = 'default' | 'pointer' | 'item' | 'container'

export interface Registration<D> {
  item: DragDropItem<D>
  element: HTMLElement
  disabled: boolean
  accepts?: (source: DragDropItem<D>) => boolean
  priority?: number
  collision?: CollisionPolicy
}

export interface SourceRegistration<D> extends Registration<D> {
  handle: HTMLElement
  explicitHandle: boolean
  keyboard: boolean
  spaceOnly?: boolean
  activation?: DraggableOptions<D>['activation']
}

export interface DragDropInternal<D> {
  sources: Map<DragDropId, SourceRegistration<D>>
  targets: Map<DragDropId, Registration<D>>
  alive(): boolean
  ready(): boolean
  validate(source: DragDropId, target?: DragDropId): boolean
  invalidate(): void
  startPointer(source: SourceRegistration<D>, event: PointerEvent): void
  startKeyboard(source: SourceRegistration<D>, event: KeyboardEvent): void
}
const internals = new WeakMap<object, unknown>()
export function setDragDropInternal<D>(
  scope: DragDropScope<D>,
  internal: DragDropInternal<D>,
) {
  internals.set(scope, internal)
}
export function getDragDropInternal<D>(
  scope: DragDropScope<D>,
): DragDropInternal<D> {
  const internal = internals.get(scope)
  if (!internal) throw new Error('Unknown drag-and-drop scope')
  return internal as DragDropInternal<D>
}
