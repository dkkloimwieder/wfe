import {
  facet as engineFacet,
  type facetChart as engineFacetChart,
  type FacetOptions,
  type FacetChartContext,
} from '../vendor/charts/charts-core/src/facet'
import type {
  ChartSpec,
  StoredChartSpec,
  StaticChartDefinition,
} from '../vendor/charts/charts-core/src/types'

type PresentChild = (child: StoredChartSpec) => StoredChartSpec
const builders = new WeakMap<object, (present: PresentChild) => unknown>()

/** Keep the original facet API and apply the host's presentation to child specs. */
function buildFacet<T>(
  source: Iterable<T>,
  options: FacetOptions<T, ChartSpec>,
) {
  const data = Array.from(source)
  const mark = engineFacet(data, options)
  builders.set(mark, (present) =>
    engineFacet(data, {
      ...options,
      chart: (rows, context) => present(options.chart(rows, context)),
    }),
  )
  return mark
}

export const facet = buildFacet as typeof engineFacet
export function facetChart<
  TDatum,
  TChart extends (
    data: readonly [NoInfer<TDatum>, ...NoInfer<TDatum>[]],
    context: FacetChartContext,
  ) => unknown = (
    data: readonly [TDatum, ...TDatum[]],
    context: FacetChartContext,
  ) => StaticChartDefinition<TDatum>,
>(
  source: Iterable<TDatum>,
  options: Parameters<typeof engineFacetChart<TDatum, TChart>>[1],
): ReturnType<typeof engineFacetChart<TDatum, TChart>> & {
  marks: readonly [ReturnType<typeof engineFacet<TDatum, TChart>>]
  scales: { x: null; y: null }
} {
  return {
    marks: [facet<TDatum, TChart>(source, options)],
    guides: false,
    margin: 0,
    scales: { x: null, y: null },
  }
}

export function presentFacet<T extends object>(
  mark: T,
  present: PresentChild,
): T {
  return (builders.get(mark)?.(present) as T | undefined) ?? mark
}
