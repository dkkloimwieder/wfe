import { cleanup, render, fireEvent } from '@solidjs/testing-library'
import { createSignal, flush, untrack, onCleanup, Errored } from 'solid-js'
import { afterEach, expect, test, beforeEach, vi, describe } from 'vitest'
import { createTableCore, DisplayTable } from '@wfe/components/table/core'
import {
  TableColumnFilter,
  createTable,
  matchesReferenceFilter,
  TableWorkspace,
  ReadOnlyTable,
} from '@wfe/components/table'
import { createTableVirtualizer, VirtualRows } from '@wfe/components/virtual'
import {
  GridView,
  type GridDescription,
  type GridBindings,
} from '@wfe/generator'

test('display-only rows retain their cells when a live record changes', () => {
  const [first, setFirst] = createSignal({ name: 'First' })
  const view = render(() => {
    const table = createTableCore({
      source: { ids: () => ['a'], get: first },
      columns: [{ id: 'name', accessorKey: 'name', header: 'Name' }],
    })
    return <DisplayTable table={table} caption="Supplies" />
  })
  expect(view.getByRole('table', { name: 'Supplies' })).toBeTruthy()
  const cell = view.getByRole('cell', { name: 'First' })
  expect(view.queryByRole('button')).toBeNull()
  setFirst({ name: 'Updated' })
  flush()
  expect(view.getByRole('cell', { name: 'Updated' })).toBe(cell)
})

describe('table filter contract', () => {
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

  test('matches any saved reference ID and restores only the selected labels', async () => {
    const search = vi.fn(() => Promise.resolve({ options: [] }))
    const lookupLabels = vi.fn((ids: readonly string[]) =>
      Promise.resolve(ids.map((value) => ({ value, label: `Rack ${value}` }))),
    )
    const config = { kind: 'reference', search, lookupLabels } as const
    const rows = { a: '01', b: '02', c: '03', d: '01' }
    let filtered!: () => readonly string[]
    const h = render(() => {
      const table = createTable({
        source: {
          ids: () => Object.keys(rows),
          get: (id) => rows[id as keyof typeof rows],
        },
        columns: [
          {
            id: 'location',
            accessorFn: (row) => `Rack ${row}`,
            filterAccessorFn: (row) => row,
            filterFn: matchesReferenceFilter,
          },
        ],
        initialState: {
          columnFilters: [{ id: 'location', value: ['01', '03'] }],
        },
      })
      filtered = table.getFilteredRowIds
      return (
        <TableColumnFilter
          label="Location"
          config={config}
          value={table.state.columnFilters[0]?.value as readonly string[]}
          onValueChange={() => {}}
        />
      )
    })
    expect(untrack(filtered)).toEqual(['a', 'c', 'd'])
    expect(h.getByRole('combobox', { name: 'Location' })).toBeTruthy()
    await h.findByRole('button', { name: 'Remove Rack 01' })
    expect(h.getByRole('button', { name: 'Remove Rack 03' })).toBeTruthy()
    expect(lookupLabels).toHaveBeenCalledExactlyOnceWith(
      ['01', '03'],
      expect.any(AbortSignal),
    )
    expect(search).not.toHaveBeenCalled()
  })
})

describe('table pagination', () => {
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

  test('disabled workspace controls never mount and release owned focus when removed', () => {
    const [enabled, setEnabled] = createSignal(false)
    const mounted = vi.fn()
    const disposed = vi.fn()
    const Content = () => {
      mounted()
      onCleanup(disposed)
      return <input aria-label="Control field" />
    }
    let handle: { focus: (target?: HTMLElement) => void } | undefined
    const h = render(() => (
      <TableWorkspace
        controlsEnabled={enabled()}
        controlsRef={(value) => {
          handle = value
        }}
        controls={<Content />}
      >
        <button>Result action</button>
      </TableWorkspace>
    ))
    expect(mounted).not.toHaveBeenCalled()
    setEnabled(true)
    flush()
    expect(mounted).toHaveBeenCalledTimes(1)
    h.getByRole('textbox').focus()
    setEnabled(false)
    flush()
    expect(h.queryByRole('textbox')).toBeNull()
    expect(disposed).toHaveBeenCalledTimes(1)
    expect(
      document.activeElement ===
        h.getByRole('region', { name: 'Table workspace' }),
    ).toBe(true)
    handle?.focus()
    flush()
    expect(h.container.querySelector('[data-controls-open]')).toBeNull()
    const outside = h.getByRole('button', { name: 'Result action' })
    setEnabled(true)
    flush()
    outside.focus()
    setEnabled(false)
    flush()
    expect(document.activeElement === outside).toBe(true)
    expect(mounted).toHaveBeenCalledTimes(2)
    expect(disposed).toHaveBeenCalledTimes(2)
  })
})

describe('table selection', () => {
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

  test('keyboard selection copies a table range in visible order', () => {
    const rows = {
      a: { name: 'First', amount: 0 },
      b: { name: 'Second', amount: null },
    }
    const h = render(() => {
      const table = createTable({
        source: {
          ids: () => Object.keys(rows),
          get: (id) => rows[id as keyof typeof rows],
        },
        columns: [
          { id: 'name', accessorKey: 'name' },
          { id: 'amount', accessorKey: 'amount' },
        ],
      })
      return <ReadOnlyTable table={table} title="Records" />
    })
    flush()
    const table = h.getByRole('table')
    const clipboard = { setData: vi.fn() }
    const copy = () => {
      const event = new Event('copy', { bubbles: true, cancelable: true })
      Object.defineProperty(event, 'clipboardData', { value: clipboard })
      table.dispatchEvent(event)
      return event.defaultPrevented
    }

    table.focus()
    fireEvent.keyDown(table, { key: 'ArrowDown' })
    fireEvent.keyDown(table, { key: 'ArrowDown', shiftKey: true })
    fireEvent.keyDown(table, { key: 'ArrowRight', shiftKey: true })
    flush()

    expect(copy()).toBe(true)
    expect(clipboard.setData).toHaveBeenCalledExactlyOnceWith(
      'text/plain',
      'First\t0\nSecond\t',
    )
    fireEvent.keyDown(table, { key: 'Escape' })
    flush()
    expect(copy()).toBe(false)
    expect(clipboard.setData).toHaveBeenCalledOnce()
  })
})

test('VirtualRows renders only the rows in its initial viewport', () => {
  const h = render(() => {
    const window = createTableVirtualizer({
      mode: 'measured',
      keys: Array.from({ length: 10000 }, (_, index) => String(index)),
      estimateSize: () => 30,
      getScrollElement: () => null,
      overscan: 0,
      initialRect: { width: 800, height: 60 },
    })
    return (
      <div role="list" aria-label="Virtual records">
        <VirtualRows
          window={window}
          layout="block"
          renderRow={(key) => <div role="listitem">Row {key}</div>}
        />
      </div>
    )
  })
  expect(h.getAllByRole('listitem').map((item) => item.textContent)).toEqual([
    'Row 0',
    'Row 1',
  ])
})

describe('grid view', () => {
  const initial: GridDescription = {
    id: 'access',
    title: 'Capabilities',
    rows: [
      { id: 'a /[]', label: 'Alpha' },
      { id: 'b', label: 'Beta', disabled: true },
    ],
    columns: [
      { id: 'view', label: 'View', readOnly: true },
      { id: 'change', label: 'Change' },
    ],
  }
  async function settle() {
    flush()
    await Promise.resolve()
    flush()
  }
  function mount() {
    const [description, setDescription] = createSignal(initial)
    const [values, setValues] = createSignal<Readonly<Record<string, boolean>>>(
      {},
    )
    let accepting = false
    const change = vi.fn(
      (requested: { row: string; column: string; value: boolean }) => {
        if (accepting)
          setValues((old) => ({
            ...old,
            [JSON.stringify([requested.row, requested.column])]:
              requested.value,
          }))
      },
    )
    const [bindings, setBindings] = createSignal<GridBindings>({
      value: (row, column) => values()[JSON.stringify([row, column])] ?? false,
      onValueChange: change,
    })
    const h = render(() => (
      <Errored fallback={(error) => <p role="alert">{String(error())}</p>}>
        <GridView description={description()} bindings={bindings()} />
      </Errored>
    ))
    flush()
    return {
      ...h,
      description,
      setDescription,
      values,
      setValues,
      bindings,
      setBindings,
      change,
      accept: () => {
        accepting = true
      },
      cell: (name: string) =>
        h.getByRole<HTMLInputElement>('checkbox', { name }),
    }
  }

  test('accepted change and external values preserve the existing input node', async () => {
    const h = mount()
    h.accept()
    const input = h.cell('Alpha Change')
    fireEvent.click(input)
    await settle()
    expect(input.checked).toBe(true)
    expect(h.change).toHaveBeenCalledTimes(1)
    h.setValues({})
    await settle()
    expect(input.checked).toBe(false)
    expect(h.cell('Alpha Change')).toBe(input)
    expect(h.change).toHaveBeenCalledTimes(1)
  })
})
