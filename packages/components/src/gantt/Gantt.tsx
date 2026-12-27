import { useLocale } from '../internal/locale'
import { popupSpacing } from '../internal/popupPlacement'
import { useThemeDecoration } from '../internal/themePreset'
import {
  createEffect,
  createMemo,
  createProjection,
  createSignal,
  createUniqueId,
  untrack,
  For,
  onCleanup,
  onSettled,
  Show,
} from 'solid-js'
import type { Accessor } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { Button, IconButton } from '../components/NativeFields'
import { Icon } from '../components/Icon'
import { HoverPreview, type PreviewGroup } from '../components/HoverCard'
import { Tooltip } from '../components/Tooltip'
import { GanttBarTrigger } from './GanttBarTrigger'
import { iconLock, iconZoomIn, iconZoomOut } from '../icons'
import { DragDropFeedback } from '../dnd/DragDropFeedback'
import { ganttTimeScale } from './timeScale'
import { createGanttInteraction } from './interaction'
import { spanEditStep } from '../createSpanEdit'
import { DisclosureIndicator } from '../components/DisclosureIndicator'
import { styledClasses, type ClassValue } from '../internal/classes'
import { createTableVirtualizer } from '../virtual/createVirtualizer'
import { VirtualRows } from '../virtual/VirtualRows'
import {
  createGanttIntervalIndexer,
  createGanttDependencyIndex,
  flattenGanttRows,
  ganttIntervalGeometry,
  ganttCardScale,
  ganttDateToX,
  ganttTimeTicks,
  visibleTimeTicks,
  ganttDependencyPath,
  packGanttIntervals,
} from './geometry'
import type {
  GanttRow,
  GanttInterval,
  GanttDependency,
  GanttRange,
  GanttChange,
} from './types'

export interface GanttProps {
  rows: readonly GanttRow[]
  intervals: readonly GanttInterval[]
  dependencies?: readonly GanttDependency[]
  highlightedDependencyIds?: ReadonlySet<string>
  highlightedIntervalIds?: ReadonlySet<string>
  /** Intervals omitted from the timed axis. */
  hiddenPeriods?: readonly GanttRange[]
  range: GanttRange
  expandedIds?: readonly string[]
  onExpandedChange?: (ids: string[]) => void
  selectedIds?: readonly string[]
  onSelectionChange?: (ids: string[]) => void
  onActivate?: (interval: GanttInterval) => void
  onChange?: (change: GanttChange) => void
  /** Timed pointer edits snap to this many milliseconds. */
  snapStep?: number
  keyboardStep?: number
  onRangeChange?: (range: GanttRange) => void
  timeZone?: string
  locale?: string
  rowHeight?: number
  labelWidth?: number
  height?: number | string
  label?: string
  loading?: boolean
  class?: ClassValue
  style?: JSX.CSSProperties
  toolbar?: JSX.Element
  renderWorkspace?: (slots: {
    title: JSX.Element
    titleAction: JSX.Element
    toolbar: JSX.Element
    children: JSX.Element
  }) => JSX.Element
  resultsHeaderAction?: JSX.Element
  /** Draw timed bars at their scaled width and omit labels that do not fit. */
  compactBars?: boolean
  /** Show arrowheads on timed dependencies. Cards show them by default. */
  dependencyArrows?: boolean
  renderRow?: (row: GanttRow) => JSX.Element
  renderInterval?: (interval: GanttInterval) => JSX.Element
  /** Show read-only instant cards on equal columns or an elapsed-time scale. */
  cardScale?: 'sequential' | 'actual'
  /** Allow pointer and keyboard interaction inside custom read-only details. */
  interactiveDetails?: boolean
  onPreviewChange?: (intervalId: string | undefined) => void
  renderIntervalTooltip?: (interval: GanttInterval) => JSX.Element
  formatTime?: (date: Date, dayStart?: boolean) => string
  rowHeading?: string
}

const defaultRowHeight = 40

function describeInterval(
  interval: GanttInterval,
  format: Intl.DateTimeFormat,
) {
  const parts = [
    `${interval.label}, ${format.format(interval.start)} to ${format.format(interval.end)}`,
  ]
  if (interval.progress !== undefined)
    parts.push(
      `${Math.round(Math.max(0, Math.min(1, interval.progress)) * 100)} percent complete`,
    )
  if (interval.baseline)
    parts.push(
      `baseline ${format.format(interval.baseline.start)} to ${format.format(interval.baseline.end)}`,
    )
  return parts.join(', ')
}

/** Milestone presentation follows its owning theme. */
function MilestoneMarker() {
  const pattern = createUniqueId()
  const decorated = useThemeDecoration()
  return (
    <svg
      class="ui-gantt-milestone"
      viewBox="0 0 18 32"
      preserveAspectRatio="none"
      aria-hidden="true"
      {...{ focusable: 'false' }}
    >
      <Show when={decorated()}>
        <defs>
          <pattern
            id={pattern}
            width="0.3em"
            height="0.3em"
            patternUnits="userSpaceOnUse"
          >
            <rect
              width="100%"
              height="100%"
              fill="var(--ui-canvas-surface, var(--ui-surface))"
            />
            <circle
              cx="0.75"
              cy="0.75"
              r="0.75"
              fill="var(--ui-primary)"
              fill-opacity="var(--ui-decoration-dot-opacity, 50%)"
            />
          </pattern>
        </defs>
      </Show>
      <path
        d="M9 1 17 16 9 31 1 16Z"
        fill={!decorated() ? 'var(--ui-primary)' : `url(#${pattern})`}
        stroke="var(--ui-primary)"
        stroke-opacity="var(--ui-decoration-border-opacity, 100%)"
        vector-effect="non-scaling-stroke"
      />
    </svg>
  )
}

function BarLabel(props: { children: JSX.Element; spaceAfter: number }) {
  const [outsideWidth, setOutsideWidth] = createSignal(0)
  let slot!: HTMLSpanElement
  let label!: HTMLSpanElement
  onSettled(() => {
    // Measure the space left after padding and the optional lock. Neither
    // width depends on placement, so moving the label cannot change the fit.
    let available = 0
    let needed = 0
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        if (entry.target === slot) available = entry.contentRect.width
        else needed = entry.contentRect.width
      }
      setOutsideWidth(
        needed > available
          ? needed + parseFloat(getComputedStyle(slot).columnGap)
          : 0,
      )
    })
    observer.observe(slot)
    observer.observe(label)
    return () => observer.disconnect()
  })
  return (
    <span
      class="ui-gantt-label-slot"
      ref={(element) => {
        slot = element
      }}
    >
      <span
        ref={(element) => {
          label = element
        }}
        class="ui-gantt-bar-label"
        data-value
        data-outside={
          outsideWidth() > 0 && outsideWidth() <= props.spaceAfter
            ? ''
            : undefined
        }
        style={{
          visibility: outsideWidth() > props.spaceAfter ? 'hidden' : undefined,
        }}
      >
        {props.children}
      </span>
    </span>
  )
}

/** Controlled schedule view. Applications own accepted dates and scheduling policy. */
export function Gantt(props: GanttProps) {
  const scope = useLocale()
  const locale = () => props.locale ?? scope.locale() ?? 'en-US'
  const [scrollElement, setScrollElement] = createSignal<HTMLDivElement>()
  let freshViewport: HTMLDivElement | undefined
  const [width, setWidth] = createSignal(800)
  const headingId = createUniqueId()
  const arrowId = createUniqueId()
  const [cardProbe, setCardProbe] = createSignal<HTMLElement>()
  const [cardMetrics, setCardMetrics] = createSignal(
    { width: 200, inset: 0 },
    {
      equals: (a, b) => a.width === b.width && a.inset === b.inset,
    },
  )
  const [cardHeights, setCardHeights] = createSignal<
    ReadonlyMap<string, number>
  >(new Map())
  createEffect(cardProbe, (element) => {
    if (!element) return
    const observer = new ResizeObserver(([entry]) => {
      const box = entry?.borderBoxSize[0]
      if (box) setCardMetrics({ width: box.inlineSize, inset: box.blockSize })
    })
    observer.observe(element, { box: 'border-box' })
    return () => observer.disconnect()
  })
  const editable = () => !props.cardScale && !!props.onChange
  const rtl = untrack(scope.dir) === 'rtl'
  const tooltipPlacement = untrack(() =>
    props.cardScale ? 'right-start' : rtl ? 'bottom-start' : 'bottom-end',
  )
  const instructionsId = createUniqueId()
  const [scrollTop, setScrollTop] = createSignal(0)
  const [viewportHeight, setViewportHeight] = createSignal(480)
  const [axisElement, setAxisElement] = createSignal<HTMLElement>()
  const [axisHeight, setAxisHeight] = createSignal(32)
  createEffect(axisElement, (element) => {
    if (!element) return
    const observer = new ResizeObserver(([entry]) => {
      const size = entry?.borderBoxSize[0]?.blockSize
      if (size !== undefined) setAxisHeight(size)
    })
    observer.observe(element, { box: 'border-box' })
    return () => observer.disconnect()
  })
  const viewport = createMemo(() => ({
    top: scrollTop(),
    height: viewportHeight(),
  }))
  const timeScale = createMemo(() =>
    !props.cardScale && props.hiddenPeriods?.length
      ? ganttTimeScale(props.hiddenPeriods)
      : undefined,
  )
  const breaks = createMemo(() => {
    const scale = timeScale()
    if (!scale) return []
    return scale
      .visible(props.range)
      .slice(1)
      .map((span) => ganttDateToX(span.start, props.range, 1, scale))
  })
  /** One key for each interval, so that a change reaches only its own bars. */
  const membership = (ids: () => Iterable<string> | undefined) =>
    createProjection<Record<string, boolean | undefined>>(
      () => Object.fromEntries([...(ids() ?? [])].map((id) => [id, true])),
      {},
    )
  const isHighlighted = membership(() => props.highlightedIntervalIds)
  const isSelected = membership(() => props.selectedIds)
  const expanded = createMemo(() => new Set(props.expandedIds ?? []))
  const selected = createMemo(() => new Set(props.selectedIds ?? []))
  const acceptedRows = createMemo(() => props.rows)
  const emptyDependencies: readonly GanttDependency[] = []
  const acceptedDependencies = createMemo(
    () =>
      (props.dependencies ?? emptyDependencies).map((dependency) => ({
        dependency,
        id: dependency.id,
        from: dependency.from,
        to: dependency.to,
      })),
    {
      equals: (previous, next) =>
        previous.length === next.length &&
        previous.every((saved, index) => {
          const current = next[index]!
          return (
            saved.dependency === current.dependency &&
            saved.id === current.id &&
            saved.from === current.from &&
            saved.to === current.to
          )
        }),
    },
  )
  const rows = createMemo(() => flattenGanttRows(acceptedRows(), expanded()))
  const indexIntervals = createGanttIntervalIndexer()
  const intervalIndex = createMemo(() => indexIntervals(props.intervals))
  const rowHeight = createMemo(() => {
    const value = props.rowHeight ?? defaultRowHeight
    if (!Number.isFinite(value) || value <= 0)
      throw new RangeError('Gantt row height must be positive and finite')
    if (props.cardScale) {
      let tallest = value
      for (const interval of props.intervals)
        tallest = Math.max(tallest, cardHeights().get(interval.id) ?? 0)
      return tallest + 2 * cardMetrics().inset
    }
    return Math.max(28, value)
  })
  const labelWidth = () =>
    Math.min(props.labelWidth ?? 200, Math.max(80, width() * 0.4))
  const viewportWidth = () => Math.max(1, width() - labelWidth())
  const cards = createMemo(() =>
    props.cardScale
      ? ganttCardScale(
          props.intervals,
          props.range,
          viewportWidth(),
          cardMetrics().width,
          cardMetrics().inset,
          props.cardScale,
        )
      : undefined,
  )
  const timelineWidth = () => cards()?.width ?? viewportWidth()
  const emptyIntervals: readonly GanttInterval[] = []
  type PackedRow = {
    intervals: readonly GanttInterval[]
    packed: ReturnType<typeof packGanttIntervals>
  }
  let packedRows = new Map<string, PackedRow>()
  const layout = createMemo(() => {
    const acceptedIntervals = intervalIndex()
    const unitHeight = rowHeight()
    const cardLayout = cards()
    const nextPackedRows = new Map<string, PackedRow>()
    const heights = new Map<string, number>()
    const lanes = new Map<string, number>()
    const offsets = new Map<string, number>()
    const centers = new Map<string, number>()
    const nextStart = new Map<string, Date>()
    const allowOutside = !cardLayout && !props.compactBars
    let offset = 0
    for (const entry of rows()) {
      offsets.set(entry.row.id, offset)
      const intervals =
        acceptedIntervals.byRow.get(entry.row.id) ?? emptyIntervals
      const previous = packedRows.get(entry.row.id)
      const cached =
        !cardLayout && previous?.intervals === intervals
          ? previous
          : {
              intervals,
              packed: packGanttIntervals(
                intervals,
                cardLayout
                  ? (interval) => {
                      const x = cardLayout.x(interval.start)
                      return [x, x + cardLayout.cardWidth + cardLayout.inset]
                    }
                  : undefined,
              ),
            }
      nextPackedRows.set(entry.row.id, cached)
      const packed = cached.packed
      let count = 1
      const last: string[] | undefined =
        allowOutside && packed.length > 1 ? [] : undefined
      for (const item of packed) {
        if (last) {
          const previousId = last[item.lane]
          if (previousId !== undefined)
            nextStart.set(previousId, item.interval.start)
          last[item.lane] = item.interval.id
        }
        lanes.set(item.interval.id, item.lane)
        centers.set(item.interval.id, offset + (item.lane + 0.5) * unitHeight)
        count = Math.max(count, item.lane + 1)
      }
      heights.set(entry.row.id, count * unitHeight)
      offset += count * unitHeight
    }
    packedRows = nextPackedRows
    return { heights, lanes, centers, offsets, nextStart }
  })
  // Moving an interval need not invalidate virtual measurements when lane counts
  // stay unchanged. Row ordering is tracked separately through keys().
  const measurementHeights = createMemo(() => layout().heights, {
    equals: (previous, next) => {
      if (previous.size !== next.size) return false
      for (const [key, height] of previous)
        if (next.get(key) !== height) return false
      return true
    },
  })
  let acceptedLanes: ReadonlyMap<string, number> = new Map()
  const indexLanes = createGanttIntervalIndexer((interval) =>
    JSON.stringify([interval.rowId, acceptedLanes.get(interval.id) ?? 0]),
  )
  const laneIndex = createMemo(() => {
    acceptedLanes = layout().lanes
    return indexLanes(props.intervals)
  })
  const keys = createMemo(() => rows().map((entry) => entry.row.id))
  const rowLookup = createMemo(
    () => new Map(rows().map((entry) => [entry.row.id, entry])),
  )
  const rowIndices = createMemo(
    () => new Map(rows().map((entry, index) => [entry.row.id, index])),
  )
  const virtual = createTableVirtualizer({
    mode: 'measured',
    get keys() {
      return keys()
    },
    get measurementVersion() {
      return measurementHeights()
    },
    get estimateSize() {
      const heights = measurementHeights()
      const fallback = rowHeight()
      return (key: string) => heights.get(key) ?? fallback
    },
    getScrollElement: () => untrack(scrollElement) ?? null,
    getInitialScrollOffset: (element) => {
      const fresh = element === freshViewport
      freshViewport = undefined
      return fresh ? 0 : undefined
    },
    get scrollMargin() {
      return axisHeight()
    },
    initialRect: { width: 800, height: 480 },
  })
  createEffect(scrollElement, (element) => {
    if (!element) return
    const scroll = () => setScrollTop(Math.max(0, element.scrollTop))
    let frame: number | undefined
    // Read the unpadded viewport from the observer, without forcing layout.
    const observer = new ResizeObserver((entries) => {
      const box = entries[0]?.contentRect
      if (!box) return
      if (frame !== undefined) cancelAnimationFrame(frame)
      // The new row window can change the viewport's scrollbars.
      frame = requestAnimationFrame(() => {
        frame = undefined
        setWidth(Math.round(box.width) || 800)
        setViewportHeight(Math.round(box.height) || 480)
      })
    })
    observer.observe(element)
    element.addEventListener('scroll', scroll, { passive: true })
    return () => {
      observer.disconnect()
      if (frame !== undefined) cancelAnimationFrame(frame)
      element.removeEventListener('scroll', scroll)
    }
  })
  const dependencyCenters = createMemo(() => layout().centers, {
    equals: (previous, next) => {
      if (previous.size !== next.size) return false
      for (const [key, center] of previous)
        if (next.get(key) !== center) return false
      return true
    },
  })
  const dependencies = createMemo(() =>
    createGanttDependencyIndex(
      acceptedDependencies().map((saved) => saved.dependency),
      // Visible interval IDs and row placement are represented by the centers.
      // Date-only edits affect paths, but leave the connector span index intact.
      untrack(intervalIndex),
      rows(),
      dependencyCenters(),
    ),
  )
  const paths = createMemo(() => {
    return dependencies()
      .query(viewport().top, viewport().top + viewport().height)
      .flatMap((edge) => {
        const path = ganttDependencyPath(
          edge,
          intervalIndex(),
          rowIndices(),
          props.range,
          timelineWidth(),
          rowHeight(),
          {
            x: 0,
            y: viewport().top,
            width: timelineWidth(),
            height: viewport().height,
          },
          layout().centers,
          cards(),
          timeScale(),
        )
        return path ? [{ id: edge.id, path }] : []
      })
  })
  // Paint emphasized paths last where several connectors share a route.
  const orderedPaths = createMemo(() => {
    const active = props.highlightedDependencyIds
    if (!active?.size) return paths()
    return [...paths()].sort(
      (a, b) => Number(active.has(a.id)) - Number(active.has(b.id)),
    )
  })
  const showTime = createMemo(
    () =>
      (timeScale()?.duration(props.range) ??
        +props.range.end - +props.range.start) <
      3 * 86400000,
  )
  const connectorTop = createMemo(() =>
    Math.min(scrollTop(), virtual.getTotalSize()),
  )
  const connectorHeight = createMemo(() =>
    Math.max(
      0,
      Math.min(
        viewportHeight() - axisHeight(),
        virtual.getTotalSize() - connectorTop(),
      ),
    ),
  )
  const formatter = createMemo(
    () =>
      new Intl.DateTimeFormat(locale(), {
        timeZone: props.timeZone ?? 'UTC',
        month: 'short',
        day: 'numeric',
        ...(showTime()
          ? { hour: 'numeric' as const, minute: '2-digit' as const }
          : {}),
      }),
  )
  const tickCount = createMemo(() => {
    const cardLayout = cards()
    const timeWidth = cardLayout
      ? cardLayout.width - cardLayout.cardWidth - 2 * cardLayout.inset
      : timelineWidth()
    // Full instant labels need more room than the compact schedule labels.
    const labelWidth = Math.max(
      110,
      props.formatTime && cardLayout ? cardLayout.cardWidth / 2 : 0,
    )
    return Math.max(2, Math.floor(timeWidth / labelWidth))
  })
  const formatTime = (date: Date, dayStart = false) =>
    dayStart
      ? (props.formatTime?.(date, true) ?? detailFormatters().date.format(date))
      : (props.formatTime?.(date) ?? formatter().format(date))
  const axisTicks = createMemo(() => {
    const cardLayout = cards()
    if (props.cardScale === 'sequential') return cardLayout!.ticks
    const scale = timeScale()
    if (scale)
      return visibleTimeTicks(
        props.range,
        tickCount(),
        props.timeZone ?? 'UTC',
        scale,
      )
    const width = timelineWidth()
    const count = tickCount()
    let last = -Infinity
    return ganttTimeTicks(props.range, count, props.timeZone ?? 'UTC')
      .map((date) => {
        const x = cardLayout
          ? cardLayout.x(date) + cardLayout.cardWidth / 2
          : ganttDateToX(date, props.range, width)
        const fraction = x / width
        return { date, fraction, grid: fraction }
      })
      .filter(({ fraction }) => {
        // The regular steps can be more than asked for. Keep room for each label.
        if (!cardLayout && (fraction - last) * (count + 1) < 1) return false
        last = fraction
        return true
      })
  })
  // A line for each hidden period tells nothing once the lines outnumber the
  // axis labels, so a wide range draws none.
  const separators = createMemo(() =>
    breaks().length > tickCount() ? [] : breaks(),
  )
  function Separators() {
    return (
      <For each={separators()}>
        {(fraction) => (
          <div
            class="ui-gantt-break"
            aria-hidden="true"
            style={{ left: `${fraction * 100}%` }}
          />
        )}
      </For>
    )
  }
  const tickFractions = createMemo(() => axisTicks().map((tick) => tick.grid))
  function navigate(shift: number, scale = 1) {
    const axis = timeScale()
    const start = axis ? axis.project(+props.range.start) : +props.range.start
    const duration =
      axis?.duration(props.range) || +props.range.end - +props.range.start
    const nextDuration = Math.max(60000, duration * scale)
    const nextStart = start + duration * shift + (duration - nextDuration) / 2
    const nextEnd = nextStart + nextDuration
    const range = {
      start: new Date(axis ? axis.restore(nextStart) : nextStart),
      end: new Date(axis ? axis.restore(nextEnd, true) : nextEnd),
    }
    if (range.start < range.end) props.onRangeChange?.(range)
  }
  function toggleRow(id: string) {
    const next = new Set(expanded())
    if (next.has(id)) next.delete(id)
    else next.add(id)
    props.onExpandedChange?.([...next])
  }
  function select(interval: GanttInterval, additive: boolean) {
    const next = additive ? new Set(selected()) : new Set<string>()
    if (additive && next.has(interval.id)) next.delete(interval.id)
    else next.add(interval.id)
    props.onSelectionChange?.([...next])
  }
  const interaction = createGanttInteraction({
    getDropBounds() {
      const element = untrack(scrollElement)
      if (!element) return undefined
      const rect = element.getBoundingClientRect()
      return {
        left: rect.left + labelWidth(),
        right: rect.left + element.clientWidth,
        top: rect.top + axisHeight(),
        bottom: rect.top + element.clientHeight,
      }
    },
    get intervals() {
      return props.intervals
    },
    get scale() {
      return timeScale()
    },
    get range() {
      return props.range
    },
    get width() {
      return timelineWidth()
    },
    get revision() {
      return layout()
    },
    get disabled() {
      return !editable()
    },
    get timeZone() {
      return props.timeZone ?? 'UTC'
    },
    get keyboardStep() {
      return props.keyboardStep ?? spanEditStep(props.snapStep, 3600000)
    },
    get snapStep() {
      return props.snapStep
    },
    onChange: (change) => props.onChange?.(change),
  })
  const editing = createMemo(() => !!interaction.scope.operation())
  const detailFormatters = createMemo(() => ({
    date: new Intl.DateTimeFormat(locale(), {
      timeZone: props.timeZone ?? 'UTC',
      dateStyle: 'medium',
    }),
    time: new Intl.DateTimeFormat(locale(), {
      timeZone: props.timeZone ?? 'UTC',
      dateStyle: 'medium',
      timeStyle: 'short',
    }),
  }))
  const [previewId, setPreviewId] = createSignal<string>()
  const isPreviewed = membership(() => {
    const id = previewId()
    return id === undefined ? undefined : [id]
  })
  const previewGroup: PreviewGroup = {}
  createEffect(previewId, (id) => {
    props.onPreviewChange?.(id)
  })
  type RowView = Accessor<{
    layout: ReturnType<typeof layout>
    range: GanttProps['range']
    width: number
    scale: ReturnType<typeof timeScale>
  }>
  function renderBar(interval: Accessor<GanttInterval>, view: RowView) {
    const readOnly = () => !editable() || !!interval().readOnly
    const locked = () => editable() && !!interval().readOnly
    const [cardElement, setCardElement] = createSignal<HTMLElement>()
    createEffect(cardElement, (element) => {
      if (!element) return
      const observer = new ResizeObserver(([entry]) => {
        const height = entry?.borderBoxSize[0]?.blockSize
        if (!height) return
        const id = interval().id
        setCardHeights((previous) =>
          previous.get(id) === height
            ? previous
            : new Map(previous).set(id, height),
        )
      })
      observer.observe(element, { box: 'border-box' })
      return () => observer.disconnect()
    })
    const [detailsOpen, setDetailsOpen] = createSignal<boolean>((previous) =>
      editing() ? false : (previous ?? false),
    )
    const detailDate = (date: Date) =>
      (interval().dateOnly
        ? detailFormatters().date
        : detailFormatters().time
      ).format(date)
    const move = interaction.register(interval, 'move')
    const start = interaction.register(interval, 'resize-start')
    const end = interaction.register(interval, 'resize-end')
    const preview = createMemo(() => {
      const current = interaction.preview()
      return current?.intervalId === interval().id ? current : null
    })
    const geometry = createMemo(() => {
      const cardLayout = cards()
      if (cardLayout)
        return {
          x: cardLayout.x(interval().start),
          width: cardLayout.cardWidth,
          milestone: false,
        }
      return ganttIntervalGeometry(
        preview() ?? interval(),
        view().range,
        view().width,
        view().scale,
      )
    })
    function spaceAfter(box: { x: number; width: number }) {
      if (props.compactBars) return 0
      const { layout, range, width, scale } = view()
      const next = layout.nextStart.get(interval().id)
      if (!next || next >= range.end) return Infinity
      return Math.max(
        0,
        ganttDateToX(next, range, width, scale) -
          box.x -
          Math.max(box.width, 12),
      )
    }
    let trigger: HTMLButtonElement | undefined
    function visibleBar(anchor?: HTMLElement) {
      if (!anchor) return
      const rect = anchor.getBoundingClientRect()
      const scroll = untrack(scrollElement)
      if (!scroll) return rect
      // Geometry clips to the time range. The scrollport can clip it further.
      const left = scroll.getBoundingClientRect().left + scroll.clientLeft
      const x = Math.max(rect.left, left, 0)
      const right = Math.min(
        rect.right,
        left + scroll.clientWidth,
        anchor.ownerDocument.documentElement.clientWidth,
      )
      return {
        x,
        y: rect.top,
        width: Math.max(0, right - x),
        height: rect.height,
      }
    }
    // Shifting by the visible width aligns opposite corners for both placements.
    const corner = untrack(() => props.cardScale)
      ? undefined
      : {
          gutter: 0,
          getAnchorRect: visibleBar,
          get shift() {
            return visibleBar(trigger)?.width ?? 0
          },
          get overflowPadding() {
            return trigger && popupSpacing(trigger).inset
          },
          flip: rtl
            ? 'bottom-end top-start top-end'
            : 'bottom-start top-end top-start',
        }
    function Bar(button: JSX.ButtonHTMLAttributes<HTMLButtonElement>) {
      if (
        untrack(
          () =>
            props.interactiveDetails &&
            props.renderIntervalTooltip &&
            !editable(),
        )
      ) {
        const id = untrack(interval).id
        function changePreview(open: boolean) {
          setPreviewId((previous) =>
            open ? id : previous === id ? undefined : previous,
          )
        }
        onCleanup(() => {
          if (untrack(previewId) === id) changePreview(false)
        })
        return (
          <HoverPreview
            locale={props.locale}
            placement={tooltipPlacement}
            corner={corner}
            group={previewGroup}
            button={button}
            label={interval().label}
            openDelay={150}
            open={!!isPreviewed[id]}
            onOpenChange={changePreview}
            content={props.renderIntervalTooltip?.(interval())}
          />
        )
      }
      return (
        <Tooltip.Root
          locale={props.locale}
          placement={tooltipPlacement}
          {...corner}
          openDelay={150}
          open={detailsOpen()}
          disabled={editing()}
          onOpenChange={(open) => setDetailsOpen(open && !untrack(editing))}
        >
          <GanttBarTrigger {...button} hideDetails={editing()} />
          <Tooltip.Portal>
            <Tooltip.Content
              class={
                props.renderIntervalTooltip ? undefined : 'ui-gantt-details'
              }
            >
              <Show
                when={props.renderIntervalTooltip}
                fallback={
                  <>
                    <strong>{interval().label}</strong>
                    <dl>
                      <dt>START</dt>
                      <dd>{detailDate(interval().start)}</dd>
                      <dt>END</dt>
                      <dd>{detailDate(interval().end)}</dd>
                      <dt>TIME ZONE</dt>
                      <dd>{props.timeZone ?? 'UTC'}</dd>
                      <Show when={interval().progress !== undefined}>
                        <dt>PROGRESS</dt>
                        <dd>
                          {Math.round(
                            Math.max(0, Math.min(1, interval().progress!)) *
                              100,
                          )}
                          %
                        </dd>
                      </Show>
                      <Show when={interval().baseline}>
                        {(baseline) => (
                          <>
                            <dt>BASELINE START</dt>
                            <dd>{detailDate(baseline().start)}</dd>
                            <dt>BASELINE END</dt>
                            <dd>{detailDate(baseline().end)}</dd>
                          </>
                        )}
                      </Show>
                      <dt>EDITING</dt>
                      <dd>
                        {readOnly()
                          ? 'READ ONLY'
                          : geometry()?.milestone
                            ? 'MOVABLE'
                            : 'MOVABLE AND RESIZABLE'}
                      </dd>
                      <Show when={interval().critical}>
                        <dt>CRITICAL</dt>
                        <dd>YES</dd>
                      </Show>
                    </dl>
                  </>
                }
              >
                {props.renderIntervalTooltip?.(interval())}
              </Show>
            </Tooltip.Content>
          </Tooltip.Portal>
        </Tooltip.Root>
      )
    }
    return (
      <Show when={geometry()}>
        {(box) => (
          <div
            class="ui-gantt-item"
            style={{
              left: `${box().x}px`,
              width: `${box().milestone ? 18 : props.compactBars ? box().width : Math.max(box().width, 12)}px`,
              top: `${((view().layout.lanes.get(interval().id) ?? 0) + (props.cardScale ? 0.5 : 0)) * rowHeight() + (props.cardScale ? 0 : 4)}px`,
              height: props.cardScale ? undefined : `${rowHeight() - 8}px`,
            }}
          >
            <Bar
              type="button"
              class="ui-gantt-bar"
              data-readonly={locked() ? '' : undefined}
              data-interval={interval().id}
              data-ui-active={isHighlighted[interval().id] ? 'true' : undefined}
              data-compact={
                props.compactBars && !props.cardScale && !box().milestone
                  ? ''
                  : undefined
              }
              ref={(element) => {
                trigger = element
                move.ref(element)
                if (props.cardScale) setCardElement(element)
              }}
              aria-describedby={
                editable() && !interval().readOnly ? instructionsId : undefined
              }
              data-milestone={box().milestone ? '' : undefined}
              data-critical={interval().critical ? '' : undefined}
              aria-keyshortcuts={
                props.onSelectionChange ? 'S Shift+S F2' : 'F2'
              }
              aria-pressed={isSelected[interval().id] ? 'true' : 'false'}
              aria-label={
                props.cardScale
                  ? `${interval().rowId}, ${interval().label}, ${formatTime(interval().start)}`
                  : `${describeInterval(interval(), formatter())}${readOnly() ? ', read only' : ''}`
              }
              onClick={(event) =>
                select(interval(), event.ctrlKey || event.metaKey)
              }
              onDblClick={() => props.onActivate?.(interval())}
              onKeyDown={(event) => {
                if (
                  event.key.toLowerCase() === 's' &&
                  !event.ctrlKey &&
                  !event.metaKey &&
                  !event.altKey
                ) {
                  event.preventDefault()
                  select(interval(), event.shiftKey)
                  return
                }
                if (
                  event.key === 'F2' ||
                  (event.key === 'Enter' && readOnly())
                ) {
                  event.preventDefault()
                  props.onActivate?.(interval())
                }
              }}
            >
              <Show when={box().milestone}>
                <MilestoneMarker />
              </Show>
              <Show
                when={interval().progress !== undefined && !box().milestone}
              >
                <span
                  class="ui-gantt-progress"
                  aria-hidden="true"
                  style={{
                    width: `${Math.max(0, Math.min(1, interval().progress ?? 0)) * 100}%`,
                  }}
                />
              </Show>
              <Show when={locked() && !box().milestone}>
                <Icon glyph={iconLock} class="ui-gantt-lock" />
              </Show>
              <Show
                when={props.cardScale}
                fallback={
                  <Show when={!box().milestone}>
                    <BarLabel spaceAfter={spaceAfter(box())}>
                      {props.renderInterval?.(interval()) ?? interval().label}
                      <Show
                        when={
                          !props.renderInterval &&
                          rowHeight() >= defaultRowHeight
                        }
                      >
                        <small
                          class="ui-event-calendar-event-time"
                          aria-hidden="true"
                        >
                          {formatter().formatRange(
                            interval().start,
                            interval().end,
                          )}
                        </small>
                      </Show>
                    </BarLabel>
                  </Show>
                }
              >
                <span class="ui-gantt-card-content" data-value>
                  <strong class="ui-gantt-card-title">
                    {interval().label}
                  </strong>
                  {props.renderInterval?.(interval())}
                </span>
              </Show>
            </Bar>
            <Show when={editable() && !interval().readOnly && !box().milestone}>
              <button
                type="button"
                class="ui-gantt-resize ui-gantt-resize-start"
                aria-describedby={instructionsId}
                aria-label={`Resize start: ${interval().label}`}
                ref={[start.ref.bind(start), start.handleRef.bind(start)]}
              />
              <button
                type="button"
                class="ui-gantt-resize ui-gantt-resize-end"
                aria-describedby={instructionsId}
                aria-label={`Resize end: ${interval().label}`}
                ref={[end.ref.bind(end), end.handleRef.bind(end)]}
              />
            </Show>
          </div>
        )}
      </Show>
    )
  }
  function renderRow(key: string) {
    const entry = () => rowLookup().get(key)
    // The bars read the row, so that a new scale does not reach each bar alone.
    const view: RowView = createMemo(() => ({
      layout: layout(),
      range: props.range,
      width: timelineWidth(),
      scale: timeScale(),
    }))
    const visibleLanes = createMemo(
      () => {
        const offset = layout().offsets.get(key) ?? 0
        const count = (layout().heights.get(key) ?? rowHeight()) / rowHeight()
        const first = Math.max(
          0,
          Math.floor((viewport().top - offset) / rowHeight()) - 2,
        )
        const last = Math.min(
          count - 1,
          Math.ceil(
            (viewport().top + viewport().height - offset) / rowHeight(),
          ) + 2,
        )
        return { first, last }
      },
      { equals: (a, b) => a.first === b.first && a.last === b.last },
    )
    function queryVisible(baselines: boolean) {
      const { first, last } = visibleLanes()
      const result: GanttInterval[] = []
      for (let lane = first; lane <= last; lane++) {
        const index = laneIndex()
        const laneKey = JSON.stringify([key, lane])
        const { start, end } = props.range
        result.push(
          ...(baselines
            ? index.queryBaselines(laneKey, start, end)
            : index.query(laneKey, start, end)),
        )
      }
      return result
    }
    const sameIntervals = (previous: GanttInterval[], next: GanttInterval[]) =>
      previous.length === next.length &&
      previous.every((interval, index) => interval === next[index])
    const intervals = createMemo(() => queryVisible(false), {
      equals: sameIntervals,
    })
    const baselines = createMemo(() => queryVisible(true), {
      equals: sameIntervals,
    })
    return (
      <Show when={entry()}>
        {(current) => (
          <div
            role="row"
            class="ui-gantt-row"
            data-row={key}
            aria-rowindex={(rowIndices().get(key) ?? 0) + 2}
            style={{ height: `${layout().heights.get(key) ?? rowHeight()}px` }}
          >
            <div
              role="rowheader"
              class="ui-gantt-row-label"
              style={{
                'padding-inline-start': `${8 + current().depth * 16}px`,
              }}
            >
              <Show when={current().hasChildren}>
                <Button
                  kind="embedded"
                  class="sub-table-toggle ui-disclosure-trigger"
                  aria-label={`${expanded().has(key) ? 'Collapse' : 'Expand'} ${current().row.label}`}
                  aria-expanded={expanded().has(key) ? 'true' : 'false'}
                  disabled={!props.onExpandedChange}
                  onClick={() => toggleRow(key)}
                >
                  <DisclosureIndicator />
                </Button>
              </Show>
              <span>
                {props.renderRow?.(current().row) ?? current().row.label}
              </span>
            </div>
            <div role="cell" class="ui-gantt-track">
              <For
                each={props.cardScale ? undefined : current().row.shadedRanges}
              >
                {(span) => (
                  <Show
                    when={ganttIntervalGeometry(
                      span,
                      view().range,
                      view().width,
                      view().scale,
                    )}
                  >
                    {(box) => (
                      <span
                        class="ui-gantt-shading"
                        aria-hidden="true"
                        style={{
                          left: `${box().x}px`,
                          width: `${box().width}px`,
                        }}
                      />
                    )}
                  </Show>
                )}
              </For>
              <For each={tickFractions()} keyed={false}>
                {(fraction) => (
                  <span
                    class="ui-gantt-gridline"
                    aria-hidden="true"
                    style={{ left: `${fraction() * 100}%` }}
                  />
                )}
              </For>
              <Separators />
              <Show when={!props.cardScale && current().row.summary}>
                {(summary) => (
                  <Show
                    when={ganttIntervalGeometry(
                      summary(),
                      view().range,
                      view().width,
                      view().scale,
                    )}
                  >
                    {(box) => (
                      <span
                        class="ui-gantt-summary"
                        aria-hidden="true"
                        style={{
                          left: `${box().x}px`,
                          width: `${box().width}px`,
                        }}
                      />
                    )}
                  </Show>
                )}
              </Show>
              <For each={baselines()}>
                {(interval) => (
                  <Show
                    when={ganttIntervalGeometry(
                      interval.baseline!,
                      view().range,
                      view().width,
                      view().scale,
                    )}
                  >
                    {(box) => (
                      <span
                        class="ui-gantt-baseline"
                        role="img"
                        aria-label={`Baseline: ${interval.label}, ${formatter().format(interval.baseline!.start)} to ${formatter().format(interval.baseline!.end)}`}
                        style={{
                          left: `${box().x}px`,
                          width: `${Math.max(2, box().width)}px`,
                          top: `${((view().layout.lanes.get(interval.id) ?? 0) + 1) * rowHeight() - 3}px`,
                        }}
                      />
                    )}
                  </Show>
                )}
              </For>
              <For each={intervals()} keyed={(interval) => interval.id}>
                {(interval) => renderBar(interval, view)}
              </For>
            </div>
          </div>
        )}
      </Show>
    )
  }
  function Viewport() {
    return (
      <div
        class="ui-gantt-scroll"
        ref={(element) => {
          // Template-created viewports start at zero. Adopted server nodes can
          // already contain a restored or user-selected scroll position.
          if (!element.isConnected) freshViewport = element
          untrack(() => setScrollElement(element))
        }}
      >
        <div
          role="table"
          aria-label={props.label ?? 'Schedule'}
          aria-rowcount={rows().length + 1}
          aria-colcount={2}
          style={{
            width: props.cardScale
              ? `${timelineWidth() + labelWidth()}px`
              : undefined,
          }}
        >
          <div
            role="row"
            class="ui-gantt-axis"
            ref={setAxisElement}
            style={{
              height:
                'var(--ui-event-calendar-time-header-height, var(--ui-header-height))',
            }}
          >
            <div
              role="columnheader"
              class="ui-gantt-row-label"
              data-ui-text="system"
            >
              {props.rowHeading ?? 'Item'}
            </div>
            <div
              role="columnheader"
              class="ui-gantt-axis-track"
              aria-label={`Timeline, ${props.timeZone ?? 'UTC'}`}
            >
              <Show when={props.cardScale === 'sequential'}>
                <For each={tickFractions()} keyed={false}>
                  {(fraction) => (
                    <div
                      class="ui-gantt-gridline"
                      aria-hidden="true"
                      style={{ left: `${fraction() * 100}%` }}
                    />
                  )}
                </For>
              </Show>
              <For each={axisTicks()}>
                {(tick) => (
                  <span style={{ left: `${tick.fraction * 100}%` }}>
                    {formatTime(
                      tick.date,
                      'dayStart' in tick && tick.dayStart === true,
                    )}
                  </span>
                )}
              </For>
            </div>
          </div>
          <div role="rowgroup" class="ui-gantt-body">
            <div
              aria-hidden="true"
              class="ui-gantt-dropzone"
              ref={interaction.timelineRef}
              style={{
                left: `${labelWidth()}px`,
                width: `${timelineWidth()}px`,
              }}
            />
            <VirtualRows
              window={virtual}
              layout="block"
              windowClass="ui-gantt-rows"
              renderRow={renderRow}
            />
            <svg
              class="ui-gantt-dependencies"
              aria-hidden="true"
              viewBox={`0 ${connectorTop()} ${timelineWidth()} ${Math.max(1, connectorHeight())}`}
              style={{
                top: `${connectorTop()}px`,
                left: `${labelWidth()}px`,
                width: `${timelineWidth()}px`,
                height: `${connectorHeight()}px`,
              }}
            >
              <Show when={props.dependencyArrows ?? props.cardScale}>
                <defs>
                  <marker
                    id={arrowId}
                    viewBox="0 0 10 10"
                    refX="9"
                    refY="5"
                    markerWidth="5"
                    markerHeight="5"
                    orient="auto"
                  >
                    <polygon points="0,0 10,5 0,10" fill="context-stroke" />
                  </marker>
                </defs>
              </Show>
              <For each={orderedPaths()} keyed={(edge) => edge.id}>
                {(edge) => (
                  <path
                    d={edge().path}
                    data-highlighted={props.highlightedDependencyIds
                      ?.has(edge().id)
                      .toString()}
                    marker-end={
                      (props.dependencyArrows ?? props.cardScale)
                        ? `url(#${arrowId})`
                        : undefined
                    }
                  />
                )}
              </For>
            </svg>
          </div>
        </div>
        <Show when={!rows().length}>
          <p class="ui-gantt-empty" data-ui-text="system">
            No items
          </p>
        </Show>
      </div>
    )
  }
  function Workspace() {
    const title = <h2 id={headingId}>{props.label ?? 'Schedule'}</h2>
    const toolbar = (
      <>
        <Show when={props.onRangeChange}>
          <IconButton aria-label="Previous period" onClick={() => navigate(-1)}>
            <Icon name="chevron-left" />
          </IconButton>
          <IconButton aria-label="Next period" onClick={() => navigate(1)}>
            <Icon name="chevron-right" />
          </IconButton>
          <IconButton aria-label="Zoom in" onClick={() => navigate(0, 0.5)}>
            <Icon glyph={iconZoomIn} />
          </IconButton>
          <IconButton aria-label="Zoom out" onClick={() => navigate(0, 2)}>
            <Icon glyph={iconZoomOut} />
          </IconButton>
        </Show>
        {props.toolbar}
      </>
    )
    const render = untrack(() => props.renderWorkspace)
    if (render)
      return render({
        title,
        toolbar,
        get titleAction() {
          return props.resultsHeaderAction
        },
        get children() {
          return <Viewport />
        },
      })
    return (
      <>
        <header
          class="ui-gantt-toolbar table-workspace-header"
          data-narrow={width() < 560 ? '' : undefined}
        >
          <div class="ui-gantt-actions table-workspace-header-actions">
            {toolbar}
          </div>
          <div class="table-workspace-title">
            <div
              class="table-workspace-title-face ui-button"
              data-variant="outline"
              data-tone="neutral"
            >
              <div class="table-workspace-title-text">{title}</div>
            </div>
            {props.resultsHeaderAction}
          </div>
        </header>
        <Viewport />
      </>
    )
  }
  return (
    <section
      data-ui=""
      class={styledClasses('ui-gantt', props.class)}
      aria-labelledby={headingId}
      data-card-scale={props.cardScale}
      aria-busy={props.loading ? 'true' : undefined}
      style={{
        height:
          typeof props.height === 'number'
            ? `${props.height}px`
            : (props.height ?? '480px'),
        '--ui-gantt-label-width': `${labelWidth()}px`,
        ...props.style,
      }}
    >
      <Show when={props.cardScale}>
        <span
          class="ui-gantt-card-probe"
          aria-hidden="true"
          ref={setCardProbe}
        />
      </Show>
      <Show when={editable()}>
        <DragDropFeedback
          scope={interaction.scope}
          instructionsId={instructionsId}
          instructions="Press Space or Enter to pick up. Use Left or Right to change time. Press Space or Enter to request the change, or Escape to cancel. Press S to select, Shift+S to toggle selection, or F2 to open details."
        />
      </Show>
      <Workspace />
    </section>
  )
}
