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
