const browserZone = Intl.DateTimeFormat().resolvedOptions().timeZone
const dateFormat = new Intl.DateTimeFormat(undefined, {
  year: 'numeric',
  month: 'short',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
  timeZone: browserZone,
  timeZoneName: 'short',
})
export const formatDate = (value: string) =>
  value ? dateFormat.format(new Date(value)) : '—'
