import { renderDialogRoot } from './dialogRoot'
import { styledClasses } from '../internal/classes'
import {
  createEffect,
  createMemo,
  createRoot,
  createSignal,
  getOwner,
  omit,
  runWithOwner,
  Show,
} from 'solid-js'
import { createControllableSignal } from '@solid-primitives/controlled-signal'
import { useDialogContext } from '../internal/controls/dialog'
import { DragHandleButton } from '../internal/DragHandleButton'
import { Dialog, DialogContent } from './Dialog'
import type { DialogContentProps, DialogRootProps } from './Dialog'
import type { Component } from 'solid-js'
import type { ValidComponent } from '@solidjs/web'
import type { PolymorphicProps } from '../vendor/kobalte/core/src/polymorphic'

export type SheetRootProps = DialogRootProps
export type SheetSide = 'left' | 'right' | 'top' | 'bottom'
export type SheetContentProps<
  T extends ValidComponent | HTMLElement = HTMLElement,
> = DialogContentProps<T> & {
  side?: SheetSide
  /** Give a left or right sheet more room, up to the viewport width. */
  size?: 'default' | 'wide'
  /** Keep the final sheet child bounded so it can own scrolling. */
  scroll?: 'sheet' | 'body'
  /** Allow a drag toward the edge to request dismissal. */
  swipeToDismiss?: boolean
  /** Bottom sheet heights. Values up to 1 are viewport fractions. Larger values are pixels. */
  snapPoints?: readonly number[]
  /** The accepted point from snapPoints. */
  snap?: number
  /** The initial point in uncontrolled mode. The first point is the fallback. */
  defaultSnap?: number
  /** Request a point from snapPoints. Keep snap unchanged to reject the request. */
  onSnapChange?: (snap: number) => void
  /** Accessible name for the gesture button. */
  dragHandleLabel?: string
}

function sheetSnapPoints(points: readonly number[] | undefined) {
  return [
    ...new Set(points?.filter((point) => Number.isFinite(point) && point > 0)),
  ]
}

function resolveSheetSnapPoints(points: readonly number[], node: HTMLElement) {
  const viewport = node.ownerDocument.defaultView?.innerHeight ?? 0
  return points
    .map((value) => ({
      value,
      height: value <= 1 ? value * viewport : Math.min(value, viewport),
    }))
    .sort((left, right) => left.height - right.height)
}

export function SheetContent<T extends ValidComponent = 'div'>(
  props: PolymorphicProps<T, SheetContentProps<T>>,
) {
  const rest = omit(
    props,
    'side',
    'size',
    'scroll',
    'swipeToDismiss',
    'snapPoints',
    'snap',
    'defaultSnap',
    'onSnapChange',
    'dragHandleLabel',
  ) as typeof props
  const dialog = useDialogContext()
  const side = () => props.side ?? 'right'
  const points = createMemo(() =>
    sheetSnapPoints(side() === 'bottom' ? props.snapPoints : undefined),
  )
  const [requestedSnap, setSnap] = createControllableSignal<number>({
    value: () => props.snap,
    defaultValue: () => props.defaultSnap,
    onChange: (value) => props.onSnapChange?.(value),
  })
  const snap = () => {
    const value = requestedSnap()
    return value !== undefined && points().includes(value) ? value : points()[0]
  }
  const changeSnap = (value: number) => {
    if (value !== snap()) setSnap(value)
  }
  const swipe = () => props.swipeToDismiss === true
  const enabled = createMemo(() => swipe() || points().length > 1)
  const resolvePoints = (node: HTMLElement) =>
    resolveSheetSnapPoints(points(), node)

  function moveSnap(button: HTMLElement, step: number, cycle = false) {
    const sizes = resolvePoints(button)
    if (sizes.length < 2) {
      if (cycle && swipe()) dialog.close()
      return
    }
    const index = sizes.findIndex((point) => point.value === snap())
    const next = sizes[cycle ? (index + step) % sizes.length : index + step]
    if (next) changeSnap(next.value)
  }

  const [dragging, setDragging] = createSignal(false, { ownedWrite: true })
  const owner = getOwner()
  // Keep keyboard actions and snap styles available while the pointer code loads.
  createEffect(enabled, (active) => {
    if (!active) return
    let current = true
    let disposeGesture: (() => void) | undefined
    void import('../internal/sheetGesture').then(
      ({ createSheetGesture }) => {
        if (!current) return
        disposeGesture = runWithOwner(owner, () =>
          createRoot((dispose) => {
            createSheetGesture({
              node: () =>
                enabled() && dialog.isOpen() ? dialog.contentRef() : undefined,
              side,
              swipe,
              resolvePoints,
              snap,
              changeSnap,
              close: dialog.close,
              setDragging,
            })
            return dispose
          }),
        )
      },
      () => {
        // A failed download leaves the keyboard and button actions available.
      },
    )
    return () => {
      current = false
      disposeGesture?.()
    }
  })
  const style = () => {
    const value = snap()
    if (value === undefined) return props.style
    const height = value <= 1 ? `${value * 100}dvh` : `${value}px`
    return typeof props.style === 'string'
      ? `${props.style};--_ui-sheet-snap-size:${height}`
      : { ...props.style, '--_ui-sheet-snap-size': height }
  }
  const Primitive = DialogContent as Component<typeof props>
  return (
    <Primitive
      {...rest}
      class={styledClasses('ui-sheet', props.class)}
      data-side={side()}
      data-size={props.size === 'wide' ? 'wide' : undefined}
      data-sheet-scroll={props.scroll}
      data-sheet-gesture={enabled() ? '' : undefined}
      data-sheet-snap={snap()}
      style={style()}
    >
      <Show when={enabled()}>
        <div class="ui-sheet-handle">
          <DragHandleButton
            data-slot="sheet-handle"
            label={
              props.dragHandleLabel ??
              (points().length > 1 ? 'Resize sheet' : 'Dismiss sheet')
            }
            orientation={
              side() === 'top' || side() === 'bottom'
                ? 'horizontal'
                : 'vertical'
            }
            dragging={dragging()}
            onClick={(event) => moveSnap(event.currentTarget, 1, true)}
            onKeyDown={(event) => {
              if (points().length < 2) return
              if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return
              event.preventDefault()
              moveSnap(event.currentTarget, event.key === 'ArrowUp' ? 1 : -1)
            }}
          />
        </div>
      </Show>
      {props.children}
    </Primitive>
  )
}
export function SheetRoot(props: SheetRootProps) {
  return renderDialogRoot(props, 'sheet')
}

export const Sheet = /* @__PURE__ */ Object.assign(SheetRoot, {
  // Refresh proxies hide function keys. Copy named parts without enumerating them.
  Portal: Dialog.Portal,
  Trigger: Dialog.Trigger,
  CloseButton: Dialog.CloseButton,
  Overlay: Dialog.Overlay,
  Title: Dialog.Title,
  Description: Dialog.Description,
  Root: SheetRoot,
  Content: SheetContent,
})
