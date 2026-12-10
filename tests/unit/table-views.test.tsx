import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import {
  cleanup,
  fireEvent,
  render,
  waitFor,
  within,
} from '@solidjs/testing-library'
import { createRoot, createSignal, flush } from 'solid-js'
import {
  ReadOnlyTable,
  TableWorkspace,
  createTable,
  type TableControlsPlacement,
  type TableView,
  type TableViewList,
  type TableViewState,
  type TableViewStorage,
} from '@wfe/components/table'
import { columnOrder } from '@wfe/components/table/column-order'
import { controlsPane } from '@wfe/components/table/controls-pane'
import { createTableCore, DisplayTable } from '@wfe/components/table/core'
import { grouping } from '@wfe/components/table/grouping'
import { views } from '@wfe/components/table/views'
import { createTableViews } from '../../packages/components/src/table/createTableViews'

const system: TableView = {
  id: 'system',
  name: 'All records',
  state: { version: 1 },
}

function memory(data: TableViewList = { views: [] }) {
  let current = data
  const storage = {
    list: vi.fn(() => Promise.resolve(structuredClone(current))),
    save: vi.fn((view: TableView) => {
      current = {
        ...current,
        views: [...current.views.filter(({ id }) => id !== view.id), view],
      }
      return Promise.resolve()
    }),
    remove: vi.fn((id: string) => {
      current = {
        views: current.views.filter((item) => item.id !== id),
        defaultId: current.defaultId === id ? null : current.defaultId,
      }
      return Promise.resolve()
    }),
    setDefault: vi.fn((id: string | null) => {
      current = { ...current, defaultId: id }
      return Promise.resolve()
    }),
  } satisfies TableViewStorage
  return storage
}

function fixture() {
  return createTable({
    source: {
      ids: () => ['row'],
      get: () => ({ name: 'Cable', status: 'Open', day: '2026-11-20' }),
    },
    columns: [
      {
        id: 'name',
        header: 'Product',
        accessorKey: 'name',
        filterFn: () => true,
        sortFn: () => 0,
      },
      {
        id: 'status',
        header: 'Status',
        accessorKey: 'status',
        filterFn: () => true,
        sortFn: () => 0,
      },
      { id: 'day', header: 'Day', accessorKey: 'day', filterFn: () => true },
    ],
  })
}

async function choose(trigger: HTMLElement, name: string | RegExp) {
  trigger.focus()
  fireEvent.keyDown(trigger, { key: 'ArrowDown' })
  flush()
  fireEvent.click(await within(document.body).findByRole('option', { name }))
  flush()
}

function choice(container: HTMLElement, label: string) {
  const trigger = container.querySelector<HTMLButtonElement>(
    `button[aria-label="${label}"]`,
  )
  if (!trigger) throw new Error(`Missing select: ${label}`)
  return trigger
}
const savedPicker = (container: HTMLElement) => choice(container, 'Saved view')

function viewActions(trigger: HTMLElement) {
  trigger.focus()
  fireEvent.keyDown(trigger, { key: 'ArrowDown' })
  flush()
  return within(document.body)
}

const scrollIntoView = Object.getOwnPropertyDescriptor(
  HTMLElement.prototype,
  'scrollIntoView',
)
beforeEach(() => {
  vi.stubGlobal('matchMedia', () => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  }))
  Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', {
    configurable: true,
    value: () => {},
  })
})
afterEach(() => {
  cleanup()
  if (scrollIntoView)
    Object.defineProperty(
      HTMLElement.prototype,
      'scrollIntoView',
      scrollIntoView,
    )
  else Reflect.deleteProperty(HTMLElement.prototype, 'scrollIntoView')
  vi.unstubAllGlobals()
})

test('captures and restores every table setting and discards removed fields', async () => {
  const storage = memory({
    defaultId: 'configured',
    views: [
      {
        id: 'configured',
        name: 'Configured',
        state: {
          version: 1,
          columnFilters: [
            { id: 'name', value: 'Cable' },
            {
              id: 'status',
              value: { operator: 'in', values: ['Retired', 'Open'] },
            },
            { id: 'day', value: { start: '2026-11-20', end: 'invalid' } },
            { id: 'removed', value: 'old' },
          ],
          globalFilter: 'Cab',
          sorting: [
            { id: 'removed', desc: false },
            { id: 'name', desc: true },
          ],
          grouping: ['removed', 'status'],
          groupSorting: [{ id: 'status', depth: 1, desc: true }],
          columnOrder: ['day', 'status', 'removed', 'name'],
          columnVisibility: { day: false, removed: false },
          columnSizing: { removed: 25, name: 150 },
          columnPinning: { start: ['status', 'removed'], end: ['name'] },
          columnAlignment: { name: 'right', removed: 'center' },
          pageSize: 10,
          extraFilters: { warehouse: 'North' },
          formatting: { wrap: true },
          controls: { placement: 'right', collapsed: false, size: 35 },
        },
      },
    ],
  })
  const [warehouse, setWarehouse] = createSignal('All')
  const [wrap, setWrap] = createSignal(false)
  const apply = vi.fn()
  let table!: ReturnType<typeof fixture>
  const h = render(() => {
    table = fixture()
    return (
      <ReadOnlyTable
        table={table}
        cellWrap={wrap() ? 'anywhere' : 'normal'}
        controlsResizable
        clientPagination={{ pageSizes: [5, 10] }}
        onApplyFilters={(criteria) => {
          apply(criteria)
          table.setColumnFilters(criteria.columnFilters)
          table.setGlobalFilter(criteria.globalFilter)
        }}
        filter={(column) =>
          column.id === 'status'
            ? { kind: 'select', choices: [{ value: 'Open', label: 'Open' }] }
            : column.id === 'day'
              ? { kind: 'date-range' }
              : undefined
        }
        views={{
          storage,
          systemViews: [system],
          extraFilters: {
            capture: () => ({ warehouse: warehouse() }),
            restore: (value) => {
              if (
                value &&
                typeof value === 'object' &&
                'warehouse' in value &&
                typeof value.warehouse === 'string'
              )
                setWarehouse(value.warehouse)
            },
          },
          formatting: {
            capture: () => ({ wrap: wrap() }),
            restore: (value) =>
              setWrap(
                Boolean(
                  value &&
                  typeof value === 'object' &&
                  'wrap' in value &&
                  value.wrap === true,
                ),
              ),
          },
        }}
      />
    )
  })
  const picker = savedPicker(h.container)
  await waitFor(() => expect(picker.textContent).toContain('Configured'))
  expect(table.state.columnFilters).toEqual([
    { id: 'day', value: { start: '2026-11-20', end: undefined } },
    { id: 'name', value: 'Cable' },
    { id: 'status', value: { operator: 'in', values: ['Open'] } },
  ])
  expect(table.state.globalFilter).toBe('Cab')
  expect(table.state.sorting).toEqual([{ id: 'name', desc: true }])
  expect(table.state.grouping).toEqual(['status'])
  expect(table.state.groupSorting).toEqual([
    { id: 'status', depth: 0, desc: true },
  ])
  expect(table.state.columnOrder).toEqual(['day', 'status', 'name'])
  expect(table.state.columnVisibility).toEqual({
    day: false,
    name: true,
    status: true,
  })
  expect(table.state.columnSizing).toEqual({ name: 150 })
  expect(table.state.columnPinning).toEqual({
    start: ['status'],
    end: ['name'],
  })
  expect(
    h.container
      .querySelector('th[data-column="name"]')
      ?.getAttribute('data-column-alignment'),
  ).toBe('right')
  expect(
    h.container.querySelector<HTMLTableColElement>(
      'col[data-column-width="name"]',
    )?.style.width,
  ).toBe('150px')
  expect(choice(h.container, 'Page size').textContent).toContain('10')
  expect(
    h
      .getByRole('region', { name: 'Read-only table' })
      .getAttribute('data-controls-placement'),
  ).toBe('right')
  expect(
    h
      .getByRole('button', { name: 'Table controls' })
      .getAttribute('aria-expanded'),
  ).toBe('false')
  expect(warehouse()).toBe('North')
  expect(h.getByRole('table').getAttribute('data-cell-wrap')).toBe('anywhere')
  expect(apply).toHaveBeenCalledOnce()

  fireEvent.input(h.getByRole('searchbox'), {
    target: { value: 'Edited search' },
  })
  flush()
  expect(table.state.globalFilter).toBe('Cab')
  await choose(picker, /^ALL RECORDS\s*System view$/)
  expect(table.state.columnFilters).toEqual([])
  expect(table.state.globalFilter).toBe('')
  expect(table.getColumns().map(({ id }) => id)).toEqual([
    'name',
    'status',
    'day',
  ])
  expect(choice(h.container, 'Page size').textContent).toContain('5')
  expect(
    h
      .getByRole('region', { name: 'Read-only table' })
      .getAttribute('data-controls-placement'),
  ).toBe('left')
  expect(warehouse()).toBe('All')

  await choose(picker, 'Configured')
  expect(table.state.globalFilter).toBe('Cab')
})

test('protects system views and supports copy, save, rename, default, reset and removal', async () => {
  const storage = memory()
  const { views, current, setCurrent, dispose } = createRoot((dispose) => {
    const [current, setCurrent] = createSignal<TableViewState>({
      version: 1,
      globalFilter: '',
    })
    const views = createTableViews({
      configuration: () => ({
        storage,
        systemViews: [system],
        initialViewId: system.id,
      }),
      capture: current,
      normalize: (state) => state,
      restore: setCurrent,
    })
    return { views, current, setCurrent, dispose }
  })
  try {
    flush()
    await waitFor(() => expect(views.ready()).toBe(true))
    expect(views.locked()).toBe(true)
    setCurrent({ version: 1, globalFilter: 'Cable' })
    flush()
    expect(views.dirty()).toBe(true)
    expect(await views.save('Same', 'save')).toBe(false)
    expect(await views.save('Same', 'rename')).toBe(false)
    expect(await views.remove()).toBe(false)
    expect(storage.save).not.toHaveBeenCalled()
    expect(storage.remove).not.toHaveBeenCalled()

    expect(await views.save('My table', 'copy')).toBe(true)
    flush()
    const userId = views.selected()!.id
    expect(views.locked()).toBe(false)
    expect(views.dirty()).toBe(false)
    expect(storage.save.mock.calls[0]?.[0].state.globalFilter).toBe('Cable')
    expect(await views.changeDefault()).toBe(true)
    flush()
    expect(views.defaultId()).toBe(userId)

    setCurrent({ version: 1, globalFilter: 'Unapplied' })
    flush()
    expect(await views.save('Renamed', 'rename')).toBe(true)
    flush()
    expect(views.selected()?.name).toBe('Renamed')
    expect(views.dirty()).toBe(true)
    views.choose(userId)
    flush()
    expect(current().globalFilter).toBe('Cable')
    expect(views.dirty()).toBe(false)

    setCurrent({ version: 1, globalFilter: 'Saved changes' })
    flush()
    expect(await views.save('Renamed', 'save')).toBe(true)
    flush()
    expect(views.selected()?.state.globalFilter).toBe('Saved changes')
    expect(await views.remove()).toBe(true)
    flush()
    expect(views.defaultId()).toBeUndefined()
    expect(views.selected()).toBeUndefined()
    expect(current().globalFilter).toBe('Saved changes')
    expect(views.views().map(({ name }) => name)).toEqual(['All records'])
  } finally {
    dispose()
  }
})

test('shows storage failures and keeps selection and editable data', async () => {
  const storage = memory()
  storage.list.mockRejectedValueOnce(new Error('offline'))
  storage.save.mockRejectedValueOnce(new Error('write failed'))
  const h = render(() => (
    <TableWorkspace
      defaultControlsPlacement="top"
      views={{
        storage,
        systemViews: [system],
        initialViewId: system.id,
        capture: () => ({ version: 1 }),
        restore() {},
      }}
      controls={<span>Options</span>}
    >
      Results
    </TableWorkspace>
  ))
  const workspace = h.getByRole('region')
  expect(workspace.getAttribute('data-controls-placement')).toBe('top')
  expect((await h.findByRole('alert')).textContent).toBe(
    'Could not load saved views.',
  )
  fireEvent.click(h.getByRole('button', { name: 'Retry loading views' }))
  flush()
  await waitFor(() =>
    expect(savedPicker(h.container).textContent).toContain('ALL RECORDS'),
  )
  const menu = viewActions(h.getByRole('button', { name: 'View actions' }))
  expect(
    (await menu.findByRole('menuitem', { name: 'Delete view' })).getAttribute(
      'aria-disabled',
    ),
  ).toBe('true')
  fireEvent.keyDown(menu.getByRole('menuitem', { name: 'Save as' }), {
    key: 'Enter',
  })
  flush()
  const dialog = within(
    await within(document.body).findByRole('dialog', { name: 'Save as' }),
  )
  fireEvent.input(dialog.getByRole('textbox', { name: 'View name' }), {
    target: { value: 'Mine' },
  })
  flush()
  fireEvent.submit(
    dialog.getByRole('button', { name: 'Save as' }).closest('form')!,
  )
  flush()
  expect((await dialog.findByRole('alert')).textContent).toBe(
    'Could not update saved views. Try again.',
  )
  expect(
    dialog.getByRole<HTMLInputElement>('textbox', { name: 'View name' }).value,
  ).toBe('Mine')
  expect(storage.save).toHaveBeenCalledOnce()
})

test('keeps the legacy picker in the Filters section and calls its callback', async () => {
  const [value, setValue] = createSignal('all')
  const change = vi.fn(setValue)
  const h = render(() => {
    const table = fixture()
    return (
      <ReadOnlyTable
        table={table}
        savedViews={{
          value: value(),
          choices: [
            { value: 'all', label: 'All' },
            { value: 'mine', label: 'Mine' },
          ],
          label: 'Legacy view',
          onChange: change,
        }}
      />
    )
  })
  const picker = choice(h.container, 'Legacy view')
  expect(picker.closest('.table-workspace-controls')).toBeTruthy()
  fireEvent.click(h.getByRole('button', { name: 'Table controls' }))
  flush()
  await choose(picker, 'Mine')
  expect(change).toHaveBeenCalledExactlyOnceWith('mine')
  expect(picker.textContent).toContain('Mine')
  expect(h.queryByRole('button', { name: 'View actions' })).toBeNull()
})

test('requests the same controlled placement changes from the selector and a saved view', async () => {
  const storage = memory()
  const [placement, setPlacement] = createSignal<TableControlsPlacement>('left')
  const onChange = vi.fn((next: TableControlsPlacement) => setPlacement(next))
  const h = render(() => (
    <TableWorkspace
      controls={<span>Options</span>}
      controlsPlacement={placement()}
      onControlsPlacementChange={onChange}
      views={{
        storage,
        systemViews: [
          system,
          {
            id: 'right',
            name: 'Right controls',
            state: { version: 1, controls: { placement: 'right' } },
          },
        ],
        initialViewId: system.id,
        capture: () => ({ version: 1 }),
        restore() {},
      }}
    >
      Results
    </TableWorkspace>
  ))
  const picker = savedPicker(h.container)
  await waitFor(() => expect(picker.textContent).toContain('ALL RECORDS'))
  fireEvent.click(h.getByRole('button', { name: 'Table controls' }))
  flush()
  await choose(choice(h.container, 'Controls placement'), 'Top')
  expect(onChange).toHaveBeenNthCalledWith(1, 'top')
  await choose(picker, /^RIGHT CONTROLS\s*System view$/)
  expect(onChange).toHaveBeenNthCalledWith(2, 'right')
  expect(h.getByRole('region').getAttribute('data-controls-placement')).toBe(
    'right',
  )
})

test('keeps the toolbar picker and puts view actions beside the pane picker', async () => {
  const storage = memory()
  const h = render(() => {
    const table = fixture()
    return (
      <ReadOnlyTable
        table={table}
        messages={{ systemView: 'Built-in view' }}
        views={{ storage, systemViews: [system], initialViewId: system.id }}
      />
    )
  })
  const toolbar = h.container.querySelector<HTMLElement>(
    '.table-workspace-header',
  )!
  const picker = savedPicker(h.container)
  expect(toolbar.contains(picker)).toBe(true)
  expect(
    within(toolbar).queryByRole('button', { name: 'View actions' }),
  ).toBeNull()
  const toggle = within(toolbar).getByRole('button', { name: 'Table controls' })
  expect(toggle.getAttribute('aria-expanded')).toBe('false')
  fireEvent.click(toggle)
  flush()
  expect(toggle.getAttribute('aria-expanded')).toBe('true')
  const pane = h.getByRole('complementary', { name: 'Table controls' })
  const viewGroup = within(pane).getByRole('group', { name: 'Saved view' })
  expect(
    within(viewGroup).getByRole('button', { name: 'View actions' }),
  ).toBeTruthy()
  const panePicker = savedPicker(viewGroup)
  await waitFor(() => expect(panePicker.textContent).toBe('ALL RECORDS'))
  expect(picker.textContent).toBe(panePicker.textContent)
  expect(picker.hasAttribute('data-ui-control-decoration')).toBe(false)
  for (const trigger of [picker, panePicker]) {
    expect(
      within(trigger).getByRole('img', { name: 'Built-in view' }),
    ).toBeTruthy()
  }
  expect(
    picker.querySelector('.ui-choice-icon')?.getAttribute('aria-hidden'),
  ).toBe('true')
})

test('keeps view actions available according to permissions without status tags', async () => {
  const mine: TableView = {
    id: 'mine',
    name: 'My records',
    state: { version: 1 },
  }
  const storage = memory({ views: [mine] })
  const h = render(() => {
    const table = fixture()
    return (
      <ReadOnlyTable
        table={table}
        views={{ storage, systemViews: [system], initialViewId: system.id }}
      />
    )
  })
  const picker = savedPicker(h.container)
  const actions = h.getByRole('button', { name: 'View actions' })
  await waitFor(() => expect(picker.textContent).toBe('ALL RECORDS'))
  expect(h.queryByText('System view')).toBeNull()
  const menu = viewActions(actions)
  for (const name of ['Save view', 'Rename view', 'Delete view']) {
    expect(
      (await menu.findByRole('menuitem', { name })).getAttribute(
        'aria-disabled',
      ),
    ).toBe('true')
  }
  fireEvent.keyDown(menu.getByRole('menuitem', { name: 'Save as' }), {
    key: 'Escape',
  })
  flush()
  await choose(picker, mine.name)
  expect(picker.textContent).toBe(mine.name)
  expect(within(picker).queryByRole('img')).toBeNull()
  fireEvent.input(h.getByRole('searchbox'), { target: { value: 'Cable' } })
  flush()
  expect(h.queryByText('Unsaved changes')).toBeNull()
  viewActions(actions)
  expect(
    (await menu.findByRole('menuitem', { name: 'Save view' })).getAttribute(
      'aria-disabled',
    ),
  ).not.toBe('true')
})

test('legacy saved pane states leave the workspace toggle unchanged', async () => {
  const storage = memory({
    views: [
      {
        id: 'open',
        name: 'Legacy open',
        state: { version: 1, controls: { placement: 'top', collapsed: false } },
      },
      {
        id: 'closed',
        name: 'Legacy closed',
        state: { version: 1, controls: { collapsed: true } },
      },
    ],
  })
  const h = render(() => (
    <TableWorkspace
      controls="Options"
      views={{ storage, capture: () => ({ version: 1 }), restore() {} }}
    >
      Results
    </TableWorkspace>
  ))
  const toggle = h.getByRole('button', { name: 'Table controls' })
  const picker = savedPicker(h.container)
  await waitFor(() => expect(picker.disabled).toBe(false))
  expect(toggle.getAttribute('aria-expanded')).toBe('false')
  await choose(picker, 'Legacy open')
  expect(toggle.getAttribute('aria-expanded')).toBe('false')
  fireEvent.click(toggle)
  flush()
  await choose(picker, 'Legacy closed')
  expect(toggle.getAttribute('aria-expanded')).toBe('true')
  fireEvent.click(toggle)
  flush()
  await choose(picker, 'Legacy open')
  expect(toggle.getAttribute('aria-expanded')).toBe('false')
})

test('puts placement after every controls section', () => {
  const storage = memory()
  const h = render(() => (
    <TableWorkspace
      controls={<section aria-label="Last section">Options</section>}
      views={{ storage, capture: () => ({ version: 1 }), restore() {} }}
    >
      Results
    </TableWorkspace>
  ))
  const placement = choice(h.container, 'Controls placement')
  const body = placement.closest('.table-workspace-controls-body')
  expect(body?.lastElementChild?.contains(placement)).toBe(true)
  expect(body?.lastElementChild?.previousElementSibling).toBe(
    h.getByRole('region', { name: 'Last section' }),
  )
})

test('the column-order feature saves and restores a keyboard move', async () => {
  const mine: TableView = {
    id: 'mine',
    name: 'My order',
    state: { version: 1 },
  }
  const storage = memory({ views: [mine], defaultId: mine.id })
  const h = render(() => {
    const table = createTableCore({
      source: { ids: () => [], get: () => undefined },
      columns: [
        { id: 'name', header: 'Name' },
        { id: 'status', header: 'Status' },
      ],
      features: [
        columnOrder(),
        controlsPane(),
        views({ storage, systemViews: [system] }),
      ],
    })
    return <DisplayTable table={table} />
  })
  const picker = await waitFor(() => savedPicker(h.container))
  await waitFor(() => expect(picker.textContent).toBe(mine.name))
  const order = () =>
    h.getAllByRole('columnheader').map((node) => node.dataset.columnHeader)
  const move = h.getByRole<HTMLButtonElement>('button', {
    name: 'Move Status column',
  })
  const menuElement = document.getElementById(
    move.getAttribute('aria-controls')!,
  )
  Object.defineProperty(menuElement, 'hidePopover', { value() {} })
  fireEvent.keyDown(move, { key: 'ArrowLeft' })
  flush()
  expect(order()).toEqual(['status', 'name'])
  fireEvent.click(h.getByRole('button', { name: 'Table controls' }))
  flush()
  const pane = h.getByRole('complementary', { name: 'Table controls' })
  const menu = viewActions(
    within(pane).getByRole('button', { name: 'View actions' }),
  )
  fireEvent.keyDown(await menu.findByRole('menuitem', { name: 'Save view' }), {
    key: 'Enter',
  })
  await waitFor(() => expect(storage.save).toHaveBeenCalledOnce())
  const saved = storage.save.mock.calls[0]![0].state
  expect(saved.columnOrder).toEqual(['status', 'name'])
  expect(saved.controls?.collapsed).toBeUndefined()
  const panePicker = savedPicker(pane)
  await waitFor(() => expect(panePicker.disabled).toBe(false))
  await choose(panePicker, /^ALL RECORDS\s*System view$/)
  expect(order()).toEqual(['name', 'status'])
  expect(picker.textContent).toBe('ALL RECORDS')
  await choose(panePicker, mine.name)
  expect(order()).toEqual(['status', 'name'])
  expect(picker.textContent).toBe(mine.name)
})

test('saved views restore group aggregate choices and old views use column defaults', async () => {
  const legacy: TableView = {
    ...system,
    state: { version: 1, grouping: ['status'] },
  }
  const mine: TableView = {
    id: 'mine',
    name: 'Maximum',
    state: {
      ...legacy.state,
      groupAggregations: { quantity: 'max', date: 'none', status: 'max' },
    },
  }
  const storage = memory({ views: [mine], defaultId: mine.id })
  const rows = {
    a: { status: 'Open', quantity: 2, date: '2026-12-04', item: 'A-1' },
    b: { status: 'Open', quantity: 7, date: '2026-12-07', item: 'A-2' },
  }
  const h = render(() => {
    const table = createTableCore({
      source: {
        ids: () => Object.keys(rows),
        get: (id) => rows[id as keyof typeof rows],
      },
      columns: [
        { id: 'status', accessorKey: 'status', aggregation: { type: 'text' } },
        {
          id: 'quantity',
          accessorKey: 'quantity',
          aggregation: { type: 'number' },
        },
        { id: 'date', accessorKey: 'date', aggregation: { type: 'date' } },
        { id: 'item', header: 'Item number', accessorKey: 'item' },
      ],
      features: [
        grouping(),
        controlsPane(),
        views({ storage, systemViews: [legacy] }),
      ],
    })
    return (
      <DisplayTable
        table={table}
        columnAlignment={{ quantity: 'left' }}
        formatValue={(value) => `[${String(value)}]`}
      />
    )
  })
  const summary = (id: string) =>
    h.container.querySelector(`[data-group-summary="${id}"]`)?.textContent
  const picker = await waitFor(() => savedPicker(h.container))
  await waitFor(() => expect(picker.textContent).toBe(mine.name))
  expect(summary('quantity')).toBe('[7]')
  expect(summary('date')).toBeUndefined()
  expect(summary('status')).toBe('[1]')
  expect(
    h.container
      .querySelector('[data-column-header="quantity"]')
      ?.getAttribute('data-column-alignment'),
  ).toBe('right')
  fireEvent.click(h.getByRole('button', { name: 'Table controls' }))
  flush()
  const add = await waitFor(() => choice(h.container, 'Add summary'))
  expect(add.textContent).toBe('Choose a column')
  expect(choice(h.container, 'quantity summary').textContent).toBe('Max')
  await choose(add, 'Item number')
  expect(choice(h.container, 'Item number summary').textContent).toBe(
    'Distinct count',
  )
  expect(summary('item')).toBe('[2]')
  expect(
    h.container
      .querySelector('[data-group-summary="item"]')
      ?.closest('td')
      ?.getAttribute('data-column-alignment'),
  ).toBe('right')
  fireEvent.click(h.getByRole('button', { name: 'Remove Item number summary' }))
  flush()
  expect(summary('item')).toBeUndefined()
  await choose(picker, /^ALL RECORDS\s*System view$/)
  expect(summary('quantity')).toBe('[9]')
  expect(summary('date')).toBe('[2026-12-04] – [2026-12-07]')
  await choose(picker, mine.name)
  expect(summary('quantity')).toBe('[7]')
  expect(summary('date')).toBeUndefined()
})

test('keeps a filter and its clear button together when placement changes', async () => {
  const storage = memory()
  const h = render(() => {
    const table = fixture()
    return (
      <ReadOnlyTable
        table={table}
        views={{
          storage,
          systemViews: [
            system,
            {
              id: 'top',
              name: 'Top controls',
              state: { version: 1, controls: { placement: 'top' } },
            },
          ],
          initialViewId: system.id,
        }}
      />
    )
  })
  const workspace = h.getByRole('region', { name: 'Read-only table' })
  const picker = savedPicker(h.container)
  await waitFor(() => expect(picker.textContent).toBe('ALL RECORDS'))
  fireEvent.click(h.getByRole('button', { name: 'Table controls' }))
  flush()
  const product = h.getByRole<HTMLInputElement>('textbox', { name: 'Product' })
  const surface = product.closest('[data-ui-control-surface]')
  expect(h.queryByRole('button', { name: 'Clear Product filter' })).toBeNull()
  await choose(picker, /^TOP CONTROLS\s*System view$/)
  expect(workspace.getAttribute('data-controls-placement')).toBe('top')
  expect(h.getByRole('textbox', { name: 'Product' })).toBe(product)
  fireEvent.input(product, { target: { value: 'Cable' } })
  flush()
  expect(product.value).toBe('Cable')
  const clear = h.getByRole('button', { name: 'Clear Product filter' })
  expect(surface?.contains(clear)).toBe(true)
  fireEvent.click(clear)
  flush()
  expect(product.value).toBe('')
  expect(document.activeElement).toBe(product)
})

test('a filter binding can normalize a retired value to null', async () => {
  const storage = memory({
    defaultId: 'saved',
    views: [
      {
        id: 'saved',
        name: 'Saved filters',
        state: { version: 1, extraFilters: 'Retired warehouse' },
      },
    ],
  })
  const [extra, setExtra] = createSignal<string | null>('North')
  const h = render(() => {
    const table = fixture()
    return (
      <ReadOnlyTable
        table={table}
        views={{
          storage,
          extraFilters: {
            capture: extra,
            normalize: (value) => (value === 'North' ? value : null),
            restore: (value) =>
              setExtra(typeof value === 'string' ? value : null),
          },
        }}
      />
    )
  })
  await waitFor(() =>
    expect(savedPicker(h.container).textContent).toBe('Saved filters'),
  )
  expect(extra()).toBeNull()
  const menu = viewActions(h.getByRole('button', { name: 'View actions' }))
  expect(
    (await menu.findByRole('menuitem', { name: 'Save view' })).getAttribute(
      'aria-disabled',
    ),
  ).toBe('true')
})
