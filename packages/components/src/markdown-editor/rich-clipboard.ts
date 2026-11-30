import { DOMParser as SchemaParser, Fragment, Slice } from 'prosemirror-model'
import type { Node as PMNode } from 'prosemirror-model'
import type { EditorState } from 'prosemirror-state'
import { schema } from './rich-model'
import { pastedMarkdown } from './rich-source'
import type { LinkPolicy } from '../markdown/urls'
import { resolveUrl } from '../markdown/urls'

const n = schema.nodes
const tags = new Set(
  'p div h1 h2 h3 h4 h5 h6 blockquote pre hr ul ol li b strong i em del s strike u code br a section article main table thead tbody tr th td'.split(
    ' ',
  ),
)
const discard = new Set(
  'base button embed form head iframe img input link math meta noscript object picture script select source style svg template textarea track video audio'.split(
    ' ',
  ),
)
export function cleanClipboardHtml(
  html: string,
  document: Document,
  policy: LinkPolicy = {},
) {
  // Parse in a detached document and copy only permitted HTML and attributes.
  const parser = new (document.defaultView?.DOMParser ?? DOMParser)()
  const inert = parser.parseFromString(html, 'text/html')
  const safe = document.createDocumentFragment()
  let count = 0
  let limited = false
  function copy(
    source: globalThis.Node,
    target: globalThis.Node,
    depth: number,
  ) {
    if (limited || ++count > 10000 || depth > 64) {
      limited = true
      return
    }
    if (source.nodeType === 3) {
      target.appendChild(document.createTextNode(source.textContent ?? ''))
      return
    }
    if (source.nodeType !== 1) return
    const element = source as Element
    const tag = element.localName
    if (
      discard.has(tag) ||
      element.namespaceURI !== 'http://www.w3.org/1999/xhtml'
    )
      return
    let next = target
    if (tags.has(tag)) {
      const child = document.createElement(tag)
      if (tag === 'a') {
        const url = resolveUrl(element.getAttribute('href') ?? '', policy)?.href
        if (url) {
          child.setAttribute('href', url)
          const title = element.getAttribute('title')
          if (title) child.setAttribute('title', title)
        }
      }
      const start = tag === 'ol' && element.getAttribute('start')
      if (start && /^\d{1,9}$/.test(start)) child.setAttribute('start', start)
      target.appendChild(child)
      next = child
    }
    for (const item of element.childNodes) copy(item, next, depth + 1)
  }
  for (const item of inert.body.childNodes) copy(item, safe, 0)
  return limited ? null : safe
}

function plainSlice(text: string, marks: PMNode['marks']) {
  const paragraphs = text
    .split(/\r\n?|\n/)
    .map((line) =>
      n.paragraph.create(null, line ? schema.text(line, marks) : undefined),
    )
  return Slice.maxOpen(Fragment.fromArray(paragraphs))
}

function resemblesMarkdown(text: string) {
  return (
    /^(?: {0,3}(?:#{1,6}\s|[-+*]\s|\d{1,9}[.)]\s|>|~{3}|`{3}|\[[^\]]+\]:)|.*(?:!?\[[^\]]*\]\(|\*\*\S|~~\S|\S\s+\|\s+\S))/m.test(
      text,
    ) ||
    /(?:^|\s)(?:\*[^*\n]+\*|_[^_\n]+_|`[^`\n]+`|<https?:\/\/[^>]+>)/m.test(text)
  )
}

export function clipboardTransaction(
  state: EditorState,
  contents: {
    html?: string
    markdown?: string
    text?: string
    literal?: boolean
  },
  document: Document,
  policy?: LinkPolicy,
) {
  const { html = '', markdown = '', text = '', literal } = contents
  if (Math.max(html.length, markdown.length, text.length) > 262144) return null
  if (state.selection.$from.parent.type === n.code_block)
    return text ? state.tr.insertText(text) : undefined
  let slice: Slice
  if (html && !literal) {
    const inert = cleanClipboardHtml(html, document, policy)
    if (!inert) return null
    slice = SchemaParser.fromSchema(schema).parseSlice(inert, {
      context: state.selection.$from,
    })
  } else if (!literal && (markdown || resemblesMarkdown(text))) {
    const parsed = pastedMarkdown(markdown || text)
    if (!parsed) return null
    slice = parsed
  } else {
    if (text.split(/\r\n?|\n/).length > 10000) return null
    slice = plainSlice(text, state.storedMarks ?? state.selection.$from.marks())
  }
  if (!slice.size) return
  const tr = state.tr
  if (slice.content.content.some((node) => node.type === n.locked)) {
    const { $to } = state.selection
    tr.insert($to.depth ? $to.after(1) : $to.pos, slice.content)
  } else {
    tr.replaceSelection(slice)
  }
  return tr
}
