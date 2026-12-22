import { dragActivationDistance } from '../dnd/internal'
import { positionNativePopup } from '../internal/popupPlacement'
import type { SortableScope, SortableMove } from '../sortable'
import { getSortableInternal } from '../sortable/internal'
import { createSortable } from '../sortable/createSortable'
import {
  createSortableItem,
  createSortableTarget,
} from '../sortable/registrations'
import { resolveTableMessages, type TableMessages } from './messages'
import {
  createEffect,
  createMemo,
  createSignal,
  createUniqueId,
  onCleanup,
  onSettled,
  untrack,
} from 'solid-js'
import { Button } from '../components/NativeFields'
import { nativeEvents } from '../utils/nativeEvents'

export type ColumnDestination = { id: string; side: 'before' | 'after' }

/** Move IDs without dropping hidden columns or changing their relative order. */
export function moveColumn(
  order: ReadonlyArray<string>,
  id: string,
  destination: ColumnDestination,
) {
  if (
    id === destination.id ||
    !order.includes(id) ||
    !order.includes(destination.id)
  )
    return order
  const next = order.filter((key) => key !== id)
  const index = next.indexOf(destination.id)
  next.splice(index + Number(destination.side === 'after'), 0, id)
  return next.every((key, position) => key === order[position]) ? order : next
}

export function columnMoveDestination(
  ids: ReadonlyArray<string>,
  move: SortableMove,
): ColumnDestination | undefined {
  if (move.destination.beforeId !== null)
    return { id: String(move.destination.beforeId), side: 'before' }
  const last = ids.filter((id) => id !== move.itemId).at(-1)
  return last === undefined ? undefined : { id: last, side: 'after' }
}

type TableColumnMoveProps = {
  /** A table supplies one shared sorter. Standalone controls own a local scope. */
  scope?: SortableScope
  messages?: Partial<TableMessages>
  id: string
  disabled?: boolean
  label: string
  ids: ReadonlyArray<string>
  onMove: (destination: ColumnDestination) => void
  /** Legacy listener delta is zero: the shared engine owns transient listeners. */
  onActivity?: (
    event: 'start' | 'move' | 'end' | 'cancel',
    listeners: number,
  ) => void
}

export function TableColumnMove(props: TableColumnMoveProps) {
  return ColumnMoveControl(props)
}

export function ColumnMoveControl(props: TableColumnMoveProps) {
  const messages = resolveTableMessages(() => props.messages)
  const helpId = createUniqueId()
  const menuId = createUniqueId()
  const [mounted, setMounted] = createSignal(false, { ownedWrite: true })
  let handle!: HTMLButtonElement
  let menu!: HTMLDivElement
  const [open, setOpen] = createSignal(false)
  createEffect(open, (opened) =>
    opened ? positionNativePopup(handle, menu) : undefined,
  )
  let suppressClick = false
  const [announcement, announce] = createSignal('', { ownedWrite: true })
  const supplied = untrack(() => props.scope)
  const scope =
    supplied ??
    createSortable({
      autoScroll: 'horizontal',
      get containers() {
        return [{ id: 'columns', items: props.ids }]
      },
      orientation: 'horizontal',
      get disabled() {
        return props.disabled || props.ids.length < 2
      },
      onMove(move) {
        const destination = columnMoveDestination(props.ids, move)
        if (destination && move.itemId === props.id && !props.disabled)
          props.onMove(destination)
      },
    })
  const header = () => handle?.closest<HTMLElement>('[data-column-header]')
  createEffect(
    () => props.scope,
    (next) => {
      if (next !== supplied)
        throw new Error('Remount TableColumnMove to replace its sorting scope')
    },
  )
  const index = () => props.ids.indexOf(props.id)
  const first = () => index() <= 0
  const last = () => index() >= props.ids.length - 1
  const headers = () =>
    Array.from(
      header()?.parentElement?.querySelectorAll<HTMLElement>(
        '[data-column-header]',
      ) ?? [],
    )
  function destinationMessage(destination: ColumnDestination) {
    const label =
      headers()
        .find((node) => node.dataset.columnHeader === destination.id)
        ?.querySelector('.column-move')?.textContent ?? destination.id
    return `Move ${props.label} ${destination.side} ${label}.`
  }
  function startMove() {
    suppressClick = true
    menu.hidePopover()
    handle.focus({ preventScroll: true })
    announce(`Moving ${props.label}.`)
  }
  function finishMove(destination?: ColumnDestination) {
    if (handle.isConnected && !handle.disabled)
      handle.focus({ preventScroll: true })
    announce(
      destination
        ? destinationMessage(destination)
        : `Moving ${props.label} canceled.`,
    )
  }
  registerPointer(scope)
  let refreshTargets: (() => void) | undefined
  if (!supplied) {
    const targets = createMemo(() =>
      props.ids
        .filter((id) => id !== props.id)
        .map((id) => ({
          id,
          registration: createSortableTarget(scope, { id, label: id }),
        })),
    )
    function bindTargets(entries: ReturnType<typeof targets>) {
      const nodes = headers()
      for (const { id, registration } of entries)
        registration.ref(nodes.find((node) => node.dataset.columnHeader === id))
    }
    refreshTargets = () => bindTargets(untrack(targets))
    createEffect(
      () => ({ targets: targets(), mounted: mounted() }),
      ({ targets, mounted }) => {
        if (mounted) bindTargets(targets)
      },
    )
  }
  function registerPointer(scope: SortableScope) {
    const item = createSortableItem(scope, {
      get id() {
        return props.id
      },
      get label() {
        return props.label
      },
      get disabled() {
        return props.disabled || props.ids.length < 2 || !header()
      },
      keyboard: false,
      activation: { distance: dragActivationDistance },
    })
    onSettled(() => {
      item.ref(header() ?? undefined)
      item.handleRef(handle)
      setMounted(true)
    })
    {
      const unsubscribe = scope.dragDrop.subscribe((event) => {
        if (event.operation.source.data.id !== untrack(() => props.id)) return
        if (event.type === 'start') startMove()
        if (event.type === 'cancel') finishMove()
        if (
          event.type === 'over' &&
          !getSortableInternal(scope).resolve(event.operation)
        )
          announce('No column destination.')
        if (event.type === 'drop') {
          const move = getSortableInternal(scope).resolve(event.operation)
          const destination = move && columnMoveDestination(props.ids, move)
          finishMove(destination || undefined)
          props.onActivity?.(destination ? 'end' : 'cancel', 0)
        } else
          props.onActivity?.(event.type === 'over' ? 'move' : event.type, 0)
      })
      onCleanup(() => {
        try {
          if (
            untrack(
              () => scope.dragDrop.operation()?.source.data.id === props.id,
            )
          )
            scope.cancel()
        } finally {
          unsubscribe()
        }
      })
    }
    createEffect(
      () => ({
        id: props.id,
        ids: props.ids,
        operation: scope.dragDrop.operation(),
        preview: scope.preview(),
      }),
      (value) => {
        const source = header()
        if (!source || value.operation?.source.data.id !== value.id)
          return undefined
        source.dataset.columnMoving = 'true'
        const destination = value.preview
          ? columnMoveDestination(value.ids, value.preview)
          : undefined
        const target = value.operation.target?.data
        const markerId =
          target?.kind === 'item' ? String(target.id) : destination?.id
        const marker =
          destination &&
          headers().find((node) => node.dataset.columnHeader === markerId)
        if (marker && destination && markerId !== undefined) {
          const side =
            target?.kind === 'item'
              ? value.preview?.destination.beforeId === target.id
                ? 'before'
                : 'after'
              : destination.side
          marker.dataset.columnDrop = side
          announce(destinationMessage({ id: markerId, side }))
        }
        return () => {
          source.removeAttribute('data-column-moving')
          marker?.removeAttribute('data-column-drop')
        }
      },
    )
  }
  function keyboardMove(key: string) {
    if (props.disabled) return
    const position = index()
    if (position < 0) return
    const target =
      key === 'Home'
        ? 0
        : key === 'End'
          ? props.ids.length - 1
          : position + (key === 'ArrowLeft' ? -1 : 1)
    if (target < 0 || target >= props.ids.length || target === position) return
    menu.hidePopover()
    handle.focus({ preventScroll: true })
    const destination: ColumnDestination = {
      id: props.ids[target]!,
      side: target < position ? 'before' : 'after',
    }
    announce(destinationMessage(destination))
    props.onMove(destination)
  }
  return (
    <>
      <Button
        kind="embedded"
        tone="neutral"
        type="button"
        class="column-move"
        data-ui-action="header"
        aria-label={messages.moveColumn(props.label)}
        aria-describedby={helpId}
        aria-controls={menuId}
        aria-expanded={open() ? 'true' : 'false'}
        disabled={props.disabled || props.ids.length < 2}
        ref={[
          (node) => {
            handle = node
          },
          nativeEvents<HTMLButtonElement>({
            pointerdown: (event) => {
              if (event.isPrimary && event.button === 0) {
                suppressClick = false
                refreshTargets?.()
              }
            },
            click: (event) => {
              event.stopPropagation()
              if (props.disabled || (suppressClick && event.detail !== 0))
                return
              menu.togglePopover()
              if (menu.matches(':popover-open'))
                menu
                  .querySelector<HTMLButtonElement>('button:not(:disabled)')
                  ?.focus({ preventScroll: true })
            },
            keydown: (event) => {
              if (
                event.isComposing ||
                scope.dragDrop.operation() ||
                !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)
              )
                return
              event.preventDefault()
              event.stopPropagation()
              keyboardMove(event.key)
            },
          }),
        ]}
      >
        {props.label}
      </Button>
      <span id={helpId} class="sr-only">
        {messages.moveHelp}
      </span>
      <span class="sr-only" role="status" aria-atomic="true">
        {announcement()}
      </span>
      <div
        id={menuId}
        popover="auto"
        class="column-move-menu"
        role="group"
        aria-label={messages.moveColumn(props.label)}
        ref={[
          (node) => {
            menu = node
          },
          nativeEvents<HTMLDivElement>({
            beforetoggle: (event) => {
              setOpen(event.newState === 'open')
            },
          }),
        ]}
      >
        <div class="column-move-menu-body">
          <Button
            disabled={props.disabled || first()}
            ref={nativeEvents({ click: () => keyboardMove('Home') })}
          >
            {messages.moveFirst}
          </Button>
          <Button
            disabled={props.disabled || first()}
            ref={nativeEvents({ click: () => keyboardMove('ArrowLeft') })}
          >
            {messages.moveLeft}
          </Button>
          <Button
            disabled={props.disabled || last()}
            ref={nativeEvents({ click: () => keyboardMove('ArrowRight') })}
          >
            {messages.moveRight}
          </Button>
          <Button
            disabled={props.disabled || last()}
            ref={nativeEvents({ click: () => keyboardMove('End') })}
          >
            {messages.moveLast}
          </Button>
        </div>
      </div>
    </>
  )
}
