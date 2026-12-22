import type { GanttTimeScale } from './timeScale'
import { fromDate, toCalendarDate } from '@internationalized/date'
import { scaleUtc } from 'd3-scale'
import type {
  GanttDependency,
  GanttInterval,
  GanttRange,
  GanttRow,
} from './types'

export interface GanttFlatRow {
  row: GanttRow
  depth: number
  hasChildren: boolean
}

/** Input order determines root and sibling order. Missing parents and cycles are invalid. */
export function flattenGanttRows(
  rows: readonly GanttRow[],
  expandedIds: ReadonlySet<string>,
): GanttFlatRow[] {
  const byId = new Map<string, GanttRow>()
  const children = new Map<string | undefined, GanttRow[]>()
  for (const row of rows) {
    if (byId.has(row.id)) throw new Error(`Duplicate Gantt row id: ${row.id}`)
    byId.set(row.id, row)
    const group = children.get(row.parentId) ?? []
    group.push(row)
    children.set(row.parentId, group)
  }
  const visited = new Set<string>()
  for (const row of rows) {
    const path = new Set<string>()
    let current: GanttRow | undefined = row
    while (current && !visited.has(current.id)) {
      if (path.has(current.id))
        throw new Error(`Gantt row cycle: ${current.id}`)
      path.add(current.id)
      if (current.parentId !== undefined && !byId.has(current.parentId))
        throw new Error(`Unknown Gantt parent: ${current.parentId}`)
      current =
        current.parentId === undefined ? undefined : byId.get(current.parentId)
    }
    for (const id of path) visited.add(id)
  }
  const result: GanttFlatRow[] = []
  const stack = (children.get(undefined) ?? [])
    .map((row) => ({ row, depth: 0 }))
    .reverse()
  while (stack.length) {
    const entry = stack.pop()!
    const nested = children.get(entry.row.id) ?? []
    result.push({ ...entry, hasChildren: nested.length > 0 })
    if (expandedIds.has(entry.row.id)) {
      for (let i = nested.length - 1; i >= 0; i--)
        stack.push({ row: nested[i]!, depth: entry.depth + 1 })
    }
  }
  return result
}

function times(range: GanttRange, allowMilestone = true): [number, number] {
  const start = range.start.getTime()
  const end = range.end.getTime()
  if (
    !Number.isFinite(start) ||
    !Number.isFinite(end) ||
    end < start ||
    (!allowMilestone && end === start)
  )
    throw new RangeError('Gantt dates must be finite and ordered')
  return [start, end]
}

function positive(value: number, name: string) {
  if (!Number.isFinite(value) || value <= 0)
    throw new RangeError(`${name} must be positive and finite`)
}

export function ganttDateToX(
  date: Date,
  range: GanttRange,
  width: number,
  scale?: GanttTimeScale,
): number {
  const [start, end] = times(range, false)
  positive(width, 'Gantt width')
  const value = date.getTime()
  if (!Number.isFinite(value)) throw new RangeError('Gantt date must be finite')
  if (scale) {
    const duration = scale.duration(range)
    return duration
      ? ((scale.project(value) - scale.project(start)) / duration) * width
      : 0
  }
  return ((value - start) / (end - start)) * width
}

export function ganttXToDate(
  x: number,
  range: GanttRange,
  width: number,
  scale?: GanttTimeScale,
): Date {
  const [start, end] = times(range, false)
  positive(width, 'Gantt width')
  if (!Number.isFinite(x)) throw new RangeError('Gantt position must be finite')
  const date = new Date(
    scale
      ? scale.restore(
          scale.project(start) + (x / width) * scale.duration(range),
          x === width,
        )
      : start + (x / width) * (end - start),
  )
  if (!Number.isFinite(date.getTime()))
    throw new RangeError('Gantt date must be finite')
  return date
}

/** Regular elapsed-time ticks shared by the schedule and instant-card axes. */
export function ganttTimeTicks(
  range: GanttRange,
  count: number,
  timeZone: string,
): Date[] {
  const [start, end] = times(range, false)
  // Align regular elapsed ticks to the display zone at the start of the range.
  const offset = fromDate(range.start, timeZone).offset
  // The schedule labels have minute precision even at the closest zoom.
  const minuteCount = Math.max(1, Math.floor((end - start) / 60000))
  return scaleUtc()
    .domain([new Date(start + offset), new Date(end + offset)])
    .ticks(Math.min(count, minuteCount))
    .map((date) => new Date(date.getTime() - offset))
    .filter((date) => date.getTime() < end)
}

/** Anchor the local date at the first visible instant of each day. */
export function visibleTimeTicks(
  range: GanttRange,
  count: number,
  zone: string,
  scale: GanttTimeScale,
) {
  const duration = scale.duration(range)
  const ticks: {
    date: Date
    fraction: number
    grid: number
    dayStart: boolean
  }[] = []
  let lastDay = ''
  for (const span of scale.visible(range)) {
    const allotted = (scale.duration(span) / duration) * count
    const dates = ganttTimeTicks(span, Math.max(1, Math.round(allotted)), zone)
    const candidates = new Set([+span.start, ...dates.map(Number)])
    // A continuous stretch can include midnight between two regular ticks.
    if (scale.duration(span) <= count * 86400000) {
      let day = toCalendarDate(fromDate(span.start, zone)).add({ days: 1 })
      while (+day.toDate(zone) < +span.end) {
        candidates.add(+day.toDate(zone))
        day = day.add({ days: 1 })
      }
    }
    for (const time of [...candidates].sort((a, b) => a - b)) {
      const date = new Date(time)
      const day = toCalendarDate(fromDate(date, zone)).toString()
      const dayStart = day !== lastDay
      lastDay = day
      const fraction = ganttDateToX(date, range, 1, scale)
      // Preserve dates in preference to intervening hour labels.
      const previous = ticks.at(-1)
      if (previous && (fraction - previous.fraction) * (count + 1) < 1) {
        if (!dayStart || previous.dayStart) continue
        ticks.pop()
      }
      ticks.push({ date, fraction, grid: fraction, dayStart })
    }
  }
  return ticks
}

/** Geometry for instant cards. Sequential columns preserve distinct instants. */
export function ganttCardScale(
  intervals: readonly GanttInterval[],
  range: GanttRange,
  viewportWidth: number,
  cardWidth: number,
  inset: number,
  scale: 'sequential' | 'actual',
) {
  const sequential = scale === 'sequential'
  const dates = [
    ...new Set(intervals.map((interval) => interval.start.getTime())),
  ].sort((a, b) => a - b)
  const indices = new Map(dates.map((date, index) => [date, index]))
  const columnMinimum = cardWidth + 2 * inset
  const width = Math.max(
    viewportWidth,
    columnMinimum * (sequential ? Math.max(1, dates.length) : 2),
  )
  const columnWidth = width / Math.max(1, dates.length)
  const timeWidth = Math.max(1, width - columnMinimum)
  const x = (date: Date) =>
    sequential
      ? ((indices.get(date.getTime()) ?? 0) + 0.5) * columnWidth - cardWidth / 2
      : inset + ganttDateToX(date, range, timeWidth)
  const ticks = sequential
    ? dates.map((time, index) => ({
        date: new Date(time),
        fraction: ((index + 0.5) * columnWidth) / width,
        grid: (index * columnWidth) / width,
      }))
    : []
  return { width, cardWidth, inset, x, ticks }
}

export interface GanttIntervalGeometry {
  x: number
  width: number
  milestone: boolean
  clippedStart: boolean
  clippedEnd: boolean
}

export function ganttIntervalGeometry(
  interval: GanttRange,
  range: GanttRange,
  width: number,
  scale?: GanttTimeScale,
): GanttIntervalGeometry | null {
  const [start, end] = times(interval)
  const [low, high] = times(range, false)
  positive(width, 'Gantt width')
  const milestone = start === end
  if (milestone ? start < low || start >= high : end <= low || start >= high)
    return null
  if (scale) {
    const left = scale.project(Math.max(start, low))
    const right = scale.project(Math.min(end, high))
    if (
      !scale.duration(range) ||
      (milestone ? scale.restore(left) !== start : right <= left)
    )
      return null
    return {
      x: ((left - scale.project(low)) / scale.duration(range)) * width,
      width: ((right - left) / scale.duration(range)) * width,
      milestone,
      clippedStart: start < low,
      clippedEnd: end > high,
    }
  }
  return {
    x: ((Math.max(start, low) - low) / (high - low)) * width,
    width:
      ((Math.min(end, high) - Math.max(start, low)) / (high - low)) * width,
    milestone,
    clippedStart: start < low,
    clippedEnd: end > high,
  }
}

type Span<T> = { start: number; end: number; value: T; order: number }
type Tree<T> = {
  span: Span<T>
  maxEnd: number
  left?: Tree<T>
  right?: Tree<T>
}

function buildTree<T>(spans: Span<T>[]): Tree<T> | undefined {
  spans.sort((a, b) => a.start - b.start || a.order - b.order)
  function build(low: number, high: number): Tree<T> | undefined {
    if (low >= high) return undefined
    const middle = (low + high) >>> 1
    const span = spans[middle]!
    const left = build(low, middle)
    const right = build(middle + 1, high)
    return {
      span,
      left,
      right,
      maxEnd: Math.max(
        span.end,
        left?.maxEnd ?? -Infinity,
        right?.maxEnd ?? -Infinity,
      ),
    }
  }
  return build(0, spans.length)
}

function queryTree<T>(
  tree: Tree<T> | undefined,
  low: number,
  high: number,
  visit: (value: Span<T>) => void,
): void {
  if (!tree || tree.maxEnd < low) return
  queryTree(tree.left, low, high, visit)
  if (tree.span.start > high) return
  if (tree.span.end >= low) visit(tree.span)
  queryTree(tree.right, low, high, visit)
}

export interface GanttIntervalIndex {
  readonly byId: ReadonlyMap<string, GanttInterval>
  readonly byRow: ReadonlyMap<string, readonly GanttInterval[]>
  queryBaselines(rowId: string, start: Date, end: Date): GanttInterval[]
  query(rowId: string, start: Date, end: Date): GanttInterval[]
}

type IntervalSnapshot = {
  interval: GanttInterval
  id: string
  start: number
  end: number
  baselineStart: number | undefined
  baselineEnd: number | undefined
}
type IndexedIntervalRow = {
  intervals: readonly GanttInterval[]
  snapshots: readonly IntervalSnapshot[]
  tree: Tree<GanttInterval> | undefined
  baselineTree: Tree<GanttInterval> | undefined
  generation: number
  cursor: number
  pendingIntervals?: GanttInterval[]
  pendingSnapshots?: IntervalSnapshot[]
}

/** Scan accepted arrays for edits; returned views share the retained row cache. */
export function createGanttIntervalIndexer(
  getRowId: (interval: GanttInterval) => string = (interval) => interval.rowId,
) {
  const rows = new Map<string, IndexedIntervalRow>()
  const byRow = new Map<string, readonly GanttInterval[]>()
  let generation = 0
  let order: string[] = []
  return (intervals: readonly GanttInterval[]): GanttIntervalIndex => {
    generation++
    const byId = new Map<string, GanttInterval>()
    const nextOrder: string[] = []
    let reordered = false
    try {
      for (const interval of intervals) {
        if (byId.has(interval.id))
          throw new Error(`Duplicate Gantt interval id: ${interval.id}`)
        byId.set(interval.id, interval)
        const rowId = getRowId(interval)
        let row = rows.get(rowId)
        if (!row) {
          row = {
            intervals: [],
            snapshots: [],
            tree: undefined,
            baselineTree: undefined,
            generation: 0,
            cursor: 0,
          }
          rows.set(rowId, row)
        }
        if (row.generation !== generation) {
          row.generation = generation
          row.cursor = 0
          row.pendingIntervals = row.pendingSnapshots = undefined
          reordered ||= order[nextOrder.length] !== rowId
          nextOrder.push(rowId)
        }
        const position = row.cursor++
        const [start, end] = times(interval)
        const baseline = interval.baseline
          ? times(interval.baseline)
          : undefined
        const baselineStart = baseline?.[0]
        const baselineEnd = baseline?.[1]
        const saved = row.snapshots[position]
        const unchanged =
          saved?.interval === interval &&
          saved.id === interval.id &&
          saved.start === start &&
          saved.end === end &&
          saved.baselineStart === baselineStart &&
          saved.baselineEnd === baselineEnd
        if (!unchanged || row.pendingIntervals) {
          row.pendingIntervals ??= row.intervals.slice(0, position)
          row.pendingSnapshots ??= row.snapshots.slice(0, position)
          row.pendingIntervals.push(interval)
          row.pendingSnapshots.push(
            unchanged
              ? saved
              : {
                  interval,
                  id: interval.id,
                  start,
                  end,
                  baselineStart,
                  baselineEnd,
                },
          )
        }
      }
    } catch (error) {
      // Failed input must not retain newly staged rows or replacement records.
      for (const rowId of nextOrder) {
        const row = rows.get(rowId)!
        row.pendingIntervals = row.pendingSnapshots = undefined
        if (!byRow.has(rowId)) rows.delete(rowId)
      }
      throw error
    }
    // Validation above finishes before any published row index changes.
    for (const [rowId, row] of rows) {
      if (row.generation !== generation) {
        rows.delete(rowId)
        byRow.delete(rowId)
        continue
      }
      if (row.cursor !== row.intervals.length && !row.pendingIntervals) {
        row.pendingIntervals = row.intervals.slice(0, row.cursor)
        row.pendingSnapshots = row.snapshots.slice(0, row.cursor)
      }
      if (!row.pendingIntervals) continue
      const snapshots = row.pendingSnapshots!
      const spans: Span<GanttInterval>[] = []
      const baselines: Span<GanttInterval>[] = []
      snapshots.forEach((snapshot, order) => {
        spans.push({
          start: snapshot.start,
          end: snapshot.end,
          value: snapshot.interval,
          order,
        })
        if (snapshot.baselineStart !== undefined)
          baselines.push({
            start: snapshot.baselineStart,
            end: snapshot.baselineEnd!,
            value: snapshot.interval,
            order,
          })
      })
      row.intervals = row.pendingIntervals
      row.snapshots = snapshots
      row.tree = buildTree(spans)
      row.baselineTree = buildTree(baselines)
      row.pendingIntervals = row.pendingSnapshots = undefined
      byRow.set(rowId, row.intervals)
    }
    if (reordered) {
      byRow.clear()
      for (const rowId of nextOrder)
        byRow.set(rowId, rows.get(rowId)!.intervals)
    }
    order = nextOrder
    function query(rowId: string, start: Date, end: Date, baseline: boolean) {
      const [low, high] = times({ start, end }, false)
      const result: GanttInterval[] = []
      const row = rows.get(rowId)
      queryTree(baseline ? row?.baselineTree : row?.tree, low, high, (span) => {
        if (
          span.start === span.end
            ? span.start >= low && span.start < high
            : span.end > low && span.start < high
        )
          result.push(span.value)
      })
      return result
    }
    return {
      byId,
      byRow,
      query: (rowId, start, end) => query(rowId, start, end, false),
      queryBaselines: (rowId, start, end) => query(rowId, start, end, true),
    }
  }
}

/** Build an independent index for callers that do not retain update state. */
export function createGanttIntervalIndex(
  intervals: readonly GanttInterval[],
  getRowId: (interval: GanttInterval) => string = (interval) => interval.rowId,
): GanttIntervalIndex {
  return createGanttIntervalIndexer(getRowId)(intervals)
}

export interface GanttDependencyIndex {
  readonly rowIndices: ReadonlyMap<string, number>
  /** Inclusive row indices (or supplied pixel positions). Crossing edges are included even with both endpoints offscreen. */
  query(firstRow: number, lastRow: number): GanttDependency[]
}

/** One indexed span per connector, independent of the number of rows it crosses. */
export function createGanttDependencyIndex(
  dependencies: readonly GanttDependency[],
  intervals: GanttIntervalIndex,
  visibleRows: readonly GanttFlatRow[],
  intervalPositions?: ReadonlyMap<string, number>,
): GanttDependencyIndex {
  const rowIndices = new Map(
    visibleRows.map((entry, index) => [entry.row.id, index]),
  )
  const ids = new Set<string>()
  const spans: Span<GanttDependency>[] = []
  dependencies.forEach((dependency, order) => {
    if (ids.has(dependency.id))
      throw new Error(`Duplicate Gantt dependency id: ${dependency.id}`)
    ids.add(dependency.id)
    const source = intervals.byId.get(dependency.from)
    const target = intervals.byId.get(dependency.to)
    const from =
      source &&
      (intervalPositions
        ? intervalPositions.get(source.id)
        : rowIndices.get(source.rowId))
    const to =
      target &&
      (intervalPositions
        ? intervalPositions.get(target.id)
        : rowIndices.get(target.rowId))
    // A filtered or collapsed endpoint has no visible row geometry.
    if (from === undefined || to === undefined) return
    if (!Number.isFinite(from) || !Number.isFinite(to))
      throw new RangeError('Gantt dependency positions must be finite')
    spans.push({
      start: Math.min(from, to),
      end: Math.max(from, to),
      value: dependency,
      order,
    })
  })
  const tree = buildTree(spans)
  return dependencyIndexView(rowIndices, tree)
}

// Keep the retained query independent of the build's interval records.
function dependencyIndexView(
  rowIndices: ReadonlyMap<string, number>,
  tree: Tree<GanttDependency> | undefined,
): GanttDependencyIndex {
  return {
    rowIndices,
    query(firstRow, lastRow) {
      if (
        !Number.isFinite(firstRow) ||
        !Number.isFinite(lastRow) ||
        lastRow < firstRow
      )
        return []
      const result: GanttDependency[] = []
      queryTree(tree, firstRow, lastRow, (span) => result.push(span.value))
      return result
    },
  }
}

export interface GanttViewport {
  x: number
  y: number
  width: number
  height: number
}
type Point = { x: number; y: number }

/** Clip an orthogonal connector segment without inventing offscreen endpoints. */
function clipSegment(
  a: Point,
  b: Point,
  view: GanttViewport,
): [Point, Point] | null {
  let low = 0
  let high = 1
  const dx = b.x - a.x
  const dy = b.y - a.y
  const bounds = [
    [-dx, a.x - view.x],
    [dx, view.x + view.width - a.x],
    [-dy, a.y - view.y],
    [dy, view.y + view.height - a.y],
  ] as const
  for (const [p, q] of bounds) {
    if (p === 0) {
      if (q < 0) return null
      continue
    }
    const t = q / p
    if (p < 0) low = Math.max(low, t)
    else high = Math.min(high, t)
    if (low > high) return null
  }
  if (low === high || (dx === 0 && dy === 0)) return null
  return [
    { x: a.x + low * dx, y: a.y + low * dy },
    { x: a.x + high * dx, y: a.y + high * dy },
  ]
}

export function ganttDependencyPath(
  dependency: GanttDependency,
  intervals: GanttIntervalIndex,
  rowIndices: ReadonlyMap<string, number>,
  range: GanttRange,
  width: number,
  rowHeight: number,
  viewport: GanttViewport,
  intervalCenters?: ReadonlyMap<string, number>,
  cards?: { x: (date: Date) => number; cardWidth: number },
  scale?: GanttTimeScale,
): string | null {
  times(range, false)
  positive(width, 'Gantt width')
  positive(rowHeight, 'Gantt row height')
  if (
    ![viewport.x, viewport.y, viewport.width, viewport.height].every(
      Number.isFinite,
    ) ||
    viewport.width <= 0 ||
    viewport.height <= 0
  )
    return null
  const source = intervals.byId.get(dependency.from)
  const target = intervals.byId.get(dependency.to)
  if (!source || !target) return null
  if (
    scale &&
    (!scale.duration(range) ||
      (source.start < source.end && !scale.duration(source)) ||
      (target.start < target.end && !scale.duration(target)))
  )
    return null
  const sourceRow = rowIndices.get(source.rowId)
  const targetRow = rowIndices.get(target.rowId)
  if (sourceRow === undefined || targetRow === undefined) return null
  const a = {
    x: cards
      ? cards.x(source.start) + cards.cardWidth
      : ganttDateToX(source.end, range, width, scale),
    y: intervalCenters?.get(source.id) ?? (sourceRow + 0.5) * rowHeight,
  }
  const b = {
    x: cards
      ? cards.x(target.start)
      : ganttDateToX(target.start, range, width, scale),
    y: intervalCenters?.get(target.id) ?? (targetRow + 0.5) * rowHeight,
  }
  const middle = (a.x + b.x) / 2
  const stub = Math.min(8, rowHeight / 4)
  // A midpoint behind the source end crosses endpoint bars. Leave each end
  // outward instead, and join in the gap between packed lanes. Other bars are
  // occluders in the renderer; routing never scans the interval collection.
  const corridor = a.y + (b.y < a.y ? -1 : 1) * (rowHeight / 2)
  const points =
    b.x - a.x >= stub * 2
      ? [a, { x: middle, y: a.y }, { x: middle, y: b.y }, b]
      : [
          a,
          { x: a.x + stub, y: a.y },
          { x: a.x + stub, y: corridor },
          { x: b.x - stub, y: corridor },
          { x: b.x - stub, y: b.y },
          b,
        ]
  const parts: string[] = []
  let last: { x: number; y: number } | undefined
  for (let i = 1; i < points.length; i++) {
    const segment = clipSegment(points[i - 1]!, points[i]!, viewport)
    if (segment) {
      const [start, end] = segment
      if (!cards || !last || last.x !== start.x || last.y !== start.y)
        parts.push(`M${start.x},${start.y}`)
      parts.push(`L${end.x},${end.y}`)
      last = end
    }
  }
  return parts.length ? parts.join(' ') : null
}

export interface GanttPackedInterval {
  interval: GanttInterval
  lane: number
}

/** Stable chronological packing. Each item occupies the first available ending lane. */
export function packGanttIntervals(
  intervals: readonly GanttInterval[],
  span: (interval: GanttInterval) => readonly [number, number] = times,
): GanttPackedInterval[] {
  const ordered = intervals.map((interval) => ({
    interval,
    times: span(interval),
  }))
  ordered.sort(
    (a, b) =>
      a.times[0] - b.times[0] ||
      a.times[1] - b.times[1] ||
      (a.interval.id < b.interval.id
        ? -1
        : a.interval.id > b.interval.id
          ? 1
          : 0),
  )
  type LaneEnd = { end: number; lane: number; milestone: boolean }
  const heap: LaneEnd[] = []
  let nextLane = 0
  const result: GanttPackedInterval[] = []
  const before = (a: LaneEnd, b: LaneEnd) =>
    a.end < b.end ||
    (a.end === b.end &&
      (Number(a.milestone) < Number(b.milestone) ||
        (a.milestone === b.milestone && a.lane < b.lane)))
  for (const item of ordered) {
    const [start, end] = item.times
    let lane: number
    if (
      heap[0] &&
      (heap[0].end < start || (heap[0].end === start && !heap[0].milestone))
    ) {
      lane = heap[0].lane
      const last = heap.pop()!
      if (heap.length) {
        heap[0] = last
        let i = 0
        while (true) {
          const left = i * 2 + 1
          const right = left + 1
          let smallest = i
          if (heap[left] && before(heap[left], heap[smallest]!)) smallest = left
          if (heap[right] && before(heap[right], heap[smallest]!))
            smallest = right
          if (smallest === i) break
          const old = heap[i]!
          heap[i] = heap[smallest]!
          heap[smallest] = old
          i = smallest
        }
      }
    } else lane = nextLane++
    // Coincident milestones occupy separate lanes without adding an artificial duration.
    const entry = { end, lane, milestone: start === end }
    heap.push(entry)
    let i = heap.length - 1
    while (i > 0) {
      const parent = (i - 1) >>> 1
      if (!before(entry, heap[parent]!)) break
      heap[i] = heap[parent]!
      i = parent
    }
    heap[i] = entry
    result.push({ interval: item.interval, lane })
  }
  return result
}
