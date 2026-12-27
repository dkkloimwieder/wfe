import { createMark } from '../vendor/charts/charts-core/src/mark'
import { tooltip } from '../vendor/charts/charts-core/src/tooltip'
import { chartColors } from './theme'
import { chartShape, crosshair, hasCrosshair } from './defaults'
import { mapMarkScene, mapSceneNodes } from './sceneMark'
import { presentFacet } from './facets'
import { chartPositionScale } from './positionScale'
import { formatChartNumber, formatChartValue } from './format'
import { tooltipPortal } from './tooltipPortal'
import type {
  ChartKey,
  ChartValue,
  DomChartDefinition,
  MarkRenderContext,
  MarkScene,
  SceneNode,
  SceneDot,
  StoredChartSpec,
  ChartPositionScaleOptions,
} from '../vendor/charts/charts-core/src/types'

function scaleKind(scale: ChartPositionScaleOptions['scale'] | undefined) {
  if (!scale || typeof scale !== 'function') return undefined
  // A D3 factory is pure and returns a copyable scale. Inspect its type without
  // changing the scale or the author's domain.
  const sample = 'copy' in scale ? scale : (scale as () => unknown)()
  if (sample && typeof sample === 'function') {
    if ('bandwidth' in sample) return 'categorical'
    if ('domain' in sample && typeof sample.domain === 'function') {
      const domain: unknown = Reflect.apply(sample.domain, sample, [])
      const first: unknown = Array.isArray(domain) ? domain[0] : undefined
      if (typeof first === 'number') return 'numeric'
      if (first instanceof Date) return 'temporal'
      if (typeof first === 'string') return 'categorical'
    }
  }
  return undefined
}

function zeroBaseline(axis: 'x' | 'y', bottom: boolean) {
  return createMark<never, never, never>(() => ({
    id: 'ui-zero-baseline',
    channels: {},
    render({ chart, scales }) {
      const scale = scales[axis]
      if (!scale) return { nodes: [] }
      const domain = scale.domain
      const first = domain?.[0]
      const last = domain?.at(-1)
      if (
        typeof first !== 'number' ||
        typeof last !== 'number' ||
        Math.min(first, last) > 0 ||
        Math.max(first, last) < 0
      )
        return { nodes: [] }
      const zero = scale.map(0)
      if (
        !Number.isFinite(zero) ||
        (bottom &&
          axis === 'y' &&
          Math.abs(zero - chart.y - chart.height) < chartShape.gridWidth / 2)
      )
        return { nodes: [] }
      return {
        nodes: [
          {
            kind: 'rule',
            key: 'ui-zero-baseline',
            x1: axis === 'x' ? zero : chart.x,
            x2: axis === 'x' ? zero : chart.x + chart.width,
            y1: axis === 'y' ? zero : chart.y,
            y2: axis === 'y' ? zero : chart.y + chart.height,
            style: {
              stroke: chartColors.axis,
              strokeWidth: chartShape.gridWidth,
            },
            ariaHidden: true,
          },
        ],
      }
    },
  }))
}

function bottomBaseline() {
  return createMark<never, never, never>(() => ({
    id: 'ui-bottom-baseline',
    channels: {},
    render({ chart, scales }) {
      if (!scales.x) return { nodes: [] }
      return {
        nodes: [
          {
            kind: 'rule',
            key: 'ui-bottom-baseline',
            x1: chart.x,
            x2: chart.x + chart.width,
            y1: chart.y + chart.height,
            y2: chart.y + chart.height,
            style: {
              stroke: chartColors.axis,
              strokeWidth: chartShape.gridWidth,
            },
            ariaHidden: true,
          },
        ],
      }
    },
  }))
}

function presentScene(
  scene: MarkScene,
  context: MarkRenderContext,
  highlighted: ChartKey | null | undefined,
  monochrome: boolean,
): MarkScene {
  const linePoints = new Set<string>()
  let focusMarkId: string | undefined
  const decorate = (node: SceneNode): SceneNode => {
    if (node.kind === 'group' || node.kind === 'label') return node
    const owned =
      node.interaction?.points ??
      (node.interaction?.point
        ? [node.interaction.point]
        : (node.pointOwners ?? (node.pointOwner ? [node.pointOwner] : [])))
    const first = owned[0]
    // A route owned by one whole-shape point has no vertex to mark.
    const wholeLine =
      node.kind === 'polyline' &&
      !node.interaction?.points &&
      !!node.interaction?.point
    if (
      (node.kind === 'polyline' && !wholeLine) ||
      node.kind === 'dot' ||
      node.className === 'ts-chart__point-symbol'
    ) {
      for (const point of owned) linePoints.add(point.key)
      focusMarkId ??= first?.markId
    }
    const faded =
      highlighted != null &&
      owned.length > 0 &&
      owned.every((point) => point.group !== highlighted)
    const slot = first ? context.colors.domain.indexOf(first.group ?? '') : -1
    const dash =
      monochrome && node.kind === 'polyline' && !node.style?.strokeDasharray
        ? chartShape.monochromeDashes[
            Math.max(0, slot) % chartShape.monochromeDashes.length
          ]
        : undefined
    if (!faded && dash === undefined) return node
    return {
      ...node,
      style: {
        ...node.style,
        ...(faded
          ? { opacity: (node.style?.opacity ?? 1) * chartShape.fadedOpacity }
          : {}),
        ...(dash === undefined ? {} : { strokeDasharray: dash }),
      },
    }
  }
  const nodes = mapSceneNodes(scene.nodes, decorate)
  if (!linePoints.size) return { ...scene, nodes }
  return {
    ...scene,
    nodes,
    focusGuides: [
      ...(scene.focusGuides ?? []),
      {
        key: `ui-point-focus-${context.markIndex}`,
        markId: focusMarkId ?? `ui-point-focus-${context.markIndex}`,
        placement: 'over',
        chart: context.chart,
        surface: context.surface,
        resolve({ focus }) {
          if (!focus) return undefined
          const children = focus.group.flatMap((point): SceneDot[] =>
            linePoints.has(point.key) &&
            point.x >= context.chart.x &&
            point.x <= context.chart.x + context.chart.width &&
            point.y >= context.chart.y &&
            point.y <= context.chart.y + context.chart.height
              ? [
                  {
                    kind: 'dot',
                    key: `ui-focus-dot:${point.key}`,
                    x: point.x,
                    y: point.y,
                    radius: chartShape.focusRadius,
                    style: { fill: point.color, strokeWidth: 0 },
                  },
                ]
              : [],
          )
          return children.length
            ? {
                kind: 'group',
                key: `ui-point-focus-${context.markIndex}`,
                children,
              }
            : undefined
        },
      },
    ],
  }
}

export interface ChartAxisTypography {
  fontSize?: number
  fontWeight?: number
}

function presentSpec<T extends StoredChartSpec>(
  spec: T,
  locale: string | undefined,
  highlighted: ChartKey | null | undefined,
  monochrome: boolean,
  groupX: boolean,
  typography?: ChartAxisTypography,
): T {
  const kinds = Object.fromEntries(
    Object.entries(spec.scales).map(([id, scale]) => [
      id,
      scaleKind(scale?.scale),
    ]),
  )
  const valueAxis =
    kinds.y === 'categorical' && kinds.x !== 'categorical' ? 'x' : 'y'
  const scales = Object.fromEntries(
    Object.entries(spec.scales).map(([id, scale]) => {
      if (!scale) return [id, scale]
      const channel = scale.channel ?? id
      const axis = scale.axis
      const defaultGrid = channel === valueAxis && (id === 'x' || id === 'y')
      const numeric = kinds[id] === 'numeric'
      const positionScale = chartPositionScale(scale, numeric)
      const gridDefaults = {
        stroke: spec.theme?.grid ?? chartColors.grid,
        strokeWidth: chartShape.gridWidth,
        strokeOpacity: 1,
      }
      return [
        id,
        {
          ...scale,
          ...positionScale,
          grid:
            scale.grid === false
              ? false
              : typeof scale.grid === 'object'
                ? { ...gridDefaults, ...scale.grid }
                : scale.grid || defaultGrid
                  ? gridDefaults
                  : false,
          axis:
            axis === false
              ? false
              : {
                  line: false,
                  ...axis,
                  ticks:
                    axis?.ticks === false
                      ? false
                      : {
                          line: false,
                          padding:
                            channel === 'x'
                              ? Math.max(
                                  chartShape.labelGap * 2,
                                  (typography?.fontSize ??
                                    chartShape.labelSize) +
                                    chartShape.gridWidth,
                                )
                              : chartShape.labelGap,
                          ...(numeric &&
                            axis?.ticks?.spacing === undefined &&
                            axis?.ticks?.values === undefined && {
                              count: chartShape.tickCount,
                            }),
                          ...axis?.ticks,
                          ...(numeric && !axis?.ticks?.format
                            ? {
                                format: (value: number) =>
                                  formatChartNumber(value, locale),
                              }
                            : {}),
                        },
                  ...(axis?.label && {
                    label: {
                      fontSize: typography?.fontSize ?? chartShape.labelSize,
                      fontWeight: typography?.fontWeight,
                      fill: spec.theme?.muted ?? chartColors.axis,
                      opacity: 1,
                      ...(typeof axis.label === 'string'
                        ? { text: axis.label }
                        : axis.label),
                    },
                  }),
                  tickLabels:
                    axis?.tickLabels === false
                      ? false
                      : {
                          fontSize:
                            typography?.fontSize ?? chartShape.labelSize,
                          fontWeight: typography?.fontWeight,
                          opacity: 1,
                          thin: { minGap: chartShape.labelGap * 2 },
                          ...axis?.tickLabels,
                        },
                },
        },
      ]
    }),
  )
  const marks = spec.marks.map((mark) => {
    const facet = presentFacet(mark, (child) =>
      presentSpec(child, locale, highlighted, monochrome, false, typography),
    )
    return facet === mark
      ? mapMarkScene(mark, (scene, context) =>
          presentScene(scene, context, highlighted, monochrome),
        )
      : facet
  })
  const bottom =
    spec.guides !== false &&
    Boolean(spec.scales.x) &&
    spec.scales.x?.axis !== false &&
    spec.scales.x?.axis?.line === undefined
  if (bottom) marks.push(bottomBaseline())
  if (
    spec.guides !== false &&
    spec.scales[valueAxis]?.axis !== false &&
    kinds[valueAxis] === 'numeric'
  )
    marks.push(zeroBaseline(valueAxis, bottom))
  if (groupX && spec.scales.x && !spec.marks.some(hasCrosshair)) {
    marks.push(
      crosshair({
        x: {
          stroke: chartColors.band,
          strokeWidth: chartShape.gridWidth,
          strokeOpacity: 1,
        },
        y: false,
      }),
    )
  }
  const margin =
    spec.margin ??
    (spec.guides === false && spec.scales.x && spec.scales.y
      ? chartShape.focusRadius
      : undefined)
  return { ...spec, scales, marks, margin }
}

/** A pointer anywhere in the chart has a nearest group of points, so a chart
 * with few dates shows its tooltip between them too. */
const focusDistance = (
  { maxFocusDistance }: { maxFocusDistance?: number | undefined },
  groupX: boolean,
) => maxFocusDistance ?? (groupX ? Infinity : undefined)

/** Supply host defaults through the engine's static and responsive definitions. */
export function chartDefinition<
  TDatum,
  TX extends ChartValue,
  TY extends ChartValue,
>(
  definition: DomChartDefinition<TDatum, TX, TY>,
  locale: string | undefined,
  highlighted?: ChartKey | null,
  monochrome = false,
  typography?: ChartAxisTypography,
): DomChartDefinition<TDatum, TX, TY> {
  const input = definition.tooltip
  const authored = input && ('create' in input ? { use: input } : input)
  const popup =
    input === false
      ? false
      : {
          use: tooltip,
          ...authored,
          portal:
            authored && 'portal' in authored
              ? (authored.portal ?? tooltipPortal)
              : tooltipPortal,
          formatValue:
            authored && 'formatValue' in authored
              ? (authored.formatValue ?? formatChartValue)
              : formatChartValue,
        }
  if ('chart' in definition) {
    return {
      ...definition,
      tooltip: popup,
      chart: (context) =>
        presentSpec(
          definition.chart(context),
          locale,
          highlighted,
          monochrome,
          definition.focus === 'group-x',
          typography,
        ),
      maxFocusDistance: focusDistance(
        definition,
        definition.focus === 'group-x',
      ),
    }
  }
  const focus =
    definition.focus ??
    (scaleKind(definition.scales.x?.scale) === 'temporal'
      ? 'group-x'
      : undefined)
  return {
    ...presentSpec(
      definition,
      locale,
      highlighted,
      monochrome,
      focus === 'group-x',
      typography,
    ),
    focus,
    maxFocusDistance: focusDistance(definition, focus === 'group-x'),
    tooltip: popup,
  }
}
