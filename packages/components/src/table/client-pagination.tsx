import {
  paginationMessages as defaultPaginationMessages,
  resolveTableMessageGroup,
} from './messageDefaults'
import { createMemo, Show } from 'solid-js'
import type { TableMessages } from './messages'
import { TablePagination } from './TablePagination'
import {
  createTableClientPagination,
  createClientPageState,
} from './createTableClientPagination'
import { displayRowIds } from './tableData'
import type { NativeCell, NativeColumn, NativeTable } from './engine'
import type { TableFeature } from './tableFeature'
import type { DisplayColumn, DisplayCell } from './DisplayTable'
import type { ReadOnlyTableProps } from './ReadOnlyTable'
import type { TableClientPagination } from './createTableClientPagination'

export { TablePagination } from './TablePagination'
export type { TablePaginationProps, TablePageSize } from './TablePagination'
export type { TableClientPagination } from './createTableClientPagination'
export { defaultTablePageSizes } from './createTableClientPagination'
export { createTableClientPagination } from './createTableClientPagination'

export function nativePagination<T, M>(
  props: Pick<
    ReadOnlyTableProps<T, M>,
    'pagination' | 'renderBody' | 'clientPagination' | 'messages'
  >,
  table: NativeTable<T, M>,
  grouped: () => boolean,
) {
  const messages = resolveTableMessageGroup(
    defaultPaginationMessages,
    () => props.messages,
  )
  const paginationMessages = resolveTableMessageGroup(
    messages,
    () => props.pagination?.messages,
  )
  const clientConfiguration = () =>
    props.pagination || props.renderBody ? undefined : props.clientPagination
  const clientPaging = createTableClientPagination(
    table,
    clientConfiguration,
    grouped,
    paginationMessages,
  )
  const pagination = () =>
    props.pagination ??
    (clientConfiguration() ? clientPaging.pagination : undefined)
  const visibleRowIds = createMemo(
    () => {
      if (!grouped()) return clientPaging.rows() ?? table.getRowIds()
      return displayRowIds(
        table,
        clientPaging.displayKeys() ?? table.getDisplayKeys(),
      )
    },
    { lazy: true },
  )

  const resultCount = () =>
    (table.treeRows ? table.getRowIds() : table.getFilteredRowIds()).length
  const totalCount = () =>
    table.treeRows ? resultCount() : table.getSourceIds().length
  const feature: TableFeature<NativeColumn<T, M>, NativeCell<T, M>> = () => ({
    footer: () => (
      <>
        {pagination()
          ? paginationMessages.pageRecordCount(
              clientPaging.rows()?.length ?? resultCount(),
              pagination()?.totalRows,
            )
          : messages.recordCount(resultCount(), totalCount())}
      </>
    ),
    footerActions: () => (
      <Show when={pagination()}>
        <TablePagination {...pagination()!} messages={paginationMessages} />
      </Show>
    ),
  })
  return { clientPaging, pagination, visibleRowIds, feature }
}

export function clientPagination<
  C extends DisplayColumn,
  V extends DisplayCell<C>,
>(
  configuration: TableClientPagination & {
    messages?: Partial<TableMessages>
  } = {},
): TableFeature<C, V> {
  return (table) => {
    const messages = resolveTableMessageGroup(
      defaultPaginationMessages,
      () => configuration.messages,
    )
    const page = createClientPageState(
      () => table.getRowIdsBefore('page'),
      () => configuration,
      () => [],
      messages,
    )
    return {
      setup: page.observe,
      view: {
        capture: () => ({ pageSize: page.pagination.pageSize?.value }),
        restore(state) {
          if (state.pageSize !== undefined)
            page.pagination.pageSize?.onValueChange(state.pageSize)
          page.reset()
        },
      },
      rows: { stage: 'page', apply: (ids) => page.rows() ?? ids },
      footer: () =>
        messages.pageRecordCount(
          table.getRowIds().length,
          page.pagination.totalRows,
        ),
      footerActions: () => (
        <TablePagination {...page.pagination} messages={messages} />
      ),
    }
  }
}
