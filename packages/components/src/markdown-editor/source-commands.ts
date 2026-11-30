import { toMarkdown } from 'mdast-util-to-markdown'
import type { Formatting } from './rich-commands'
import { parse, walk } from '../markdown/parse'
import type { ParseResult } from '../markdown/parse'
import { rewriteMarkdownImageUpload } from '../markdown/uploads'

export type Range = { start: number; end: number }
export type Edit = Range & { insert: string; selection: Range }
export const nativeText = (value: string) => value.replace(/\r\n?/g, '\n')
type Revision = { value: string; range: Range }

export function settleSourceRevision(
  revision: Revision,
  id: string,
  url: string,
) {
  const { value, edits } = rewriteMarkdownImageUpload(revision.value, id, url)
  if (!edits.length) return revision
  let { start, end } = revision.range
  for (const edit of edits) {
    const from = nativeText(revision.value.slice(0, edit.start)).length
    const to =
      from + nativeText(revision.value.slice(edit.start, edit.end)).length
    const length = nativeText(edit.insert).length
    const map = (offset: number) =>
      offset <= from
        ? offset
        : offset >= to
          ? offset + length - (to - from)
          : from + length
    start = map(start)
    end = map(end)
  }
  return { value, range: { start, end } }
}

export class SourceHistory {
  private revisions: Revision[] = []
  private index = 0
  private typing = false

  reset(revision: Revision) {
    this.revisions = [revision]
    this.index = 0
    this.typing = false
  }

  current() {
    return this.revisions[this.index]
  }

  target(direction: -1 | 1) {
    return this.revisions[this.index + direction]
  }

  move(direction: -1 | 1) {
    this.index += direction
    this.typing = false
  }

  boundary() {
    this.typing = false
  }

  settleUpload(id: string, url: string) {
    this.revisions = this.revisions.map((revision) =>
      settleSourceRevision(revision, id, url),
    )
  }

  record(before: Revision, after: Revision, typing = false) {
    if (before.value === after.value) return
    if (this.current()?.value !== before.value) this.reset(before)
    const current = this.current()
    const adjacent =
      before.range.start === before.range.end &&
      current?.range.end === before.range.start
    if (typing && this.typing && adjacent)
      this.revisions.splice(this.index, this.revisions.length, after)
    else {
      this.revisions.splice(this.index, this.revisions.length, before, after)
      this.index++
    }
    this.typing = typing
    let characters = 0
    let first = this.index
    while (first > 0 && this.index - first < 99) {
      characters += this.revisions[first]!.value.length
      if (
        characters + this.revisions[first - 1]!.value.length > 2097152 &&
        first < this.index
      )
        break
      first--
    }
    if (first) {
      this.revisions.splice(0, first)
      this.index -= first
    }
  }

  reconcile(revision: Revision, direction: -1 | 1) {
    for (
      let index = this.index + direction;
      index >= 0 && index < this.revisions.length;
      index += direction
    ) {
      if (this.revisions[index]?.value === revision.value) {
        this.index = index
        this.typing = false
        return
      }
    }
    this.reset(revision)
  }
}

function originalOffset(source: string, normalized: number) {
  let actual = 0
  for (
    let native = 0;
    native < normalized && actual < source.length;
    native++, actual++
  ) {
    if (source[actual] === '\r' && source[actual + 1] === '\n') actual++
  }
  return actual
}

export function sourceEdit(source: string, range: Range, insert: string) {
  const endOfLine = source.match(/\r\n?|\n/)?.[0] ?? '\n'
  return (
    source.slice(0, originalOffset(source, range.start)) +
    nativeText(insert).replaceAll('\n', endOfLine) +
    source.slice(originalOffset(source, range.end))
  )
}

export function changeFromInput(source: string, next: string) {
  const old = nativeText(source)
  if (old === next) return source
  let start = 0
  let suffix = 0
  while (
    start < Math.min(old.length, next.length) &&
    old[start] === next[start]
  )
    start++
  while (
    suffix < Math.min(old.length, next.length) - start &&
    old[old.length - suffix - 1] === next[next.length - suffix - 1]
  )
    suffix++
  if (
    start > 0 &&
    (/[\udc00-\udfff]/.test(old[start] ?? '') ||
      /[\udc00-\udfff]/.test(next[start] ?? ''))
  )
    start--
  if (
    /[\ud800-\udbff]/.test(old[old.length - suffix] ?? '') ||
    /[\ud800-\udbff]/.test(next[next.length - suffix] ?? '')
  )
    suffix = Math.max(0, suffix - 1)
  return sourceEdit(
    source,
    { start, end: old.length - suffix },
    next.slice(start, next.length - suffix),
  )
}

export function printLink(label: string, url: string) {
  return toMarkdown({
    type: 'root',
    children: [
      {
        type: 'paragraph',
        children: [
          { type: 'link', url, children: [{ type: 'text', value: label }] },
        ],
      },
    ],
  }).trimEnd()
}

export function insertion(range: Range, insert: string): Edit {
  return {
    ...range,
    insert,
    selection: {
      start: range.start + insert.length,
      end: range.start + insert.length,
    },
  }
}

const marker = /^([ \t]*)([-+*]|\d{1,9}[.)])(?: +|$)(\[[ xX]\](?: +|$))?/
const listKind = (match: RegExpMatchArray | null) =>
  match &&
  (match[3] ? 'checklist' : /^\d/.test(match[2]!) ? 'numbered' : 'bullet')
const heading = /^( {0,3})#{1,6}(?:[ \t]+|$)/

export function sourcePressed(
  tree: ParseResult['tree'],
  text: string,
  { start, end }: Range,
): Formatting[] {
  const result = new Set<Formatting>()
  let item = false
  for (const node of walk(tree)) {
    const bounds = node.position
    if (
      !bounds ||
      start < (bounds.start.offset ?? 0) ||
      end > (bounds.end.offset ?? 0)
    )
      continue
    if (node.type === 'strong') result.add('bold')
    if (node.type === 'emphasis') result.add('italic')
    if (node.type === 'code' || node.type === 'inlineCode') result.add('code')
    if (node.type === 'listItem') item = true
  }
  const firstLine = start > 0 ? text.lastIndexOf('\n', start - 1) + 1 : 0
  const kind = item && listKind(text.slice(firstLine).match(marker))
  if (kind) result.add(kind)
  return [...result]
}

function wrap(text: string, range: Range, delimiter: string): Edit {
  const { start, end } = range
  const n = delimiter.length
  if (
    text.slice(start - n, start) === delimiter &&
    text.slice(end, end + n) === delimiter
  ) {
    return {
      start: start - n,
      end: end + n,
      insert: text.slice(start, end),
      selection: { start: start - n, end: end - n },
    }
  }
  return {
    ...range,
    insert: delimiter + text.slice(start, end) + delimiter,
    selection: { start: start + n, end: end + n },
  }
}

export function planFormat(
  text: string,
  range: Range,
  format: Formatting,
): Edit {
  switch (format) {
    case 'bold':
    case 'italic': {
      const kind = format === 'bold' ? 'strong' : 'emphasis'
      const delimiter = format === 'bold' ? '**' : '*'
      for (const node of walk(parse(text).tree)) {
        if (node.type !== kind) continue
        const start = node.position?.start.offset
        const end = node.position?.end.offset
        if (
          start !== undefined &&
          end !== undefined &&
          range.start >= start &&
          range.end <= end
        ) {
          const size = delimiter.length
          const insert = text.slice(start + size, end - size)
          const selection = {
            start: Math.max(
              start,
              Math.min(start + insert.length, range.start - size),
            ),
            end: Math.max(
              start,
              Math.min(start + insert.length, range.end - size),
            ),
          }
          return { start, end, insert, selection }
        }
      }
      return wrap(text, range, delimiter)
    }
    case 'code': {
      for (const node of walk(parse(text).tree)) {
        if (node.type !== 'code' && node.type !== 'inlineCode') continue
        const start = node.position?.start.offset
        const end = node.position?.end.offset
        if (
          start !== undefined &&
          end !== undefined &&
          range.start >= start &&
          range.end <= end
        ) {
          return {
            start,
            end,
            insert: node.value,
            selection: { start, end: start + node.value.length },
          }
        }
      }
      const selected = text.slice(range.start, range.end)
      let longest = 0
      for (const run of selected.matchAll(/`+/g))
        longest = Math.max(longest, run[0].length)
      if (!selected.includes('\n'))
        return wrap(text, range, '`'.repeat(longest + 1))
      const start =
        range.start > 0 ? text.lastIndexOf('\n', range.start - 1) + 1 : 0
      const stop = text.indexOf(
        '\n',
        text[range.end - 1] === '\n' ? range.end - 1 : range.end,
      )
      const end = stop < 0 ? text.length : stop
      const body = text.slice(start, end)
      for (const run of body.matchAll(/`+/g))
        longest = Math.max(longest, run[0].length)
      const fence = '`'.repeat(Math.max(3, longest + 1))
      const needsBlankAfter = end < text.length && text[end + 1] !== '\n'
      return insertion(
        { start, end },
        fence + '\n' + body + '\n' + fence + (needsBlankAfter ? '\n' : ''),
      )
    }
    default: {
      if (
        format === 'text' ||
        format === 'h1' ||
        format === 'h2' ||
        format === 'h3'
      ) {
        for (const node of parse(text).tree.children) {
          if (node.type !== 'heading') continue
          const start = node.position?.start.offset
          const end = node.position?.end.offset
          if (
            start === undefined ||
            end === undefined ||
            range.start < start ||
            range.end > end
          )
            continue
          const raw = text.slice(start, end)
          if (heading.test(raw) || !/\n {0,3}(?:=+|-+)[ \t]*$/.test(raw)) break
          const body = raw
            .replace(/\n {0,3}(?:=+|-+)[ \t]*$/, '')
            .replace(/ *\n */g, ' ')
          const insert =
            (format === 'text' ? '' : '#'.repeat(Number(format[1])) + ' ') +
            body
          return insertion({ start, end }, insert)
        }
      }
      const start =
        range.start > 0 ? text.lastIndexOf('\n', range.start - 1) + 1 : 0
      const finalSelection =
        range.start !== range.end && text[range.end - 1] === '\n'
          ? range.end - 1
          : range.end
      const stop = text.indexOf('\n', finalSelection)
      const end = stop < 0 ? text.length : stop
      const lines = text.slice(start, end).split('\n')
      const prefix = format === 'checklist' ? '- [ ] ' : '- '
      const same = lines.every(
        (line) => listKind(line.match(marker)) === format,
      )
      const next = lines
        .map((line, index) => {
          if (format === 'indent') return '  ' + line
          if (format === 'outdent') return line.replace(/^(?: {1,2}|\t)/, '')
          if (
            format === 'text' ||
            format === 'h1' ||
            format === 'h2' ||
            format === 'h3'
          ) {
            const previous = line.match(heading)
            const indent = previous?.[1] ?? ''
            const body = previous
              ? line.slice(previous[0].length).replace(/[ \t]+#+[ \t]*$/, '')
              : line
            return (
              indent +
              (format === 'text' ? '' : '#'.repeat(Number(format[1])) + ' ') +
              body
            )
          }
          const head = line.match(marker)
          const indent = head?.[1] ?? line.match(/^[ \t]*/)?.[0] ?? ''
          const content = line.slice(head?.[0].length ?? indent.length)
          return (
            indent +
            (same
              ? ''
              : format === 'numbered'
                ? index + 1 + '. '
                : format === 'checklist' && head?.[3]
                  ? '- ' + head[3]
                  : prefix) +
            content
          )
        })
        .join('\n')
      const caret = Math.max(
        start,
        Math.min(
          start + next.length,
          range.start + next.length - (end - start),
        ),
      )
      const selection =
        range.start === range.end
          ? { start: caret, end: caret }
          : { start, end: start + next.length }
      return { start, end, insert: next, selection }
    }
  }
}
