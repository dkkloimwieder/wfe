import { richAttribute } from '../../packages/components/src/markdown-editor/rich-attributes'
import assert from 'node:assert/strict'
import { expect, test } from 'vitest'
import {
  EditorState,
  NodeSelection,
  Selection,
  TextSelection,
} from '../../packages/components/node_modules/prosemirror-state/dist/index.js'
import type {
  Command,
  Transaction,
} from '../../packages/components/node_modules/prosemirror-state/dist/index.js'
import type { EditorView } from '../../packages/components/node_modules/prosemirror-view/dist/index.js'
import type { Node as PMNode } from '../../packages/components/node_modules/prosemirror-model/dist/index.js'
import {
  redo,
  undo,
} from '../../packages/components/node_modules/prosemirror-history/dist/index.js'
import { richAppearance } from '../../packages/components/src/markdown-editor/rich-appearance'
import {
  editTable,
  formats,
} from '../../packages/components/src/markdown-editor/rich-commands'
import { linkTransaction } from '../../packages/components/src/markdown-editor/rich-link'
import { schema } from '../../packages/components/src/markdown-editor/rich-model'
import {
  applyRichTransaction,
  richAccepted,
  richPlugins,
  richResult,
} from '../../packages/components/src/markdown-editor/rich-plugins'
import {
  openRich,
  sourceDocument,
} from '../../packages/components/src/markdown-editor/rich-source'
import { createRichState } from '../../packages/components/src/markdown-editor/rich-state'
import { SourceHistory } from '../../packages/components/src/markdown-editor/source-commands'
import examples from './fixtures/commonmark/examples.json'
import { issues } from './fixtures/markdown-issues'

const n = schema.nodes
const m = schema.marks
const sourceRoot = (original: ReturnType<typeof openRich>) =>
  EditorState.create({ doc: original.doc, plugins: richPlugins(original) })

function editAt(base: EditorState, block: PMNode, offset: number) {
  let textAt = block.isTextblock ? { offset: 0, node: block } : undefined
  if (!textAt) {
    block.descendants((node, position) => {
      if (!textAt && node.isTextblock) textAt = { offset: position + 1, node }
      return !textAt
    })
  }
  if (!textAt) {
    const paragraph = n.paragraph.create(
      { sourceKey: richAttribute(block, 'sourceKey') },
      schema.text('Fidelity edit.'),
    )
    if (block.type === n.blockquote)
      return base.tr.insert(offset + 1, paragraph)
    return base.tr.replaceWith(offset, offset + block.nodeSize, paragraph)
  }
  const at = offset + textAt.offset + textAt.node.content.size + 1
  return base.tr
    .setSelection(TextSelection.create(base.doc, at))
    .insertText(' Fidelity edit.', at)
}

test('preserves every untouched block and exact undo across CommonMark and issue text', () => {
  expect(examples).toHaveLength(652)
  expect(issues).toHaveLength(53)
  for (const [name, value] of [
    ...examples.map(
      (item) => [`CommonMark ${item.number}`, item.markdown] as const,
    ),
    ...issues,
  ]) {
    const open = openRich(value)
    const base = sourceRoot(open)
    const moved = base.apply(base.tr.setSelection(Selection.atEnd(base.doc)))
    assert.equal(richAccepted(moved), value, name)
    let at = 0
    for (const [index, block] of open.entries.entries()) {
      const { node, raw } = block
      const label = name + ', block ' + index
      if (node.type === n.locked) {
        if (!open.limit) assert.equal(richAttribute(node, 'raw'), raw, label)
      } else {
        let state = applyRichTransaction(base, editAt(base, node, at)).state
        const edited = state.doc
        const result = richResult(state)
        if (result.issue) {
          assert.equal(result.value, value, label)
          assert.ok(result.issue.blocks.length, label)
        } else {
          assert.notEqual(result.value, value, label)
          const read = openRich(result.value)
          assert.deepEqual(
            richAppearance(read.doc),
            richAppearance(sourceDocument(edited)),
            label,
          )
          assert.equal(read.tail, open.tail, label)
          for (const [other, before] of open.entries.entries()) {
            if (other === index) continue
            const after = read.entries[other]
            assert.equal(after?.raw, before.raw, label)
            assert.ok(after.gap.endsWith(before.gap), label)
          }
        }
        assert.ok(
          undo(state, (tr) => {
            state = applyRichTransaction(state, tr).state
          }),
          label,
        )
        assert.equal(richAccepted(state), value, label)
        assert.ok(
          redo(state, (tr) => {
            state = applyRichTransaction(state, tr).state
          }),
          label,
        )
        assert.equal(richAccepted(state), result.value, label)
        assert.deepEqual(
          richAppearance(state.doc),
          richAppearance(edited),
          label,
        )
      }
      at += node.nodeSize
    }
  }
}, 30_000)

test.each([
  ['link', '[Read](/help)', /\[Read\]\(\/help\)/],
  ['hard break', 'One\\\nTwo', /(?:\\| {2})\n/],
])('prints the edited block with its %s', (_name, source, pattern) => {
  const open = openRich(source)
  const state = sourceRoot(open)
  const result = richResult(
    applyRichTransaction(state, editAt(state, open.doc.firstChild!, 0)).state,
  )
  expect(result.issue).toBeUndefined()
  expect(result.value).toMatch(pattern)
  expect(result.value).toContain('Fidelity edit.')
  expect(richAppearance(openRich(result.value).doc)).toEqual(
    richAppearance(result.doc),
  )
})

function editor(source: string) {
  const baseline = openRich(source)
  let state = sourceRoot(baseline)
  function dispatch(tr: Transaction) {
    state = applyRichTransaction(state, tr).state
  }
  const view = {
    get state() {
      return state
    },
    composing: false,
    endOfTextblock(direction: string) {
      const { $head } = state.selection
      return direction === 'backward'
        ? $head.parentOffset === 0
        : $head.parentOffset === $head.parent.content.size
    },
    dispatch,
  } as EditorView
  return {
    get state() {
      return state
    },
    get result() {
      return richResult(state)
    },
    get value() {
      return richAccepted(state)
    },
    dispatch,
    select(from: number) {
      dispatch(state.tr.setSelection(TextSelection.create(state.doc, from)))
    },
    command(command: Command) {
      return command(state, dispatch, view)
    },
    key(key: string, modifiers: KeyboardEventInit = {}) {
      const event = new KeyboardEvent('keydown', { key, ...modifiers })
      return state.plugins.some((plugin) =>
        plugin.props.handleKeyDown?.call(plugin, view, event),
      )
    },
    type(value: string) {
      for (const character of value) {
        const { from, to } = state.selection
        const apply = () => state.tr.insertText(character, from, to)
        if (
          !state.plugins.some((plugin) =>
            plugin.props.handleTextInput?.call(
              plugin,
              view,
              from,
              to,
              character,
              apply,
            ),
          )
        ) {
          dispatch(apply())
        }
      }
    },
  }
}

test('keeps nested list boundaries, empty list items, terminal breaks, and loaded and typed autolinks', () => {
  const nested = editor('1. - 2. foo')
  nested.type(' Fidelity edit.')
  expect(nested.value).toMatch(/\n\n   - 2\. foo/)
  const indented = editor('-    foo\n\n   bar')
  indented.type('new ')
  expect(indented.value).toBe('-   new foo\n\n   bar')
  const check = editor('')
  check.command(formats.checklist)
  expect(check.result.issue).toBeUndefined()
  expect(check.value).toBe('')
  expect(
    richAttribute(check.state.doc.firstChild!.firstChild!, 'checked'),
  ).toBe(false)
  check.type('Task')
  check.key('Enter')
  check.key('Enter')
  check.type('Done')
  expect(check.value).toBe('- [ ] Task\n\nDone')
  for (const [input, output] of [
    ['- ', '-'],
    ['> ', '>'],
  ] as const) {
    const app = editor('')
    app.type(input)
    expect(app.value).toBe(output)
  }
  const terminal = editor('a')
  terminal.select(2)
  terminal.key('Enter', { shiftKey: true })
  expect(terminal.value).toBe('a')
  expect(terminal.result.issue).toBeUndefined()
  expect(terminal.state.doc.firstChild?.lastChild?.type).toBe(n.hard_break)
  terminal.type('b')
  expect(terminal.value).toBe('a\\\nb')
  const loaded = editor('https://example.test/')
  loaded.command(formats.h1)
  expect(loaded.value).toBe('# <https://example.test/>')
  const typed = editor('')
  typed.type('www.example.test')
  expect(typed.result.issue).toBeUndefined()
  const autolink = m.link.isInSet(
    openRich(typed.value).doc.firstChild!.firstChild!.marks,
  )!
  expect(richAttribute(autolink, 'url')).toBe('http://www.example.test')
})

test('preserves table alignment and references and keeps unsupported edits marked', () => {
  const original = '[Read][REF]\n\n[ref]: /page'
  const reference = editor(original)
  reference.select(3)
  reference.type('x')
  expect(reference.value).toBe('[Rexad][REF]\n\n[ref]: /page')
  const at = reference.state.doc.firstChild!.nodeSize
  reference.dispatch(
    reference.state.tr.setSelection(
      NodeSelection.create(reference.state.doc, at),
    ),
  )
  reference.dispatch(reference.state.tr.deleteSelection())
  expect(reference.result.issue?.cause).toBe('definition still in use')
  expect(reference.value).toBe('[Rexad][REF]\n\n[ref]: /page')
  const table = editor('| A | B |\n| :- | -: |\n| x | y |')
  table.select(8)
  table.key('Enter', { shiftKey: true })
  expect(table.result.issue).toBeUndefined()
  table.type('more')
  expect(table.result.issue?.cause).toBe('table cell')
  table.command(undo)
  table.select(15)
  table.command(editTable('column-after'))
  expect(
    openRich(
      table.value,
    ).doc.firstChild?.firstChild?.firstChild?.content.content.map((cell) =>
      richAttribute(cell, 'align'),
    ),
  ).toEqual(['left', null, 'right'])
  const quoted = editor('> Before\n>\n> [Ref]: /docs\n>\n> [Read][Ref]')
  expect(quoted.state.doc.firstChild?.child(1).type).toBe(n.locked)
  quoted.type('Go ')
  expect(quoted.value).toMatch(/> Go Before\n>\n> \[Ref\]: \/docs/)
  const picture = editor('![Before][PIC]\n\n[PIC]: /file.png')
  const image = picture.state.doc.firstChild!.firstChild!
  picture.dispatch(
    linkTransaction(
      picture.state,
      { from: 1, to: 2, label: 'Before', url: '/file.png', image },
      '/file.png',
      'After',
    ),
  )
  expect(picture.value).toBe('![After][PIC]\n\n[PIC]: /file.png')
})

test('keeps exact empty links and block spellings through rich and source undo', () => {
  const original = '    foo\n---\n'
  const app = editor(original)
  app.command(formats.h2)
  expect(app.value).not.toBe(original)
  app.dispatch(
    app.state.tr
      .insert(app.state.doc.content.size, n.paragraph.create())
      .setMeta('addToHistory', false),
  )
  app.command(undo)
  expect(app.value).toBe(original)
  const neighbor = editor('[](/help)\n\nKeep')
  neighbor.select(neighbor.state.doc.firstChild!.nodeSize + 1)
  neighbor.type('Still ')
  expect(neighbor.value).toBe('[](/help)\n\nStill Keep')
  expect(neighbor.state.doc.firstChild?.firstChild?.type).toBe(n.empty_link)
  const source = new SourceHistory()
  const initial = { value: 'a\r\n', range: { start: 2, end: 2 } }
  const first = { value: 'a\r\nb', range: { start: 3, end: 3 } }
  const typed = { value: 'a\r\nbc', range: { start: 4, end: 4 } }
  source.reset(initial)
  source.record(initial, first, true)
  source.record(first, typed, true)
  expect(source.target(-1)).toEqual(initial)
  source.move(-1)
  expect(source.target(1)).toEqual(typed)
})

test('keeps marked drafts over an accepted update and locks multi-character task markers', () => {
  const original = '| A | B |\n| - | - |\n| x | y |\n\nSecond'
  const app = editor(original)
  app.select(4)
  app.key('Enter', { shiftKey: true })
  expect(app.result.issue).toBeDefined()
  const incoming = app.value + '\n\nOutside'
  const marked = createRichState(incoming, () => false, {
    accepted: app.value,
    state: app.state,
  })
  expect(richResult(marked.state).issue).toBeDefined()
  expect(richAccepted(marked.state)).toBe(incoming)
  const discarded = createRichState(incoming, () => false, marked, true)
  expect(richResult(discarded.state).issue).toBeUndefined()
  expect(richAccepted(discarded.state)).toBe(incoming)

  const source =
    'Before\r\n\r\n- [\r\n] CRLF\r\n  - Normal\r\n\r\n> - [\n>   ] Indented\n\nAfter'
  const blocks = openRich(source).entries
  expect(
    blocks.slice(1, 3).map((item) => richAttribute(item.node, 'reason')),
  ).toEqual(['task marker', 'task marker'])
  const locked = editor(source)
  const node = blocks[1]!
  const offset = blocks[0]!.node.nodeSize
  locked.dispatch(locked.state.tr.delete(offset, offset + node.node.nodeSize))
  expect(locked.value).toBe(source)
  locked.type('New ')
  expect(locked.value).toContain(node.raw)
  expect(locked.value).toContain(blocks[2]!.raw)
})
