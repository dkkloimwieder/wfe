import { createSignal, createMemo, Show, onSettled, untrack } from 'solid-js'
import { Button } from '@wfe/components/fields'
import type { JSX } from '@solidjs/web'
import {
  Gantt,
  type GanttRow,
  type GanttProps,
  type GanttRange,
  type GanttDependency,
  type GanttInterval,
} from '@wfe/components/gantt'
import './timeline.css'

export function createTimelineRange<
  Model extends { range: GanttRange; initialRange?: GanttRange },
>(
  model: () => Model,
  actual: () => boolean = () => true,
  filtered: () => boolean = () => false,
  resultKey: () => unknown = () => model().range,
  initial?: GanttRange,
) {
  // A window without a range shows the full extent and grows with it.
  type Window = {
    key: unknown
    range?: GanttRange
  }
  // A filtered result has its own extent. Keep the user's original zoom and position.
  // A schedule receives its first result key when its bookings arrive.
  const first = createMemo<unknown>((key) => key ?? (initial && resultKey()))
  const original = createSignal<Window | undefined>(
    () => initial && { key: first(), range: initial },
  )
  const result = createSignal<Window>()
  const current = () => (filtered() ? result : original)
  function change(range: GanttRange) {
    const [, setWindow] = current()
    const { range: extent, initialRange } = model()
    const shows = (other?: GanttRange) =>
      !!other && +range.start === +other.start && +range.end === +other.end
    if (shows(extent)) setWindow({ key: resultKey() })
    else if (shows(initialRange)) setWindow(undefined)
    else setWindow({ key: resultKey(), range })
  }
  return {
    range() {
      const [window] = current()
      const selected = window()
      return actual() && selected && selected.key === resultKey()
        ? (selected.range ?? model().range)
        : (model().initialRange ?? model().range)
    },
    change,
    Fit: () => {
      return (
        <Button onClick={() => change(model().range)}>Fit time range</Button>
      )
    },
  }
}

export function WorkspaceTimeline<T>(props: {
  label: string
  rowHeading: string
  timeZone: string
  model: {
    rows: GanttRow[]
    groups: string[]
    intervals: GanttInterval[]
    owners: Map<string, T>
    rowIntervals?: ReadonlyMap<string, string>
    dependencies: GanttDependency[]
    range: GanttRange
    initialRange?: GanttRange
  }
  window?: ReturnType<typeof createTimelineRange>
  expanded?: string[]
  onExpand?: (ids: string[]) => void
  compactBars?: boolean
  fitIfEmpty?: boolean
  allDependencies?: boolean
  calendar?: (
    range: GanttRange,
    expanded: ReadonlySet<string>,
  ) => {
    rows: GanttRow[]
    hiddenPeriods?: readonly GanttRange[]
  }
  toolbar?: JSX.Element
  renderWorkspace?: GanttProps['renderWorkspace']
  filtered?: boolean
  resultsHeaderAction?: JSX.Element
  legend?: JSX.Element
  /** Lies over the chart while the application loads other data. */
  overlay?: JSX.Element
  renderRow?: (row: GanttRow) => JSX.Element
  formatTime?: (date: Date, dayStart?: boolean) => string
  renderInterval?: (interval: GanttInterval, owner: T) => JSX.Element
  tooltip: (owner: T) => JSX.Element
  onActivate: (owner: T) => void
  related?: (owner: T) => string[]
}) {
  const time =
    untrack(() => props.window) ??
    createTimelineRange(
      () => props.model,
      undefined,
      () => !!props.filtered,
    )
  let timeline: HTMLDivElement | undefined
  const initial = untrack(() => (props.fitIfEmpty ? props.model : undefined))
  onSettled(() => {
    if (!initial?.intervals.length) return
    // Measure the actual first screen, excluding virtual rows below the fold.
    requestAnimationFrame(() => {
      const scroll = timeline?.querySelector('.ui-gantt-scroll')
      if (!scroll?.isConnected || time.range() !== initial.initialRange) return
      const bottom = scroll.getBoundingClientRect().bottom
      for (const bar of scroll.querySelectorAll('[data-interval]'))
        if (bar.getBoundingClientRect().top < bottom) return
      time.change(initial.range)
    })
  })
  const [collapsed, setCollapsed] = createSignal(new Set<string>())
  const expanded = createMemo(
    () =>
      props.expanded ?? props.model.groups.filter((id) => !collapsed().has(id)),
  )
  function expand(ids: string[]) {
    if (props.onExpand) return props.onExpand(ids)
    const next = new Set(collapsed())
    const open = new Set(ids)
    for (const id of props.model.groups) {
      if (open.has(id)) next.delete(id)
      else next.add(id)
    }
    setCollapsed(next)
  }
  const calendar = createMemo(() =>
    props.calendar?.(time.range(), new Set(expanded())),
  )
  const [selected, setSelected] = createSignal<string>()
  const [preview, setPreview] = createSignal<string>()
  const [hovered, setHovered] = createSignal<string>()
  const [focused, setFocused] = createSignal<string>()
  function intervalId(element: EventTarget | null) {
    if (!(element instanceof Element)) return undefined
    const id = element.closest<HTMLElement>('[data-interval]')?.dataset.interval
    if (id || !props.model.rowIntervals) return id
    const row = element.closest<HTMLElement>('[data-row]')?.dataset.row
    return row && props.model.rowIntervals.get(row)
  }
  const owner = (id?: string) => props.model.owners.get(id ?? '')
  const previewIds = createMemo(() => {
    const record = owner(preview())
    if (!record) return undefined
    if (props.related) return new Set(props.related(record))
    const ids = new Set<string>()
    for (const [id, entry] of props.model.owners)
      if (entry === record) ids.add(id)
    return ids
  })
  const selectedIds = createMemo(() => {
    const id = selected()
    const record = owner(id)
    return id && record ? (props.related?.(record) ?? [id]) : []
  })
  function select(ids: string[]) {
    // A replacement selects one segment. Removing a segment from a highlighted
    // order with Shift+S clears that order.
    const removed = ids.length !== 1 && ids.length < selectedIds().length
    setSelected(removed ? undefined : ids.at(-1))
  }
  // The order under the pointer or focus, together with the selected order.
  const activeIds = createMemo(() => {
    const ids = new Set(selectedIds())
    for (const id of [focused(), preview() ?? hovered()]) {
      const entry = owner(id)
      if (entry) for (const part of props.related?.(entry) ?? []) ids.add(part)
    }
    return ids
  })
  const highlighted = createMemo(() => {
    if (!props.allDependencies || !props.related) return undefined
    const ids = activeIds()
    return new Set(
      props.model.dependencies
        .filter((d) => ids.has(d.from) || ids.has(d.to))
        .map((d) => d.id),
    )
  })
  const dependencies = createMemo(() => {
    if (props.allDependencies) return props.model.dependencies
    if (props.related) {
      const ids = activeIds()
      return props.model.dependencies.filter(
        (d) => ids.has(d.from) || ids.has(d.to),
      )
    }
    const active =
      owner(preview()) ??
      owner(hovered()) ??
      owner(focused()) ??
      owner(selected())
    return active
      ? props.model.dependencies.filter(
          (d) => owner(d.from) === active || owner(d.to) === active,
        )
      : []
  })
  return (
    <div
      ref={timeline}
      class="planning-timeline"
      onPointerOver={(e) => setHovered(intervalId(e.target))}
      onPointerOut={(e) => setHovered(intervalId(e.relatedTarget))}
      onFocusIn={(e) => setFocused(intervalId(e.target))}
      onFocusOut={(e) => setFocused(intervalId(e.relatedTarget))}
    >
      <Gantt
        label={props.label}
        rowHeading={props.rowHeading}
        height="100%"
        timeZone={props.timeZone}
        rows={calendar()?.rows ?? props.model.rows}
        intervals={props.model.intervals}
        compactBars={props.compactBars}
        dependencyArrows={props.related !== undefined}
        dependencies={dependencies()}
        highlightedDependencyIds={highlighted()}
        highlightedIntervalIds={previewIds()}
        onPreviewChange={setPreview}
        hiddenPeriods={calendar()?.hiddenPeriods}
        expandedIds={expanded()}
        onExpandedChange={expand}
        selectedIds={selectedIds()}
        onSelectionChange={select}
        range={time.range()}
        onRangeChange={time.change}
        renderWorkspace={props.renderWorkspace}
        resultsHeaderAction={props.resultsHeaderAction}
        toolbar={
          <>
            <time.Fit />
            {props.toolbar}
          </>
        }
        formatTime={props.formatTime}
        renderRow={props.renderRow}
        renderInterval={(interval) =>
          props.renderInterval?.(interval, owner(interval.id)!) ??
          interval.label
        }
        interactiveDetails
        renderIntervalTooltip={(interval: GanttInterval) =>
          props.tooltip(owner(interval.id)!)
        }
        onActivate={(interval) => props.onActivate(owner(interval.id)!)}
      />
      <Show when={props.legend}>
        {(legend) => <div class="planning-legend">{legend()}</div>}
      </Show>
      {props.overlay}
    </div>
  )
}
