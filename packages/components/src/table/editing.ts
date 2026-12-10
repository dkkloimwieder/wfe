import type { JSX } from '@solidjs/web'
import type { DisplayCell, DisplayColumn } from './DisplayTable'
import type { TableFeature } from './tableFeature'

export { TableChoiceEditor } from './TableChoiceEditor'
export type { TableChoice, TableChoiceEditorProps } from './TableChoiceEditor'

/** The caller owns edit drafts, acceptance, and record writes. */
export function editing<C extends DisplayColumn, V extends DisplayCell<C>>(
  renderCell: (cell: V) => JSX.Element,
): TableFeature<C, V> {
  return () => ({ display: { renderCell } })
}
