import type { PolarMark } from '../vendor/charts/charts-core/src/polar'
import type { PolarMarkRenderContext } from '../vendor/charts/charts-core/src/polar-mark-internal'
import type {
  ChartMark,
  ChartValue,
  MarkRenderContext,
  MarkScene,
  SceneLabel,
  SceneNode,
} from '../vendor/charts/charts-core/src/types'

// An engine mark may resolve its final layout after the scale domains are known.
// Preserve both render paths, as well as its scale inference and renderer.
export type AnyMark = ChartMark<
  unknown,
  ChartValue,
  ChartValue,
  ChartValue,
  ChartValue,
  string,
  string
>
type SceneTransform = (
  scene: MarkScene,
  context: MarkRenderContext,
  measuredLabels: boolean,
) => MarkScene

export function mapMarkScene<T extends AnyMark>(
  mark: T,
  transform: SceneTransform,
  measureLabels?: (
    scene: MarkScene,
    context: MarkRenderContext,
  ) => readonly SceneLabel[],
): T {
  return {
    ...mark,
    initialize(context) {
      const initialized = mark.initialize(context)
      const render = initialized.render
      const resolve = initialized.resolveLayout
      // The engine skips label measurement when marks clip to the plot.
      let measuredLabels = false
      const measure = (scene: MarkScene, context: MarkRenderContext) => {
        measuredLabels = true
        return measureLabels?.(scene, context) ?? []
      }
      return {
        ...initialized,
        render: (context) =>
          transform(render(context), context, measuredLabels),
        ...(measureLabels && {
          layoutLabels: (context: MarkRenderContext) => [
            ...(initialized.layoutLabels?.(context) ?? []),
            ...measure(render(context), context),
          ],
        }),
        ...(resolve && {
          resolveLayout(context) {
            const layout = resolve(context)
            return {
              ...layout,
              render: (context) =>
                transform(layout.render(context), context, measuredLabels),
              ...(measureLabels && {
                layoutLabels: (context: MarkRenderContext) => [
                  ...((layout.layoutLabels ?? initialized.layoutLabels)?.(
                    context,
                  ) ?? []),
                  ...measure(layout.render(context), context),
                ],
              }),
            }
          },
        }),
      }
    },
  }
}

export function mapSceneNodes(
  nodes: readonly SceneNode[],
  transform: (node: SceneNode) => SceneNode,
): SceneNode[] {
  return nodes.map((node) =>
    transform(
      node.kind === 'group'
        ? { ...node, children: mapSceneNodes(node.children, transform) }
        : node,
    ),
  )
}

export type AnyPolarMark = PolarMark<
  unknown,
  ChartValue,
  ChartValue,
  string,
  string
>
export function mapPolarScene<T extends AnyPolarMark>(
  mark: T,
  transform: (scene: MarkScene, context: PolarMarkRenderContext) => MarkScene,
): T {
  return {
    ...mark,
    initialize(context) {
      const initialized = mark.initialize(context)
      return {
        ...initialized,
        render: (context) => transform(initialized.render(context), context),
      }
    },
  }
}
