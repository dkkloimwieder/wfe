import { getPrecision } from '../vendor/kobalte/utils/src/number'

function integralIndex(value: number) {
  const rounded = Math.round(value)
  const tolerance = Math.min(
    1e-6,
    4 * Number.EPSILON * Math.max(1, Math.abs(value)),
  )
  return Math.abs(value - rounded) <= tolerance ? rounded : value
}

/** Move in the requested direction on a grid rooted at the minimum or zero. */
export function stepNumber(
  value: number | undefined,
  amount: number,
  step: number,
  bounds: { min?: number; max?: number },
): number | undefined {
  const { min, max } = bounds
  if (min !== undefined && max !== undefined && min > max) return undefined
  const origin = min ?? 0
  const index = integralIndex(
    value === undefined && min !== undefined
      ? -1
      : ((value ?? 0) - origin) / step,
  )
  const steps = Math.max(1, Math.round(Math.abs(amount) / step))
  const nextIndex =
    amount > 0 ? Math.floor(index) + steps : Math.ceil(index) - steps
  const first = min === undefined ? -Infinity : 0
  const last =
    max === undefined
      ? Infinity
      : Math.floor(integralIndex((max - origin) / step))
  const target = origin + Math.min(last, Math.max(first, nextIndex)) * step
  const factor = 10 ** Math.max(getPrecision(origin), getPrecision(step))
  const rounded = Number.isFinite(target * factor)
    ? Math.round(target * factor) / factor
    : target
  if (!Number.isFinite(rounded)) return undefined
  const next = Math.min(max ?? Infinity, Math.max(min ?? -Infinity, rounded))
  if (value !== undefined && (amount > 0 ? next <= value : next >= value))
    return undefined
  return next
}
