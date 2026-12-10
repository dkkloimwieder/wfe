import type {
  NativeAggregate,
  NativeAggregateChoice,
  NativeAggregationFn,
  NativeColumnAggregation,
  NativeGroupAggregations,
} from './types'
import { parseDate } from '../../utils/date'

const aggregateDefaults = {
  number: ['sum', 'min', 'max', 'mean', 'median'],
  date: ['range', 'earliest', 'latest'],
  text: ['distinct'],
  record: ['distinct'],
} as const satisfies Record<
  NativeColumnAggregation['type'],
  readonly NativeAggregate[]
>

export function allowedAggregates(
  configuration: NativeColumnAggregation,
): readonly NativeAggregate[] {
  return configuration.allowed ?? aggregateDefaults[configuration.type]
}

export function isAggregateChoice(
  value: unknown,
): value is NativeAggregateChoice {
  return (
    value === 'none' ||
    Object.values(aggregateDefaults).some((choices: readonly unknown[]) =>
      choices.includes(value),
    )
  )
}

export function columnAggregateChoice(
  column: {
    id: string
    aggregation?: NativeColumnAggregation
    aggregationFn?: unknown
  },
  choices: Readonly<NativeGroupAggregations>,
): NativeAggregateChoice | undefined {
  const configuration = column.aggregation
  const selected = Object.hasOwn(choices, column.id)
    ? choices[column.id]
    : undefined
  if (!configuration) return column.aggregationFn ? undefined : selected
  const allowed = allowedAggregates(configuration)
  if (selected === 'none' || (selected && allowed.includes(selected)))
    return selected
  const fallback =
    configuration.default ?? aggregateDefaults[configuration.type][0]
  return fallback === 'none' || allowed.includes(fallback)
    ? fallback
    : (allowed[0] ?? 'none')
}

export function normalizeGroupAggregations(
  choices: Readonly<NativeGroupAggregations> | undefined,
  columns: Iterable<{
    id: string
    columnDef?: {
      aggregation?: NativeColumnAggregation
      aggregationFn?: unknown
    }
  }>,
): NativeGroupAggregations {
  if (!choices) return {}
  return Object.fromEntries(
    Array.from(columns).flatMap(({ id, columnDef }) => {
      const configuration = columnDef?.aggregation
      const choice = Object.hasOwn(choices, id) ? choices[id] : undefined
      return id !== '__proto__' &&
        columnDef &&
        isAggregateChoice(choice) &&
        (configuration
          ? choice === 'none' ||
            allowedAggregates(configuration).includes(choice)
          : !columnDef.aggregationFn)
        ? [[id, choice]]
        : []
    }),
  )
}

export function inferAggregateChoices(
  value: unknown,
  selected: NativeAggregateChoice | undefined,
): readonly NativeAggregate[] {
  if (typeof value === 'number') return aggregateDefaults.number
  if (value instanceof Date) return aggregateDefaults.date
  // A saved selection can load while the source is still empty.
  if (value === undefined && selected && selected !== 'none') {
    if (allowedAggregates({ type: 'number' }).includes(selected))
      return aggregateDefaults.number
    if (allowedAggregates({ type: 'date' }).includes(selected))
      return aggregateDefaults.date
  }
  return aggregateDefaults.text
}

export function captureGroupAggregations(
  choices: Readonly<NativeGroupAggregations>,
  columns: Iterable<{
    columnDef?: { id: string; aggregation?: NativeColumnAggregation }
  }>,
): NativeGroupAggregations {
  const saved: [string, NativeAggregateChoice][] = []
  for (const { columnDef } of columns) {
    if (!columnDef?.aggregation || Object.hasOwn(choices, columnDef.id))
      continue
    const choice = columnAggregateChoice(columnDef, choices)
    if (choice && choice !== 'none') saved.push([columnDef.id, choice])
  }
  return { ...Object.fromEntries(saved), ...choices }
}

function* numbers(values: Iterable<unknown>) {
  for (const value of values)
    if (typeof value === 'number' && Number.isFinite(value)) yield value
}

function empty(value: unknown) {
  return value == null || (typeof value === 'string' && !value.trim())
}

function numericRange(
  values: Iterable<unknown>,
): readonly [number, number] | undefined {
  let min: number | undefined
  let max: number | undefined
  for (const value of numbers(values)) {
    min = min === undefined ? value : Math.min(min, value)
    max = max === undefined ? value : Math.max(max, value)
  }
  return min === undefined ? undefined : [min, max!]
}

type DateValue = Date | string

function dateTime(value: unknown): number {
  if (value instanceof Date) return value.getTime()
  if (typeof value !== 'string' || !parseDate(value.slice(0, 10))) return NaN
  return value.length === 10 || value[10] === 'T' ? Date.parse(value) : NaN
}

function dateRange(
  values: Iterable<unknown>,
): readonly [DateValue, DateValue] | undefined {
  let first: DateValue | undefined
  let last: DateValue | undefined
  let minimum = Infinity
  let maximum = -Infinity
  for (const value of values) {
    const time = dateTime(value)
    if (!Number.isFinite(time)) continue
    if (time < minimum) {
      minimum = time
      first = value as DateValue
    }
    if (time > maximum) {
      maximum = time
      last = value as DateValue
    }
  }
  return first === undefined ? undefined : [first, last!]
}

function range(values: Iterable<unknown>) {
  // Preserve numeric range behavior when a numeric column contains stray dates.
  let minimum = Infinity
  let maximum = -Infinity
  function* dateValues() {
    for (const value of values) {
      if (typeof value === 'number' && Number.isFinite(value)) {
        minimum = Math.min(minimum, value)
        maximum = Math.max(maximum, value)
      } else if (minimum === Infinity) yield value
    }
  }
  const dates = dateRange(dateValues())
  return minimum === Infinity ? dates : ([minimum, maximum] as const)
}

/** Numeric functions ignore nonfinite and nonnumeric values. */
export const nativeAggregations = {
  count: (_values, { count }) => count,
  filled: (values) => {
    let count = 0
    for (const value of values) if (!empty(value)) count++
    return count
  },
  empty: (values) => {
    let count = 0
    for (const value of values) if (empty(value)) count++
    return count
  },
  distinct: (values) => {
    const unique = new Set<unknown>()
    for (const value of values) if (!empty(value)) unique.add(value)
    return unique.size
  },
  first: (values, context) => {
    if (context.getFirstValue) return context.getFirstValue()
    for (const value of values) return value
    return undefined
  },
  last: (values, context) => {
    if (context.getLastValue) return context.getLastValue()
    let result: unknown
    for (const value of values) result = value
    return result
  },
  range,
  earliest: (values) => dateRange(values)?.[0],
  latest: (values) => dateRange(values)?.[1],
  span: (values) => {
    const bounds = numericRange(values)
    return bounds ? bounds[1] - bounds[0] : undefined
  },
  median: (values) => {
    const sorted = Array.from(numbers(values)).sort((a, b) => a - b)
    if (!sorted.length) return undefined
    const middle = Math.floor(sorted.length / 2)
    return sorted.length % 2
      ? sorted[middle]
      : sorted[middle - 1]! / 2 + sorted[middle]! / 2
  },
  sum: (values) => {
    let total = 0
    for (const value of numbers(values)) total += value
    return total
  },
  min: (values) => {
    let result: number | undefined
    for (const value of numbers(values))
      result = result === undefined ? value : Math.min(result, value)
    return result
  },
  max: (values) => {
    let result: number | undefined
    for (const value of numbers(values))
      result = result === undefined ? value : Math.max(result, value)
    return result
  },
  mean: (values) => {
    let total = 0
    let count = 0
    for (const value of numbers(values)) {
      total += value
      count++
    }
    return count ? total / count : undefined
  },
} satisfies Record<string, NativeAggregationFn>
