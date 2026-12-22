/** Gaussian density sampled over a common domain, normalized to the peak for envelope marks. */
export function densityRows<T>(
  data: readonly T[],
  options: {
    value: (row: T) => number
    domain?: readonly [number, number]
    bandwidth: number
    samples?: number
  },
) {
  const source = data.filter((row) => Number.isFinite(options.value(row)))
  if (!source.length) return []
  const { bandwidth, samples = 65 } = options
  const domain =
    options.domain ??
    source.reduce<readonly [number, number]>(
      ([minimum, maximum], row) => {
        const value = options.value(row)
        return [Math.min(minimum, value), Math.max(maximum, value)]
      },
      [Infinity, -Infinity],
    )
  const sampleCount = domain[0] === domain[1] ? 1 : samples
  if (
    !Number.isFinite(bandwidth) ||
    !(bandwidth > 0) ||
    !domain.every(Number.isFinite) ||
    domain[1] < domain[0] ||
    samples < 2 ||
    !Number.isInteger(samples)
  )
    throw new RangeError('Invalid density sampling options')
  const rows = Array.from({ length: sampleCount }, (_, index) => {
    const x =
      domain[0] +
      ((domain[1] - domain[0]) * index) / Math.max(1, sampleCount - 1)
    const density =
      source.reduce(
        (total, row) =>
          total + Math.exp(-0.5 * ((x - options.value(row)) / bandwidth) ** 2),
        0,
      ) /
      (source.length * bandwidth * Math.sqrt(2 * Math.PI))
    return { x, density, source }
  })
  const peak = rows.reduce((maximum, row) => Math.max(maximum, row.density), 0)
  return rows.map((row) => ({
    ...row,
    width: peak > 0 ? row.density / peak : 0,
  }))
}
