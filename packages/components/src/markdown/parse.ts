import { fromMarkdown } from 'mdast-util-from-markdown'
import { gfmAutolinkLiteral } from 'micromark-extension-gfm-autolink-literal'
import { gfmStrikethrough } from 'micromark-extension-gfm-strikethrough'
import { gfmTable } from 'micromark-extension-gfm-table'
import { gfmTaskListItem } from 'micromark-extension-gfm-task-list-item'
import { gfmAutolinkLiteralFromMarkdown } from 'mdast-util-gfm-autolink-literal'
import { gfmStrikethroughFromMarkdown } from 'mdast-util-gfm-strikethrough'
import { tableFromMarkdown } from '../vendor/markdown/table'
import { taskListFromMarkdown } from '../vendor/markdown/task-list'
import type {
  MarkdownLimit,
  MarkdownNode,
  MarkdownNodeOf,
  MarkdownTree,
  TaskItem,
} from './types'

export type ParseResult = { tree: MarkdownTree; limit?: MarkdownLimit }

const extensions = [
  gfmAutolinkLiteral(),
  gfmStrikethrough(),
  gfmTable(),
  gfmTaskListItem(),
]
const mdastExtensions = [
  gfmAutolinkLiteralFromMarkdown(),
  gfmStrikethroughFromMarkdown(),
  tableFromMarkdown,
  taskListFromMarkdown,
]
const utf8 = new TextEncoder()

function inputLimit(source: string): MarkdownLimit | undefined {
  if (source.length > 262144 || utf8.encode(source).length > 262144) {
    return 'source'
  }
  let delimiters = 0
  for (const line of source.split(/\r\n?|\n/)) {
    if (line.length > 16384 || utf8.encode(line).length > 16384) return 'line'
    // Reject these shapes before feeding them to the recursive parser.
    if (
      /^[ \t]*(?:>[ \t]*|(?:[-+*]|\d{1,9}[.)])[ \t]+){64}|[\[\]_*~`&]{512}/.test(
        line,
      )
    ) {
      return 'shape'
    }
    const onLine = line.match(/[\[\]`~*_&<>|]/g)?.length ?? 0
    delimiters += onLine
    if (onLine > 1200 || delimiters > 24000) return 'shape'
  }
  return undefined
}

function limited(limit: MarkdownLimit): ParseResult {
  return { tree: { type: 'root', children: [] }, limit }
}

export function tableWidth(node: MarkdownNodeOf<'table'>): number {
  return node.align?.length ?? node.children[0]?.children.length ?? 0
}

function restoreBomOffset(node: MarkdownNode): void {
  if (node.position) {
    const { start, end } = node.position
    node.position = {
      start: {
        ...start,
        offset: start.offset === undefined ? undefined : start.offset + 1,
      },
      end: {
        ...end,
        offset: end.offset === undefined ? undefined : end.offset + 1,
      },
    }
  }
  if (node.type === 'listItem') {
    const data = (node as TaskItem).data
    if (data?.marker !== undefined) data.marker++
  }
}

export function parse(source: string): ParseResult {
  const limit = inputLimit(source)
  if (limit) return limited(limit)

  let tree: MarkdownTree
  try {
    tree = fromMarkdown(source, { extensions, mdastExtensions })
  } catch (error) {
    if (error instanceof RangeError) return limited('tree')
    throw error
  }

  let count = 0
  // Micromark removes an initial BOM before it assigns offsets.
  const hasBom = source.charCodeAt(0) === 0xfeff
  const stack: [MarkdownNode, number][] = [[tree, 0]]
  while (stack.length) {
    const [node, depth] = stack.pop()!
    if (++count > 10000 || depth > 64) return limited('tree')
    if (hasBom) restoreBomOffset(node)
    if (node.type === 'table') {
      const width = tableWidth(node)
      for (const row of node.children)
        count += Math.max(0, width - row.children.length)
      if (count > 10000) return limited('tree')
    }
    if ('children' in node) {
      for (const child of node.children) stack.push([child, depth + 1])
    }
  }
  return { tree }
}

export function excerpt(source: string): string {
  let bytes = 0
  let end = 0
  for (const character of source) {
    bytes += utf8.encode(character).length
    if (bytes > 8192) break
    end += character.length
  }
  return source.slice(0, end)
}

export function* walk(node: MarkdownNode): Generator<MarkdownNode> {
  yield node
  if ('children' in node) {
    for (const child of node.children) yield* walk(child)
  }
}

export function definitions(
  tree: MarkdownTree,
): ReadonlyMap<string, MarkdownNodeOf<'definition'>> {
  const result = new Map<string, MarkdownNodeOf<'definition'>>()
  for (const node of walk(tree)) {
    if (node.type === 'definition' && !result.has(node.identifier)) {
      result.set(node.identifier, node)
    }
  }
  return result
}

export function sourceOf(
  source: string,
  node: MarkdownNode,
  offsetShift = 0,
): string {
  const start = node.position?.start.offset
  const end = node.position?.end.offset
  return start === undefined || end === undefined
    ? ''
    : source.slice(start + offsetShift, end + offsetShift)
}

export function labelOf(node: MarkdownNode): string {
  if (node.type === 'image' || node.type === 'imageReference')
    return node.alt ?? ''
  if ('value' in node) return node.value
  if (node.type === 'break') return ' '
  if ('children' in node) return node.children.map(labelOf).join('')
  return ''
}

/** A tick is editable only if replacing one source character makes [x]. */
export function isSingleTaskMarker(source: string, offset: number): boolean {
  return (
    offset > 0 && /^\[[ \t\r\nxX]\]$/.test(source.slice(offset - 1, offset + 2))
  )
}
