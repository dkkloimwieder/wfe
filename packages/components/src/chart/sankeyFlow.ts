import { sankeyDiagram } from '../vendor/charts/charts-core/src/network-sankey'
import { mapMarkScene, mapSceneNodes, type AnyMark } from './sceneMark'
import { text } from '../vendor/charts/charts-core/src/text'
import { link, rect, chartShape } from './defaults'
import { chartColors } from './theme'
import { measureSceneLabelBounds } from '../vendor/charts/charts-core/src/guide-layout'
import { labelBoundsOverlap } from './labels'
import type {
  SankeyLink,
  SankeyNode,
} from '../vendor/charts/charts-core/src/network-sankey'
import type {
  ChartBounds,
  ChartKey,
} from '../vendor/charts/charts-core/src/types'

export interface SankeyFlowOptions<N, L> {
  nodeKey: (node: N) => ChartKey
  label: (node: N) => string
  source: (link: L) => ChartKey
  target: (link: L) => ChartKey
  value: (link: L) => number
  linkColor?: (link: L) => ChartKey
  nodeColor?: (node: N) => ChartKey
}

/** Compose proportional ribbons, nodes and adjacent labels with shared chart defaults. */
export function sankeyFlow<N extends object, L extends object>(
  nodes: readonly N[],
  links: readonly L[],
  options: SankeyFlowOptions<N, L>,
) {
  const measure = (node: N) =>
    measureSceneLabelBounds({
      kind: 'label',
      key: 'measure',
      x: 0,
      y: 0,
      text: options.label(node),
      fontSize: chartShape.labelSize,
    }).width + chartShape.labelGap
  const incoming = new Set(links.map(options.target))
  const outgoing = new Set(links.map(options.source))
  const sourceInset = Math.max(
    chartShape.labelGap,
    ...nodes
      .filter((node) => !incoming.has(options.nodeKey(node)))
      .map(measure),
  )
  const sinkInset = Math.max(
    chartShape.labelGap,
    ...nodes
      .filter((node) => !outgoing.has(options.nodeKey(node)))
      .map(measure),
  )
  const longest = Math.max(...nodes.map(measure), chartShape.labelGap)
  return sankeyDiagram({
    nodes,
    links,
    nodeKey: options.nodeKey,
    source: options.source,
    target: options.target,
    value: options.value,
    nodeWidth: chartShape.pointRadius * 3,
    nodePadding: chartShape.labelSize,
    inset: ({ width }) => ({
      left: Math.min(width / 3, sourceInset),
      right: Math.min(width / 3, sinkInset),
      top: chartShape.labelGap,
      bottom: chartShape.labelGap,
    }),
    marks: ({ chart, nodes, links }) => {
      const labelBefore = (node: SankeyNode<N, L>) =>
        node.depth === 0 || (node.height === 1 && chart.width < longest * 6)
      const interior = (node: SankeyNode<N, L>) =>
        node.depth > 0 && node.height > 0
      const labelNodes = [...nodes].sort(
        (a, b) => Number(interior(a)) - Number(interior(b)),
      )
      return [
        ribbonMark(
          link(links, {
            id: 'flow-links',
            x1: 'x1',
            x2: 'x2',
            y1: 'y1',
            y2: 'y2',
            key: 'key',
            z: (row) => options.linkColor?.(row.data) ?? row.source,
            strokeWidth: (row) => row.width,
            strokeOpacity: 0.5,
            lineCap: 'butt',
          }),
        ),
        rect(nodes, {
          id: 'flow-nodes',
          x1: 'x0',
          x2: 'x1',
          y1: 'y0',
          y2: 'y1',
          key: 'key',
          z: (row) => options.nodeColor?.(row.data) ?? row.key,
          inset: 0,
        }),
        mapMarkScene(
          text(labelNodes, {
            id: 'flow-labels',
            x: (row) =>
              labelBefore(row)
                ? row.x0 - chartShape.labelGap
                : row.x1 + chartShape.labelGap,
            y: 'y',
            text: (row) => options.label(row.data),
            key: 'key',
            anchor: (row) => (labelBefore(row) ? 'end' : 'start'),
            fill: chartColors.label,
            fontSize: chartShape.labelSize,
          }),
          (scene, context) => {
            const occupied: ChartBounds[] = []
            const measure = context.layout.measureText
            return {
              ...scene,
              points: [],
              nodes: mapSceneNodes(scene.nodes, (node) => {
                if (node.kind !== 'label') return node
                const bounds = measureSceneLabelBounds(node, measure)
                const step = bounds.height + chartShape.labelGap * 2
                for (const offset of [0, step, -step, step * 2, -step * 2]) {
                  const candidate = { ...bounds, y: bounds.y + offset }
                  if (
                    candidate.y < chart.y ||
                    candidate.y + candidate.height > chart.y + chart.height ||
                    occupied.some((other) =>
                      labelBoundsOverlap(candidate, other, chartShape.labelGap),
                    )
                  )
                    continue
                  occupied.push(candidate)
                  return { ...node, y: node.y + offset }
                }
                return node
              }),
            }
          },
        ),
      ] as const
    },
  })
}

/** Resolve smooth top and bottom boundaries so a wide ribbon cannot protrude past its endpoints. */
function ribbonMark<T extends AnyMark>(mark: T): T {
  return mapMarkScene(mark, (scene) => {
    const points = new Map(scene.points?.map((point) => [point.key, point]))
    return {
      ...scene,
      nodes: mapSceneNodes(scene.nodes, (node) => {
        if (node.kind !== 'rule' && node.kind !== 'polyline') return node
        const point = points.get(node.key)
        if (!point) return node
        const { x1, y1, x2, y2, width } = point.datum as SankeyLink<
          object,
          object
        >
        const middle = (x1 + x2) / 2
        const half = width / 2
        const boundary = (offset: number) =>
          Array.from({ length: 25 }, (_, index) => {
            const t = index / 24
            const u = 1 - t
            const x = u ** 3 * x1 + 3 * u * t * middle + t ** 3 * x2
            const y =
              (u ** 3 + 3 * u ** 2 * t) * y1 +
              (3 * u * t ** 2 + t ** 3) * y2 +
              offset
            return [x, y] as const
          })
        return {
          ...node,
          kind: 'area',
          path: undefined,
          interaction: { point },
          points: [...boundary(-half), ...boundary(half).reverse()],
          style: {
            fill: node.style?.stroke,
            fillOpacity: node.style?.strokeOpacity,
          },
        }
      }),
    }
  })
}
