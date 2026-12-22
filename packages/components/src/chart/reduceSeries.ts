import type { ChartContinuousValue } from '../vendor/charts/charts-core/src/types'

export interface ReduceSeriesOptions<T> {
  x: (row: T) => ChartContinuousValue
  y: (row: T) => number | null | undefined
  series?: (row: T) => unknown
  window: readonly [ChartContinuousValue, ChartContinuousValue]
  /** Width of the plot in CSS pixels. */
  width: number
  /** Optional projection for a non-linear x scale. */
  mapX?: (value: ChartContinuousValue) => number
}

/**
 * Keep the source rows at the first, minimum, maximum and last positions in
 * each pixel column. Input must be sorted by x within each series.
 */
export function reduceSeries<T>(
  data: readonly T[],
  options: ReduceSeriesOptions<T>,
): T[] {
  const { x, y, series, window, width, mapX } = options
  const low = Math.min(+window[0], +window[1])
  const high = Math.max(+window[0], +window[1])
  if (
    !Number.isFinite(low) ||
    !Number.isFinite(high) ||
    !(width > 0) ||
    !Number.isFinite(width)
  )
    return []

  const column = (row: T) =>
    Math.floor(
      mapX
        ? mapX(x(row))
        : high === low
          ? 0
          : ((+x(row) - low) / (high - low)) * width,
    )
  const groups: readonly (readonly number[])[] | undefined = series
    ? groupIndices(data, series)
    : undefined
  const selected: number[] = []

  function reduce(length: number, indexAt: (index: number) => number) {
    const rowAt = (index: number) => data[indexAt(index)]!
    const bound = (value: number, upper: boolean) => {
      let first = 0
      let last = length
      while (first < last) {
        const mid = Math.floor((first + last) / 2)
        const coordinate = +x(rowAt(mid))
        if (coordinate < value || (upper && coordinate === value))
          first = mid + 1
        else last = mid
      }
      return first
    }
    const start = bound(low, false)
    const end = bound(high, true)
    if (start > 0) selected.push(indexAt(start - 1))

    let first = -1
    let last = -1
    let minimum = -1
    let maximum = -1
    let minValue = Infinity
    let maxValue = -Infinity
    let pixel = NaN
    let gap = false

    function flush() {
      if (first < 0) return
      const indices = [first, minimum, maximum, last].sort((a, b) => a - b)
      let previous = -1
      for (const index of indices) {
        if (index !== previous) selected.push(indexAt(index))
        previous = index
      }
      first = -1
      minValue = Infinity
      maxValue = -Infinity
    }

    for (let index = start; index < end; index++) {
      const row = rowAt(index)
      const value = y(row)
      if (value == null || !Number.isFinite(value)) {
        flush()
        if (!gap) selected.push(indexAt(index))
        gap = true
        continue
      }
      gap = false
      const nextPixel = column(row)
      if (nextPixel !== pixel) flush()
      pixel = nextPixel
      if (first < 0) first = index
      last = index
      if (value < minValue) {
        minimum = index
        minValue = value
      }
      if (value > maxValue) {
        maximum = index
        maxValue = value
      }
    }
    flush()
    if (end < length) selected.push(indexAt(end))
  }

  if (groups) {
    for (const indices of groups)
      reduce(indices.length, (index) => indices[index]!)
    selected.sort((a, b) => a - b)
  } else {
    reduce(data.length, (index) => index)
  }
  return selected.map((index) => data[index]!)
}

function groupIndices<T>(data: readonly T[], series: (row: T) => unknown) {
  const groups = new Map<unknown, number[]>()
  for (let index = 0; index < data.length; index++) {
    const key = series(data[index]!)
    const group = groups.get(key)
    if (group) group.push(index)
    else groups.set(key, [index])
  }
  return [...groups.values()]
}
