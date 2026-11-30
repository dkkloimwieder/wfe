import { sourceOf, walk } from './parse'
import type { MarkdownContent, MarkdownViewProps, TaskItem } from './types'
import { resolveUrl } from './urls'

export function displayImage(
  url: string,
  policy: Pick<MarkdownViewProps, 'baseUrl' | 'allowImage' | 'imageSource'>,
): string | undefined {
  const src = resolveUrl(url, policy, true)?.href
  if (!src || !policy.allowImage?.(src)) return
  const display = policy.imageSource?.(src)
  if (display === undefined) return src
  if (/^blob:(?:https?:\/\/|null\/)[^\s]+$/i.test(display)) return display
  return resolveUrl(display, policy, true)?.href
}

export type Block = {
  key: string
  node: MarkdownContent
  offset: number
}

export type BlockProjection = {
  entries: Block[]
  positions: ReadonlyMap<Block, number>
}

function blockKey(
  source: string,
  node: MarkdownContent,
  offset: number,
): string {
  const raw = sourceOf(source, node)
  let text = ''
  let end = 0
  const references: number[] = []
  for (const child of walk(node)) {
    if (child.type === 'linkReference' || child.type === 'imageReference') {
      references.push((child.position?.start.offset ?? offset) - offset)
    }
    if (child.type !== 'listItem') continue
    const marker = (child as TaskItem).data?.marker
    if (marker === undefined) continue
    const index = marker - offset
    text += raw.slice(end, index) + ' '
    end = index + 1
  }
  // Definitions outside the block can turn literal text into a reference.
  // Its destination is a separate lookup so a URL change keeps the block.
  return JSON.stringify([node.type, references, text + raw.slice(end)])
}

export function projectBlocks(
  source: string,
  nodes: readonly MarkdownContent[],
  previous: readonly Block[],
): BlockProjection {
  const offsets = nodes.map((node) => node.position?.start.offset ?? 0)
  const keys = nodes.map((node, index) =>
    blockKey(source, node, offsets[index]!),
  )
  const sharedLength = Math.min(keys.length, previous.length)
  let left = 0
  let right = 0
  // Preserve the ends first so duplicate blocks keep their identity across edits.
  while (left < sharedLength && keys[left] === previous[left]!.key) left++
  while (
    right < sharedLength - left &&
    keys[keys.length - right - 1] === previous[previous.length - right - 1]!.key
  )
    right++

  const pool = new Map<string, { entries: Block[]; used: number }>()
  for (const block of previous.slice(left, previous.length - right)) {
    const bucket = pool.get(block.key)
    if (bucket) bucket.entries.push(block)
    else pool.set(block.key, { entries: [block], used: 0 })
  }
  const positions = new Map<Block, number>()
  const entries = nodes.map((node, index) => {
    const key = keys[index]!
    const offset = offsets[index]!
    const bucket = pool.get(key)
    const block = (index < left
      ? previous[index]
      : index >= nodes.length - right
        ? previous[previous.length + index - nodes.length]
        : bucket?.entries[bucket.used++]) ?? { key, node, offset }
    positions.set(block, offset)
    return block
  })
  return { entries, positions }
}
