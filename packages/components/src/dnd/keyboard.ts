import { untrack } from 'solid-js'
import { elementCenter, nearestSpatialItem } from '../createSpatialFocus'
import type { DragDropInternal, SourceRegistration } from './internal'
import type { DragDropId, DragDropItem } from './types'

export type DragDirection = 'up' | 'down' | 'left' | 'right'
export type DragNavigation<D> = {
  readonly source: DragDropItem<D>
  readonly target: DragDropItem<D> | null
  readonly direction: DragDirection
  readonly targets: ReadonlyArray<DragDropItem<D>>
}
export type DragKeyboardOptions<D> = {
  /** Return a registered target, or null to stay in place. */
  navigate?: (request: DragNavigation<D>) => DragDropId | null
}

export function isPickupKey(key: string) {
  return key === ' ' || key === 'Space' || key === 'Spacebar'
}

export function dragArrowDirection(key: string): DragDirection | undefined {
  switch (key) {
    case 'ArrowUp':
      return 'up'
    case 'ArrowDown':
      return 'down'
    case 'ArrowLeft':
      return 'left'
    case 'ArrowRight':
      return 'right'
    default:
      return undefined
  }
}

export function keyboardDestination<D>(
  internal: DragDropInternal<D>,
  source: SourceRegistration<D>,
  targetId: DragDropId | undefined,
  direction: DragDirection,
  navigate: DragKeyboardOptions<D>['navigate'],
) {
  const target =
    targetId === undefined ? undefined : internal.targets.get(targetId)
  const eligible = [...internal.targets.values()].filter(
    (entry) =>
      entry !== target && internal.validate(source.item.id, entry.item.id),
  )
  const origin = elementCenter(target?.element ?? source.element)
  const destination = navigate
    ? untrack(() =>
        navigate({
          source: source.item,
          target: target?.item ?? null,
          direction,
          targets: eligible.map((entry) => entry.item),
        }),
      )
    : origin
      ? (nearestSpatialItem(origin, direction, eligible, (entry) =>
          elementCenter(entry.element),
        )?.item.id ?? null)
      : null
  if (destination === null || !internal.validate(source.item.id, destination))
    return undefined
  const node = internal.targets.get(destination)?.element
  if (!node) return undefined
  node.scrollIntoView?.({
    block: 'nearest',
    inline: 'nearest',
    behavior: 'instant',
  })
  return { id: destination, point: elementCenter(node) }
}
