# Table presentation

Import `createTable`, `Table`, and `ReadOnlyTable` from `@wfe/components/table`. See the [engine guide](../../../../docs/tables.md#table-engine-capabilities) for state and processing.

See [Shared Table presentation](../../../../docs/tables.md#shared-table-presentation) for cell and body rendering. See the [workspace guide](../../../../docs/tables.md#table-workspace) for controls, formatting, and saved views.

## Cell selection

Table and ReadOnlyTable enable drag selection, keyboard selection, and copy by default.
The selection uses displayed data rows and visible columns. Copy uses raw cell values as text.
Pass `selection={false}` to use the browser's text selection.
Pass a controller from `createTableSelection` to set your own copy text or selectable cells.
Add the `cellSelection` feature from `table/cell-selection` to a table core.
See the [cell selection guide](../../../../docs/tables.md#table-selection) and the [range edit guide](../../../../docs/tables.md#range-edits) for controlled inline edits and clipboard batches.

## Controlled pagination

Read the [pagination contract](../../../../docs/tables.md#pagination-and-saved-views). The [read-only example](../../../../examples/README.md#table-read-only) shows controlled pages.

Use [load more on scroll](../../../../docs/tables.md#load-more-rows-on-scroll) to append rows with the shared virtual renderer.

## Tree rows

Give native `createTable` a `getSubRowIds(record)` function. For `createTableCore`, import `treeRows` from `@wfe/components/table/tree-rows` and pass `treeRows: treeRows(getSubRowIds)` alongside `features`. Include every row, at every level, in the source. Return the IDs of a row's immediate children in their default order. Rows with no parent start at level 1. Each ID must be unique, have at most one parent, and belong to a tree without loops.

```tsx
import { createTable } from '@wfe/components/table'

const rows = [
  { id: 'a', name: 'Office', children: ['b'] },
  { id: 'b', name: 'Desk', children: ['c'] },
  { id: 'c', name: 'Drawer' },
]
// Call inside a Solid component.
export function createTreeTable() {
  return createTable<(typeof rows)[number]>({
    source: {
      ids: () => rows.map((row) => row.id),
      get: (id) => rows.find((row) => row.id === id),
    },
    getSubRowIds: (row) => row.children,
    columns: [{ id: 'name', accessorKey: 'name', header: 'Name' }],
  })
}
```

The first visible data column indents each level and shows a button for rows with children. Click the button or focus it with Tab and press Enter or Space. Left Arrow collapses the row and Right Arrow expands it. Use Expand all and Collapse all in the table toolbar, or call `table.treeRows?.toggleAllExpanded(true)` or `table.treeRows?.toggleAllExpanded(false)` in your own toolbar.

Rows start collapsed. The native controller uses its existing `expanded` state, including `initialState.expanded` and controlled expansion. Sorting orders siblings. Filtering and search retain the ancestors of matches and open their paths by default. An explicit expansion choice takes precedence. Pagination and counts use the rows visible after expansion and filtering.

Tree rows take precedence over grouping. The grouping controls are hidden and grouping state is ignored while tree rows are enabled. Row pinning is also ignored to preserve the hierarchy. Supply the complete hierarchy for local filtering, sorting and pagination.

See the [Table gallery example](../../../../examples/components/gallery/TreeTableExample.tsx).
