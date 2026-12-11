import {
  type ChartProps,
  Chart,
  defineChart,
  lineY,
  scaleLinear,
  tooltip,
  type ChartValue,
} from '@wfe/components/chart'
import { expect, test, vi, describe, afterEach } from 'vitest'
import { render, fireEvent, cleanup } from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
import { ChartView, type ChartDescription } from '@wfe/generator/chart'
import {
  Diagram,
  type DiagramNode,
  type DiagramSelection,
} from '@wfe/components/diagram'

test('selection callbacks receive raw records and reactive callback replacements take effect', () => {
  const rows = [
    { x: 0, y: 2 },
    { x: 1, y: 3 },
  ]
  const first =
    vi.fn<NonNullable<ChartProps<{ x: number; y: number }>['onSelect']>>()
  const second =
    vi.fn<NonNullable<ChartProps<{ x: number; y: number }>['onSelect']>>()
  const [select, setSelect] = createSignal(() => first)
  const spec = defineChart({
    marks: [lineY(rows, { x: 'x', y: 'y' })],
    scales: { x: { scale: scaleLinear }, y: { scale: scaleLinear } },
    tooltip,
  })
  const h = render(() => (
    <Chart
      definition={spec}
      ariaLabel="Requests"
      width={480}
      height={260}
      onSelect={select()}
    />
  ))
  flush()
  const svg = h.container.querySelector('svg')!
  fireEvent.focusIn(svg)
  fireEvent.keyDown(svg, { key: 'ArrowRight' })
  fireEvent.keyDown(svg, { key: 'Enter' })
  flush()
  expect(rows).toContain(first.mock.calls[0]?.[0]?.datum)
  const prior = first.mock.calls.length
  setSelect(() => second)
  flush()
  fireEvent.keyDown(svg, { key: 'ArrowRight' })
  fireEvent.keyDown(svg, { key: 'Enter' })
  flush()
  expect(rows).toContain(second.mock.calls[0]?.[0]?.datum)
  expect(first).toHaveBeenCalledTimes(prior)
})

describe('generator chart', () => {
  type Row = {
    id: string
    x: number
    label: string
    y: number | null
    at: Date
  }
  const rows: Row[] = [
    {
      id: 'a',
      x: 0,
      label: 'First',
      y: -2,
      at: new Date('2026-01-01T00:00:00Z'),
    },
    {
      id: 'b',
      x: 1,
      label: 'Second',
      y: 3,
      at: new Date('2026-01-02T00:00:00Z'),
    },
  ]
  const description: Extract<
    ChartDescription<Row>,
    { kind: 'line' | 'area' | 'scatter' }
  > = {
    id: 'requests',
    ariaLabel: 'Generated requests',
    kind: 'line',
    key: 'id',
    x: { field: 'x', scale: 'linear' },
    y: { field: 'y' },
    height: 240,
  }

  test('row, label, formatter and status changes retain the same chart host', () => {
    const [data, setData] = createSignal(rows)
    const [d, setDescription] = createSignal(description)
    const [status, setStatus] = createSignal<{
      loading?: boolean
      error?: string
    }>({})
    const [formatters, setFormatters] = createSignal({
      amount: (value: ChartValue) => `Count ${String(value)}`,
    })
    const h = render(() => (
      <ChartView
        description={d()}
        bindings={{ rows: data, status, formatters: formatters() }}
      />
    ))
    flush()
    const svg = h.getByRole('img', { name: 'Generated requests' })
    const line = svg.querySelector('.ts-chart__line path')!
    const before = line.getAttribute('d')
    setData(rows.map((row) => ({ ...row, y: row.id === 'a' ? 4 : 0 })))
    setDescription({
      ...description,
      ariaLabel: 'Updated requests',
      y: { field: 'y', formatter: 'amount' },
    })
    setStatus({ loading: true })
    flush()
    expect(h.getByRole('img', { name: 'Updated requests' })).toBe(svg)
    expect(svg.querySelector('.ts-chart__line path')).toBe(line)
    expect(line.getAttribute('d')).not.toBe(before)
    expect(svg.textContent).toContain('Count')
    setFormatters({ amount: (value) => `Accepted ${String(value)}` })
    setStatus({ error: 'Application supplied failure' })
    flush()
    expect(svg.textContent).toContain('Accepted')
    expect(h.getByRole('alert').textContent).toContain(
      'Application supplied failure',
    )
    expect(h.container.querySelector('svg')).toBe(svg)
  })
})

describe('diagram', () => {
  const nodes: readonly DiagramNode[] = Object.freeze([
    Object.freeze({
      id: 'a',
      label: 'A',
      x: -100,
      y: 20,
      width: 200,
      height: 100,
      data: 'a',
      ports: [
        {
          id: 'field',
          label: 'Account ID',
          side: 'right' as const,
          offset: 70,
        },
      ],
    }),
    Object.freeze({
      id: 'b',
      label: 'B',
      x: 400,
      y: 100,
      width: 200,
      height: 100,
      data: 'b',
    }),
  ])
  const edges = [
    {
      id: 'ab',
      label: 'owns',
      source: { node: 'a', port: 'field' },
      target: { node: 'b' },
      data: 'ab',
    },
  ]
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  test('Diagram requests node selection and renders the accepted value', () => {
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        disconnect() {}
      },
    )
    const [selection, setSelection] = createSignal<DiagramSelection | null>(
      null,
    )
    const request = vi.fn()
    const h = render(() => (
      <Diagram
        label="Relationships"
        nodes={nodes}
        edges={edges}
        selection={selection()}
        onSelectionChange={request}
      />
    ))
    flush()
    const button = h.getByRole('button', { name: 'Inspect A' })
    fireEvent.click(button)
    flush()
    expect(request).toHaveBeenCalledExactlyOnceWith({ kind: 'node', id: 'a' })
    expect(button.getAttribute('aria-pressed')).toBe('false')
    setSelection({ kind: 'node', id: 'a' })
    flush()
    expect(button.getAttribute('aria-pressed')).toBe('true')
  })
})
