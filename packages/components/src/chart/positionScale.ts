import type {
  ChartPositionScaleOptions,
  ConfiguredScaleLike,
} from '../vendor/charts/charts-core/src/types'

type NumericScale = ConfiguredScaleLike<number> & {
  nice?: (count?: number) => unknown
  base?: () => number
}

// D3's log scale proposes every integer within a decade. Keep the major
// 1, 2 and 5 steps, including for negative log domains and viewport changes.
function logScale(scale: NumericScale): NumericScale {
  const copy = scale.copy.bind(scale)
  scale.copy = () => logScale(copy())
  scale.ticks = (count) => {
    const domain = scale.domain()
    const low = Math.min(...domain)
    const high = Math.max(...domain)
    const sign = high < 0 ? -1 : 1
    const first = Math.min(...domain.map(Math.abs))
    const last = Math.max(...domain.map(Math.abs))
    if (!(first > 0) || !Number.isFinite(last)) return []
    const minPower = Math.floor(Math.log10(first))
    const maxPower = Math.ceil(Math.log10(last))
    const values: number[] = []
    const stride = Math.max(
      1,
      Math.ceil((maxPower - minPower) / Math.max(1, count)),
    )
    for (let power = minPower; power <= maxPower; power += stride) {
      for (const step of stride === 1 ? [1, 2, 5] : [1]) {
        const value = sign * step * 10 ** power
        if (value >= low && value <= high) values.push(value)
      }
    }
    if (!values.length) return domain
    values.sort((a, b) => a - b)
    return domain[0]! <= domain.at(-1)! ? values : values.reverse()
  }
  return scale
}

/** Preserve configured domains and round inferred numeric domains to their ticks. */
export function chartPositionScale(
  options: ChartPositionScaleOptions,
  numeric: boolean,
): Partial<ChartPositionScaleOptions> {
  const source = options.scale
  if (!numeric || typeof source !== 'function') return {}
  const factory = !('copy' in source)
  const sample = (
    factory ? (source as () => unknown)() : source
  ) as NumericScale
  const nice =
    options.nice ??
    (factory && typeof sample.nice === 'function' ? true : undefined)
  if (
    sample.base?.() !== 10 ||
    (options.axis && options.axis.ticks && options.axis.ticks.values)
  )
    return { nice }
  return {
    nice,
    scale: factory
      ? () => logScale((source as () => NumericScale)())
      : logScale(sample.copy()),
  }
}
