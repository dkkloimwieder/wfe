import { richAttribute } from './rich-attributes'
import type { Node as PMNode } from 'prosemirror-model'
import type { Transaction } from 'prosemirror-state'
import { parse, walk } from '../markdown/parse'
import { schema } from './rich-model'
import { resolveUrl } from '../markdown/urls'

const { code, link } = schema.marks
const address = /https?:\/\/|www\.|@/i
type Span = { start: number; end: number; url: string }

function addresses(text: string): Span[] {
  const matches: Span[] = []
  for (const word of text.matchAll(/\S+/g)) {
    if (!address.test(word[0])) continue
    let cursor = 0
    // The prefix keeps the word in inline Markdown. Use the same reader as
    // the viewer for link boundaries, destinations and trailing punctuation.
    for (const node of walk(parse('x ' + word[0]).tree)) {
      if (
        node.type !== 'link' ||
        node.children.length !== 1 ||
        node.children[0]!.type !== 'text'
      )
        continue
      const label = node.children[0].value
      if (
        !label ||
        !address.test(label) ||
        !resolveUrl(node.url) ||
        ![label, 'http://' + label, 'mailto:' + label].includes(node.url)
      )
        continue
      const position = node.children[0].position?.start.offset
      const offset =
        position === undefined ? word[0].indexOf(label, cursor) : position - 2
      if (
        offset < cursor ||
        word[0].slice(offset, offset + label.length) !== label
      )
        continue
      cursor = offset + label.length
      matches.push({
        start: word.index + offset,
        end: word.index + cursor,
        url: node.url,
      })
    }
  }
  return matches
}

export function updateAutolinks(tr: Transaction, before: PMNode) {
  const old = new WeakSet<PMNode>()
  before.descendants((node) => {
    if (node.isTextblock) old.add(node)
    return !node.isTextblock
  })
  tr.doc.descendants((node, position) => {
    if (!node.isTextblock) return true
    if (
      old.has(node) ||
      node.type.spec.code ||
      (!address.test(node.textContent) &&
        !node.content.content.some((child) => {
          const mark = link.isInSet(child.marks)
          return mark && richAttribute(mark, 'autolink')
        }))
    )
      return false
    let start = 0
    let text = ''
    let marked: Span[] = []
    let formats: PMNode['marks'] = []
    function finish() {
      if (!text) return
      const found = addresses(text)
      if (
        found.length !== marked.length ||
        found.some((span, i) => {
          const prior = marked[i]!
          return (
            span.start !== prior.start ||
            span.end !== prior.end ||
            span.url !== prior.url
          )
        })
      ) {
        tr.removeMark(start, start + text.length, link)
        for (const span of found)
          tr.addMark(
            start + span.start,
            start + span.end,
            link.create({ url: span.url, autolink: true }),
          )
      }
      text = ''
      marked = []
    }
    node.forEach((child, offset) => {
      const current = link.isInSet(child.marks)
      if (
        !child.isText ||
        code.isInSet(child.marks) ||
        (current && !richAttribute(current, 'autolink'))
      ) {
        finish()
        return
      }
      const style = link.removeFromSet(child.marks)
      if (
        style.length !== formats.length ||
        style.some((mark, i) => !mark.eq(formats[i]!))
      )
        finish()
      if (!text) {
        start = position + 1 + offset
        formats = style
      }
      const end = text.length + child.nodeSize
      if (current)
        marked.push({
          start: text.length,
          end,
          url: richAttribute(current, 'url'),
        })
      text += child.text
    })
    finish()
    return false
  })
}
