import { Show, createSignal, onCleanup } from 'solid-js'
import { Button, uiDensity } from '@wfe/components'
import {
  ReadOnlyTable,
  Table,
  TableRow,
  TableWorkspace,
  createTable,
} from '@wfe/components/table'
import { VirtualRows, createTableVirtualizer } from '@wfe/components/virtual'

const pageSize = 50
const records = Array.from({ length: 3 * pageSize }, (_, index) => ({
  id: String(index + 1),
  name: `Record ${index + 1}`,
  status: index % 2 === 0 ? 'Open' : 'Closed',
}))

export function TableLoadMoreExample() {
  const [plain, setPlain] = createSignal(false)
  return (
    <div class="gallery-table">
      <div class="example-actions">
        <Button onClick={() => setPlain(!plain())}>
          {plain() ? 'Show ReadOnlyTable' : 'Show Table'}
        </Button>
      </div>
      <Show when={plain()} fallback={<PagedTable />}>
        <PagedTable plain />
      </Show>
    </div>
  )
}

function PagedTable(props: { plain?: boolean }) {
  const [rows, setRows] = createSignal(records.slice(0, pageSize))
  const [pending, setPending] = createSignal(false)
  let viewport: HTMLDivElement | undefined
  const setViewport = (node: HTMLDivElement) => {
    viewport = node
  }
  let response: ReturnType<typeof setTimeout> | undefined
  onCleanup(() => clearTimeout(response))

  const table = createTable({
    source: {
      ids: () => rows().map((row) => row.id),
      get: (id) => rows()[Number(id) - 1],
    },
    columns: [
      { id: 'name', header: 'Name', accessorKey: 'name' },
      { id: 'status', header: 'Status', accessorKey: 'status' },
    ],
  })
  const rowIds = table.getRowIds
  const density = uiDensity()
  const window = createTableVirtualizer({
    mode: 'fixed',
    get count() {
      return rowIds().length
    },
    get getItemKey() {
      const ids = rowIds()
      return (index: number) => ids[index]!
    },
    getScrollElement: () => viewport ?? null,
    rowHeight: density.rowHeight,
    scrollMargin: density.headerHeight,
  })
  const loadMore = {
    window,
    get hasMore() {
      return rows().length < records.length
    },
    get pending() {
      return pending()
    },
    onLoadMore() {
      const offset = rows().length
      if (pending() || offset >= records.length) return
      setPending(true)
      response = setTimeout(() => {
        setRows((previous) => [
          ...previous,
          ...records.slice(offset, offset + pageSize),
        ])
        setPending(false)
      }, 600)
    },
  }
  const renderBody = () => (
    <VirtualRows
      window={window}
      layout="table"
      columns={() => table.getVisibleColumns().length}
      renderRow={(id) => <TableRow table={table} id={id} />}
    />
  )

  if (props.plain)
    return (
      <TableWorkspace
        controlsEnabled={false}
        controls={undefined}
        resultsHeader="Records"
      >
        <div
          class="table-scroll"
          ref={setViewport}
          role="region"
          aria-label="Records results"
          tabindex={0}
        >
          <Table
            table={table}
            accessibleLabel="Records"
            loadMore={loadMore}
            renderBody={renderBody}
          />
        </div>
      </TableWorkspace>
    )

  return (
    <ReadOnlyTable
      table={table}
      title="Records"
      controlsEnabled={false}
      scrollRef={setViewport}
      loadMore={loadMore}
      renderBody={renderBody}
    />
  )
}
