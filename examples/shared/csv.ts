type CsvValue = string | number | boolean | null | undefined

function field(value: CsvValue): string {
  const text = value == null ? '' : String(value)
  // Preserve numeric negatives. Treat formula-like strings as spreadsheet text.
  const safe =
    typeof value === 'string' && /^[\s]*[=+\-@\t\r]/.test(value)
      ? "'" + text
      : text
  return /[",\r\n]/.test(safe) ? '"' + safe.replaceAll('"', '""') + '"' : safe
}

export function csvLine(values: ReadonlyArray<CsvValue>): string {
  return values.map(field).join(',') + '\r\n'
}
