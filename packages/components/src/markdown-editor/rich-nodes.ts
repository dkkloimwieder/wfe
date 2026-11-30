import { richAttribute } from './rich-attributes'
import type { Mark, Node as PMNode } from 'prosemirror-model'
import type { EditorView, NodeView } from 'prosemirror-view'
import { markdownUploadId } from '../markdown/uploads'
import { resolveUrl } from '../markdown/urls'
import type { MarkdownEditorMessages, MarkdownEditorProps } from './types'

export type RichPresentation = Pick<
  MarkdownEditorProps,
  'allowLink' | 'baseUrl'
> & {
  imageSources: ReadonlyMap<string, string | undefined>
} & Pick<
    MarkdownEditorMessages,
    'emptyLink' | 'image' | 'locked' | 'lockedReasons'
  >

export function richNodeViews(
  document: Document,
  presentation: RichPresentation,
) {
  return {
    image(node: PMNode): NodeView {
      const dom = document.createElement('span')
      dom.className = 'md-image-label'
      dom.contentEditable = 'false'

      function draw(next: PMNode) {
        const url = richAttribute(next, 'url')
        const alt = richAttribute(next, 'alt')
        const title = richAttribute(next, 'title')
        // Approved source images enter through this policy boundary.
        const src = presentation.imageSources.get(url)
        if (src) {
          const image = document.createElement('img')
          image.alt = alt
          image.loading = 'lazy'
          image.referrerPolicy = 'no-referrer'
          if (title) image.title = title
          image.src = src
          dom.replaceChildren(image)
          return
        }
        const fallback = resolveUrl(url, presentation)?.href
        const label = document.createElement(fallback ? 'a' : 'span')
        if (fallback) label.setAttribute('href', fallback)
        if (title) label.title = title
        label.textContent = alt || presentation.image
        dom.replaceChildren(label)
      }

      draw(node)
      return {
        dom,
        update(next) {
          if (next.type !== node.type) return false
          if (!node.sameMarkup(next)) draw(next)
          node = next
          return true
        },
        ignoreMutation: (mutation) => mutation.type !== 'selection',
      }
    },
    locked(node: PMNode): NodeView {
      const dom = document.createElement('div')
      dom.className = 'md-lock'
      const label = document.createElement('span')
      label.className = 'ui-help'
      const reason = richAttribute(node, 'reason')
      label.textContent =
        presentation.locked + ' · ' + presentation.lockedReasons[reason]
      const pre = document.createElement('pre')
      const code = document.createElement('code')
      code.textContent = richAttribute(node, 'raw')
      pre.append(code)
      dom.append(label, pre)
      return { dom }
    },
    empty_link(): NodeView {
      const dom = document.createElement('span')
      dom.dataset.uiText = 'prose'
      dom.textContent = presentation.emptyLink
      return { dom }
    },
  }
}

export function richMarkViews(document: Document, policy: RichPresentation) {
  return {
    link(mark: Mark, _view: EditorView) {
      const url = richAttribute(mark, 'url')
      const upload = markdownUploadId(url)
      const href = upload ? undefined : resolveUrl(url, policy)?.href
      const dom = document.createElement(href ? 'a' : 'span')
      if (upload) dom.dataset.slot = 'markdown-image-anchor'
      if (href) {
        dom.setAttribute('href', href)
        const title = richAttribute(mark, 'title')
        if (title) dom.title = title
      }
      return { dom, contentDOM: dom }
    },
  }
}
