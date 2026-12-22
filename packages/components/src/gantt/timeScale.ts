import type { GanttRange } from './types'

type Gap = { start: number; end: number; position: number }

/** The two ends of a removed period share one visible coordinate. */
export function ganttTimeScale(periods: readonly GanttRange[]) {
  const gaps: Gap[] = []
  for (const period of [...periods].sort((a, b) => +a.start - +b.start)) {
    const start = +period.start
    const end = +period.end
    if (!Number.isFinite(start) || !Number.isFinite(end) || start >= end)
      throw new RangeError(
        'Hidden periods require a finite start before their end',
      )
    const last = gaps.at(-1)
    if (last && start <= last.end) last.end = Math.max(last.end, end)
    else
      gaps.push({
        start,
        end,
        position: start - (last ? last.end - last.position : 0),
      })
  }
  function preceding(
    value: number,
    key: 'start' | 'position',
    exclusive = false,
  ) {
    let low = 0
    let high = gaps.length
    while (low < high) {
      const mid = (low + high) >>> 1
      const point = gaps[mid]![key]
      if (point < value || (!exclusive && point === value)) low = mid + 1
      else high = mid
    }
    return gaps[low - 1]
  }
  function project(time: number) {
    const gap = preceding(time, 'start')
    return gap ? gap.position + Math.max(0, time - gap.end) : time
  }
  function restore(position: number, end = false) {
    const gap = preceding(position, 'position', end)
    return gap ? gap.end + (position - gap.position) : position
  }
  function duration(range: GanttRange) {
    return project(+range.end) - project(+range.start)
  }
  function visible(range: GanttRange) {
    const spans: GanttRange[] = []
    let start = +range.start
    for (const gap of gaps) {
      if (gap.end <= start) continue
      if (gap.start >= +range.end) break
      if (gap.start > start)
        spans.push({ start: new Date(start), end: new Date(gap.start) })
      start = gap.end
    }
    if (start < +range.end)
      spans.push({ start: new Date(start), end: range.end })
    return spans
  }
  return { project, restore, duration, visible }
}
export type GanttTimeScale = ReturnType<typeof ganttTimeScale>
