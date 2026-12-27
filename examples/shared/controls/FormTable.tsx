import { untrack } from 'solid-js'
import { FormSection } from '@wfe/components/form-layout'
import { createTableCore, DisplayTable } from '@wfe/components/table/core'
import type {
  CoreCell,
  NativeColumnDef,
  TableColumnAlignments,
  TableColumnWidths,
} from '@wfe/components/table/core'
import { cellSelection } from '@wfe/components/table/cell-selection'
import {
  clientPagination,
  defaultTablePageSizes,
  type TableClientPagination,
} from '@wfe/components/table/client-pagination'
import { controlsPane } from '@wfe/components/table/controls-pane'
import type { JSX } from '@solidjs/web'
import { indexTableRows } from './tableRows'

export function FormTable<Row>(props: {
  label: string
  hideLabel?: boolean
  rows: readonly Row[]
  columns: readonly NativeColumnDef<Row>[]
  rowId: (row: Row) => string
  renderCell?: (cell: CoreCell<Row>) => JSX.Element
  clientPagination?: TableClientPagination
  selectable?: boolean
  columnAlignment?: TableColumnAlignments
  columnWidths?: TableColumnWidths
}) {
  const pagination = untrack(() => props.clientPagination)
  const selectable = untrack(() => props.selectable)
  const table = createTableCore({
    get columns() {
      return props.columns
    },
    source: indexTableRows(() => props.rows, props.rowId),
    features: [
      controlsPane({
        get label() {
          return props.label
        },
        get resultsLabel() {
          return `${props.label} results`
        },
        layout: 'form',
        headerEnabled: false,
        controlsEnabled: false,
        get footerEnabled() {
          const initialPageSize =
            pagination && (pagination.pageSizes ?? defaultTablePageSizes)[0]
          return (
            initialPageSize !== undefined && props.rows.length > initialPageSize
          )
        },
        fill: false,
      }),
      ...(pagination ? [clientPagination(pagination)] : []),
      ...(selectable ? [cellSelection()] : []),
    ],
  })
  return (
    <FormSection label={props.label} hideLabel={props.hideLabel}>
      <DisplayTable
        table={table}
        accessibleLabel={props.label}
        cellWrap="anywhere"
        columnAlignment={props.columnAlignment}
        columnWidths={props.columnWidths}
        renderCell={props.renderCell}
      />
    </FormSection>
  )
}
