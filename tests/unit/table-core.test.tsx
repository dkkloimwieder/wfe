import { cleanup, fireEvent, render, within } from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
import { afterEach, expect, test, vi } from 'vitest'
import {
  createTableCore,
  DisplayTable,
} from '../../packages/components/src/table/core'
import { grouping } from '../../packages/components/src/table/grouping'
import { clientPagination } from '../../packages/components/src/table/client-pagination'
import { sorting } from '../../packages/components/src/table/sort'
import { columnVisibility } from '../../packages/components/src/table/column-visibility'
import { rowSelection } from '../../packages/components/src/table/row-selection'
import { TableColumnResize } from '../../packages/components/src/table/resize'
import { Table } from '../../packages/components/src/table/Table'
import { createNativeTable } from '../../packages/components/src/table/engine'
import type { TableFeature } from '../../packages/components/src/table/core'
import type {
  CoreCell,
  CoreColumn,
} from '../../packages/components/src/table/core'

afterEach(cleanup)

test('display-only rows retain their cells when a live record changes', () => {
  const [first, setFirst] = createSignal({ name: 'First' })
  const view = render(() => {
    const table = createTableCore({
      source: { ids: () => ['a'], get: first },
      columns: [{ id: 'name', accessorKey: 'name', header: 'Name', size: 80 }],
    })
    return <DisplayTable table={table} caption="Supplies" />
  })
  const table = view.getByRole('table', { name: 'Supplies' })
  const cell = view.getByRole('cell', { name: 'First' })
  expect(view.queryByRole('button')).toBeNull()
  expect(table.querySelector('col')?.style.width).toBe('80px')
  setFirst({ name: 'Updated' })
  flush()
  expect(view.getByRole('cell', { name: 'Updated' })).toBe(cell)
})

test('core registers each feature once and orders row stages before paging', () => {
  type Item = { rank: number }
  type Feature = TableFeature<CoreColumn<Item>, CoreCell<Item>>
  const records = new Map([
    ['a', { rank: 1 }],
    ['b', { rank: 2 }],
    ['c', { rank: 3 }],
  ])
  const filter = vi.fn<Feature>(() => ({
    rows: { stage: 'filter', apply: (ids) => ids.filter((id) => id !== 'a') },
  }))
  const page: Feature = () => ({
    rows: { stage: 'page', apply: (ids) => ids.slice(0, 1) },
  })
  const view = render(() => {
    const table = createTableCore({
      source: { ids: () => [...records.keys()], get: (id) => records.get(id) },
      columns: [
        {
          id: 'rank',
          header: 'Rank',
          accessorKey: 'rank',
          sortFn: (a, b) => Number(a) - Number(b),
        },
      ],
      features: [page, sorting(), filter],
    })
    return <DisplayTable table={table} />
  })
  expect(view.getByRole('cell').textContent).toBe('2')
  const button = view.getByRole('button', { name: 'Sort by Rank' })
  button.click()
  flush()
  button.click()
  flush()
  expect(view.getByRole('cell').textContent).toBe('3')
  expect(view.getByRole('columnheader').getAttribute('aria-sort')).toBe(
    'descending',
  )
  expect(filter).toHaveBeenCalledTimes(1)
})

test('grouping builds headings and pages the ordered groups through the shared renderer', () => {
  type Item = { kind: string; place: string }
  const items = {
    a: { kind: 'Paper', place: 'Shelf' },
    b: { kind: 'Pens', place: 'Shelf' },
    c: { kind: 'Paper', place: 'Shelf' },
  }
  const [levels, setLevels] = createSignal(['kind'])
  const view = render(() => {
    const table = createTableCore<Item>({
      source: {
        ids: () => ['a', 'b', 'c'],
        get: (id) => items[id as keyof typeof items],
      },
      columns: [
        { id: 'place', accessorKey: 'place', header: 'Place' },
        { id: 'kind', accessorKey: 'kind', header: 'Kind' },
      ],
      features: [
        clientPagination({ pageSizes: [2] }),
        columnVisibility({ defaultValue: { kind: false } }),
        grouping({
          get value() {
            return levels()
          },
        }),
        rowSelection({ rowSelection: { selected: {}, onChange: () => {} } }),
      ],
    })
    return <DisplayTable table={table} />
  })
  const table = view.getByRole<HTMLTableElement>('table')
  const headings = () =>
    Array.from(table.tHead!.rows[0]!.cells, (cell) =>
      cell.hasAttribute('data-group-column')
        ? cell.textContent
        : (cell.dataset.column ?? cell.getAttribute('aria-label')),
    )
  expect(headings()).toEqual(['Kind', 'Row selection', 'place'])
  expect(view.queryByRole('button', { name: 'Expand Kind: Pens' })).toBeNull()
  setLevels(['kind', 'place'])
  flush()
  expect(headings()).toEqual(['Kind', 'Place', 'Row selection', 'place'])

  view.getByRole('button', { name: 'Expand Kind: Paper' }).click()
  flush()
  const [parent, child] = view.getAllByRole('rowheader')
  expect(parent?.getAttribute('data-group-column')).toBe('kind')
  expect(parent?.getAttribute('aria-label')).toBe('Paper, 2 rows')
  expect(parent?.querySelector('.group-count')?.textContent).toBe('2')
  expect(parent?.nextElementSibling?.textContent).toBe('')
  expect(child?.getAttribute('data-group-column')).toBe('place')
  expect(child?.previousElementSibling?.textContent).toBe('')
  within(child!)
    .getByRole('button', { name: 'Expand Kind: Paper / Place: Shelf' })
    .click()
  flush()
  const rows = table.querySelectorAll<HTMLTableRowElement>('tr[data-row]')
  expect(rows).toHaveLength(2)
  for (const row of rows) {
    expect(row.cells[0]?.dataset.groupColumn).toBe('kind')
    expect(row.cells[1]?.dataset.groupColumn).toBe('place')
    expect(row.cells[0]?.textContent).toBe('')
    expect(row.cells[1]?.textContent).toBe('')
    expect(row.cells[2]?.classList.contains('table-row-control')).toBe(true)
  }
  setLevels([])
  flush()
  expect(headings()).toEqual(['Row selection', 'place'])
})

test('compatibility grouping can resize a group column independently', () => {
  const view = render(() => {
    const table = createNativeTable({
      source: { ids: () => ['a'], get: () => ({ kind: 'Paper' }) },
      columns: [{ id: 'kind', accessorKey: 'kind', header: 'Kind', size: 100 }],
      initialState: { grouping: ['kind'] },
    })
    return (
      <Table
        table={table}
        selection={false}
        width={100}
        headerEnd={(column) => (
          <TableColumnResize
            label="Kind"
            size={column.getSize()}
            min={20}
            max={300}
            onSizeChange={column.setSize}
          />
        )}
      />
    )
  })
  flush()
  const table = view.getByRole<HTMLTableElement>('table')
  const [group, data] = view.getAllByRole('columnheader')
  expect(group?.getAttribute('data-group-column')).toBe('kind')
  expect(data?.getAttribute('data-column')).toBe('kind')
  const handle = within(group!).getByRole('separator')
  const groupWidth = Number(handle.getAttribute('aria-valuenow'))
  const fullWidth = parseFloat(table.style.width)
  fireEvent.keyDown(handle, { key: 'ArrowRight' })
  flush()
  expect(Number(handle.getAttribute('aria-valuenow'))).toBe(groupWidth + 10)
  expect(parseFloat(table.style.width)).toBe(fullWidth + 10)
  expect(
    within(data!).getByRole('separator').getAttribute('aria-valuenow'),
  ).toBe('100')
})
