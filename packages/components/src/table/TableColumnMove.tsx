import type { SortableScope, SortableMove } from '../sortable'
import { createScopedSortableItem } from '../sortable/internal'
import {
  columnMoveDistance,
  createColumnMovePointer,
  createColumnSorting,
  type ColumnSorting,
} from './columnMovePointer'
import { resolveTableMessages, type TableMessages } from './messages'
import {
  createEffect,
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

export function ColumnMoveControl(
  props: TableColumnMoveProps & { sorting?: ColumnSorting },
) {
  const messages = resolveTableMessages(() => props.messages)
  const helpId = createUniqueId()
  const menuId = createUniqueId()
  let handle!: HTMLButtonElement
  let menu!: HTMLDivElement
  let suppressClick = false
  const [announcement, announce] = createSignal('', { ownedWrite: true })
  const supplied = untrack(() => props.scope)
  const shared = untrack(() => props.sorting)
  const sorting =
    shared ??
    createColumnSorting({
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
  const startPointer = createColumnMovePointer(
    sorting,
    () =>
      !props.disabled &&
      props.ids.length >= 2 &&
      props.ids.includes(props.id) &&
      Boolean(header()),
    () => JSON.stringify([props.id, props.ids]),
    () => {
      suppressClick = true
    },
    () => finishMove(),
    () => ({
      id: props.id,
      header: header()!,
      headers,
      onStart() {
        startMove()
        props.onActivity?.('start', 0)
      },
      onPreview(destination) {
        announce(
          destination
            ? destinationMessage(destination)
            : 'No column destination.',
        )
        props.onActivity?.('move', 0)
      },
      onFinish(destination) {
        finishMove(destination)
        props.onActivity?.(destination ? 'end' : 'cancel', 0)
      },
    }),
  )
  createEffect(
    () => props.scope,
    (scope) => {
      if (scope !== supplied)
        throw new Error('Remount TableColumnMove to replace its sorting scope')
    },
  )
  if (supplied) registerSuppliedPointer(supplied)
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
  function registerSuppliedPointer(scope: SortableScope) {
    const item = createScopedSortableItem(scope, {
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
      activation: { distance: columnMoveDistance },
    })
    onSettled(() => {
      item.ref(header() ?? undefined)
      item.handleRef(handle)
    })
    {
      const unsubscribe = scope.dragDrop.subscribe((event) => {
        if (event.operation.source.data.id !== untrack(() => props.id)) return
        if (event.type === 'start') startMove()
        if (event.type === 'cancel') finishMove()
        if (event.type === 'drop') handle.focus({ preventScroll: true })
        untrack(() => props.onActivity)?.(
          event.type === 'drop'
            ? 'end'
            : event.type === 'over'
              ? 'move'
              : event.type,
          0,
        )
      })
      onCleanup(() => {
        try {
          if (
            scope.dragDrop.operation()?.source.data.id ===
            untrack(() => props.id)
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
        tone="neutral"
        type="button"
        class="column-move"
        data-ui-action="header"
        aria-label={messages.moveColumn(props.label)}
        aria-describedby={helpId}
        aria-controls={menuId}
        aria-expanded="false"
        disabled={props.disabled || props.ids.length < 2}
        ref={[
          (node) => {
            handle = node
          },
          nativeEvents<HTMLButtonElement>({
            pointerdown: (event) => {
              if (event.isPrimary && event.button === 0) suppressClick = false
              if (!supplied) startPointer(event)
            },
            click: (event) => {
              event.stopPropagation()
              if (props.disabled || (suppressClick && event.detail !== 0))
                return
              const box = handle.getBoundingClientRect()
              menu.style.left = `${Math.max(8, Math.min(box.left, window.innerWidth - 188))}px`
              menu.style.top = `${Math.max(8, Math.min(box.bottom + 4, window.innerHeight - 190))}px`
              menu.togglePopover()
              if (menu.matches(':popover-open'))
                menu
                  .querySelector<HTMLButtonElement>('button:not(:disabled)')
                  ?.focus()
            },
            keydown: (event) => {
              if (
                event.isComposing ||
                sorting.active() ||
                supplied?.dragDrop.operation() ||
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
              handle.setAttribute(
                'aria-expanded',
                String(event.newState === 'open'),
              )
            },
          }),
        ]}
      >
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
    </>
  )
}
