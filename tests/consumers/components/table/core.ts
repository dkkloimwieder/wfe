// Generated from built declarations by tests/consumers/generate.mjs.
// Resolve only public package exports through the workspace node_modules links.
import type {
  CoreCell,
  CoreColumn,
  CoreRow,
  createTableCore,
  DisplayCell,
  DisplayColumn,
  DisplayController,
  DisplayRow,
  DisplayTable,
  DisplayTableProps,
  NativeAggregate,
  NativeAggregateChoice,
  NativeColumnAggregation,
  NativeColumnDef,
  NativeGroupAggregations,
  NativeTableState,
  TableCellWrap,
  TableColumnAlignment,
  TableColumnAlignments,
  TableColumnWidths,
  TableCoreOptions,
  TableEdge,
  TableFeature,
  TableFeatureContext,
  TableFeatureSlots,
  TableLayoutSlots,
  TableRowSlots,
  TableTreeRows,
} from '@wfe/components/table/core'
import type { AllTyped, Assert } from '../../assertions.js'

export type ExportedTypes = Assert<
  AllTyped<{
    CoreCell: CoreCell<unknown>
    CoreColumn: CoreColumn<unknown>
    CoreRow: CoreRow<unknown>
    createTableCore: typeof createTableCore
    DisplayCell: DisplayCell<
      import('@wfe/components/table/core').CoreColumn<{
        id: string
        value: string
      }>
    >
    DisplayColumn: DisplayColumn
    DisplayController: DisplayController<
      import('@wfe/components/table/core').CoreColumn<{
        id: string
        value: string
      }>,
      import('@wfe/components/table/core').CoreCell<{
        id: string
        value: string
      }>
    >
    DisplayRow: typeof DisplayRow
    DisplayTable: typeof DisplayTable
    DisplayTableProps: DisplayTableProps<
      import('@wfe/components/table/core').CoreColumn<{
        id: string
        value: string
      }>,
      import('@wfe/components/table/core').CoreCell<{
        id: string
        value: string
      }>
    >
    NativeAggregate: NativeAggregate
    NativeAggregateChoice: NativeAggregateChoice
    NativeColumnAggregation: NativeColumnAggregation
    NativeColumnDef: NativeColumnDef<unknown>
    NativeGroupAggregations: NativeGroupAggregations
    NativeTableState: NativeTableState
    TableCellWrap: TableCellWrap
    TableColumnAlignment: TableColumnAlignment
    TableColumnAlignments: TableColumnAlignments
    TableColumnWidths: TableColumnWidths
    TableCoreOptions: TableCoreOptions<unknown>
    TableEdge: TableEdge
    TableFeature: TableFeature<
      import('@wfe/components/table/core').CoreColumn<{
        id: string
        value: string
      }>,
      import('@wfe/components/table/core').CoreCell<{
        id: string
        value: string
      }>
    >
    TableFeatureContext: TableFeatureContext<
      import('@wfe/components/table/core').CoreColumn<{
        id: string
        value: string
      }>
    >
    TableFeatureSlots: TableFeatureSlots<
      import('@wfe/components/table/core').CoreColumn<{
        id: string
        value: string
      }>,
      import('@wfe/components/table/core').CoreCell<{
        id: string
        value: string
      }>
    >
    TableLayoutSlots: TableLayoutSlots
    TableRowSlots: TableRowSlots
    TableTreeRows: TableTreeRows
  }>
>
