import type { JSX } from '@solidjs/web'
import type { DisplayCell, DisplayColumn } from './DisplayTable'
import type { TableFeature, TableFeatureContext } from './tableFeature'

/** Supply a command that reads raw values. The caller chooses the rows and format. */
export function exportCommand<
  C extends DisplayColumn,
  V extends DisplayCell<C>,
>(render: (table: TableFeatureContext<C>) => JSX.Element): TableFeature<C, V> {
  return (table) => ({ toolbar: () => render(table) })
}
