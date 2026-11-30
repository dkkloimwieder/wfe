export type MarkdownDestination = {
  href: string
  kind: 'http' | 'https' | 'mail' | 'relative' | 'fragment'
}
export type LinkPolicy = {
  baseUrl?: string
  fragment?: (slug: string) => string | undefined
  allowLink?: (link: MarkdownDestination) => boolean
}

const urlLimit = 4096
const unsafe = /[\u0000-\u0020\u007f-\u009f\\\p{Cf}\u2028\u2029]/u
const encodedControl = /%(?:0[0-9a-f]|1[0-9a-f]|7f|c2%(?:8|9)[0-9a-f])/i
const malformed = /%(?![0-9a-f]{2})/i
const colon = /[:\uFF1A\uFE55\u2236]|&(?:colon|#0*58|#x0*3a);?/i
const utf8 = new TextEncoder()

function httpUrl(input: string): URL | undefined {
  if (!/^https?:\/\/[^/?#]/i.test(input)) return
  try {
    const url = new URL(input)
    if (!url.hostname || url.username || url.password) return
    if (
      (url.protocol === 'http:' || url.protocol === 'https:') &&
      !/^https?:\/\/[^/?#]*@/i.test(input)
    )
      return url
  } catch {
    /* Invalid authority. */
  }
  return undefined
}

export function resolveUrl(
  value: string,
  policy: LinkPolicy = {},
  image = false,
): MarkdownDestination | undefined {
  if (
    !value ||
    value.length > urlLimit ||
    utf8.encode(value).length > urlLimit ||
    value.trim() !== value ||
    unsafe.test(value) ||
    malformed.test(value) ||
    encodedControl.test(value)
  )
    return
  // Inspect nested escapes without changing the string used for navigation.
  let inspected = value
  for (let pass = 0; pass < 5; pass++) {
    if (!inspected.includes('%')) break
    if (encodedControl.test(inspected)) return
    const next = inspected.replace(/(?:%[\da-f]{2})+/gi, (run) => {
      try {
        return decodeURIComponent(run)
      } catch {
        return run
      }
    })
    if (next === inspected) break
    if (unsafe.test(next.replaceAll(' ', ''))) return
    inspected = next
    if (pass === 4 && /%25/i.test(inspected)) return
  }
  let result: MarkdownDestination | undefined
  if (value.startsWith('#')) {
    if (image) return
    let slug: string
    try {
      slug = decodeURIComponent(value.slice(1)).normalize('NFC')
    } catch {
      return
    }
    const id = policy.fragment?.(slug)
    if (id) result = { href: '#' + encodeURIComponent(id), kind: 'fragment' }
  } else if (/^https?:/i.test(value)) {
    const url = httpUrl(value)
    if (url)
      result = {
        href: url.href,
        kind: url.protocol === 'http:' ? 'http' : 'https',
      }
  } else if (/^mailto:/i.test(value)) {
    if (
      !image &&
      /^[a-z\d.!#$&'*+=^_`{|}~-]+@[a-z\d-]+(?:\.[a-z\d-]+)+$/i.test(
        value.slice(7),
      )
    ) {
      result = { href: value, kind: 'mail' }
    }
  } else {
    const first = value.split(/[/?]|(?<!&)#/, 1)[0] ?? ''
    const decodedFirst = inspected.split(/[/?]|(?<!&)#/, 1)[0] ?? ''
    if (
      colon.test(first) ||
      colon.test(decodedFirst) ||
      /^[\s/]*\/\//.test(inspected) ||
      value.startsWith('//') ||
      /%(?:2f|5c|25)/i.test(first)
    )
      return
    const base = policy.baseUrl && httpUrl(policy.baseUrl)
    try {
      const url = new URL(value, base || 'https://markdown.invalid/')
      if (url.origin === (base ? base.origin : 'https://markdown.invalid')) {
        result = { href: base ? url.href : value, kind: 'relative' }
      }
    } catch {
      /* Invalid path. */
    }
  }
  return result && (image || !policy.allowLink || policy.allowLink(result))
    ? result
    : undefined
}

export function headingSlug(text: string): string {
  return text
    .normalize('NFC')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\p{M}\s-]/gu, '')
    .trim()
    .replace(/\s+/g, '-')
}
