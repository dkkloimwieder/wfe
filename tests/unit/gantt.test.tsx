import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { cleanup, fireEvent, render, waitFor } from '@solidjs/testing-library'
import { createSignal, createStore, flush } from 'solid-js'
import { Gantt } from '../../packages/components/src/gantt/Gantt'
import * as geometry from '../../packages/components/src/gantt/geometry'
import type {
  GanttInterval,
  GanttRow,
} from '../../packages/components/src/gantt/types'

const range = {
  start: new Date('2026-10-01T00:00:00Z'),
  end: new Date('2026-11-01T00:00:00Z'),
}
const task = (id: string, rowId: string, label = id): GanttInterval => ({
  id,
  rowId,
  label,
  start: new Date('2026-10-03T00:00:00Z'),
  end: new Date('2026-10-07T00:00:00Z'),
})

test('changing the date range updates axis labels and retains the grid lines', () => {
  const [dates, setDates] = createSignal(range)
  const h = render(() => (
    <Gantt rows={[{ id: 'a', label: 'A' }]} intervals={[]} range={dates()} />
  ))
  const axis = h.getByRole('columnheader', { name: 'Timeline, UTC' })
  const line = h.container.querySelector('.ui-gantt-gridline')
  expect(line).not.toBeNull()
  expect(axis.textContent).toContain('Oct 1')

  setDates({ start: range.end, end: new Date('2026-12-01T00:00:00Z') })
  flush()

  expect(axis.textContent).toContain('Nov 1')
  expect(axis.textContent).not.toContain('Oct 1')
  expect(h.container.querySelector('.ui-gantt-gridline')).toBe(line)
})

const scrollToDescriptor = Object.getOwnPropertyDescriptor(
  HTMLElement.prototype,
  'scrollTo',
)

beforeEach(() => {
  Object.defineProperty(document, 'elementFromPoint', {
    configurable: true,
    value: () => null,
  })
  Object.defineProperty(document, 'getAnimations', {
    configurable: true,
    value: () => [],
  })
  Object.defineProperty(Element.prototype, 'getAnimations', {
    configurable: true,
    value: () => [],
  })
  Object.defineProperty(Element.prototype, 'scrollIntoView', {
    configurable: true,
    value() {},
  })
  vi.stubGlobal('matchMedia', () => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  }))
  class Observer {
    observe() {}
    unobserve() {}
    disconnect() {}
    takeRecords() {
      return []
    }
  }
  vi.stubGlobal('ResizeObserver', Observer)
  vi.stubGlobal('IntersectionObserver', Observer)
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(
    function (this: HTMLElement) {
      return this.classList.contains('ui-gantt-scroll')
        ? 480
        : Number.parseFloat(this.style.height) || 0
    },
  )
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(800)
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(480)
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(800)
  Object.defineProperty(HTMLElement.prototype, 'scrollTo', {
    configurable: true,
    value(this: HTMLElement, options: ScrollToOptions | number = {}) {
      if (typeof options !== 'number')
        this.scrollTop = options.top ?? this.scrollTop
      this.dispatchEvent(new Event('scroll'))
    },
  })
})
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.useRealTimers()
  vi.unstubAllGlobals()
  Reflect.deleteProperty(document, 'elementFromPoint')
  Reflect.deleteProperty(document, 'getAnimations')
  Reflect.deleteProperty(Element.prototype, 'getAnimations')
  Reflect.deleteProperty(Element.prototype, 'scrollIntoView')
  if (scrollToDescriptor)
    Object.defineProperty(HTMLElement.prototype, 'scrollTo', scrollToDescriptor)
  else Reflect.deleteProperty(HTMLElement.prototype, 'scrollTo')
})

async function settled() {
  await Promise.resolve()
  flush()
  await Promise.resolve()
  flush()
}

test('Gantt applies the latest viewport size after resize delivery', async () => {
  vi.useFakeTimers({
    toFake: ['requestAnimationFrame', 'cancelAnimationFrame'],
  })
  const observers = new Map<
    Element,
    Set<(entry: ResizeObserverEntry) => void>
  >()
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(private callback: ResizeObserverCallback) {}
      observe(node: Element) {
        const current =
          observers.get(node) ?? new Set<(entry: ResizeObserverEntry) => void>()
        current.add((entry) => this.callback([entry], this))
        observers.set(node, current)
      }
      unobserve() {}
      disconnect() {}
    },
  )
  const h = render(() => (
    <Gantt rows={[{ id: 'a', label: 'A' }]} intervals={[]} range={range} />
  ))
  await settled()
  const viewport = h.container.querySelector('.ui-gantt-scroll')!
  const toolbar = h.container.querySelector('.ui-gantt-toolbar')!
  const deliver = (width: number) => {
    const entry = {
      target: viewport,
      contentRect: new DOMRect(0, 0, width, 380),
      borderBoxSize: [{ inlineSize: width, blockSize: 380 }],
      contentBoxSize: [],
      devicePixelContentBoxSize: [],
    }
    for (const notify of observers.get(viewport)!) notify(entry)
    flush()
  }

  deliver(650)
  deliver(420)
  expect(toolbar.hasAttribute('data-narrow')).toBe(false)
  vi.advanceTimersToNextFrame()
  await settled()
  expect(toolbar.hasAttribute('data-narrow')).toBe(true)

  deliver(650)
  vi.advanceTimersToNextFrame()
  await settled()
  expect(toolbar.hasAttribute('data-narrow')).toBe(false)
})

test('hierarchy expansion proposes state and waits for caller adoption', async () => {
  const rows: GanttRow[] = [
    { id: 'parent', label: 'Parent' },
    { id: 'child', label: 'Child', parentId: 'parent' },
  ]
  const [expanded, setExpanded] = createSignal<string[]>([])
  const change = vi.fn()
  const h = render(() => (
    <Gantt
      rows={rows}
      intervals={[]}
      range={range}
      expandedIds={expanded()}
      onExpandedChange={change}
    />
  ))
  await settled()
  fireEvent.click(await h.findByRole('button', { name: 'Expand Parent' }))
  expect(change).toHaveBeenLastCalledWith(['parent'])
  expect(h.queryByText('Child')).toBeNull()
  setExpanded(['parent'])
  await settled()
  expect(await h.findByText('Child')).toBeTruthy()
  expect(
    h
      .getByRole('button', { name: 'Collapse Parent' })
      .getAttribute('aria-expanded'),
  ).toBe('true')
  expect(h.getByRole('table').getAttribute('aria-rowcount')).toBe('3')
})

test('selection stays controlled and supports additive selection', async () => {
  const [selected, setSelected] = createSignal<string[]>([])
  const change = vi.fn()
  const h = render(() => (
    <Gantt
      rows={[{ id: 'a', label: 'A' }]}
      intervals={[task('first', 'a', 'First'), task('second', 'a', 'Second')]}
      range={range}
      selectedIds={selected()}
      onSelectionChange={change}
    />
  ))
  await settled()
  const first = await h.findByRole('button', { name: /^First,/ })
  fireEvent.click(first)
  expect(change).toHaveBeenLastCalledWith(['first'])
  expect(first.getAttribute('aria-pressed')).toBe('false')
  setSelected(['first'])
  flush()
  expect(first.getAttribute('aria-pressed')).toBe('true')
  fireEvent.click(h.getByRole('button', { name: /^Second,/ }), {
    ctrlKey: true,
  })
  expect(change).toHaveBeenLastCalledWith(['first', 'second'])
  fireEvent.click(first, { metaKey: true })
  expect(change).toHaveBeenLastCalledWith([])
})

test('same-ID accepted input changes update labels, range visibility and row membership', async () => {
  const [items, setItems] = createSignal([task('first', 'a', 'Original')])
  const [rows, setRows] = createSignal<GanttRow[]>([{ id: 'a', label: 'A' }])
  const h = render(() => (
    <Gantt rows={rows()} intervals={items()} range={range} />
  ))
  await settled()
  expect(await h.findByRole('button', { name: /^Original,/ })).toBeTruthy()
  setItems([task('first', 'a', 'Changed')])
  await settled()
  expect(h.queryByRole('button', { name: /^Original,/ })).toBeNull()
  expect(h.getByRole('button', { name: /^Changed,/ })).toBeTruthy()
  setItems([
    {
      ...task('first', 'a', 'Outside'),
      start: new Date('2026-12-01T00:00:00Z'),
      end: new Date('2026-12-02T00:00:00Z'),
    },
  ])
  await settled()
  expect(h.queryByRole('button', { name: /^Outside,/ })).toBeNull()
  setRows([{ id: 'b', label: 'Replacement' }])
  setItems([task('first', 'b', 'Moved')])
  await settled()
  expect(await h.findByText('Replacement')).toBeTruthy()
  expect(
    h
      .getByRole('button', { name: /^Moved,/ })
      .closest('[data-row]')
      ?.getAttribute('data-row'),
  ).toBe('b')
})

test('readonly intervals remain keyboard accessible for detail activation', async () => {
  const item = { ...task('first', 'a', 'Readonly record'), readOnly: true }
  const activate = vi.fn()
  const h = render(() => (
    <Gantt
      rows={[{ id: 'a', label: 'A' }]}
      intervals={[item]}
      range={range}
      onActivate={activate}
    />
  ))
  await settled()
  const bar = await h.findByRole('button', { name: /^Readonly record,/ })
  bar.focus()
  expect(document.activeElement).toBe(bar)
  fireEvent.keyDown(bar, { key: 'Enter' })
  expect(activate).toHaveBeenLastCalledWith(item)
})

test('empty and loading content retains a named schedule and accurate row count', async () => {
  const h = render(() => (
    <Gantt
      label="Delivery schedule"
      rows={[]}
      intervals={[]}
      range={range}
      loading
    />
  ))
  await settled()
  expect(
    h
      .getByRole('region', { name: 'Delivery schedule' })
      .getAttribute('aria-busy'),
  ).toBe('true')
  expect(
    h
      .getByRole('table', { name: 'Delivery schedule' })
      .getAttribute('aria-rowcount'),
  ).toBe('1')
  expect(h.getByText('No items').getAttribute('data-ui-text')).toBe('system')
  expect(h.container.querySelectorAll('[data-interval]')).toHaveLength(0)
})

test('ten thousand rows render only a bounded window and expose later data on scroll', async () => {
  const rows = Array.from({ length: 10000 }, (_, i) => ({
    id: String(i),
    label: `Row ${i}`,
  }))
  const intervals = rows.map((row) => task(row.id, row.id, `Record ${row.id}`))
  const h = render(() => (
    <Gantt rows={rows} intervals={intervals} range={range} rowHeight={36} />
  ))
  await settled()
  expect(await h.findByRole('button', { name: /^Record 0,/ })).toBeTruthy()
  expect(h.container.querySelectorAll('[data-row]').length).toBeLessThan(100)
  expect(h.container.querySelectorAll('[data-interval]').length).toBeLessThan(
    100,
  )
  const scroll = h.container.querySelector<HTMLElement>('.ui-gantt-scroll')!
  scroll.scrollTop = 36000
  fireEvent.scroll(scroll)
  await settled()
  await waitFor(() =>
    expect(h.container.querySelector('[data-row="1000"]')).not.toBeNull(),
  )
  expect(h.container.querySelector('[data-row="0"]')).toBeNull()
  expect(h.container.querySelectorAll('[data-row]').length).toBeLessThan(100)
  expect(h.getByRole('table').getAttribute('aria-rowcount')).toBe('10001')
})

test('a dense resource renders only visible interval lanes and reveals later lanes on scroll', async () => {
  const intervals = Array.from({ length: 1000 }, (_, i) =>
    task(String(i).padStart(4, '0'), 'dense', `Dense record ${i}`),
  )
  const h = render(() => (
    <Gantt
      rows={[{ id: 'dense', label: 'Dense resource' }]}
      rowHeight={36}
      intervals={intervals}
      range={range}
    />
  ))
  await settled()
  expect(
    await h.findByRole('button', { name: /^Dense record 0,/ }),
  ).toBeTruthy()
  expect(h.container.querySelectorAll('[data-interval]').length).toBeLessThan(
    100,
  )
  const scroll = h.container.querySelector<HTMLElement>('.ui-gantt-scroll')!
  scroll.scrollTop = 18000
  fireEvent.scroll(scroll)
  await settled()
  await waitFor(() =>
    expect(h.container.querySelector('[data-interval="0500"]')).not.toBeNull(),
  )
  expect(h.container.querySelector('[data-interval="0000"]')).toBeNull()
  expect(h.container.querySelectorAll('[data-interval]').length).toBeLessThan(
    100,
  )
})

test('editable intervals support keyboard selection without starting a move', async () => {
  const selection = vi.fn()
  const change = vi.fn()
  const h = render(() => (
    <Gantt
      rows={[{ id: 'a', label: 'A' }]}
      intervals={[task('first', 'a', 'First')]}
      range={range}
      onChange={change}
      onSelectionChange={selection}
    />
  ))
  await settled()
  const bar = await h.findByRole('button', { name: /^First,/ })
  fireEvent.keyDown(bar, { key: 's', code: 'KeyS' })
  expect(selection).toHaveBeenCalledWith(['first'])
  expect(change).not.toHaveBeenCalled()
})

test('range updates retain connector and grid nodes instead of remounting them', async () => {
  const [window, setWindow] = createSignal(range)
  const h = render(() => (
    <Gantt
      rows={[
        { id: 'a', label: 'A' },
        { id: 'b', label: 'B' },
      ]}
      intervals={[task('first', 'a'), task('second', 'b')]}
      dependencies={[{ id: 'link', from: 'first', to: 'second' }]}
      range={window()}
    />
  ))
  await settled()
  const path = h.container.querySelector('.ui-gantt-dependencies path')!
  const grid = h.container.querySelector('.ui-gantt-gridline')!
  expect(path).not.toBeNull()
  const originalPath = path.getAttribute('d')
  setWindow({ start: new Date('2026-09-30'), end: new Date('2026-11-02') })
  await settled()
  expect(h.container.querySelector('.ui-gantt-dependencies path')).toBe(path)
  expect(h.container.querySelector('.ui-gantt-gridline')).toBe(grid)
  expect(path.getAttribute('d')).not.toBe(originalPath)
})

test('moving one interval does not reread unrelated interval geometry', async () => {
  let reads = 0
  const other = task('second', 'b')
  const watched = {
    ...other,
    get start() {
      reads++
      return other.start
    },
  }
  const h = render(() => (
    <Gantt
      rows={[
        { id: 'a', label: 'A' },
        { id: 'b', label: 'B' },
      ]}
      intervals={[task('first', 'a', 'First'), watched]}
      range={range}
      onChange={() => {}}
    />
  ))
  await settled()
  const bar = h.getByRole('button', { name: /^First,/ })
  const item = bar.closest<HTMLElement>('.ui-gantt-item')!
  const left = item.style.left
  reads = 0
  fireEvent.keyDown(bar, { key: ' ', code: 'Space' })
  await settled()
  fireEvent.keyDown(bar, { key: 'ArrowRight', code: 'ArrowRight' })
  await settled()
  expect(item.style.left).not.toBe(left)
  expect(reads).toBe(0)
  fireEvent.keyDown(bar, { key: 'Escape', code: 'Escape' })
  await settled()
  expect(item.style.left).toBe(left)
})

test('interval-only parent updates retain row hierarchy and rendered row identity', async () => {
  const parentRead = vi.fn(() => undefined)
  const rows: GanttRow[] = [
    {
      id: 'a',
      label: 'A',
      get parentId() {
        return parentRead()
      },
    },
  ]
  const [data, setData] = createSignal({
    rows,
    intervals: [task('first', 'a', 'First')],
  })
  const h = render(() => (
    <Gantt rows={data().rows} intervals={data().intervals} range={range} />
  ))
  await settled()
  const row = h.container.querySelector('[data-row="a"]')
  const bar = h.container.querySelector('[data-interval="first"]')
  const reads = parentRead.mock.calls.length
  expect(reads).toBeGreaterThan(0)
  setData((current) => ({
    ...current,
    intervals: [{ ...current.intervals[0]!, label: 'Updated' }],
  }))
  await settled()
  expect(h.getByRole('button', { name: /^Updated,/ })).toBe(bar)
  expect(h.container.querySelector('[data-row="a"]')).toBe(row)
  expect(parentRead).toHaveBeenCalledTimes(reads)
})

test('accepting one interval edit repacks only its row in a large schedule', async () => {
  const pack = vi.spyOn(geometry, 'packGanttIntervals')
  const dependencies = vi.spyOn(geometry, 'createGanttDependencyIndex')
  const rows = Array.from({ length: 1000 }, (_, index) => ({
    id: String(index),
    label: `Row ${index}`,
  }))
  const [data, setData] = createSignal({
    intervals: rows.map((row) => task(row.id, row.id)),
    dependencies: [{ id: 'link', from: '0', to: '1' }],
  })
  const h = render(() => (
    <Gantt
      rows={rows}
      intervals={data().intervals}
      dependencies={data().dependencies}
      range={range}
    />
  ))
  await settled()
  const path = h.container.querySelector('.ui-gantt-dependencies path')!
  const original = path.getAttribute('d')
  pack.mockClear()
  dependencies.mockClear()
  setData((current) => ({
    ...current,
    intervals: current.intervals.map((item, index) =>
      index === 0
        ? {
            ...item,
            start: new Date('2026-10-04T00:00:00Z'),
            end: new Date('2026-10-08T00:00:00Z'),
          }
        : item,
    ),
  }))
  await settled()
  expect(pack).toHaveBeenCalledOnce()
  expect(dependencies).not.toHaveBeenCalled()
  expect(h.container.querySelector('.ui-gantt-dependencies path')).toBe(path)
  expect(path.getAttribute('d')).not.toBe(original)
})

test('same-array dependency edits reveal connectors crossing the current viewport', async () => {
  const rows = Array.from({ length: 100 }, (_, index) => ({
    id: String(index),
    label: String(index),
  }))
  const link = { id: 'link', from: '0', to: '1' }
  const [data, setData] = createSignal({
    intervals: [task('0', '0'), task('1', '1'), task('99', '99')],
    dependencies: [link],
  })
  const h = render(() => (
    <Gantt
      rows={rows}
      intervals={data().intervals}
      dependencies={data().dependencies}
      range={range}
    />
  ))
  await settled()
  const viewport = h.container.querySelector<HTMLElement>('.ui-gantt-scroll')!
  viewport.scrollTop = 2000
  fireEvent.scroll(viewport)
  await settled()
  expect(
    h.container.querySelectorAll('.ui-gantt-dependencies path'),
  ).toHaveLength(0)
  link.to = '99'
  setData((current) => ({ ...current }))
  await settled()
  expect(
    h.container.querySelectorAll('.ui-gantt-dependencies path'),
  ).toHaveLength(1)
})

test('accepted overlapping intervals update row and virtual extent when lane count changes', async () => {
  const first = task('first', 'a')
  const second = {
    ...task('second', 'a'),
    start: new Date('2026-10-09'),
    end: new Date('2026-10-12'),
  }
  const [intervals, setIntervals] = createSignal([
    first,
    second,
    task('following', 'b'),
  ])
  const h = render(() => (
    <Gantt
      rows={[
        { id: 'a', label: 'A' },
        { id: 'b', label: 'B' },
      ]}
      intervals={intervals()}
      range={range}
      rowHeight={40}
    />
  ))
  await settled()
  const row = h.container.querySelector<HTMLElement>('[data-row="a"]')!
  const extent = h.container.querySelector<HTMLElement>(
    '.ui-gantt-body > div:not(.ui-gantt-dropzone)',
  )!
  expect(row.style.height).toBe('40px')
  expect(extent.style.height).toBe('80px')
  setIntervals([
    first,
    { ...second, start: first.start, end: first.end },
    task('following', 'b'),
  ])
  await settled()
  expect(row.style.height).toBe('80px')
  expect(extent.style.height).toBe('120px')
  expect(h.getByRole('button', { name: /^following,/ })).toBeTruthy()
  setIntervals([first, second, task('following', 'b')])
  await settled()
  expect(row.style.height).toBe('40px')
  expect(extent.style.height).toBe('80px')
})

test('same-reference row store parent changes still update visible hierarchy', async () => {
  const [rows, setRows] = createStore<GanttRow[]>([
    { id: 'a', label: 'A' },
    { id: 'b', label: 'B', parentId: 'a' },
  ])
  const h = render(() => <Gantt rows={rows} intervals={[]} range={range} />)
  await settled()
  expect(h.queryByText('B')).toBeNull()
  setRows((draft) => {
    draft[1]!.parentId = undefined
  })
  await settled()
  expect(h.getByText('B')).toBeTruthy()
})
