const decimalSyntax = /^(-?)(?:(\d+)(?:\.(\d+))?|\.(\d+))$/

export function parseDecimalInput(text: string): string | undefined {
  const match = decimalSyntax.exec(text.trim())
  if (!match) return undefined
  const [, sign = '', integer, afterInteger, afterPeriod] = match
  const whole = integer?.replace(/^0+(?=\d)/, '') ?? '0'
  const fraction = afterInteger ?? afterPeriod
  return fraction === undefined
    ? `${sign}${whole}`
    : `${sign}${whole}.${fraction}`
}

function decimalParts(text: string) {
  const signed = text.startsWith('-')
  const [whole = '', digits = ''] = (signed ? text.slice(1) : text).split('.')
  let end = digits.length
  while (end > 0 && digits[end - 1] === '0') end--
  return {
    negative: signed && (whole !== '0' || end > 0),
    whole,
    fraction: digits.slice(0, end),
  }
}

function compareDigits(left: string, right: string) {
  if (left === right) return 0
  return left < right ? -1 : 1
}

/** Compare normalized decimal text without converting its digits to numbers. */
export function compareDecimalText(left: string, right: string) {
  const a = decimalParts(left)
  const b = decimalParts(right)
  if (a.negative !== b.negative) return a.negative ? -1 : 1
  const magnitude =
    a.whole.length - b.whole.length ||
    compareDigits(a.whole, b.whole) ||
    compareDigits(a.fraction, b.fraction)
  return a.negative ? -magnitude : magnitude
}
