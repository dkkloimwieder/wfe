import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { cleanup, fireEvent, render } from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
import {
  createTable,
  createTableSelection,
  ReadOnlyTable,
  Table,
  TableRow,
} from '@wfe/components/table'
import type { TableFilterCriteria } from '@wfe/components/table'
import { createTableVirtualizer, VirtualRows } from '@wfe/components/virtual'

beforeEach(() =>
  vi.stubGlobal('matchMedia', () => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  })),
)
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

function sizeViewport(viewport: HTMLDivElement) {
  Object.defineProperties(viewport, {
    offsetWidth: { value: 200 },
    offsetHeight: { value: 60 },
    clientHeight: { value: 60 },
  })
  viewport.scrollTo = (options: ScrollToOptions | number = {}) => {
    if (typeof options !== 'number') viewport.scrollTop = options.top ?? 0
  }
}

function scroll(viewport: HTMLDivElement, top: number) {
  viewport.scrollTop = top
  fireEvent.scroll(viewport)
  flush()
}

test('the visible end requests each append once and retains the focused cell', () => {
  const rowIds = (count: number) =>
    Array.from({ length: count }, (_, index) => String(index))
  const [ids, setIds] = createSignal(rowIds(20))
  const [pending, setPending] = createSignal(false)
  const [hasMore, setHasMore] = createSignal(true)
  const onLoadMore = vi.fn()
  let viewport!: HTMLDivElement
  let selection!: ReturnType<typeof createTableSelection>
  const view = render(() => {
    const table = createTable({
      source: { ids, get: (id) => ({ name: id }) },
      columns: [{ id: 'name', accessorKey: 'name' }],
    })
    const window = createTableVirtualizer({
      mode: 'measured',
      get keys() {
        return table.getRowIds()
      },
      estimateSize: () => 20,
      overscan: 10,
      getScrollElement: () => viewport,
    })
    selection = createTableSelection({
      rows: table.getRowIds,
      columns: () => ['name'],
      getText: ({ row }) => row,
    })
    return (
      <div
        class="table-scroll"
        ref={(node) => {
          sizeViewport(node)
          viewport = node
        }}
      >
        <Table
          table={table}
          selection={selection}
          loadMore={{
            window,
            pending: pending(),
            hasMore: hasMore(),
            onLoadMore,
          }}
          renderBody={() => (
            <VirtualRows
              window={window}
              layout="table"
              renderRow={(id) => (
                <TableRow
                  table={table}
                  id={id}
                  renderCell={() => <input aria-label={`Row ${id}`} />}
                />
              )}
            />
          )}
        />
      </div>
    )
  })
  flush()
  scroll(viewport, 200)
  expect(view.getByRole('textbox', { name: 'Row 19' })).toBeTruthy()
  expect(onLoadMore).not.toHaveBeenCalled()

  setPending(true)
  scroll(viewport, 260)
  expect(view.getByText('Loading more rows…').getAttribute('role')).toBe(
    'status',
  )
  expect(onLoadMore).not.toHaveBeenCalled()
  setPending(false)
  flush()
  scroll(viewport, 200)
  scroll(viewport, 260)
  expect(onLoadMore).toHaveBeenCalledTimes(1)

  const input = view.getByRole('textbox', { name: 'Row 14' })
  input.focus()
  const active = { row: '14', column: 'name' }
  selection.select(active)
  flush()
  setPending(true)
  flush()
  setIds(rowIds(30))
  setPending(false)
  flush()
  expect(view.queryByText('Loading more rows…')).toBeNull()
  expect(viewport.scrollTop).toBe(260)
  expect(document.activeElement).toBe(input)
  expect(selection.range?.focus).toEqual(active)
  expect(input.closest('td')?.hasAttribute('data-selection-active')).toBe(true)
  expect(onLoadMore).toHaveBeenCalledTimes(1)

  setHasMore(false)
  scroll(viewport, 460)
  expect(onLoadMore).toHaveBeenCalledTimes(1)
  setHasMore(true)
  flush()
  expect(onLoadMore).toHaveBeenCalledTimes(2)
})

test('read-only results load again after an accepted server filter and respect pagination', () => {
  const [pending, setPending] = createSignal(false)
  const [resultKey, setResultKey] = createSignal(0)
  const [paging, setPaging] = createSignal(true)
  const onLoadMore = vi.fn()
  const onApplyFilters = vi.fn<(criteria: TableFilterCriteria) => void>()
  const onNext = vi.fn()
  const pagination = {
    hasPrevious: false,
    hasNext: true,
    onPrevious() {},
    onNext,
  }
  const view = render(() => {
    const table = createTable({
      source: { ids: () => ['a'], get: (id) => ({ name: id }) },
      columns: [{ id: 'name', accessorKey: 'name' }],
      manualProcessing: true,
    })
    let viewport: HTMLDivElement | null = null
    const window = createTableVirtualizer({
      mode: 'measured',
      get keys() {
        return table.getRowIds()
      },
      estimateSize: () => 20,
      getScrollElement: () => viewport,
    })
    return (
      <ReadOnlyTable
        table={table}
        defaultControlsCollapsed={false}
        pagination={paging() ? pagination : undefined}
        scrollRef={(node) => {
          sizeViewport(node)
          viewport = node
        }}
        loadMore={{
          window,
          hasMore: true,
          pending: pending(),
          resultKey: resultKey(),
          onLoadMore,
        }}
        onApplyFilters={(criteria) => {
          onApplyFilters(criteria)
          setPending(true)
        }}
        renderBody={() => (
          <VirtualRows
            window={window}
            layout="table"
            renderRow={(id) => <TableRow table={table} id={id} />}
          />
        )}
      />
    )
  })
  flush()
  fireEvent.click(view.getByRole('button', { name: 'Next page' }))
  expect(onNext).toHaveBeenCalledOnce()
  expect(onLoadMore).not.toHaveBeenCalled()

  setPaging(false)
  flush()
  expect(onLoadMore).toHaveBeenCalledTimes(1)
  fireEvent.input(view.getByRole('searchbox', { name: 'Search all columns' }), {
    target: { value: 'updated results' },
  })
  flush()
  expect(onLoadMore).toHaveBeenCalledTimes(1)
  fireEvent.click(view.getByRole('button', { name: 'Refresh results' }))
  flush()
  expect(onApplyFilters).toHaveBeenCalledWith({
    columnFilters: [],
    globalFilter: 'updated results',
  })
  setResultKey(1)
  flush()
  expect(onLoadMore).toHaveBeenCalledTimes(1)
  setPending(false)
  flush()
  expect(onLoadMore).toHaveBeenCalledTimes(2)
})
