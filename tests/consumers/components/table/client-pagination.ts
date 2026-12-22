// Generated from built declarations by tests/consumers/generate.mjs.
// Resolve only public package exports through the workspace node_modules links.
import type {
  clientPagination,
  createTableClientPagination,
  defaultTablePageSizes,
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
    createTableClientPagination: typeof createTableClientPagination
    defaultTablePageSizes: typeof defaultTablePageSizes
    nativePagination: typeof nativePagination
    TableClientPagination: TableClientPagination
    TablePageSize: TablePageSize
    TablePagination: typeof TablePagination
    TablePaginationProps: TablePaginationProps
  }>
>
