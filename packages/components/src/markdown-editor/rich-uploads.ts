import type { Mark, Node as PMNode } from 'prosemirror-model'
import type { Transform } from 'prosemirror-transform'
import {
  finishMarkdownImageUpload,
  markdownUploadId,
  markdownUploadImage,
} from '../markdown/uploads'
import { richAttribute } from './rich-attributes'
import { schema } from './rich-model'
import { pastedMarkdown } from './rich-source'

const n = schema.nodes
const link = schema.marks.link

export function replaceRichUploads(
  tr: Transform,
  urls: ReadonlyMap<string, string>,
) {
  const replacements: {
    start: number
    end: number
    label: string
    url: string
    link: Mark
    marks: readonly Mark[]
    parent: PMNode | null
  }[] = []
  const locked: { position: number; raw: string }[] = []
  tr.doc.descendants((node, position, parent) => {
    if (node.type === n.locked) {
      const raw = richAttribute(node, 'raw')
      let updated = raw
      for (const [id, url] of urls)
        updated = finishMarkdownImageUpload(updated, id, url)
      if (updated !== raw) locked.push({ position, raw: updated })
      return
    }
    const mark = link.isInSet(node.marks)
    if (!mark) return
    const id = markdownUploadId(richAttribute(mark, 'url'))
    const url = id && urls.get(id)
    if (!url) return
    const label = node.isText
      ? node.text!
      : node.type === n.image
        ? richAttribute(node, 'alt')
        : node.type === n.hard_break
          ? ' '
          : ''
    const previous = replacements.at(-1)
    if (
      previous?.end === position &&
      previous.parent === parent &&
      previous.link.eq(mark)
    ) {
      previous.end += node.nodeSize
      previous.label += label
      previous.marks = previous.marks.filter((other) =>
        other.isInSet(node.marks),
      )
    } else {
      replacements.push({
        start: position,
        end: position + node.nodeSize,
        label,
        url,
        link: mark,
        marks: node.marks.filter((other) => other !== mark),
        parent,
      })
    }
  })
  for (const { position, raw } of locked)
    tr.setNodeAttribute(position, 'raw', raw)
  for (const { start, end, label, url, marks } of replacements.reverse()) {
    const image = pastedMarkdown(markdownUploadImage(label, url))?.content
      .firstChild?.firstChild
    if (image?.type === n.image) tr.replaceWith(start, end, image.mark(marks))
  }
}
