import {
  areaY,
  barY,
  Chart,
  defineChart,
  dot,
  lineY,
  scaleBand,
  scaleLinear,
} from '@wfe/components/chart'
import { ChartView, type ChartDescription } from '@wfe/generator/chart'

const rows = [
  { key: 'a', first: 5, second: 3, third: 7 },
  { key: 'b', first: 8, second: 6, third: 2 },
]
type Row = (typeof rows)[number]
type Field = 'first' | 'second' | 'third'
type Layer = Extract<
  ChartDescription<Row>,
  { kind: 'layers' }
>['layers'][number]

const palette = ['#883311', '#117744', '#335588']
const originalPalette = ['var(--ui-primary, currentColor)']
const kinds = ['area', 'bar', 'line', 'scatter'] as const
const fieldCases = [
  ['first', 'first', 'first', 'first'],
  ['first', 'second', 'first', 'second'],
  ['first', 'second', 'third', 'third'],
] as const satisfies readonly (readonly Field[])[]

function paintPair(
  fields: (typeof fieldCases)[number],
  customPalette: boolean,
) {
  const color = customPalette ? { palette } : undefined
  const layers: Layer[] = kinds.map((kind, index) => ({
    id: kind,
    kind,
    y: { field: fields[index]! },
  }))
  const current: ChartDescription<Row> = {
    id: 'layers',
    kind: 'layers',
    ariaLabel: 'Current layer paint',
    key: 'key',
    x: { field: 'key', scale: 'band' },
    y: {},
    layers,
    height: 180,
    tooltip: false,
  }

  // v0.0.14 assigned no color channel and supplied a single default color.
  const original = defineChart({
    marks: kinds.map((kind, index) => {
      const field = fields[index]!
      const channels = {
        id: kind,
        key: (row: Row) => row.key,
        x: (row: Row) => row.key,
        y: (row: Row) => row[field],
      }
      switch (kind) {
        case 'area':
          return areaY(rows, channels)
        case 'bar':
          return barY(rows, channels)
        case 'line':
          return lineY(rows, channels)
        case 'scatter':
          return dot(rows, channels)
      }
    }),
    scales: {
      x: { scale: () => scaleBand().padding(0.15) },
      y: { scale: scaleLinear },
    },
    theme: color ?? { palette: originalPalette },
  })

  return (
    <div
      data-layer-paint={new Set(fields).size}
      data-palette={String(customPalette)}
    >
      <Chart
        ariaLabel="Released layer paint"
        definition={original}
        height={180}
      />
      <ChartView
        description={current}
        bindings={{ rows: () => rows, theme: color ? () => color : undefined }}
      />
    </div>
  )
}

export function LayerPaintReview() {
  return fieldCases.flatMap((fields) => [
    paintPair(fields, false),
    paintPair(fields, true),
  ])
}
