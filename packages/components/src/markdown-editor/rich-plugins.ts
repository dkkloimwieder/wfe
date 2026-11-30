import { richAttribute } from './rich-attributes'
import {
  EditorState,
  NodeSelection,
  Plugin,
  PluginKey,
} from 'prosemirror-state'
import type { Command, Transaction } from 'prosemirror-state'
import { Mapping, Transform } from 'prosemirror-transform'
import {
  closeHistory,
  history,
  isHistoryTransaction,
  redo,
  redoDepth,
  undo,
  undoDepth,
} from 'prosemirror-history'
import { keymap } from 'prosemirror-keymap'
import { baseKeymap, chainCommands } from 'prosemirror-commands'
import {
  InputRule,
  inputRules,
  textblockTypeInputRule,
  undoInputRule,
  wrappingInputRule,
} from 'prosemirror-inputrules'
import type { Node as PMNode } from 'prosemirror-model'
import type { RichSource, RichResult } from './rich-source'
import {
  heldIssue,
  initialRich,
  lockedSource,
  openRich,
  saveRich,
} from './rich-source'
import { finishMarkdownImageUpload } from '../markdown/uploads'
import { replaceRichUploads } from './rich-uploads'
import { updateAutolinks } from './rich-links'
import { sameAppearance } from './rich-appearance'
import { schema } from './rich-model'
import {
  formats,
  inTable,
  leaveEmptyItem,
  nextCell,
  splitItem,
  taskItemAt,
  toggleTask,
} from './rich-commands'

const n = schema.nodes
const m = schema.marks
type Saved = { doc: PMNode; depth: number; result: RichResult }
type GuardState = {
  result: RichResult
  snapshots: readonly Saved[]
  uploads?: ReadonlyMap<string, string>
}
const imageUpload = new PluginKey<{ id: string; url: string }>(
  'markdownImageUpload',
)
const restoredDraft = new PluginKey<{
  held: ReadonlySet<number>
  cause: string
}>('restoredMarkdownDraft')

export const guardKey = new PluginKey<GuardState>('markdownRoundTrip')
export const richResult = (state: EditorState) =>
  guardKey.getState(state)!.result
export const richAccepted = (state: EditorState) => richResult(state).value

export function settleRichUpload(state: EditorState, id: string, url: string) {
  const tr = state.tr
    .setMeta(imageUpload, { id, url })
    .setMeta('addToHistory', false)
  replaceRichUploads(tr, new Map([[id, url]]))
  return state.apply(tr)
}

function settleGuardUpload(
  previous: GuardState,
  id: string,
  url: string,
): GuardState {
  const update = new Map([[id, url]])
  const docs = new Map<PMNode, PMNode>()
  const results = new Map<RichResult, RichResult>()
  function settleDoc(doc: PMNode) {
    const known = docs.get(doc)
    if (known) return known
    const tr = new Transform(doc)
    replaceRichUploads(tr, update)
    docs.set(doc, tr.doc)
    return tr.doc
  }
  function settleResult(result: RichResult) {
    const known = results.get(result)
    if (known) return known
    const value = finishMarkdownImageUpload(result.value, id, url)
    const settled =
      value === result.value
        ? result
        : {
            ...result,
            value,
            parsed: openRich(value),
            doc: settleDoc(result.doc),
          }
    results.set(result, settled)
    return settled
  }
  return {
    result: settleResult(previous.result),
    snapshots: previous.snapshots.map((saved) => ({
      ...saved,
      doc: settleDoc(saved.doc),
      result: settleResult(saved.result),
    })),
    uploads: new Map(previous.uploads).set(id, url),
  }
}

export function applyRichTransaction(previous: EditorState, tr: Transaction) {
  const applied = previous.applyTransaction(tr)
  if (
    tr.docChanged &&
    tr.getMeta('addToHistory') !== false &&
    tr.getMeta('composition') === undefined &&
    !isHistoryTransaction(tr) &&
    Boolean(richResult(previous).issue) !==
      Boolean(richResult(applied.state).issue)
  ) {
    return previous.applyTransaction(closeHistory(tr))
  }
  return applied
}

export function restoreRichDraft(
  state: EditorState,
  doc: PMNode,
  held: ReadonlySet<number>,
  cause: string,
) {
  return state.apply(
    state.tr
      .replaceWith(0, state.doc.content.size, doc.content)
      .setMeta(restoredDraft, { held, cause }),
  )
}

function guardPlugin(baseline: RichSource) {
  let nextKey = -1
  return new Plugin<GuardState>({
    key: guardKey,
    filterTransaction(tr, state) {
      if (
        !tr.docChanged ||
        isHistoryTransaction(tr) ||
        tr.getMeta(guardKey) ||
        tr.getMeta(imageUpload) ||
        tr.getMeta(restoredDraft)
      )
        return true
      const before = lockedSource(state.doc)
      if (!before.length) return true
      const after = lockedSource(tr.doc)
      const selected = state.selection
      if (
        selected instanceof NodeSelection &&
        selected.node.type === n.locked &&
        richAttribute(selected.node, 'definition') &&
        !after.includes(richAttribute(selected.node, 'raw'))
      ) {
        before.splice(before.indexOf(richAttribute(selected.node, 'raw')), 1)
      }
      let next = 0
      for (const raw of after) if (raw === before[next]) next++
      return next === before.length
    },
    state: {
      init() {
        const result = initialRich(baseline)
        return { result, snapshots: [{ doc: baseline.doc, depth: 0, result }] }
      },
      apply(tr, old) {
        return (tr.getMeta(guardKey) as GuardState | undefined) ?? old
      },
    },
    appendTransaction(transactions, before, after) {
      const previous = guardKey.getState(before)!
      const tr = after.tr
      const upload = transactions
        .map(
          (change) =>
            change.getMeta(imageUpload) as
              { id: string; url: string } | undefined,
        )
        .find(Boolean)
      if (upload)
        return tr.setMeta(
          guardKey,
          settleGuardUpload(previous, upload.id, upload.url),
        )
      if (!transactions.some((change) => change.docChanged)) return null
      const fromHistory = transactions.some(isHistoryTransaction)
      // A history step can still contain the original link. Resolve it before
      // the guard compares snapshots or reports a value to the application.
      if (fromHistory && previous.uploads)
        replaceRichUploads(tr, previous.uploads)
      const restored = transactions
        .map(
          (change) =>
            change.getMeta(restoredDraft) as
              { held: ReadonlySet<number>; cause: string } | undefined,
        )
        .find(Boolean)
      if (!fromHistory && !restored) {
        const mapping = new Mapping()
        for (const change of transactions) mapping.appendMapping(change.mapping)
        const used = new Set<number>()
        tr.doc.forEach((node) => {
          const key = richAttribute(node, 'sourceKey')
          if (key !== null) used.add(key)
        })
        before.doc.forEach((old, offset) => {
          const key = richAttribute(old, 'sourceKey')
          if (typeof key !== 'number' || used.has(key)) return
          const position = mapping.map(
            offset + Math.min(1, old.nodeSize - 1),
            1,
          )
          if (position >= tr.doc.content.size) return
          const resolved = tr.doc.resolve(position)
          const start = resolved.depth ? resolved.before(1) : position
          const block = tr.doc.nodeAt(start)
          if (block && richAttribute(block, 'sourceKey') === null) {
            tr.setNodeMarkup(start, undefined, {
              ...block.attrs,
              sourceKey: key,
            })
            used.add(key)
          }
        })
        const assigned = new Set<number>()
        tr.doc.forEach((node, at) => {
          const key = richAttribute(node, 'sourceKey')
          if (typeof key === 'number' && !assigned.has(key)) {
            assigned.add(key)
            nextKey = Math.min(nextKey, key - 1)
            return
          }
          while (used.has(nextKey)) nextKey--
          tr.setNodeMarkup(at, undefined, {
            ...node.attrs,
            sourceKey: nextKey--,
          })
        })
        if (
          transactions.some((change) => {
            const origin: unknown = change.getMeta('markdownOrigin')
            return (
              change.docChanged &&
              (!origin ||
                (typeof origin === 'string' &&
                  ['input', 'paste', 'drop', 'composition'].includes(origin)))
            )
          })
        )
          updateAutolinks(tr, before.doc)
      }
      const depth = Number(undoDepth(after))
      const known = fromHistory
        ? [...previous.snapshots]
            .reverse()
            .find((saved) => saved.depth === depth && saved.doc.eq(tr.doc))
        : undefined
      const original =
        fromHistory && depth === 0 && sameAppearance(tr.doc, baseline.doc)
      let result: RichResult
      if (known) {
        result = known.result
      } else if (original) {
        result = initialRich(baseline)
      } else if (restored?.held.size) {
        const { held, cause } = restored
        result = {
          ...previous.result,
          held,
          issue: heldIssue(tr.doc, held, cause, previous.result.doc),
        }
      } else {
        result = saveRich(baseline, tr.doc, previous.result)
      }
      let snapshots = previous.snapshots
      if (!known) {
        const branched = !fromHistory && redoDepth(before) > redoDepth(after)
        const recent = (
          branched
            ? previous.snapshots.filter(
                (saved) => saved.depth <= undoDepth(before),
              )
            : previous.snapshots
        ).slice(-127)
        let characters = result.value.length
        let first = recent.length
        while (first > 0) {
          const length = recent[first - 1]!.result.value.length
          if (characters + length > 1048576) break
          characters += length
          first--
        }
        snapshots = [...recent.slice(first), { doc: tr.doc, depth, result }]
      }
      return tr.setMeta(guardKey, {
        ...previous,
        result,
        snapshots,
      } satisfies GuardState)
    },
  })
}

const taskInput = new InputRule(
  /^\[([ xX])\] $/,
  (state, match, start, end) => {
    const tr = state.tr.delete(start, end)
    const intermediate = EditorState.create({
      doc: tr.doc,
      selection: tr.selection,
    })
    const original = taskItemAt(intermediate.selection)
    if (original)
      return tr.setNodeMarkup(original.position, undefined, {
        ...original.node.attrs,
        checked: match[1] !== ' ',
      })
    let result
    if (
      !formats.checklist(intermediate, (change) => {
        result = change
      }) ||
      !result
    )
      return null
    const typed = result as typeof tr
    const wrapped = taskItemAt(typed.selection)
    if (!wrapped) return null
    for (const step of typed.steps) tr.step(step)
    return tr.setNodeMarkup(wrapped.position, undefined, {
      ...wrapped.node.attrs,
      checked: match[1] !== ' ',
    })
  },
)

const inlineCodeInput = new InputRule(
  /(?:^|[^\\`])(`([^`\n]+)`)$/,
  (state, match, _start, end) => {
    return state.tr
      .replaceWith(
        end - match[1]!.length + 1,
        end,
        schema.text(match[2]!, [m.code.create()]),
      )
      .removeStoredMark(m.code)
  },
  { inCodeMark: false },
)

const insertBreak: Command = (state, dispatch) => {
  if (state.selection.$from.parent.type === n.code_block) return false
  dispatch?.(
    state.tr.replaceSelectionWith(n.hard_break.create()).scrollIntoView(),
  )
  return true
}

export function richPlugins(
  baseline: RichSource,
  options: { openLink?: () => boolean; historyDelay?: number } = {},
) {
  const rules = inputRules({
    rules: [
      wrappingInputRule(/^\s*[-*+] $/, n.bullet_list),
      wrappingInputRule(
        /^(\d{1,9})[.)] $/,
        n.ordered_list,
        (match) => ({ order: Number(match[1]) }),
        (match, before) =>
          richAttribute(before, 'order') + before.childCount ===
          Number(match[1]),
      ),
      wrappingInputRule(/^> $/, n.blockquote),
      textblockTypeInputRule(/^(#{1,6}) $/, n.heading, (match) => ({
        level: match[1]!.length,
      })),
      textblockTypeInputRule(/^```([\w-]*) $/, n.code_block, (match) => ({
        lang: match[1] || null,
      })),
      taskInput,
      inlineCodeInput,
    ],
  })
  return [
    history({ newGroupDelay: options.historyDelay }),
    rules,
    keymap({
      'Mod-z': (state, dispatch) =>
        undo(
          state,
          dispatch && ((tr) => dispatch(tr.setMeta('markdownOrigin', 'undo'))),
        ),
      'Mod-y': (state, dispatch) =>
        redo(
          state,
          dispatch && ((tr) => dispatch(tr.setMeta('markdownOrigin', 'redo'))),
        ),
      'Mod-Shift-z': (state, dispatch) =>
        redo(
          state,
          dispatch && ((tr) => dispatch(tr.setMeta('markdownOrigin', 'redo'))),
        ),
      'Mod-b': formats.bold,
      'Mod-i': formats.italic,
      'Mod-e': formats.code,
      'Mod-k': () => options.openLink?.() ?? false,
      'Mod-]': formats.indent,
      'Mod-[': formats.outdent,
      'Mod-Enter': toggleTask,
      Tab: nextCell(1),
      'Shift-Tab': nextCell(-1),
      Enter: chainCommands(
        (state, dispatch) =>
          inTable(state.selection) && insertBreak(state, dispatch),
        leaveEmptyItem,
        splitItem,
        (state, dispatch) => {
          const { $from } = state.selection
          if (
            $from.parent.type !== n.paragraph ||
            $from.parent.textContent !== '```'
          )
            return false
          dispatch?.(
            state.tr
              .delete($from.start(), $from.end())
              .setBlockType($from.start(), $from.start(), n.code_block),
          )
          return true
        },
      ),
      'Shift-Enter': insertBreak,
      Backspace: undoInputRule,
    }),
    keymap(baseKeymap),
    guardPlugin(baseline),
  ]
}
