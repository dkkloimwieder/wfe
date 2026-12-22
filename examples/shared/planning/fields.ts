import { dateText, duration, quantityText, words } from './format'

export type Target = {
  path: string
  id: string
  label: string
  tab?: string
  run?: string
  line?: string
}
export const target = (
  path: string,
  id: string,
  label: string,
  tab?: string,
): Target => ({ path, id, label, tab })
export const href = (to: Target) =>
  '/' +
  to.path +
  '/' +
  to.id +
  (to.tab ? '/' + to.tab : '') +
  (to.line ? '/lines/' + to.line : '') +
  (to.run ? '/runs/' + to.run : '')
export type Value = string | number | boolean | undefined
export type ColumnValue = {
  label: string
  value: Value
  text?: string
  to?: Target
  kind?: 'status' | 'choice' | 'date' | 'reference' | 'text'
  width?: string
  hidden?: boolean
  quantity?: boolean
}

export const text = (
  label: string,
  value: string | null | undefined,
  width?: string,
): ColumnValue => ({ label, value: value ?? undefined, kind: 'text', width })
export const reference = (
  label: string,
  value: string | Target | undefined,
  width?: string,
): ColumnValue => ({
  label,
  kind: 'reference',
  width,
  ...(typeof value === 'string'
    ? { value }
    : { value: value?.label, to: value }),
})
export const choice = (
  label: string,
  value: string | undefined,
): ColumnValue => ({ label, value, kind: 'choice' })
export const status = (
  value: string | undefined,
  label = 'Status',
): ColumnValue => ({ label, value, kind: 'status' })
export const code = (label: string, value: string | null) =>
  choice(label, value ? words(value) : undefined)
export const flag = (label: string, value: boolean): ColumnValue => ({
  label,
  value,
  text: value ? 'Yes' : 'No',
})
export const date = (
  label: string,
  value: string | null,
  to?: Target,
  timeZone?: string,
): ColumnValue => ({
  label,
  value: value ?? undefined,
  text: value ? dateText(value, true, timeZone) : undefined,
  to,
  kind: 'date',
  width: value && value.length > 10 ? '13rem' : undefined,
})
export const numeric = (
  label: string,
  value: string | number | null,
  display?: string,
): ColumnValue => ({
  label,
  value: value === null ? undefined : Number(value),
  text: display,
})
export const quantity = (
  label: string,
  value: string | null,
  unit: string,
) => ({
  ...numeric(
    label,
    value,
    value === null ? undefined : quantityText(value, unit),
  ),
  quantity: true,
})
export const days = (label: string, value: number | null) =>
  numeric(
    label,
    value,
    value === null ? undefined : value + (value === 1 ? ' day' : ' days'),
  )
export const seconds = (label: string, value: string | number | null) =>
  numeric(label, value, value === null ? undefined : duration(Number(value)))
export const display = (field: ColumnValue) =>
  field.text ?? String(field.value ?? '—')
export type Row = { id: string; fields: ColumnValue[] }
export function row(
  id: string,
  visible: ColumnValue[],
  extra: ColumnValue[] = [],
): Row {
  return {
    id,
    fields: [...visible, ...extra.map((field) => ({ ...field, hidden: true }))],
  }
}
