import {
  polar as enginePolar,
  radialGrid as engineRadialGrid,
  type RadialGridOptions,
  type PolarOptions,
} from '../vendor/charts/charts-core/src/polar'
import { chartShape } from './defaults'
import { labelBoundsOverlap } from './labels'
import { mapSceneNodes, type AnyPolarMark } from './sceneMark'
import {
  measureSceneLabelBounds,
  resolveGuideMargins,
} from '../vendor/charts/charts-core/src/guide-layout'
import type {
  ChartBounds,
  ChartTextMeasurer,
  MarkScene,
  SceneGroup,
  SceneLabel,
  SceneNode,
} from '../vendor/charts/charts-core/src/types'

/** Fit the circle to the available plot and reserve only the measured guide space. */
export function polar<const TMarks extends readonly AnyPolarMark[]>(
  options: PolarOptions<TMarks> & { centerFirst?: boolean },
) {
  const { centerFirst, ...authored } = options
  const scale = options.scales.angle?.scale as
    { domain?: () => readonly unknown[] } | undefined
  const domain = scale?.domain?.() ?? []
  const offset = centerFirst && domain.length ? -Math.PI / domain.length : 0
  const polarOptions = {
    ...(offset !== 0 && { startAngle: offset, endAngle: offset + Math.PI * 2 }),
    ...authored,
  } as PolarOptions<TMarks>
  const mark = enginePolar(polarOptions)
  if (options.inset !== undefined || !options.guides?.length) return mark
  return {
    ...mark,
    initialize(context: Parameters<typeof mark.initialize>[0]) {
      const initialized = mark.initialize(context)
      return {
        ...initialized,
        render(renderContext: Parameters<typeof initialized.render>[0]) {
          const { chart, layout } = renderContext
          let inset = 0
          let scene = avoidPointLabels(
            initialized.render(renderContext),
            layout.measureText,
          )
          // The engine positions guide labels in the translated polar group.
          // Measure actual glyph bounds, then reduce the radius only as needed.
          for (let attempt = 0; attempt < 4; attempt++) {
            const group = scene.nodes[0]
            if (group?.kind !== 'group') break
            const guides = {
              ...group,
              children: group.children.filter((node) =>
                node.key.endsWith(':labels'),
              ),
            }
            const margins = resolveGuideMargins(guides, chart, {
              inset: 0,
              measureText: layout.measureText,
            })
            const overflow = Math.max(
              margins.top,
              margins.bottom,
              margins.left,
              margins.right,
            )
            if (overflow <= chartShape.gridWidth && attempt > 0) break
            inset +=
              overflow > 0
                ? overflow + chartShape.labelGap
                : chartShape.gridWidth
            scene = avoidPointLabels(
              enginePolar({ ...polarOptions, inset })
                .initialize(context)
                .render(renderContext),
              layout.measureText,
            )
          }
          return scene
        },
      }
    },
  }
}

function guideLabel(node: SceneNode): SceneLabel | undefined {
  if (node.kind === 'label') return node
  if (node.kind === 'group')
    return node.children.find(
      (child): child is SceneLabel => child.kind === 'label',
    )
  return undefined
}

/** Choose one radius-label direction with the fewest point and guide collisions. */
function avoidPointLabels<T extends MarkScene>(
  scene: T,
  measureText?: ChartTextMeasurer,
): T {
  const polar = scene.nodes[0]
  if (polar?.kind !== 'group' || !scene.points?.length) return scene
  const points = scene.points.map((point) => ({
    x: point.x - (polar.translateX ?? 0),
    y: point.y - (polar.translateY ?? 0),
  }))
  const angularLabels = polar.children.flatMap((group) =>
    group.kind === 'group' && group.key.endsWith(':labels')
      ? group.children.flatMap((node) =>
          node.kind === 'label' && node.key.startsWith('angle-label:')
            ? [measureSceneLabelBounds(node, measureText)]
            : [],
        )
      : [],
  )
  const collisionScore = (bounds: ChartBounds) => {
    const guideCollisions = angularLabels.filter((other) =>
      labelBoundsOverlap(bounds, other, chartShape.labelGap * 2),
    ).length
    let score = guideCollisions * points.length
    for (const point of points) {
      const dx = Math.max(
        bounds.x - point.x,
        0,
        point.x - bounds.x - bounds.width,
      )
      const dy = Math.max(
        bounds.y - point.y,
        0,
        point.y - bounds.y - bounds.height,
      )
      if (Math.hypot(dx, dy) < chartShape.pointRadius + chartShape.labelGap / 2)
        score++
    }
    return score
  }
  const children = polar.children.map((group): SceneNode => {
    if (
      group.kind !== 'group' ||
      !group.className?.includes('ui-chart-radius-labels-auto')
    )
      return group
    const labels = group.children.map(guideLabel)
    const first = labels.find((label) => label !== undefined)
    if (!first) return group
    const initialAngle = Math.atan2(first.x, -first.y)
    const candidates = [
      initialAngle,
      ...Array.from({ length: 48 }, (_, index) => (index * Math.PI) / 24),
    ]
    let best = initialAngle
    let bestScore = Infinity
    for (const angle of candidates) {
      let score = 0
      for (const label of labels) {
        if (!label) continue
        const radius = Math.hypot(label.x, label.y)
        const candidate = {
          ...label,
          x: Math.sin(angle) * radius,
          y: -Math.cos(angle) * radius,
        }
        const bounds = measureSceneLabelBounds(candidate, measureText)
        score += collisionScore(bounds)
      }
      if (score < bestScore) {
        bestScore = score
        best = angle
      }
      if (score === 0) break
    }
    if (best === initialAngle && bestScore === 0) return group
    return {
      ...group,
      children: group.children.flatMap((node, index): SceneNode[] => {
        const label = labels[index]
        if (!label) return [node]
        const radius = Math.hypot(label.x, label.y)
        const x = Math.sin(best) * radius
        const y = -Math.cos(best) * radius
        if (
          collisionScore(
            measureSceneLabelBounds({ ...label, x, y }, measureText),
          ) > 0
        )
          return []
        if (node.kind === 'label') return [{ ...node, x, y }]
        if (node.kind === 'group')
          return [
            {
              ...node,
              translateX: x - label.x,
              translateY: y - label.y,
            } satisfies SceneGroup,
          ]
        return [node]
      }),
    }
  })
  return { ...scene, nodes: [{ ...polar, children }, ...scene.nodes.slice(1)] }
}

/** Limit radius labels and place them between the first two angular spokes by default. */
export function radialGrid(
  options: RadialGridOptions & {
    labelBackdrop?: boolean
    maxLabels?: number
    staggerLabels?: boolean
  } = {},
) {
  const {
    labelBackdrop = true,
    maxLabels = 3,
    staggerLabels = false,
    ...guideOptions
  } = options
  return {
    render(
      context: Parameters<ReturnType<typeof engineRadialGrid>['render']>[0],
    ) {
      const angle = context.layout.scales[options.angleScale ?? 'angle']
      const values = angle?.domain ?? []
      const first = values[0]
      const second = values[1]
      const labelAngle =
        first !== undefined && second !== undefined
          ? values.length >= 12
            ? angle!.map(first) + Math.PI / 4
            : (angle!.map(first) + angle!.map(second)) / 2
          : context.layout.startAngle
      const guide = engineRadialGrid({
        labelAngle,
        labelAnchor: 'middle',
        strokeWidth: chartShape.gridWidth,
        strokeOpacity: 1,
        ...guideOptions,
      })
      const scene = guide.render(context)
      const labelKeys: string[] = []
      mapSceneNodes(scene.foreground ?? [], (node) => {
        if (node.kind === 'label') labelKeys.push(node.key)
        return node
      })
      const limit = Math.max(
        0,
        Math.min(Math.floor(maxLabels), labelKeys.length),
      )
      const keep = new Set(
        Array.from(
          { length: limit },
          (_, index) =>
            labelKeys[Math.ceil(((index + 1) * labelKeys.length) / limit) - 1],
        ),
      )
      return {
        ...scene,
        foreground: scene.foreground?.map((group) =>
          group.kind !== 'group'
            ? group
            : {
                ...group,
                className:
                  options.labelAngle === undefined &&
                  !staggerLabels &&
                  options.labelDx === undefined &&
                  options.labelDy === undefined &&
                  options.labelRotate === undefined &&
                  options.labelAnchor === undefined
                    ? `${group.className ?? ''} ui-chart-radius-labels-auto`
                    : group.className,
                children: mapSceneNodes(
                  group.children.filter(
                    (node) => node.kind !== 'label' || keep.has(node.key),
                  ),
                  (node) => {
                    if (node.kind !== 'label') return node
                    if (staggerLabels) {
                      const right = labelKeys.indexOf(node.key) % 2 === 1
                      const rtl = context.layout.direction === 'rtl'
                      node = {
                        ...node,
                        x:
                          node.x +
                          (right ? chartShape.labelGap : -chartShape.labelGap),
                        anchor: right !== rtl ? 'start' : 'end',
                      }
                    }
                    if (!labelBackdrop) return node
                    const box = measureSceneLabelBounds(node)
                    const padding = chartShape.labelGap / 2
                    return {
                      kind: 'group',
                      key: `${node.key}:backdrop`,
                      ariaHidden: true,
                      children: [
                        {
                          kind: 'rect',
                          key: `${node.key}:surface`,
                          x: box.x - padding,
                          y: box.y,
                          width: box.width + padding * 2,
                          height: box.height,
                          style: { fill: context.theme.background },
                        },
                        node,
                      ],
                    }
                  },
                ),
              },
        ),
      }
    },
  }
}
