import { labelOf, parse, walk } from './parse'
import { resolveUrl } from './urls'

const prefix = '#wfe-upload-'
const idPattern = /^[0-9a-f]{32}$/

export function markdownUploadDestination(id: string) {
  return prefix + id
}

export function markdownUploadId(url: string) {
  const id = url.slice(prefix.length)
  return url.startsWith(prefix) && idPattern.test(id) ? id : undefined
}

export function markdownUploadMarkers(value: string) {
  const markers: { id: string; label: string; start: number; end: number }[] =
    []
  if (!value.includes(prefix)) return markers
  for (const node of walk(parse(value).tree)) {
    if (node.type !== 'link') continue
    const id = markdownUploadId(node.url)
    const start = node.position?.start.offset
    const end = node.position?.end.offset
    if (id && start !== undefined && end !== undefined)
      markers.push({ id, label: labelOf(node), start, end })
  }
  return markers
}

export function isMarkdownImageUploadUrl(url: string) {
  return Boolean(resolveUrl(url, {}, true))
}

export function markdownUploadImage(label: string, url: string) {
  const alt = label.replace(
    /[&!\[\]\\<>`*_~|\r\n]/g,
    (character) => '&#' + character.charCodeAt(0) + ';',
  )
  const destination = url
    .replace(/[<>|]/g, (character) => encodeURIComponent(character))
    .replaceAll('&', '&amp;')
  return `![${alt}](<${destination}>)`
}

export function rewriteMarkdownImageUpload(
  value: string,
  id: string,
  url: string | null,
) {
  const edits: { start: number; end: number; insert: string }[] = []
  if (
    !idPattern.test(id) ||
    !value.includes(markdownUploadDestination(id)) ||
    (url !== null && !isMarkdownImageUploadUrl(url))
  )
    return { value, edits }
  const markers = markdownUploadMarkers(value).filter((item) => item.id === id)
  for (const { label, start, end } of markers.reverse()) {
    const insert = url === null ? '' : markdownUploadImage(label, url)
    edits.push({ start, end, insert })
    value = value.slice(0, start) + insert + value.slice(end)
  }
  return { value, edits }
}

/** Replace an upload marker with a safe image URL, or remove it when the URL is null. */
export function finishMarkdownImageUpload(
  value: string,
  id: string,
  url: string | null,
): string {
  return rewriteMarkdownImageUpload(value, id, url).value
}
