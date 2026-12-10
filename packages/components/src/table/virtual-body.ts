import type { JSX } from '@solidjs/web'
import type { DisplayCell, DisplayColumn } from './DisplayTable'
import type { TableFeature } from './tableFeature'

/** Supply a body rendered by the shared virtual row component. */
export function virtualBody<C extends DisplayColumn, V extends DisplayCell<C>>(
  renderBody: () => JSX.Element,
): TableFeature<C, V> {
  return () => ({ display: { renderBody } })
}
