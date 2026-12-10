// Generated from built declarations by tests/consumers/generate.mjs.
// Resolve only public package exports through the workspace node_modules links.
import type {
  details,
  TableDetailRow,
  TableDetailToggle,
  TableRowDetails,
  useTableDetail,
} from '@wfe/components/table/details'
import type { AllTyped, Assert } from '../../assertions.js'

export type ExportedTypes = Assert<
  AllTyped<{
    details: typeof details
    TableDetailRow: typeof TableDetailRow
    TableDetailToggle: typeof TableDetailToggle
    TableRowDetails: TableRowDetails
    useTableDetail: typeof useTableDetail
  }>
>
