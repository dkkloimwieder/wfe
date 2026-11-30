import { richAttribute } from './rich-attributes'
import { Fragment, Slice } from 'prosemirror-model'
import type { Node as PMNode } from 'prosemirror-model'
import { defaultHandlers, toMarkdown } from 'mdast-util-to-markdown'
import type { Options } from 'mdast-util-to-markdown'
import { gfmAutolinkLiteralToMarkdown } from 'mdast-util-gfm-autolink-literal'
import { gfmTaskListItemToMarkdown } from 'mdast-util-gfm-task-list-item'
import { gfmStrikethroughToMarkdown } from 'mdast-util-gfm-strikethrough'
import { gfmTableToMarkdown } from 'mdast-util-gfm-table'
import type { ParseResult } from '../markdown/parse'
import { definitions, excerpt, parse, sourceOf } from '../markdown/parse'
import { projectBlock, schema, toMdast } from './rich-model'
import { sameAppearance } from './rich-appearance'

type Entry = {
  node: PMNode
  raw: string
  gap: string
  start: number
  end: number
}
const n = schema.nodes
export type RichSource = {
  source: string
  doc: PMNode
  entries: Entry[]
  tail: string
  limit?: ParseResult['limit']
  lineEnding: string
}

export function openRich(source: string): RichSource {
  const { tree, limit } = parse(source)
  const refs = definitions(tree)
  let end = 0
  const entries = tree.children.map((block, key) => {
    const start = block.position?.start.offset ?? end
    const projected = projectBlock(source, block, refs)
    const node = projected.type.create(
      { ...projected.attrs, sourceKey: key },
      projected.content,
    )
    const gap = source.slice(end, start)
    end = block.position?.end.offset ?? start
    return { node, raw: sourceOf(source, block), gap, start, end }
  })
  if (limit) {
    entries.push({
      node: schema.nodes.locked.create({
        reason: 'display limit',
        raw: excerpt(source),
        sourceKey: 0,
      }),
      raw: source,
      gap: '',
      start: 0,
      end: source.length,
    })
    end = source.length
  }
  const doc = schema.nodes.doc.create(
    null,
    entries.length
      ? entries.map((entry) => entry.node)
      : [schema.nodes.paragraph.create()],
  )
  return {
    source,
    doc,
    entries,
    tail: source.slice(end),
    limit,
    lineEnding: source.match(/\r\n?|\n/)?.[0] ?? '\n',
  }
}

export function pastedMarkdown(value: string): Slice | null {
  const { doc, entries, limit } = openRich(value)
  if (limit) return null
  if (!entries.length) return Slice.empty
  return Slice.maxOpen(
    Fragment.fromArray(
      doc.content.content.map((node) =>
        node.type.create({ ...node.attrs, sourceKey: null }, node.content),
      ),
    ),
    false,
  )
}

const printing = {
  bullet: '-' as const,
  emphasis: '*' as const,
  strong: '*' as const,
  fences: true,
  listItemIndent: 'one' as const,
  extensions: [
    gfmTaskListItemToMarkdown(),
    gfmStrikethroughToMarkdown(),
    gfmAutolinkLiteralToMarkdown(),
    gfmTableToMarkdown({ tableCellPadding: true, tablePipeAlign: false }),
  ],
}
const blocksPrinted = new WeakMap<PMNode, Map<string, string>>()
type Spelling = 'natural' | 'separator' | 'indent' | 'literal'

const printLiteralText: typeof defaultHandlers.text = (
  text,
  parent,
  state,
  info,
) => {
  // Character references preserve text that GFM can read as a link.
  if (
    parent?.type === 'paragraph' ||
    parent?.type === 'heading' ||
    parent?.type === 'tableCell'
  ) {
    return text.value.replace(
      /[^\n]/gu,
      (character) => '&#x' + character.codePointAt(0)!.toString(16) + ';',
    )
  }
  return defaultHandlers.text(text, parent, state, info)
}

const printLiteralLink = (
  ...[link, parent, state, info]: Parameters<typeof defaultHandlers.link>
) => {
  // An explicit title forces the standard handler's bracket form.
  const result = defaultHandlers.link(
    { ...link, title: link.title ?? ' ' },
    parent,
    state,
    info,
  )
  return link.title == null ? result.replace(/ " "\)$/, ')') : result
}

function printBlock(
  node: PMNode,
  marker: string,
  followingIndent: number,
  spelling: Spelling,
) {
  if (node.type === schema.nodes.locked) return richAttribute(node, 'raw')
  let forms = blocksPrinted.get(node)
  if (!forms) blocksPrinted.set(node, (forms = new Map<string, string>()))
  const key = marker + followingIndent + spelling
  const found = forms.get(key)
  if (found !== undefined) return found
  const bullet = marker === '+' || marker === '*' ? marker : '-'
  const bulletOrdered = marker === ')' ? ')' : '.'
  const block = toMdast(node)
  const handlers: NonNullable<Options['handlers']> =
    spelling === 'literal'
      ? { text: printLiteralText, link: printLiteralLink }
      : {}
  if (followingIndent > 0 && block.type === 'list') {
    handlers.listItem = (
      item: Parameters<typeof defaultHandlers.listItem>[0],
      parent,
      state,
      info,
    ) => {
      const printed = defaultHandlers.listItem(item, parent, state, info)
      if (parent !== block || item !== block.children.at(-1)) return printed
      const lead = printed.match(/^(?:\d{1,9})?[-+*.)] /)?.[0].length
      if (!lead) return printed
      const increase = Math.min(3, Math.max(0, followingIndent - lead + 1))
      if (!increase) return printed
      const padding = ' '.repeat(increase)
      return (
        printed.slice(0, lead) +
        padding +
        printed.slice(lead).replace(/\n(?=[^\n])/g, '\n' + padding)
      )
    }
  }
  const print = (
    block.type === 'blockquote' && !block.children.length
      ? '>'
      : toMarkdown(
          { type: 'root', children: [block] },
          {
            ...printing,
            bullet,
            bulletOrdered,
            bulletOther: bullet === '+' ? '-' : '+',
            setext: spelling === 'literal',
            join:
              spelling === 'natural'
                ? undefined
                : [
                    (_left, _right, parent) =>
                      parent.type === 'listItem' || parent.type === 'blockquote'
                        ? 1
                        : undefined,
                  ],
            handlers,
          },
        )
  ).replace(/\n$/, '')
  forms.set(key, print)
  return print
}

type Piece = {
  node: PMNode
  key: number | null
  entry?: Entry
  unchanged: boolean
}
const listMarker = /^\s*(?:\d{1,9})?([-+*.)])(?:[ \t]|$)/
const indentAtEnd = /(?:^|[\r\n])([ \t]*)$/
function typeChanged(piece: Piece) {
  return !piece.entry || piece.entry.node.type !== piece.node.type
}

function requiresBlank(left: Piece, right: Piece, gap: string) {
  const breaks = gap.match(/\r\n|\r|\n/g)?.length ?? 0
  if (
    breaks >= 2 ||
    (left.unchanged && right.unchanged && right.key === (left.key ?? -2) + 1)
  )
    return 0
  if (
    typeChanged(left) ||
    typeChanged(right) ||
    breaks === 0 ||
    (!left.unchanged &&
      right.node.type === schema.nodes.paragraph &&
      /^(?:blockquote|bullet_list|ordered_list)$/.test(left.node.type.name))
  )
    return 2 - breaks
  return 0
}

function printRich(
  baseline: RichSource,
  doc: PMNode,
  spelling: Spelling,
  pins?: ReadonlyMap<PMNode, Entry>,
) {
  const used = new Set<number>()
  const pieces: Piece[] = []
  doc.forEach((node) => {
    if (node.type === schema.nodes.paragraph && !node.childCount) return
    const sourceKey = richAttribute(node, 'sourceKey')
    const key = sourceKey !== null && !used.has(sourceKey) ? sourceKey : null
    if (key !== null) used.add(key)
    const pinned = pins?.get(node)
    const entry = pinned ?? (key === null ? undefined : baseline.entries[key])
    const unchanged = Boolean(pinned || entry?.node.eq(node))
    pieces.push({ node, key, entry, unchanged })
  })
  const eol = baseline.lineEnding
  let result = ''
  let lastMarker = ''
  const copied: { offset: number; source: string; block: number }[] = []
  for (const [index, piece] of pieces.entries()) {
    const { node, entry, unchanged } = piece
    const previous = pieces[index - 1]
    const following = pieces[index + 1]
    const gap = entry?.gap ?? ''
    const indent = gap.match(indentAtEnd)?.[1] ?? ''
    let marker = ''
    const markerChoices =
      node.type === schema.nodes.bullet_list
        ? ['-', '+', '*']
        : node.type === schema.nodes.ordered_list
          ? ['.', ')']
          : []
    if (markerChoices.length) {
      const before = previous?.node.type === node.type ? lastMarker : ''
      const after =
        following?.unchanged && following.node.type === node.type
          ? following.entry?.raw.match(listMarker)?.[1]
          : ''
      marker =
        markerChoices.find((choice) => choice !== before && choice !== after) ??
        markerChoices[0]!
    }
    const nextLine =
      following?.unchanged && following.entry
        ? (following.entry.gap.match(indentAtEnd)?.[1] ?? '') +
          following.entry.raw.split(/\r\n?|\n/, 1)[0]
        : ''
    const followingIndent =
      (nextLine.match(/^ */)?.[0].length ?? 0) - indent.length
    const printed = unchanged
      ? entry!.raw
      : printBlock(
          node,
          marker,
          spelling === 'indent' || spelling === 'literal'
            ? Math.max(0, followingIndent)
            : 0,
          spelling,
        )
    const raw =
      unchanged || node.type === schema.nodes.locked
        ? printed
        : printed
            .split('\n')
            .map((line, lineIndex) =>
              lineIndex && line ? indent + line : line,
            )
            .join(eol)
    if (!raw) continue
    const minimum =
      spelling !== 'natural' && (!unchanged || !previous?.unchanged)
        ? Math.max(0, 2 - (gap.match(/\r\n|\r|\n/g)?.length ?? 0))
        : 0
    const extra = previous
      ? eol.repeat(Math.max(minimum, requiresBlank(previous, piece, gap)))
      : ''
    if (unchanged)
      copied.push({
        offset: result.length + extra.length,
        source: gap + raw,
        block: index,
      })
    result += unchanged
      ? extra + gap + raw
      : gap + extra + (extra ? indent : '') + raw
    lastMarker = raw.match(listMarker)?.[1] ?? ''
  }
  return { value: result + baseline.tail, copied }
}

export function writeRich(baseline: RichSource, doc: PMNode): string {
  const result = guardRich(baseline, doc)
  return result.kind === 'written' ? result.value : baseline.source
}

export type GuardIssue = { cause: string; blocks: number[] }
export type Written = {
  kind: 'written'
  value: string
  spelling: Spelling
  cause?: string
  parsed: RichSource
  doc: PMNode
}
export type GuardResult = Written | { kind: 'marked'; issue: GuardIssue }
export type RichResult = Written & {
  issue?: GuardIssue
  held?: ReadonlySet<number>
}

export function richLimit(doc: PMNode): number | undefined {
  if (doc.content.size > 300000) return 0
  let count = 0
  for (const [index, block] of doc.content.content.entries()) {
    const stack: [PMNode, number][] = [[block, 1]]
    while (stack.length) {
      const [node, depth] = stack.pop()!
      if (++count > 10000 || depth > 64) return index
      node.forEach((child) => stack.push([child, depth + 1]))
    }
  }
  return undefined
}

export function visibleBlocks(doc: PMNode) {
  return doc.content.content.flatMap((node, index) =>
    node.type === schema.nodes.paragraph && !node.childCount
      ? []
      : [{ node, index }],
  )
}

function difference(
  doc: PMNode,
  back: RichSource,
  baseline: RichSource,
): GuardIssue {
  const before = visibleBlocks(doc)
  const after = visibleBlocks(back.doc)
  let start = 0
  while (
    start < before.length &&
    start < after.length &&
    sameAppearance(before[start]!.node, after[start]!.node)
  )
    start++
  let end = 0
  while (
    end < before.length - start &&
    end < after.length - start &&
    sameAppearance(
      before[before.length - end - 1]!.node,
      after[after.length - end - 1]!.node,
    )
  )
    end++
  const blocks = before.slice(start, before.length - end)
  let cause = ''
  for (const { node } of blocks) {
    const find = (test: (child: PMNode) => boolean) => {
      let found = test(node)
      node.descendants((child) => {
        found ||= test(child)
        return !found
      })
      return found
    }
    if (find((child) => child.type === schema.nodes.table_cell))
      cause ||= 'table cell'
    if (
      find(
        (child) =>
          child.marks.some(
            (mark) =>
              mark.type.name === 'link' &&
              richAttribute(mark, 'identifier') !== null,
          ) ||
          (child.type === schema.nodes.image &&
            richAttribute(child, 'identifier') !== null),
      )
    )
      cause ||= 'reference definition'
    if (
      find(
        (child) => child.type === schema.nodes.list_item && !child.textContent,
      )
    )
      cause ||= 'empty list item'
    if (
      find(
        (child) => child.type === schema.nodes.blockquote && !child.textContent,
      )
    )
      cause ||= 'empty quote'
    if (
      find(
        (child) =>
          child.type === schema.nodes.blockquote ||
          /_list$/.test(child.type.name),
      )
    )
      cause ||= 'list or quote boundary'
    if (find((child) => child.type === schema.nodes.heading))
      cause ||= 'heading'
    if (
      find(
        (child) =>
          child.type === schema.nodes.code_block ||
          child.marks.some((mark) => mark.type.name === 'code'),
      )
    )
      cause ||= 'code'
    if (
      find(
        (child) =>
          child.marks.some((mark) => mark.type.name === 'link') ||
          /https?:|www\.|@/.test(child.text ?? ''),
      )
    )
      cause ||= 'link or autolink'
    if (find((child) => /^\s|\s$/.test(child.text ?? '')))
      cause ||= 'space or line ending'
    if (find((child) => child.marks.length > 0)) cause ||= 'inline formatting'
  }
  const currentDefinitions = new Set<string>()
  doc.descendants((node) => {
    const definition = richAttribute(node, 'definition')
    if (definition) currentDefinitions.add(definition)
  })
  let missingDefinition = false
  baseline.doc.descendants((node) => {
    const definition = richAttribute(node, 'definition')
    if (definition && !currentDefinitions.has(definition))
      missingDefinition = true
  })
  if (missingDefinition && cause === 'reference definition')
    cause = 'definition still in use'
  return {
    cause: back.limit
      ? 'document limit'
      : cause || 'block boundary or literal text',
    blocks: blocks.length
      ? blocks.map((block) => block.index)
      : [Math.max(0, Math.min(doc.childCount - 1, after.length - 1))],
  }
}

export function initialRich(baseline: RichSource): Written {
  return {
    kind: 'written',
    value: baseline.source,
    spelling: 'natural',
    parsed: baseline,
    doc: baseline.doc,
  }
}

const projected = new WeakMap<PMNode, PMNode | null>()
function withoutCarets(node: PMNode): PMNode | null {
  if (node.isLeaf || node.type === n.code_block) return node
  const cached = projected.get(node)
  if (cached !== undefined) return cached
  let result: PMNode | null = node
  if (node.isTextblock) {
    let count = node.childCount
    while (count && node.child(count - 1).type === n.hard_break) count--
    if (count !== node.childCount)
      result = node.copy(
        Fragment.fromArray(node.content.content.slice(0, count)),
      )
  } else {
    const children = node.content.content.flatMap(
      (child) => withoutCarets(child) ?? [],
    )
    const content = Fragment.fromArray(children)
    const emptyCheck =
      node.type === n.list_item &&
      richAttribute(node, 'checked') !== null &&
      children.every((child) => child.type === n.paragraph && !child.childCount)
    const emptyList =
      !children.length &&
      (node.type === n.bullet_list || node.type === n.ordered_list)
    if (emptyCheck || emptyList) {
      result = null
    } else if (!content.eq(node.content)) {
      result = node.type.validContent(content)
        ? node.copy(content)
        : node.type.createAndFill(node.attrs, content)
    }
  }
  projected.set(node, result)
  return result
}

function checkRich(
  baseline: RichSource,
  doc: PMNode,
  pins?: ReadonlyMap<PMNode, Entry>,
): GuardResult {
  const limit = richLimit(doc)
  if (limit !== undefined)
    return {
      kind: 'marked',
      issue: { cause: 'document limit', blocks: [limit] },
    }
  for (const [index, block] of doc.content.content.entries()) {
    let nested = false
    block.descendants((node) => {
      if (
        node.type === schema.nodes.locked &&
        !richAttribute(node, 'definition')
      )
        nested = true
      return !nested
    })
    if (nested)
      return {
        kind: 'marked',
        issue: { cause: 'locked block inside another block', blocks: [index] },
      }
  }
  const tried = new Set<string>()
  let issue: GuardIssue | undefined
  const expected = visibleBlocks(doc)
  for (const spelling of [
    'natural',
    'separator',
    'indent',
    'literal',
  ] as const) {
    const { value, copied } = printRich(baseline, doc, spelling, pins)
    if (tried.has(value)) continue
    tried.add(value)
    const parsed = openRich(value)
    const unchanged = copied.every(({ offset, source: raw, block }) => {
      const entry = parsed.entries[block]
      return (
        entry &&
        entry.end === offset + raw.length &&
        value.slice(offset, entry.end) === raw &&
        expected[block]
      )
    })
    if (unchanged && !parsed.limit && sameAppearance(doc, parsed.doc)) {
      return {
        kind: 'written',
        value,
        spelling,
        cause: issue?.cause,
        parsed,
        doc,
      }
    }
    issue ??= difference(doc, parsed, baseline)
    if (parsed.limit)
      return { kind: 'marked', issue: difference(doc, parsed, baseline) }
  }
  return {
    kind: 'marked',
    issue: issue ?? { cause: 'block boundary', blocks: [0] },
  }
}

export function guardRich(baseline: RichSource, doc: PMNode): GuardResult {
  return doc.eq(baseline.doc)
    ? initialRich(baseline)
    : checkRich(baseline, sourceDocument(doc))
}

const keyOf = (node: PMNode) => richAttribute(node, 'sourceKey')!
const blocksOf = (doc: PMNode) => visibleBlocks(doc).map(({ node }) => node)
export const sourceDocument = (doc: PMNode) => withoutCarets(doc)!

export function heldIssue(
  doc: PMNode,
  held: ReadonlySet<number>,
  cause: string,
  fallback: PMNode,
): GuardIssue {
  const blocks = doc.content.content.flatMap((node, index) =>
    held.has(keyOf(node)) ? [index] : [],
  )
  if (blocks.length) return { cause, blocks }
  // A pending deletion has no node to decorate. Mark a surviving neighbor.
  const deleted = blocksOf(fallback).findIndex((node) => held.has(keyOf(node)))
  return { cause, blocks: [Math.max(0, Math.min(deleted, doc.childCount - 1))] }
}

export function saveRich(
  baseline: RichSource,
  live: PMNode,
  previous: RichResult,
): RichResult {
  const target = sourceDocument(live)
  const before = blocksOf(previous.doc)
  const after = blocksOf(target)
  const entries = new Map(
    before.map((node, index) => [
      keyOf(node),
      { node, entry: previous.parsed.entries[index] },
    ]),
  )
  const pins = new Map<PMNode, Entry>()
  for (const { node, entry } of entries.values()) {
    if (entry) pins.set(node, entry)
  }
  for (const node of after) {
    const prior = entries.get(keyOf(node))
    if (prior?.entry && prior.node.eq(node)) pins.set(node, prior.entry)
  }
  const whole = checkRich(baseline, target, pins)
  if (whole.kind === 'written') return whole

  const old = new Map(before.map((node) => [keyOf(node), node]))
  const next = new Map(after.map((node) => [keyOf(node), node]))
  const changed = new Set(
    after.filter((node) => !old.get(keyOf(node))?.eq(node)).map(keyOf),
  )
  for (const key of old.keys()) if (!next.has(key)) changed.add(key)
  const priorOrder = before.map(keyOf).filter((key) => next.has(key))
  const moved = new Set(
    after
      .map(keyOf)
      .filter((key) => old.has(key))
      .filter((key, index) => key !== priorOrder[index]),
  )
  for (const key of moved) changed.add(key)

  function keep(held: ReadonlySet<number>) {
    const blocks = after.flatMap((node) => {
      const key = keyOf(node)
      return held.has(key) ? (moved.has(key) ? [] : (old.get(key) ?? [])) : node
    })
    const included = new Set(blocks.map(keyOf))
    let following: number | undefined
    for (let i = before.length - 1; i >= 0; i--) {
      const node = before[i]!
      const key = keyOf(node)
      if (included.has(key)) {
        following = key
      } else if (held.has(key)) {
        const at =
          following === undefined
            ? blocks.length
            : blocks.findIndex((block) => keyOf(block) === following)
        blocks.splice(at, 0, node)
        following = key
      }
    }
    return checkRich(
      baseline,
      target.type.create(null, blocks.length ? blocks : n.paragraph.create()),
      pins,
    )
  }

  const { cause, blocks } = whole.issue
  const suspects = new Set(
    blocks.flatMap((index) => {
      const block = target.maybeChild(index)
      return block ? (richAttribute(block, 'sourceKey') ?? []) : []
    }),
  )
  const earlier = new Set(
    [...(previous.held ?? [])].filter((key) => changed.has(key)),
  )
  // Usually one draft stays blocked while the writer edits a different block.
  // Try its retained source first, then isolate a new failure if necessary.
  const candidates = [
    earlier,
    ...[...changed]
      .filter((key) => suspects.has(key) || !next.has(key))
      .map((key) => new Set([key])),
    changed,
  ]
  let held = changed
  let saved = previous
  for (const candidate of candidates) {
    if (!candidate.size) continue
    const result = keep(candidate)
    if (result.kind === 'written') {
      held = candidate
      saved = result
      break
    }
  }
  if (held.size > 1) {
    for (const key of [...held]) {
      held.delete(key)
      const result = keep(held)
      if (result.kind === 'written') saved = result
      else held.add(key)
    }
  }
  const issue = held.size
    ? heldIssue(live, held, cause, previous.doc)
    : whole.issue
  return { ...saved, held, issue }
}

export function rebaseRichDraft(
  live: PMNode,
  previous: RichResult,
  incoming: RichSource,
) {
  const prior = blocksOf(previous.doc)
  const before = previous.parsed.entries
  const after = incoming.entries
  const matching = new Map<number, number>()
  let first = 0
  while (
    first < before.length &&
    first < after.length &&
    before[first]!.raw === after[first]!.raw
  ) {
    matching.set(keyOf(prior[first]!), first)
    first++
  }
  let last = 0
  while (
    last < before.length - first &&
    last < after.length - first &&
    before[before.length - 1 - last]!.raw ===
      after[after.length - 1 - last]!.raw
  ) {
    matching.set(
      keyOf(prior[before.length - 1 - last]!),
      after.length - 1 - last,
    )
    last++
  }
  const bySource = new Map<string, number[]>()
  const used = new Set<number>()
  for (let i = after.length - last - 1; i >= first; i--) {
    const raw = after[i]!.raw
    const indices = bySource.get(raw) ?? []
    indices.push(i)
    bySource.set(raw, indices)
  }
  for (let i = first; i < before.length - last; i++) {
    const match = bySource.get(before[i]!.raw)?.pop()
    if (match === undefined) continue
    matching.set(keyOf(prior[i]!), match)
    used.add(match)
  }
  if (before.length === after.length) {
    for (let i = first; i < after.length - last; i++) {
      const key = keyOf(prior[i]!)
      if (
        !used.has(i) &&
        !matching.has(key) &&
        before[i]!.node.type === after[i]!.node.type
      )
        matching.set(key, i)
    }
  }
  const current = new Map(
    live.content.content.map((node) => [keyOf(node), node]),
  )
  const replaced = new Map<number, PMNode | undefined>()
  const inserted = new Map<number, PMNode[]>()
  const held = new Set<number>()
  let nextKey = -1
  for (const key of previous.held ?? []) {
    const draft = current.get(key)
    const index = matching.get(key)
    if (index !== undefined) {
      replaced.set(
        index,
        draft?.type.create({ ...draft.attrs, sourceKey: index }, draft.content),
      )
      held.add(index)
    } else if (draft) {
      const at = live.content.content.indexOf(draft)
      const neighbor = live.content.content
        .slice(at + 1)
        .find((node) => matching.has(keyOf(node)))
      const start = neighbor ? matching.get(keyOf(neighbor))! : after.length
      const insertions = inserted.get(start) ?? []
      insertions.push(
        draft.type.create(
          { ...draft.attrs, sourceKey: nextKey },
          draft.content,
        ),
      )
      inserted.set(start, insertions)
      held.add(nextKey--)
    }
  }
  const blocks = after.flatMap(({ node }, index) => {
    const replacement = replaced.has(index) ? replaced.get(index) : node
    return [
      ...(inserted.get(index) ?? []),
      ...(replacement ? [replacement] : []),
    ]
  })
  blocks.push(...(inserted.get(after.length) ?? []))
  const doc = live.type.create(
    null,
    blocks.length ? blocks : n.paragraph.create(),
  )
  return { doc, held }
}

export function lockedSource(doc: PMNode): string[] {
  const blocks: string[] = []
  doc.descendants((node) => {
    if (node.type === schema.nodes.locked)
      blocks.push(richAttribute(node, 'raw'))
  })
  return blocks
}
