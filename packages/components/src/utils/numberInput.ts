const decimalSyntax = /^([+-]?(?:\d+(?:\.\d+)?|\.\d+))(?:[eE]([+-]?\d+))?$/

/** Decimal and exponent syntax, without hexadecimal or nonfinite values. */
export function parseNumberInput(
  text: string,
  exponentOffset = 0,
): number | undefined {
  const value = text.trim()
  const match = decimalSyntax.exec(value)
  if (!match) return undefined
  const exponent = Number(match[2] ?? 0) + exponentOffset
  const number = Number(
    exponentOffset && Number.isFinite(exponent)
      ? `${match[1]}e${exponent}`
      : value,
  )
  return Number.isFinite(number) ? number : undefined
}
