export const choices = (values: readonly string[]) =>
  values.map((value) => ({ value, label: value }))
export const traceDirections = ['Backward', 'Forward', 'All'] as const
export const quantityLabel = (row: { quantity: string; unit: string }) =>
  `${row.quantity} ${row.unit}`
