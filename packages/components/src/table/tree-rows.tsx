import { createTreeRows } from './engine/tree'
import { createRowExpansionState } from './engine/state'
import { treeRowControls } from './TreeRowControls'
import type { TableTreeFeature } from './tableFeature'

export type { TableTreeFeature } from './tableFeature'

/** Build the hierarchy and expansion state once per table. */
export function treeRows<T>(
  getSubRowIds: (record: T) => readonly string[] | undefined,
): TableTreeFeature<T> {
  return (ids, getRecord, matches) => {
    const [expanded, setExpanded] = createRowExpansionState()
    const tree = createTreeRows(
      getSubRowIds,
      ids,
      getRecord,
      matches,
      expanded,
      setExpanded,
    )
    return { ...tree, toolbar: () => treeRowControls(tree.controls) }
  }
}
