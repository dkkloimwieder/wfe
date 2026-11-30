import { numberFormatter } from './intlFormat'
import { parseNumberInput } from './numberInput'

export type NumberInputFormat = Pick<
  Intl.NumberFormatOptions,
  | 'style'
  | 'currency'
  | 'currencyDisplay'
  | 'currencySign'
  | 'unit'
  | 'unitDisplay'
  | 'numberingSystem'
  | 'minimumFractionDigits'
  | 'maximumFractionDigits'
  | 'useGrouping'
>

const numericPart = new Set([
  'integer',
  'fraction',
  'decimal',
  'minusSign',
  'plusSign',
])
const affixPart = new Set(['currency', 'percentSign', 'unit'])
const stripDirection = (text: string) => text.replace(/\p{Bidi_Control}/gu, '')

function removeAffix(text: string, affixes: readonly string[]) {
  const sign = /^[+-]/.test(text) ? text[0]! : ''
  const rest = text.slice(sign.length).trim()
  for (const affix of affixes) {
    if (rest.startsWith(affix)) return sign + rest.slice(affix.length).trim()
    if (rest.endsWith(affix)) return sign + rest.slice(0, -affix.length).trim()
  }
  return text
}

export function localizedNumber(
  locale: string,
  options: NumberInputFormat | undefined,
) {
  const display = numberFormatter(locale, options ?? {})
  const { style, numberingSystem } = display.resolvedOptions()
  const percent = style === 'percent'
  const plain = numberFormatter(locale, {
    style: percent ? 'percent' : 'decimal',
    maximumSignificantDigits: 21,
    useGrouping: false,
    numberingSystem,
  })
  const digitFormatter = numberFormatter(locale, {
    numberingSystem,
    useGrouping: false,
  })
  const digits = Array.from({ length: 10 }, (_, digit) =>
    digitFormatter.format(digit),
  )
  const example = numberFormatter(locale, {
    ...options,
    useGrouping: true,
    minimumFractionDigits: 1,
    maximumFractionDigits: 3,
    signDisplay: 'always',
  })
  const sample = example.formatToParts(-123456789012.125)
  const part = (name: Intl.NumberFormatPartTypes) =>
    sample.find((value) => value.type === name)?.value
  const decimal = part('decimal') ?? '.'
  const group = part('group')
  const groups = sample.filter((value) => value.type === 'integer')
  const lastGroup = Array.from(groups.at(-1)?.value ?? '').length
  const middleGroup = Array.from(groups.at(-2)?.value ?? '').length
  const minus = part('minusSign') ?? '-'
  const plus =
    example.formatToParts(1).find((value) => value.type === 'plusSign')
      ?.value ?? '+'
  const affixes = [
    ...new Set(
      [-123456789012.125, 0, 1, 2].flatMap((value) =>
        display
          .formatToParts(value)
          .filter((part) => affixPart.has(part.type))
          .map((part) => stripDirection(part.value).trim())
          .filter(Boolean),
      ),
    ),
  ].sort((a, b) => b.length - a.length)
  const spaceGrouping = group !== undefined && /^\p{Zs}$/u.test(group)
  const accounting =
    style === 'currency' && options?.currencySign === 'accounting'

  function parseDecimal(text: string, separator: string, grouping?: string) {
    const [mantissa, exponent, ...extraExponents] = text.split(/[eE]/)
    if (extraExponents.length || !mantissa) return undefined
    const [whole, fraction, ...extraFractions] = mantissa.split(separator)
    if (extraFractions.length) return undefined
    const sign = /^[+-]/.test(whole!) ? whole![0]! : ''
    let integer = whole!.slice(sign.length)
    if (grouping && integer.includes(grouping)) {
      const chunks = integer.split(grouping)
      if (
        !chunks.every((chunk) => /^\d+$/.test(chunk)) ||
        chunks[0]!.length > middleGroup ||
        chunks.at(-1)!.length !== lastGroup ||
        chunks.slice(1, -1).some((chunk) => chunk.length !== middleGroup)
      )
        return undefined
      integer = chunks.join('')
    }
    return parseNumberInput(
      sign +
        integer +
        (fraction === undefined ? '' : '.' + fraction) +
        (exponent === undefined ? '' : 'e' + exponent),
      percent ? -2 : 0,
    )
  }

  return {
    format: (value: number) => display.format(value),
    draft: (value: number) =>
      plain
        .formatToParts(value)
        .filter((part) => numericPart.has(part.type))
        .map((part) => part.value)
        .join(''),
    parse(raw: string) {
      let text = stripDirection(raw)
        .trim()
        .replaceAll(minus, '-')
        .replaceAll(plus, '+')
      const parenthesized =
        accounting && text.startsWith('(') && text.endsWith(')')
      if (parenthesized) text = text.slice(1, -1).trim()
      text = removeAffix(text, affixes)
      if (parenthesized) text = '-' + text
      for (const [digit, symbol] of digits.entries())
        if (symbol !== String(digit))
          text = text.replaceAll(symbol, String(digit))
      if (spaceGrouping) text = text.replace(/\p{Zs}/gu, group)
      const localized = parseDecimal(text, decimal, group)
      if (
        localized !== undefined ||
        decimal === '.' ||
        text.includes(decimal) ||
        !text.includes('.')
      )
        return localized
      return parseDecimal(text, '.', group === '.' ? undefined : group)
    },
  }
}
