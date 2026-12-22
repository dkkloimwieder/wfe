export function referencePage<Option extends { label: string; value: string }>(
  records: readonly Option[],
  query: string,
  offset: number,
  limit: number,
  matchValue = false,
) {
  const term = query.trim().toLowerCase()
  const matches = records.filter(
    ({ label, value }) =>
      label.toLowerCase().includes(term) ||
      (matchValue && value.toLowerCase().includes(term)),
  )
  const options = matches.slice(offset, offset + limit)
  return { options, hasMore: offset + options.length < matches.length }
}
