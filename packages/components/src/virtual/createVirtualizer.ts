import {
  createEffect,
  createMemo,
  createSignal,
  getOwner,
  onSettled,
  untrack,
} from 'solid-js'
import {
  Virtualizer,
  elementScroll,
  observeElementOffset,
  observeElementRect,
} from '../vendor/virtual-core/index'
import type { VirtualWindow } from './virtualWindow'
import type { VirtualItem } from '../vendor/virtual-core/index'

// Keep the engine's border-box contract without a synchronous mount-time read.
const observeViewportRect: typeof observeElementRect = (instance, changed) => {
  const element = instance.scrollElement
  const view = instance.targetWindow
  if (!element || !view) return
  if (!view.ResizeObserver) return observeElementRect(instance, changed)
  let frame = 0
  const observer = new view.ResizeObserver((entries) => {
    const entry = entries[0]
    if (!entry) return
    const box = entry.borderBoxSize?.[0]
    const node = element as unknown as HTMLElement
    const rect = {
      width: Math.round(box ? box.inlineSize : node.offsetWidth),
      height: Math.round(box ? box.blockSize : node.offsetHeight),
    }
    if (instance.options.useAnimationFrameWithResizeObserver) {
      view.cancelAnimationFrame(frame)
      frame = view.requestAnimationFrame(() => changed(rect))
    } else changed(rect)
  })
  observer.observe(element, { box: 'border-box' })
  return () => {
    observer.disconnect()
    view.cancelAnimationFrame(frame)
  }
}

type CommonOptions = {
  getScrollElement: () => HTMLElement | null
  /** Known native offset of a fresh viewport before insertion; omit for reuse. */
  getInitialScrollOffset?: (element: HTMLElement) => number | undefined
  overscan?: number
  scrollMargin?: number
  scrollPaddingEnd?: number
  initialRect?: { width: number; height: number }
  observeElements?: () => ReadonlyArray<Element>
  /** Defer resize updates when the virtual rows can resize the viewport. */
  useAnimationFrameWithResizeObserver?: boolean
}

export type TableVirtualizerOptions<Key extends string | number> =
  CommonOptions &
    (
      | {
          mode: 'measured'
          readonly keys: ReadonlyArray<Key>
          estimateSize: (key: Key, index: number) => number
          measurementVersion?: unknown
          /** Keep the first visible key anchored at offset zero. Defaults to true. */
          anchorAtStart?: boolean
        }
      | {
          mode: 'fixed'
          readonly count: number
          rowHeight: number
          getItemKey: (index: number) => Key
          getIndexForKey?: (key: Key) => number | undefined
        }
    )

/** One Solid binding to the vendored engine. Data stays with the caller. */
export function createTableVirtualizer<Key extends string | number>(
  options: TableVirtualizerOptions<Key>,
) {
  if (!getOwner())
    throw new Error('Create the virtualizer inside a Solid owner')
  let mounted = false
  let disposed = false
  let cleanupQueued = false
  let firstScrollWrite = true
  let applyingConfiguration = false
  let pendingAnchor:
    | {
        key: Key
        within: number
        offset: number
        domOffset: number
        /** The last restored offset and the number of restores so far. */
        restored?: { offset: number; count: number }
      }
    | undefined
  // Engine notifications report changes outside the reactive graph, such as
  // scrolling or measurements. Configuration already invalidates the window.
  const [viewportRevision, setViewportRevision] = createSignal(0, {
    ownedWrite: true,
  })
  const viewportChanged = () => {
    if (!applyingConfiguration && !disposed)
      setViewportRevision((revision) => revision + 1)
  }
  const count = createMemo(() =>
    options.mode === 'fixed' ? options.count : options.keys.length,
  )
  const keys = createMemo(() =>
    options.mode === 'measured' ? options.keys : undefined,
  )
  const [layoutRevision, setLayoutRevision] = createSignal(0, {
    ownedWrite: true,
  })
  const configuration = createMemo(() => {
    layoutRevision()
    const sequence = keys()
    const fixedSize = options.mode === 'fixed' ? options.rowHeight : undefined
    const estimateSize =
      options.mode === 'measured' ? options.estimateSize : undefined
    return {
      keys: sequence,
      version:
        options.mode === 'measured' ? options.measurementVersion : undefined,
      count: count(),
      getItemKey:
        options.mode === 'fixed'
          ? options.getItemKey
          : (index: number) => sequence![index]!,
      estimateSize: (index: number) =>
        fixedSize ?? estimateSize!(sequence![index]!, index),
      fixedItemSize: fixedSize,
      getScrollElement: options.getScrollElement,
      overscan: options.overscan ?? 5,
      scrollMargin: options.scrollMargin ?? 0,
      scrollPaddingStart: options.scrollMargin ?? 0,
      scrollPaddingEnd: options.scrollPaddingEnd ?? 0,
      initialRect: options.initialRect,
      useAnimationFrameWithResizeObserver:
        options.useAnimationFrameWithResizeObserver ?? false,
      observeElementRect: observeViewportRect,
      observeElementOffset,
      scrollToFn: ((offset, settings, current) => {
        const first = firstScrollWrite
        firstScrollWrite = false
        if (first && current.scrollElement && settings.behavior === undefined) {
          const initial = options.getInitialScrollOffset?.(
            current.scrollElement,
          )
          // Only the viewport owner can know this without forcing layout.
          if (
            initial !== undefined &&
            offset + (settings.adjustments ?? 0) === initial
          )
            return
        }
        // Detect independent movement before an engine write can overwrite
        // its evidence and make a stale anchor appear current again.
        if (
          pendingAnchor &&
          current.scrollElement &&
          Math.abs(current.scrollElement.scrollTop - pendingAnchor.domOffset) >=
            1.5
        )
          cancelAnchor()
        elementScroll(offset, settings, current)
        // Engine reconciliation may adjust the physical offset while a layout
        // anchor is pending. Only independent viewport movement invalidates it.
        if (pendingAnchor && current.scrollElement)
          pendingAnchor.domOffset = current.scrollElement.scrollTop
      }) satisfies typeof elementScroll<HTMLElement>,
      onChange: viewportChanged,
    }
  })
  let previous = untrack(configuration)
  const instance = new Virtualizer<HTMLElement, HTMLElement>(previous)
  // Keep the first unobscured row in place when a measured row above it
  // changes height. Include sticky sections and ignore prior scroll direction.
  instance.shouldAdjustScrollPositionOnItemSizeChange = (
    item,
    _delta,
    current,
  ) =>
    item.end <=
    (current.scrollOffset ?? 0) +
      current.scrollAdjustments +
      current.options.scrollMargin
  let anchorFrame: number | undefined
  function cancelAnchor() {
    if (anchorFrame !== undefined) cancelAnimationFrame(anchorFrame)
    anchorFrame = undefined
    pendingAnchor = undefined
  }
  function restoreAnchor() {
    anchorFrame = undefined
    const anchor = pendingAnchor
    pendingAnchor = undefined
    if (!anchor || disposed) return
    // Native scrolling can move the viewport after capture, even before its
    // scroll event reaches the engine. A queued layout repair must not undo it.
    if (
      instance.scrollElement &&
      Math.abs(instance.scrollElement.scrollTop - anchor.domOffset) >= 1.5
    )
      return
    const next = untrack(configuration)
    const index = next.keys?.indexOf(anchor.key) ?? -1
    if (index >= 0) {
      const offset = instance.getOffsetForIndex(index, 'start')?.[0]
      if (offset === undefined) return
      const target = Math.max(0, offset + anchor.within)
      const restored = anchor.restored
      // The browser can clamp a write while the content is still too short,
      // so the loop also stops only when the viewport reached the target.
      const reached =
        !instance.scrollElement ||
        Math.abs(instance.scrollElement.scrollTop - target) < 1
      if (restored && Math.abs(target - restored.offset) < 1 && reached) return
      instance.scrollToOffset(target)
      // Rows above the anchor can enter the window and measure only after
      // this write, while the engine still reads the old offset. Restore
      // again in the next frame until the anchor position is stable.
      const count = (restored?.count ?? 0) + 1
      if (count < 10) {
        pendingAnchor = {
          ...anchor,
          domOffset: instance.scrollElement?.scrollTop ?? target,
          restored: { offset: target, count },
        }
        anchorFrame = requestAnimationFrame(restoreAnchor)
      }
    } else {
      const maximum = Math.max(
        0,
        (instance.scrollElement?.scrollHeight ?? 0) -
          (instance.scrollRect?.height ?? 0),
      )
      instance.scrollToOffset(Math.min(anchor.offset, maximum))
    }
  }
  const configured = createMemo(() => {
    const next = configuration()
    if (next === previous) return undefined
    const nextKeys = next.keys
    const previousKeys = previous.keys
    const changed = nextKeys !== previousKeys
    const appended =
      nextKeys &&
      previousKeys &&
      nextKeys.length > previousKeys.length &&
      previousKeys.every((key, index) => key === nextKeys[index])
    const versionChanged = next.version !== previous.version
    let anchor: typeof pendingAnchor
    if (
      mounted &&
      !pendingAnchor &&
      ((changed && !appended) ||
        versionChanged ||
        next.scrollMargin !== previous.scrollMargin)
    ) {
      const offset = instance.scrollOffset ?? 0
      const domOffset = instance.scrollElement?.scrollTop ?? offset
      // A native scroll can move the viewport before the engine sees its
      // event. Only anchor when the offsets agree. Prepending history keeps
      // the first message in view, but sortable tables can stay at the top.
      if (
        (domOffset > 0 ||
          (options.mode === 'measured' && options.anchorAtStart !== false)) &&
        Math.abs(domOffset - offset) < 1.5
      ) {
        const visibleStart = offset + previous.scrollMargin
        const item = instance
          .getVirtualItems()
          .find((row) => row.end > visibleStart)
        if (item)
          anchor = {
            key: item.key as Key,
            within: visibleStart - item.start,
            offset,
            domOffset,
          }
      }
    }

    // Update the engine's geometry cache before any row reads the new inputs.
    applyingConfiguration = true
    try {
      instance.setOptions(next)
      if (versionChanged) instance.measure()
    } finally {
      applyingConfiguration = false
    }
    if (changed && !appended && nextKeys && instance.itemSizeCache.size) {
      const current = new Set(nextKeys)
      for (const key of instance.itemSizeCache.keys())
        if (!current.has(key as Key)) instance.itemSizeCache.delete(key)
    }
    previous = next
    return { anchor }
  })
  const emptyWindow: { items: Array<VirtualItem>; total: number } = {
    items: [],
    total: 0,
  }
  const window = createMemo(() => {
    configured()
    // Match the bounded first window on the server and client.
    if (!viewportRevision() && !options.initialRect) return emptyWindow
    return {
      items: instance.getVirtualItems(),
      total: instance.getTotalSize(),
    }
  })
  createEffect(configured, (current) => {
    if (!mounted || !current) return
    instance._willUpdate()
    if (current.anchor && !pendingAnchor) {
      pendingAnchor = {
        ...current.anchor,
        domOffset:
          instance.scrollElement?.scrollTop ?? current.anchor.domOffset,
      }
      // Restore after the spacer and any browser measurements settle.
      anchorFrame = requestAnimationFrame(restoreAnchor)
    }
  })
  onSettled(() => {
    if (disposed) return
    mounted = true
    const cleanup = instance._didMount()
    instance._willUpdate()
    viewportChanged()
    const elements = options.observeElements?.() ?? []
    const observer = elements.length
      ? new ResizeObserver(() => setLayoutRevision((value) => value + 1))
      : undefined
    for (const element of elements) observer!.observe(element)
    return () => {
      observer?.disconnect()
      disposed = true
      mounted = false
      cleanup()
      cancelAnchor()
      instance.elementsCache.clear()
      instance.itemSizeCache.clear()
    }
  })
  const items = createMemo(() => window().items)
  const visibleKeys = createMemo(() => items().map((item) => item.key as Key), {
    equals: (a, b) =>
      a.length === b.length && a.every((key, index) => key === b[index]),
  })
  const lookup = createMemo(
    () => new Map(items().map((item) => [item.key as Key, item])),
  )
  const measuredIndexes = createMemo(
    () => new Map(keys()?.map((key, index) => [key, index])),
  )
  function releaseElement() {
    if (cleanupQueued || disposed) return
    cleanupQueued = true
    queueMicrotask(() => {
      cleanupQueued = false
      if (!disposed) instance.measureElement(null)
    })
  }
  return {
    mode: options.mode,
    getEnd: () =>
      (items().at(-1)?.end ?? options.scrollMargin ?? 0) -
      (options.scrollMargin ?? 0),
    getKeys: visibleKeys,
    /** Viewport indexes before overscan adds extra rendered rows. */
    getVisibleRange: () => {
      if (!items().length || !instance.range) return undefined
      return { ...instance.range, count: instance.options.count }
    },
    getItems: items,
    getItem: (key: Key) => lookup().get(key),
    getTotalSize: () => window().total,
    getStart: () =>
      (items()[0]?.start ?? options.scrollMargin ?? 0) -
      (options.scrollMargin ?? 0),
    /** Call in the visible row owner. Set data-index before measuring. */
    observeRow: (element: () => HTMLElement | undefined, key: Key) => {
      createEffect(
        () =>
          options.mode === 'measured'
            ? measuredIndexes().get(key)
            : (options.getIndexForKey?.(key) ?? lookup().get(key)?.index),
        (index) => {
          const node = element()
          if (node && index !== undefined) {
            node.dataset.index = String(index)
            instance.measureElement(node)
          }
        },
      )
      onSettled(() => releaseElement)
    },
    scrollToKey: (key: Key) => {
      const index =
        options.mode === 'measured'
          ? (untrack(measuredIndexes).get(key) ?? -1)
          : (options.getIndexForKey?.(key) ?? lookup().get(key)?.index ?? -1)
      if (index >= 0) {
        cancelAnchor()
        instance.scrollToIndex(index, { align: 'auto' })
      }
      return index >= 0
    },
    scrollToIndex: (index: number) => {
      cancelAnchor()
      instance.scrollToIndex(index, { align: 'start' })
    },
    /** Exposed for geometry diagnostics, never used to store Table records. */
    instance,
  } satisfies VirtualWindow<Key> & {
    getVisibleRange: () =>
      { startIndex: number; endIndex: number; count: number } | undefined
    getItems: () => Array<VirtualItem>
    getItem: (key: Key) => VirtualItem | undefined
    observeRow: (element: () => HTMLElement | undefined, key: Key) => void
    scrollToKey: (key: Key) => boolean
    instance: Virtualizer<HTMLElement, HTMLElement>
  }
}
