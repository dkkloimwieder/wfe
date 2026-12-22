import {
  facet as engineFacet,
  type facetChart as engineFacetChart,
  type FacetOptions,
} from '../vendor/charts/charts-core/src/facet'
import type {
  ChartSpec,
  StoredChartSpec,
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
export const facetChart = ((
  source: Iterable<unknown>,
  options: FacetOptions<unknown, ChartSpec>,
) => ({
  marks: [buildFacet(source, options)],
  guides: false,
  margin: 0,
  scales: { x: null, y: null },
})) as typeof engineFacetChart

export function presentFacet<T extends object>(
  mark: T,
  present: PresentChild,
): T {
  return (builders.get(mark)?.(present) as T | undefined) ?? mark
}
