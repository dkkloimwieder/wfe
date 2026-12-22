// CSS named colors: https://www.w3.org/TR/css-color-4/#named-colors
import namedColors from './cssColorNames.json'

export type ColorFormat = 'hex' | 'rgb' | 'hsl' | 'oklch'
export type ColorGamut = 'srgb' | 'p3' | false
export type Color = { l: number; c: number; h: number; alpha: number }
export type Hsv = { h: number; s: number; v: number }
type Triple = [number, number, number]
export const formats: readonly ColorFormat[] = ['hex', 'rgb', 'hsl', 'oklch']
export const chromaRange = 0.4
export const clamp = (n: number, max = 1) => Math.max(0, Math.min(max, n))
export const degrees = (h: number) => ((h % 360) + 360) % 360
export const round = (n: number, digits = 5) => Number(n.toFixed(digits))

const decode = (v: number) =>
  Math.abs(v) <= 0.04045
    ? v / 12.92
    : Math.sign(v) * ((Math.abs(v) + 0.055) / 1.055) ** 2.4
const encode = (v: number) =>
  Math.abs(v) <= 0.0031308
    ? 12.92 * v
    : Math.sign(v) * (1.055 * Math.abs(v) ** (1 / 2.4) - 0.055)

// Linear sRGB ↔ OKLab matrices from Björn Ottosson, https://bottosson.github.io/posts/oklab/#converting-from-linear-srgb-to-oklab
export function fromRgb([r, g, b]: Triple, alpha = 1, p3 = false): Color {
  r = decode(r)
  g = decode(g)
  b = decode(b)
  if (p3) {
    ;[r, g, b] = [
      1.224940176 * r - 0.224940176 * g,
      -0.042056955 * r + 1.042056955 * g,
      -0.019637555 * r - 0.078636046 * g + 1.098273601 * b,
    ]
  }
  const x = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const y = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const z = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  const a = 1.9779984951 * x - 2.428592205 * y + 0.4505937099 * z
  const opponent = 0.0259040371 * x + 0.7827717662 * y - 0.808675766 * z
  const c = Math.hypot(a, opponent)
  return {
    l: 0.2104542553 * x + 0.793617785 * y - 0.0040720468 * z,
    c: c < 1e-7 ? 0 : c,
    h: c < 1e-7 ? 0 : degrees((Math.atan2(opponent, a) * 180) / Math.PI),
    alpha,
  }
}

export function linearRgb({ l, c, h }: Color, p3 = false): Triple {
  const angle = (h * Math.PI) / 180
  const a = c * Math.cos(angle)
  const b = c * Math.sin(angle)
  const x = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const y = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const z = (l - 0.0894841775 * a - 1.291485548 * b) ** 3
  const red = 4.0767416621 * x - 3.3077115913 * y + 0.2309699292 * z
  const green = -1.2684380046 * x + 2.6097574011 * y - 0.3413193965 * z
  const blue = -0.0041960863 * x - 0.7034186147 * y + 1.707614701 * z
  return p3
    ? [
        0.822461969 * red + 0.177538031 * green,
        0.033194199 * red + 0.966805801 * green,
        0.017082631 * red + 0.072397441 * green + 0.910519928 * blue,
      ]
    : [red, green, blue]
}

export const inRange = (rgb: Triple) =>
  rgb.every((v) => v >= -0.000001 && v <= 1.000001)
export function rgbChannels(color: Color): Triple {
  const [r, g, b] = linearRgb(color)
  return [clamp(encode(r)), clamp(encode(g)), clamp(encode(b))]
}
export const pixelChannel = (v: number) => Math.round(clamp(encode(v)) * 255)

/** Find the gamut boundary along the requested lightness and hue. */
export function mapGamut(color: Color, gamut: ColorGamut): Color {
  if (!gamut || inRange(linearRgb(color, gamut === 'p3'))) return color
  const mapped = { ...color, l: clamp(color.l), c: 0 }
  if (mapped.l === 0 || mapped.l === 1) return mapped
  let low = 0
  let high = Math.min(color.c, chromaRange)
  for (let i = 0; i < 24; i++) {
    mapped.c = (low + high) / 2
    if (linearRgb(mapped, gamut === 'p3').every((v) => v >= 0 && v <= 1))
      low = mapped.c
    else high = mapped.c
  }
  return { ...mapped, c: low }
}

export function toHsv(color: Color, last?: Hsv): Hsv {
  const [r, g, b] = rgbChannels(mapGamut(color, 'srgb'))
  const v = Math.max(r, g, b)
  const delta = v - Math.min(r, g, b)
  if (delta < 1e-6)
    return { h: last?.h ?? 0, s: v < 1e-6 ? (last?.s ?? 0) : 0, v }
  const sector =
    v === r
      ? (g - b) / delta
      : v === g
        ? (b - r) / delta + 2
        : (r - g) / delta + 4
  return { h: degrees(60 * sector), s: delta / v, v }
}
export function fromHsv({ h, s, v }: Hsv, alpha: number): Color {
  const channel = (offset: number) => {
    const k = (offset + degrees(h) / 60) % 6
    return v * (1 - s * clamp(Math.min(k, 4 - k)))
  }
  return fromRgb([channel(5), channel(3), channel(1)], alpha)
}
export function toHsl({ h, s, v }: Hsv): Triple {
  const l = v * (1 - s / 2)
  if (!v) return [h, s / (2 - s), 0]
  return [h, l === 1 ? 0 : (v - l) / Math.min(l, 1 - l), l]
}
export function hslToHsv(h: number, s: number, l: number): Hsv {
  const v = l + s * Math.min(l, 1 - l)
  return { h, s: v ? 2 * (1 - l / v) : (2 * s) / (1 + s), v }
}

export function initialFormat(text: string): ColorFormat {
  if (typeof text !== 'string') return 'hex'
  const prefix = text.trim().toLowerCase()
  if (prefix.startsWith('color(') || prefix.startsWith('oklch(')) return 'oklch'
  if (prefix.startsWith('rgb')) return 'rgb'
  if (prefix.startsWith('hsl')) return 'hsl'
  return 'hex'
}

function quantity(token: string, scale = 1, percent = scale) {
  const match = /^([+-]?(?:\d*\.\d+|\d+)(?:e[+-]?\d+)?)(%)?$/.exec(token)
  return match ? Number(match[1]) * (match[2] ? percent / 100 : scale) : NaN
}
function angle(token: string) {
  if (token.includes('%')) return NaN
  const [, n, unit] = /^(.*?)(deg|grad|turn|rad)?$/.exec(token)!
  return degrees(
    quantity(n!) *
      (unit === 'rad'
        ? 180 / Math.PI
        : unit === 'grad'
          ? 0.9
          : unit === 'turn'
            ? 360
            : 1),
  )
}

export function parseColor(input: string): Color | undefined {
  if (typeof input !== 'string') return undefined
  let text = input.trim().toLowerCase()
  if (Object.hasOwn(namedColors, text))
    text = namedColors[text as keyof typeof namedColors]
  if (text === 'transparent') text = '#0000'
  if (/^#(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/.test(text)) {
    const hex =
      text.length < 6 ? text.slice(1).replace(/./g, '$&$&') : text.slice(1)
    const byte = (i: number) => parseInt(hex.slice(i, i + 2), 16) / 255
    return fromRgb([byte(0), byte(2), byte(4)], hex.length === 8 ? byte(6) : 1)
  }
  const match = /^(rgb|rgba|hsl|hsla|oklch|color)\(([^()]*)\)$/.exec(text)
  if (!match) return undefined
  const [, fn, body] = match
  const legacy = body!.includes(',')
  if (legacy && (fn === 'color' || fn === 'oklch')) return undefined
  const [channels, opacity, extra] = body!.trim().split('/')
  if (extra !== undefined || (legacy && opacity !== undefined)) return undefined
  const tokens = legacy
    ? channels!.split(',').map((v) => v.trim())
    : channels!.trim().split(/\s+/)
  if (fn === 'color' && tokens.shift() !== 'display-p3') return undefined
  const alphaToken =
    legacy && tokens.length === 4 ? tokens.pop() : opacity?.trim()
  const alpha = alphaToken === undefined ? 1 : clamp(quantity(alphaToken))
  if (tokens.length !== 3 || !Number.isFinite(alpha)) return undefined
  const [x, y, z] = tokens as [string, string, string]
  let color: Color
  if (fn === 'oklch') {
    color = {
      l: clamp(quantity(x)),
      c: Math.max(0, quantity(y, 1, chromaRange)),
      h: angle(z),
      alpha,
    }
  } else if (fn === 'hsl' || fn === 'hsla') {
    if (legacy && (!y.endsWith('%') || !z.endsWith('%'))) return undefined
    color = fromHsv(
      hslToHsv(
        angle(x),
        clamp(quantity(y, 0.01, 1)),
        clamp(quantity(z, 0.01, 1)),
      ),
      alpha,
    )
  } else {
    const p3 = fn === 'color'
    if (legacy && tokens.some((v) => v.endsWith('%') !== x.endsWith('%')))
      return undefined
    const channel = (v: string) =>
      p3 ? quantity(v) : clamp(quantity(v, 1 / 255, 1))
    color = fromRgb([channel(x), channel(y), channel(z)], alpha, p3)
  }
  return Object.values(color).every(Number.isFinite) ? color : undefined
}

export function writeColor(color: Color, format: ColorFormat): string {
  const { l, c, h, alpha } = color
  const suffix = alpha < 1 ? ` / ${round(alpha, 6)}` : ''
  if (format === 'oklch')
    return `oklch(${round(l, 7)} ${round(c, 7)} ${round(h)}${suffix})`
  const rgb = rgbChannels(mapGamut(color, 'srgb'))
  if (format === 'hex') {
    const bytes = alpha < 1 ? [...rgb, alpha] : rgb
    return (
      '#' +
      bytes
        .map((v) =>
          Math.round(v * 255)
            .toString(16)
            .padStart(2, '0'),
        )
        .join('')
    )
  }
  if (format === 'rgb')
    return `rgb(${rgb.map((v) => round(v * 255, 3)).join(' ')}${suffix})`
  const [hue, sat, light] = toHsl(toHsv(color))
  return `hsl(${round(hue, 3)} ${round(sat * 100, 4)}% ${round(light * 100, 4)}%${suffix})`
}

export function sameColor(a: Color, b: Color) {
  const left = linearRgb(a)
  const right = linearRgb(b)
  return (
    Math.abs(a.alpha - b.alpha) < 1e-5 &&
    left.every((v, i) => Math.abs(v - right[i]!) < 1e-5)
  )
}

export function colorName(color: Color) {
  if (!color.alpha) return 'transparent'
  const { h, s, v } = toHsv(color)
  const hues = [
    'red',
    'orange',
    'yellow',
    'green',
    'cyan',
    'blue',
    'purple',
    'pink',
  ]
  const index = [15, 45, 70, 160, 200, 255, 290, 345].findIndex(
    (end) => h < end,
  )
  let name: string
  if (v < 0.04) name = 'black'
  else if (s < 0.06) name = v > 0.96 ? 'white' : v < 0.4 ? 'dark gray' : 'gray'
  else
    name = [
      v < 0.45 ? 'dark' : s < 0.4 ? 'pale' : s > 0.75 ? 'vivid' : '',
      hues[Math.max(index, 0)],
    ]
      .filter(Boolean)
      .join(' ')
  return color.alpha < 1
    ? `${name}, ${round(color.alpha * 100)}% opacity`
    : name
}
