// Generated from built declarations by tests/consumers/generate.mjs.
// Resolve only public package exports through the workspace node_modules links.
import type {
  clientPagination,
  nativePagination,
  TableClientPagination,
  TablePageSize,
  TablePagination,
  TablePaginationProps,
} from '@wfe/components/table/client-pagination'
import type { AllTyped, Assert } from '../../assertions.js'

export type ExportedTypes = Assert<
  AllTyped<{
    clientPagination: typeof clientPagination
    nativePagination: typeof nativePagination
    TableClientPagination: TableClientPagination
    TablePageSize: TablePageSize
    TablePagination: typeof TablePagination
    TablePaginationProps: TablePaginationProps
  }>
>
