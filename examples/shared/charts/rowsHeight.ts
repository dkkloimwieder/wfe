/** One table row for each member of a chart, and the axis below them. */
export const rowsHeight = (rows: number) =>
  'calc(' + rows + ' * var(--ui-row-height, 2rem) + 4rem)'
