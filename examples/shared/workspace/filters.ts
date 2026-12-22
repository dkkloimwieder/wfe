import { matchesReferenceFilter } from '@wfe/components/table/column-filters'
import { scalarText } from '../scalarText'
export const sortText = (left: unknown, right: unknown) =>
  scalarText(left).localeCompare(scalarText(right))

export const filterText = (value: unknown, filter: unknown) =>
  scalarText(value).toLowerCase().includes(scalarText(filter).toLowerCase())
export function numericValue(value: unknown) {
  if (typeof value === 'number') return value
  return typeof value === 'string' && value.trim() ? Number(value) : NaN
}
export function filterNumber(value: unknown, filter: unknown) {
  if (!filter || typeof filter !== 'object' || !('operator' in filter))
    return true
  if (filter.operator !== 'between') return true
  const number = numericValue(value)
  return (
    Number.isFinite(number) &&
    (!('min' in filter) ||
      typeof filter.min !== 'number' ||
      number >= filter.min) &&
    (!('max' in filter) ||
      typeof filter.max !== 'number' ||
      number <= filter.max)
  )
}
export function filterDate(value: unknown, filter: unknown) {
  if (!filter || typeof filter !== 'object') return true
  const date = new Date(scalarText(value))
  if (!Number.isFinite(date.getTime())) return false
  const day =
    typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
      ? value
      : [
          String(date.getFullYear()).padStart(4, '0'),
          String(date.getMonth() + 1).padStart(2, '0'),
          String(date.getDate()).padStart(2, '0'),
        ].join('-')
  return (
    (!('start' in filter) ||
      typeof filter.start !== 'string' ||
      day >= filter.start) &&
    (!('end' in filter) || typeof filter.end !== 'string' || day <= filter.end)
  )
}
export const filterRecordText = (value: unknown, filter: unknown) =>
  Array.isArray(filter)
    ? matchesReferenceFilter(value, filter)
    : filterText(value, filter)
export const filterChoice = (value: unknown, filter: unknown) =>
  typeof filter === 'object' &&
  filter !== null &&
  'values' in filter &&
  Array.isArray(filter.values) &&
  filter.values.includes(scalarText(value))
export const sortNumber = (left: unknown, right: unknown) =>
  Number(left ?? 0) - Number(right ?? 0)

export function columnBehavior(
  kind:
    | 'text'
    | 'date'
    | 'number'
    | 'reference'
    | 'choice'
    | 'status'
    | 'boolean'
    | undefined,
  total = false,
) {
  const aggregation =
    kind === 'number'
      ? ({ type: 'number', default: total ? 'sum' : 'none' } as const)
      : kind === 'date'
        ? ({ type: 'date', default: 'range' } as const)
        : ({
            type: kind === 'text' ? 'text' : 'record',
            default: 'none',
          } as const)
  const sortFn = kind === 'number' ? sortNumber : sortText
  const filterFn =
    kind === 'choice' || kind === 'status'
      ? filterChoice
      : kind === 'number'
        ? filterNumber
        : kind === 'date'
          ? filterDate
          : kind === 'text'
            ? filterText
            : kind === 'boolean'
              ? (value: unknown, filter: unknown) => value === filter
              : filterRecordText
  return { aggregation, sortFn, filterFn }
}
