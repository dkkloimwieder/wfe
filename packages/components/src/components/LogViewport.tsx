import {
  createEffect,
  createMemo,
  createSignal,
  onCleanup,
  Show,
} from 'solid-js'
import type { JSX } from '@solidjs/web'
import { createTableVirtualizer } from '../virtual/createVirtualizer'
import { VirtualRows } from '../virtual/VirtualRows'
import { styledClasses, type ClassValue } from '../internal/classes'
import { warnMixedControlProps } from '../internal/controlDiagnostics'
import { Button } from './NativeFields'

type EntryKey = string | number

export type LogViewportProps<Entry> = {
  entries: readonly Entry[]
  getKey: (entry: Entry) => EntryKey
  children: (entry: Entry) => JSX.Element
  estimateSize: number | ((entry: Entry, index: number) => number)
  follow?: boolean
  defaultFollow?: boolean
  onFollowChange?: (follow: boolean) => boolean | void
  onReachStart?: () => void
  announce?: boolean
  jumpLabel?: string
  jumpCountLabel?: (count: number) => string
  label?: string
  'aria-labelledby'?: string
  'aria-describedby'?: string
  disabled?: boolean
  readonly?: boolean
  invalid?: boolean
  class?: ClassValue
  /** Styles the scrollable element. */
  style?: JSX.CSSProperties
}

const edgeTolerance = 1

/** A measured scroll viewport for entries that arrive at the end. */
export function LogViewport<Entry>(props: LogViewportProps<Entry>) {
  warnMixedControlProps('LogViewport', props, ['follow', 'defaultFollow'])
  const [localFollow, setLocalFollow] = createSignal(
    () => props.defaultFollow ?? true,
  )
  const following = () => props.follow ?? localFollow()
  const locked = () => props.disabled || props.readonly
  const canRequest = () =>
    !locked() &&
    (props.follow === undefined || props.onFollowChange !== undefined)
  const [atEnd, setAtEnd] = createSignal(true)
  const keys = createMemo(() => {
    const getKey = props.getKey
    return props.entries.map((entry) => getKey(entry))
  })
  const unreadState = createMemo<{
    keys: ReturnType<typeof keys>
    count: number
  }>((previous) => {
    const next = keys()
    let count = previous?.count ?? 0
    if (following()) count = 0
    else if (previous && next !== previous.keys) {
      if (!next.length || !previous.keys.length) count = next.length
      else {
        const tail = previous.keys.at(-1)!
        const index = next.lastIndexOf(tail)
        if (index >= 0) count += next.length - index - 1
      }
    }
    return previous?.keys === next && previous.count === count
      ? previous
      : { keys: next, count }
  })
  const unread = createMemo(() => unreadState().count)
  const jumpVisible = createMemo(() => {
    const count = unread()
    return !following() && (!atEnd() || count > 0)
  })
  type JumpState = 'hidden' | 'enabled' | 'disabled'
  const [jumpState, setJumpState] = createSignal<JumpState>('hidden')
  let viewport: HTMLDivElement | undefined
  let jumpButton: HTMLButtonElement | undefined
  let lastTop = 0
  let reachedStart = false
  let frame: number | undefined
  let historyFrame: number | undefined
  let disposed = false
  const virtual = createTableVirtualizer<EntryKey>({
    mode: 'measured',
    get keys() {
      return keys()
    },
    getScrollElement: () => viewport ?? null,
    useAnimationFrameWithResizeObserver: true,
    getInitialScrollOffset: () => 0,
    get estimateSize() {
      const estimate = props.estimateSize
      if (typeof estimate === 'number') {
        const size = Math.max(1, estimate)
        return () => size
      }
      const entries = props.entries
      return (_key: EntryKey, index: number) =>
        Math.max(1, estimate(entries[index]!, index))
    },
    initialRect: { width: 0, height: 320 },
  })

  function requestFollow(next: boolean) {
    if (!canRequest() || following() === next) return
    if (props.onFollowChange?.(next) !== false && props.follow === undefined)
      setLocalFollow(next)
  }

  function endReached(node: HTMLElement) {
    return (
      node.scrollHeight - node.clientHeight - node.scrollTop <= edgeTolerance
    )
  }

  function reachStart() {
    const view = viewport?.ownerDocument.defaultView
    if (reachedStart || historyFrame !== undefined || props.disabled || !view)
      return
    reachedStart = true
    // The browser can run microtasks between native scroll listeners. Wait
    // until the virtualizer has received the offset before changing its keys.
    historyFrame = view.requestAnimationFrame(() => {
      historyFrame = undefined
      if (!disposed && reachedStart && !props.disabled) props.onReachStart?.()
    })
  }

  function scroll() {
    if (!viewport) return
    const previous = lastTop
    const top = viewport.scrollTop
    const end = endReached(viewport)
    lastTop = top
    setAtEnd(end)
    if (!end && top < previous - edgeTolerance && following() && canRequest()) {
      requestFollow(false)
      // A controlled caller can keep the accepted following state.
      updateViewport()
    } else if (end && top > previous + edgeTolerance && !following()) {
      requestFollow(true)
    }
    if (top > edgeTolerance) reachedStart = false
    else if (previous > edgeTolerance) reachStart()
  }

  function updateViewport() {
    if (frame !== undefined || !viewport?.ownerDocument.defaultView) return
    frame = viewport.ownerDocument.defaultView.requestAnimationFrame(() => {
      frame = undefined
      if (!viewport) return
      if (following() && (!locked() || atEnd())) {
        viewport.scrollTop = viewport.scrollHeight
        lastTop = viewport.scrollTop
      }
      setAtEnd(endReached(viewport))
    })
  }

  createEffect(
    () => ({
      follow: following(),
      total: virtual.getTotalSize(),
      height: virtual.instance.scrollRect?.height,
    }),
    (next, previous) => {
      if (
        next.follow !== previous?.follow ||
        next.total !== previous.total ||
        next.height !== previous.height
      )
        updateViewport()
    },
  )

  createEffect(
    (): JumpState =>
      !jumpVisible() ? 'hidden' : props.disabled ? 'disabled' : 'enabled',
    (state) => {
      // Move focus before the button spread applies its hidden and disabled state.
      if (state !== 'enabled' && jumpButton?.matches(':focus'))
        viewport?.focus({ preventScroll: true })
      setJumpState(state)
    },
  )

  onCleanup(() => {
    disposed = true
    const view = viewport?.ownerDocument.defaultView
    if (frame !== undefined) view?.cancelAnimationFrame(frame)
    if (historyFrame !== undefined) view?.cancelAnimationFrame(historyFrame)
  })

  function keydown(event: KeyboardEvent & { currentTarget: HTMLElement }) {
    if (
      event.target !== event.currentTarget ||
      event.defaultPrevented ||
      event.isComposing ||
      event.ctrlKey ||
      event.altKey ||
      event.metaKey
    )
      return
    if (!viewport || props.disabled) return
    if (event.key === 'Home') {
      if (viewport.scrollTop <= edgeTolerance) reachStart()
      else viewport.scrollTop = 0
    } else if (event.key === 'End') {
      if (following()) updateViewport()
      else requestFollow(true)
    } else if (event.key === 'PageUp' || event.key === 'PageDown') {
      viewport.scrollTop +=
        event.key === 'PageUp' ? -viewport.clientHeight : viewport.clientHeight
    } else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      const size =
        typeof props.estimateSize === 'number' ? props.estimateSize : 24
      viewport.scrollTop += event.key === 'ArrowUp' ? -size : size
    } else return
    event.preventDefault()
  }

  function Row(row: { entryKey: EntryKey }) {
    let node: HTMLDivElement | undefined
    const entry = createMemo(
      () => {
        const index = virtual.getItem(row.entryKey)?.index
        const entries = props.entries
        if (index === undefined || index >= entries.length) return undefined
        const value = entries[index]!
        return props.getKey(value) === row.entryKey ? { value } : undefined
      },
      {
        equals: (old, next) =>
          old === next || Boolean(old && next && old.value === next.value),
      },
    )
    virtual.observeRow(() => node, row.entryKey)
    return (
      <div
        class="ui-log-viewport-row"
        data-slot="log-viewport-row"
        data-ui-text="value"
        ref={(element) => {
          node = element
        }}
      >
        <Show when={entry()} keyed>
          {(current) => <>{props.children(current.value)}</>}
        </Show>
      </div>
    )
  }

  const jumpText = () => {
    const label = props.jumpLabel ?? 'Jump to latest'
    const count = jumpVisible() ? unread() : 0
    return count > 0
      ? (props.jumpCountLabel?.(count) ?? `${label} (${count})`)
      : label
  }

  return (
    <div
      class={styledClasses('ui-field ui-log-viewport-root', props.class)}
      data-ui=""
      data-slot="log-viewport-root"
    >
      <div
        class="ui-log-viewport"
        data-slot="log-viewport"
        data-invalid={props.invalid ? '' : undefined}
        role={props.announce ? 'log' : 'region'}
        aria-live={props.announce ? 'polite' : 'off'}
        aria-label={
          props['aria-labelledby'] ? undefined : (props.label ?? 'Entries')
        }
        aria-labelledby={props['aria-labelledby']}
        aria-describedby={props['aria-describedby']}
        tabindex={props.disabled ? -1 : 0}
        style={props.style}
        ref={(element) => {
          viewport = element
        }}
        onScroll={scroll}
        onKeyDown={keydown}
      >
        <VirtualRows
          window={virtual}
          layout="block"
          renderRow={(entryKey) => <Row entryKey={entryKey} />}
        />
      </div>
      <div class="ui-form-actions">
        <Button
          type="button"
          variant="outline"
          data-slot="log-viewport-jump"
          disabled={jumpState() !== 'enabled'}
          aria-hidden={jumpState() === 'hidden' ? 'true' : undefined}
          aria-disabled={!canRequest() ? 'true' : undefined}
          ref={(node) => {
            jumpButton = node
          }}
          onClick={() => requestFollow(true)}
        >
          {jumpText()}
        </Button>
      </div>
    </div>
  )
}
