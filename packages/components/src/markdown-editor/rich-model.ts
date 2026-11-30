import { richAttribute } from './rich-attributes'
import { Schema } from 'prosemirror-model'
import type {
  Mark,
  MarkSpec,
  NodeSpec,
  Node as PMNode,
} from 'prosemirror-model'
import type {
  MarkdownContent as RootContent,
  MarkdownNodeOf,
  TaskItem,
} from '../markdown/types'
import {
  isSingleTaskMarker,
  sourceOf,
  tableWidth,
  walk,
} from '../markdown/parse'
import { resolveUrl } from '../markdown/urls'

type Definition = MarkdownNodeOf<'definition'>
type PhrasingContent = MarkdownNodeOf<'paragraph'>['children'][number]

const origin = { sourceKey: { default: null } }
const referenceAttrs = {
  identifier: { default: null },
  label: { default: null },
  referenceType: { default: null },
}
const block = (spec: NodeSpec): NodeSpec => ({
  ...spec,
  group: 'block',
  attrs: { ...origin, ...spec.attrs },
})
const nodes = {
  doc: { content: 'block+' },
  paragraph: block({
    content: 'inline*',
    parseDOM: [{ tag: 'p' }],
    toDOM: () => ['p', 0],
  }),
  heading: block({
    content: 'inline*',
    defining: true,
    attrs: { level: { default: 1 } },
    parseDOM: [1, 2, 3, 4, 5, 6].map((level) => ({
      tag: 'h' + level,
      attrs: { level },
    })),
    toDOM: (node) => [
      'h' + richAttribute(node, 'level'),
      { 'data-ui-text': 'prose' },
      0,
    ],
  }),
  blockquote: block({
    content: 'block+',
    defining: true,
    parseDOM: [{ tag: 'blockquote' }],
    toDOM: () => ['blockquote', 0],
  }),
  code_block: block({
    content: 'text*',
    marks: '',
    code: true,
    defining: true,
    attrs: { lang: { default: null }, meta: { default: null } },
    parseDOM: [{ tag: 'pre', preserveWhitespace: 'full' }],
    toDOM: () => ['pre', ['code', 0]],
  }),
  horizontal_rule: block({
    parseDOM: [{ tag: 'hr' }],
    toDOM: () => ['hr', { class: 'ui-separator' }],
  }),
  bullet_list: block({
    content: 'list_item+',
    attrs: { spread: { default: false } },
    parseDOM: [{ tag: 'ul' }],
    toDOM: () => ['ul', 0],
  }),
  ordered_list: block({
    content: 'list_item+',
    attrs: { order: { default: 1 }, spread: { default: false } },
    parseDOM: [
      {
        tag: 'ol',
        getAttrs: (node) => {
          const order = Number(node.getAttribute('start') ?? 1)
          return {
            order:
              Number.isInteger(order) && order >= 0 && order <= 999999999
                ? order
                : 1,
          }
        },
      },
    ],
    toDOM: (node) => ['ol', { start: richAttribute(node, 'order') }, 0],
  }),
  list_item: {
    content: 'paragraph block*',
    defining: true,
    attrs: { checked: { default: null }, spread: { default: false } },
    parseDOM: [{ tag: 'li' }],
    toDOM: (node) => [
      'li',
      {
        'data-task':
          typeof richAttribute(node, 'checked') === 'boolean' ? '' : undefined,
      },
      0,
    ],
  },
  table: block({
    content: 'table_head table_body',
    isolating: true,
    parseDOM: [{ tag: 'table' }],
    toDOM: () => [
      'div',
      { class: 'md-table-scroll' },
      ['table', { class: 'ui-table', 'data-cell-wrap': 'anywhere' }, 0],
    ],
  }),
  table_head: {
    content: 'table_row',
    parseDOM: [{ tag: 'thead' }],
    toDOM: () => ['thead', 0],
  },
  table_body: {
    content: 'table_row*',
    parseDOM: [{ tag: 'tbody' }],
    toDOM: () => ['tbody', 0],
  },
  table_row: {
    content: 'table_cell+',
    parseDOM: [{ tag: 'tr' }],
    toDOM: () => ['tr', 0],
  },
  table_cell: {
    content: 'inline*',
    isolating: true,
    attrs: { header: { default: false }, align: { default: null } },
    parseDOM: [{ tag: 'th', attrs: { header: true } }, { tag: 'td' }],
    toDOM: (node) => [
      richAttribute(node, 'header') ? 'th' : 'td',
      {
        scope: richAttribute(node, 'header') ? 'col' : undefined,
        'data-column-alignment': richAttribute(node, 'align') ?? undefined,
      },
      0,
    ],
  },
  locked: block({
    atom: true,
    isolating: true,
    draggable: false,
    attrs: {
      raw: { default: '' },
      reason: { default: '' },
      definition: { default: null },
    },
    toDOM: (node) => [
      'div',
      { class: 'md-lock' },
      ['span', { class: 'ui-help' }],
      ['pre', ['code', richAttribute(node, 'raw')]],
    ],
  }),
  text: { group: 'inline' },
  hard_break: {
    inline: true,
    group: 'inline',
    selectable: false,
    parseDOM: [{ tag: 'br' }],
    toDOM: () => ['br'],
  },
  empty_link: {
    inline: true,
    group: 'inline',
    atom: true,
    draggable: false,
    toDOM: () => [
      'span',
      { contenteditable: 'false', 'data-ui-text': 'prose' },
    ],
  },
  image: {
    inline: true,
    group: 'inline',
    atom: true,
    draggable: false,
    attrs: {
      url: {},
      alt: { default: '' },
      title: { default: null },
      ...referenceAttrs,
    },
    // HTML paste intentionally cannot create images.
    toDOM: (node) => [
      'span',
      { class: 'md-image-label' },
      richAttribute(node, 'alt'),
    ],
  },
} satisfies Record<string, NodeSpec>
const marks = {
  link: {
    attrs: {
      url: {},
      title: { default: null },
      autolink: { default: false },
      ...referenceAttrs,
    },
    inclusive: false,
    parseDOM: [
      {
        tag: 'a[href]',
        getAttrs: (element) => {
          const url = resolveUrl(element.getAttribute('href') ?? '')?.href
          return url ? { url, title: element.getAttribute('title') } : false
        },
      },
    ],
    toDOM: (mark) => {
      const link = resolveUrl(richAttribute(mark, 'url'))
      return link
        ? ['a', { href: link.href, title: richAttribute(mark, 'title') }, 0]
        : ['span', 0]
    },
  },
  strong: {
    parseDOM: [{ tag: 'strong' }, { tag: 'b' }],
    toDOM: () => ['strong', 0],
  },
  em: { parseDOM: [{ tag: 'em' }, { tag: 'i' }], toDOM: () => ['em', 0] },
  strike: {
    parseDOM: [{ tag: 'del' }, { tag: 's' }, { tag: 'strike' }],
    toDOM: () => ['del', 0],
  },
  code: { code: true, parseDOM: [{ tag: 'code' }], toDOM: () => ['code', 0] },
} satisfies Record<string, MarkSpec>

export const schema = new Schema({ nodes, marks })
const n = schema.nodes
const m = schema.marks

type Definitions = ReadonlyMap<string, Definition>

function fromInline(node: PhrasingContent, refs: Definitions): PMNode[] {
  switch (node.type) {
    case 'text':
      return node.value
        ? [schema.text(node.value.replace(/\r\n?|\n/g, '\n'))]
        : []
    case 'inlineCode':
      return node.value ? [schema.text(node.value, [m.code.create()])] : []
    case 'break':
      return [n.hard_break.create()]
    case 'image':
      return [
        n.image.create({
          url: node.url,
          alt: node.alt ?? '',
          title: node.title ?? null,
        }),
      ]
    case 'imageReference': {
      const def = refs.get(node.identifier)!
      return [
        n.image.create({
          url: def.url,
          alt: node.alt ?? '',
          title: def.title ?? null,
          identifier: node.identifier,
          label: node.label,
          referenceType: node.referenceType,
        }),
      ]
    }
    case 'linkReference': {
      const def = refs.get(node.identifier)!
      const mark = m.link.create({
        url: def.url,
        title: def.title ?? null,
        identifier: node.identifier,
        label: node.label,
        referenceType: node.referenceType,
      })
      const content = node.children.flatMap((child) => fromInline(child, refs))
      return (content.length ? content : [n.empty_link.create()]).map((child) =>
        child.mark(mark.addToSet(child.marks)),
      )
    }
    case 'emphasis':
    case 'strong':
    case 'delete':
    case 'link': {
      const mark =
        node.type === 'emphasis'
          ? m.em.create()
          : node.type === 'strong'
            ? m.strong.create()
            : node.type === 'delete'
              ? m.strike.create()
              : m.link.create({ url: node.url, title: node.title ?? null })
      const content = node.children.flatMap((child) => fromInline(child, refs))
      const leaves =
        node.type === 'link' && !content.length
          ? [n.empty_link.create()]
          : content
      return leaves.map((child) => child.mark(mark.addToSet(child.marks)))
    }
    default:
      throw new Error('Unsupported rich inline: ' + node.type)
  }
}

function fromBlock(
  node: RootContent,
  refs: Definitions,
  source: string,
): PMNode {
  const inline = (children: PhrasingContent[]) =>
    children.flatMap((child) => fromInline(child, refs))
  const blocks = (children: RootContent[]) =>
    children.map((child) => fromBlock(child, refs, source))
  switch (node.type) {
    case 'paragraph':
      return n.paragraph.create(null, inline(node.children))
    case 'heading':
      return n.heading.create({ level: node.depth }, inline(node.children))
    case 'thematicBreak':
      return n.horizontal_rule.create()
    case 'definition':
      return n.locked.create({
        raw: sourceOf(source, node),
        reason: 'reference definition',
        definition: node.identifier,
      })
    case 'code':
      return n.code_block.create(
        { lang: node.lang ?? null, meta: node.meta ?? null },
        node.value
          ? schema.text(node.value.replace(/\r\n?|\n/g, '\n'))
          : undefined,
      )
    case 'blockquote':
      return n.blockquote.createAndFill(null, blocks(node.children))!
    case 'table': {
      const width = tableWidth(node)
      const rows = node.children.map((row, index) =>
        n.table_row.create(
          null,
          Array.from({ length: width }, (_, column) =>
            n.table_cell.create(
              { header: index === 0, align: node.align?.[column] ?? null },
              inline(row.children[column]?.children ?? []),
            ),
          ),
        ),
      )
      return n.table.create(null, [
        n.table_head.create(null, rows[0]),
        n.table_body.create(null, rows.slice(1)),
      ])
    }
    case 'list':
      return (node.ordered ? n.ordered_list : n.bullet_list).create(
        {
          order: node.start ?? 1,
          spread: Boolean(node.spread),
        },
        blocks(node.children),
      )
    case 'listItem': {
      const items = blocks(node.children)
      if (items[0]?.type !== n.paragraph) items.unshift(n.paragraph.create())
      return n.list_item.create(
        { checked: node.checked ?? null, spread: Boolean(node.spread) },
        items,
      )
    }
    default:
      throw new Error('Unsupported rich block: ' + node.type)
  }
}

export function lockReason(
  source: string,
  node: RootContent,
): string | undefined {
  for (const child of walk(node)) {
    switch (child.type) {
      case 'html':
        return 'raw HTML'
      case 'definition':
      case 'imageReference':
        if (child.identifier.startsWith('^')) return 'unsupported syntax'
        break
      case 'blockquote':
      case 'table':
      case 'tableRow':
      case 'tableCell':
        break
      case 'linkReference':
      case 'link':
        if (child.type === 'linkReference' && child.identifier.startsWith('^'))
          return 'unsupported syntax'
        if (
          [...walk(child)]
            .slice(1)
            .some(
              (value) =>
                value.type === 'link' || value.type === 'linkReference',
            )
        ) {
          return 'nested links'
        }
        break
      case 'text':
      case 'paragraph':
      case 'heading':
      case 'code':
      case 'thematicBreak':
        break
      case 'listItem':
        if (
          typeof child.checked === 'boolean' &&
          !isSingleTaskMarker(source, (child as TaskItem).data?.marker ?? -1)
        ) {
          return 'task marker'
        }
        break
      case 'list':
      case 'break':
      case 'inlineCode':
      case 'image':
      case 'strong':
      case 'emphasis':
      case 'delete':
        break
      default:
        return 'unsupported syntax'
    }
  }
  return undefined
}

export function projectBlock(
  source: string,
  node: RootContent,
  refs: Definitions,
): PMNode {
  const reason = lockReason(source, node)
  return reason
    ? n.locked.create({ raw: sourceOf(source, node), reason })
    : fromBlock(node, refs, source)
}

function reference(subject: PMNode | Mark, visibleLabel: string) {
  const identifier = richAttribute(subject, 'identifier')!
  const label = richAttribute(subject, 'label') ?? undefined
  const referenceType = richAttribute(subject, 'referenceType') ?? 'full'
  return {
    identifier,
    label,
    referenceType: visibleLabel === label ? referenceType : ('full' as const),
  }
}

function phrasingLabel(children: PhrasingContent[]): string {
  return children
    .map((child) =>
      'value' in child
        ? child.value
        : 'alt' in child
          ? (child.alt ?? '')
          : 'children' in child
            ? phrasingLabel(child.children)
            : '',
    )
    .join('')
}

function flattenInline(parent: PMNode): PhrasingContent[] {
  // Keep a mark open as long as the next inline node shares it.
  let open: { mark: PMNode['marks'][number]; children: PhrasingContent[] }[] =
    []
  const references: [
    Extract<PhrasingContent, { type: 'linkReference' }>,
    Mark,
  ][] = []
  const result: PhrasingContent[] = []
  parent.forEach((node) => {
    let shared = 0
    while (
      shared < open.length &&
      shared < node.marks.length &&
      open[shared]!.mark.eq(node.marks[shared]!)
    )
      shared++
    open = open.slice(0, shared)
    let children = open.at(-1)?.children ?? result
    for (const mark of node.marks.slice(shared)) {
      if (mark.type === m.code) break
      const nested: PhrasingContent[] = []
      if (mark.type === m.link) {
        if (richAttribute(mark, 'identifier') !== null) {
          const link = {
            type: 'linkReference' as const,
            ...reference(mark, ''),
            children: nested,
          }
          references.push([link, mark])
          children.push(link)
        } else
          children.push({
            type: 'link',
            url: richAttribute(mark, 'url'),
            title: richAttribute(mark, 'title'),
            children: nested,
          })
      } else {
        children.push({
          type:
            mark.type === m.em
              ? 'emphasis'
              : mark.type === m.strike
                ? 'delete'
                : 'strong',
          children: nested,
        })
      }
      children = nested
      open.push({ mark, children })
    }
    if (node.type === n.empty_link) return
    const leaf: PhrasingContent =
      node.type === n.image
        ? richAttribute(node, 'identifier') === null
          ? {
              type: 'image',
              url: richAttribute(node, 'url'),
              alt: richAttribute(node, 'alt'),
              title: richAttribute(node, 'title'),
            }
          : {
              type: 'imageReference',
              alt: richAttribute(node, 'alt'),
              ...reference(node, richAttribute(node, 'alt')),
            }
        : node.type === n.hard_break
          ? { type: 'break' }
          : {
              type: m.code.isInSet(node.marks) ? 'inlineCode' : 'text',
              value: node.text ?? '',
            }
    const prev = children.at(-1)
    if (prev?.type === 'text' && leaf.type === 'text') prev.value += leaf.value
    else if (prev?.type === 'inlineCode' && leaf.type === 'inlineCode')
      prev.value += leaf.value
    else children.push(leaf)
  })
  for (const [link, attrs] of references) {
    // Restricted forms take their identifier from the visible label.
    link.referenceType = reference(
      attrs,
      phrasingLabel(link.children),
    ).referenceType
  }
  return result
}

export function toMdast(node: PMNode): RootContent {
  switch (node.type.name) {
    case 'heading':
      return {
        type: 'heading',
        depth: richAttribute(node, 'level'),
        children: flattenInline(node),
      }
    case 'paragraph':
      return { type: 'paragraph', children: flattenInline(node) }
    case 'horizontal_rule':
      return { type: 'thematicBreak' }
    case 'locked':
      return { type: 'html', value: richAttribute(node, 'raw') }
    case 'code_block':
      return {
        type: 'code',
        lang: richAttribute(node, 'lang'),
        meta: richAttribute(node, 'meta'),
        value: node.textContent,
      }
    case 'blockquote':
      return {
        type: 'blockquote',
        children: node.content.content
          .filter((child) => child.type !== n.paragraph || child.content.size)
          .map(toMdast) as never,
      }
    case 'table':
      return {
        type: 'table',
        align: node.firstChild!.firstChild!.content.content.map((cell) =>
          richAttribute(cell, 'align'),
        ),
        children: [
          ...node.firstChild!.content.content,
          ...node.lastChild!.content.content,
        ].map((row) => ({
          type: 'tableRow',
          children: row.content.content.map((cell) => ({
            type: 'tableCell',
            children: flattenInline(cell),
          })),
        })),
      }
    case 'bullet_list':
    case 'ordered_list':
      return {
        type: 'list',
        ordered: node.type === n.ordered_list,
        start:
          node.type === n.ordered_list ? richAttribute(node, 'order') : null,
        spread: richAttribute(node, 'spread'),
        children: node.content.content.map(toMdast) as never,
      }
    case 'list_item': {
      const blocks = node.content.content
      return {
        type: 'listItem',
        checked: richAttribute(node, 'checked'),
        spread: richAttribute(node, 'spread'),
        children: blocks
          .filter((child) => child.type !== n.paragraph || child.content.size)
          .map(toMdast) as never,
      }
    }
    default:
      throw new Error('Unsupported editor node: ' + node.type.name)
  }
}
