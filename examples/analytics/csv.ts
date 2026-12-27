import { csvLine } from '../shared/csv.ts'
import type { QueryValue } from './types.ts'

export { csvLine }

export function toCsv(
  headers: ReadonlyArray<string>,
  rows: Iterable<ReadonlyArray<QueryValue | undefined>>,
): string {
  return csvLine(headers) + Array.from(rows, csvLine).join('')
}
