// Condensed timestamps: yyyy/mm/dd HH:mm and the short time zone name.
const browserZone = Intl.DateTimeFormat().resolvedOptions().timeZone
const zones = new Map<string, Intl.DateTimeFormat>()
function dateFormat(timeZone: string) {
  const existing = zones.get(timeZone)
  if (existing) return existing
  const format = new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone,
    timeZoneName: 'short',
  })
  zones.set(timeZone, format)
  return format
}
export const formatDate = (
  value: string,
  showTimeZone = true,
  timeZone = browserZone,
) => {
  if (!value) return '—'
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value.replaceAll('-', '/')
  const parts = Object.fromEntries(
    dateFormat(timeZone)
      .formatToParts(new Date(value))
      .map(({ type, value: part }) => [type, part]),
  )
  const text = `${parts.year}/${parts.month}/${parts.day} ${parts.hour}:${parts.minute}`
  return showTimeZone ? `${text} ${parts.timeZoneName}` : text
}
