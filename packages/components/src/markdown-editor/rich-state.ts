import { EditorState, NodeSelection, Selection } from 'prosemirror-state'
import { richPlugins, richResult, restoreRichDraft } from './rich-plugins'
import { openRich, rebaseRichDraft } from './rich-source'
import { inTable, richPressed } from './rich-commands'
import type { MarkdownLimit } from '../markdown/types'
import type { Formatting } from './rich-commands'
import type { GuardIssue } from './rich-source'

export type RichState = {
  accepted: string
  state: EditorState
  limit?: MarkdownLimit
  notice?: 'paste' | 'edit'
}

export type RichStatus = {
  pressed: readonly Formatting[]
  table: boolean
  image: boolean
  issue?: GuardIssue
  limit?: MarkdownLimit
  notice?: RichState['notice']
}

export function createRichState(
  value: string,
  openLink: () => boolean,
  previous?: RichState,
  discard = false,
): RichState {
  const source = openRich(value)
  let state = EditorState.create({
    doc: source.doc,
    plugins: richPlugins(source, { openLink }),
  })
  if (previous) {
    const result = richResult(previous.state)
    if (!discard && result.issue && result.held?.size) {
      const draft = rebaseRichDraft(previous.state.doc, result, source)
      if (draft.held.size)
        state = restoreRichDraft(
          state,
          draft.doc,
          draft.held,
          result.issue.cause,
        )
    }
    const position = Math.min(
      previous.state.selection.head,
      state.doc.content.size,
    )
    state = state.apply(
      state.tr.setSelection(Selection.near(state.doc.resolve(position))),
    )
  }
  return { accepted: value, state, limit: source.limit }
}

export function richStatus(current: RichState): RichStatus {
  const { state } = current
  return {
    pressed: richPressed(state),
    table: inTable(state.selection),
    image:
      state.selection instanceof NodeSelection &&
      state.selection.node.type.name === 'image',
    issue: richResult(state).issue,
    limit: current.limit,
    notice: current.notice,
  }
}
