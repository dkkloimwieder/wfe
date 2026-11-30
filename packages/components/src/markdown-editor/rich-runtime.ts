import { NodeSelection, Selection, TextSelection } from 'prosemirror-state'
import type { Command, EditorState } from 'prosemirror-state'
import { closeHistory, isHistoryTransaction } from 'prosemirror-history'
import { Decoration, DecorationSet, EditorView } from 'prosemirror-view'
import * as ProseMirrorView from 'prosemirror-view'
import { markdownUploadMarkers } from '../markdown/uploads'
import { resolveUrl } from '../markdown/urls'
import type { ImageUploadSettlement } from './image-uploads'
import {
  boundaryBlock,
  gapWidget,
  navigateRich,
  placeCaret,
  restoreRichSourceOffset,
  richSourceOffset,
  selectRichImage,
} from './rich-caret'
import { clipboardTransaction } from './rich-clipboard'
import { editTable, formats } from './rich-commands'
import type { Formatting, TableCommand } from './rich-commands'
import { linkTransaction, richLinkRange } from './rich-link'
import type { RichLinkRange } from './rich-link'
import { schema } from './rich-model'
import {
  richMarkViews,
  richNodeViews,
  type RichPresentation,
} from './rich-nodes'
import {
  applyRichTransaction,
  richResult,
  settleRichUpload,
} from './rich-plugins'
import { pastedMarkdown, richLimit } from './rich-source'
import { createRichState } from './rich-state'
import type { RichState } from './rich-state'
import { layoutTasks, taskWidgets } from './rich-tasks'
import type { TaskLayout } from './rich-tasks'
import type { MarkdownEditorChange } from './types'

type Origin = MarkdownEditorChange['origin']

export type RichOptions = {
  presentation: RichPresentation
  attributes: Record<string, string>
  readonly: boolean
  disabled: boolean
}

const n = schema.nodes

// The pinned view exports the synchronous composition drain without a declaration.
const { __endComposition: endComposition } =
  ProseMirrorView as typeof ProseMirrorView & {
    __endComposition: (view: EditorView) => void
  }

export function mountRich(
  host: HTMLElement,
  initial: RichState,
  initialTasks: TaskLayout,
  initialOptions: RichOptions,
  openLink: () => boolean,
  readAccepted: () => string,
  request: (value: string, origin: Origin) => string,
  onState: (model: RichState, tasks: ReturnType<typeof layoutTasks>) => void,
) {
  const document = host.ownerDocument
  let current = initial
  let options = initialOptions
  let tasks = initialTasks
  let taskDecorations = taskWidgets(tasks)
  let compositionStart: EditorState | undefined
  let publishing = false
  let pastePlain = false
  let separateNextEdit = false
  const blocked = () =>
    Boolean(
      options.readonly ||
      options.disabled ||
      current.limit ||
      host.closest('fieldset:disabled'),
    )

  function install(next: RichState, nextTasks?: TaskLayout) {
    if (current === next && view.state === next.state) return
    if (
      view.state.doc !== next.state.doc ||
      current.state.doc !== next.state.doc
    ) {
      tasks = nextTasks ?? layoutTasks(document, next.state.doc, tasks)
      taskDecorations = taskWidgets(tasks)
    }
    current = next
    view.updateState(next.state)
  }

  function update(next: RichState) {
    install(next)
    onState(current, tasks)
  }

  function reset(value: string, discard = false) {
    update(createRichState(value, openLink, current, discard))
  }

  function whilePublishing(send: () => string) {
    publishing = true
    try {
      return send()
    } finally {
      publishing = false
    }
  }

  function publish(state: EditorState, prior: EditorState, origin: Origin) {
    const next = richResult(state).value
    const previous = current.accepted
    if (next === previous) {
      update({ ...current, state, notice: undefined })
      return
    }

    const answer = whilePublishing(() => request(next, origin))
    if (answer === next)
      update({ ...current, accepted: answer, state, notice: undefined })
    else if (answer === previous) update({ ...current, state: prior })
    else reset(answer)
  }

  function finishComposition(eventView: EditorView) {
    if (!compositionStart) return
    // ProseMirror must consume the final DOM mutation before we propose text.
    // Its pinned composition bridge can flush that mutation synchronously.
    endComposition(eventView)
    const prior = compositionStart
    compositionStart = undefined
    const value = readAccepted()
    if (value !== current.accepted) reset(value)
    else if (blocked()) update({ ...current, state: prior })
    else publish(view.state, prior, 'composition')
  }

  function insertClipboard(
    state: EditorState,
    data: DataTransfer | null,
    origin: 'paste' | 'drop',
  ) {
    const tr = clipboardTransaction(
      state,
      {
        html: data?.getData('text/html'),
        markdown: data?.getData('text/markdown'),
        text: data?.getData('text/plain'),
        literal: origin === 'paste' && pastePlain,
      },
      document,
      options.presentation,
    )
    pastePlain = false
    if (tr === null) update({ ...current, notice: 'paste' })
    else if (tr)
      view.dispatch(tr.setMeta('markdownOrigin', origin).scrollIntoView())
    return true
  }

  function decorations(state: EditorState) {
    // During native composition, the live document can precede the accepted model.
    const marks = state.doc === current.state.doc ? [...taskDecorations] : []
    const gaps = new Set<number>()
    let previous = false
    const activeIssue = richResult(state).issue
    state.doc.forEach((node, at, index) => {
      if (activeIssue?.blocks.includes(index)) {
        marks.push(
          Decoration.node(at, at + node.nodeSize, {
            'data-markdown-unsaved': '',
          }),
        )
      }
      if (boundaryBlock(node) || previous) gaps.add(at)
      previous = boundaryBlock(node)
    })
    const caret = state.selection.$head.parent
    state.doc.descendants((node, at, parent) => {
      if (parent !== state.doc && node.type === n.locked) {
        gaps.add(at)
        gaps.add(at + node.nodeSize)
      }
      if (node.type === n.paragraph && !node.childCount && node !== caret) {
        marks.push(
          Decoration.node(at, at + node.nodeSize, {
            'data-caret-placeholder': '',
          }),
        )
      }
    })
    if (previous) gaps.add(state.doc.content.size)
    for (const gap of gaps) marks.push(gapWidget(document, gap))
    return DecorationSet.create(state.doc, marks)
  }

  function attributes() {
    return {
      ...options.attributes,
      'aria-readonly': String(blocked()),
      'aria-disabled': String(options.disabled),
      tabindex: options.disabled ? '-1' : '0',
    }
  }

  const view = new EditorView(
    { mount: host },
    {
      state: current.state,
      editable: () => !blocked(),
      attributes,
      decorations,
      nodeViews: richNodeViews(document, options.presentation),
      markViews: richMarkViews(document, options.presentation),
      handleDOMEvents: {
        mousedown: (_view, event) => {
          if (blocked() || view.composing) return false
          const target = event.target as Element | null
          if (target?.classList?.contains('md-caret-gap')) {
            event.preventDefault()
            return placeCaret(view, view.posAtDOM(target, 0))
          }
          const image = target?.closest('.md-image-label')
          return image ? selectRichImage(view, event, image) : false
        },
        click: (_view, event) => {
          if (!(event.target as Element | null)?.closest('a')) return false
          event.preventDefault()
          return true
        },
        keydown: (_view, event) => {
          if (
            (event.ctrlKey || event.metaKey) &&
            event.key.toLowerCase() === 'v'
          )
            pastePlain = event.shiftKey
          if (event.shiftKey || event.altKey || blocked() || view.composing)
            return false
          return navigateRich(view, event)
        },
        paste: (_view, event) => {
          event.preventDefault()
          if (blocked() || view.composing) return true
          return insertClipboard(view.state, event.clipboardData, 'paste')
        },
        drop: (_view, event) => {
          if (view.dragging && !event.dataTransfer?.files.length) return false
          event.preventDefault()
          if (blocked() || view.composing || event.dataTransfer?.files.length)
            return true
          const location = view.posAtCoords({
            left: event.clientX,
            top: event.clientY,
          })
          if (!location) return true
          const state = view.state
          const selection = Selection.near(state.doc.resolve(location.pos))
          return insertClipboard(
            state.apply(state.tr.setSelection(selection)),
            event.dataTransfer,
            'drop',
          )
        },
        compositionstart: () => {
          if (!blocked()) compositionStart ??= view.state
          return false
        },
        compositionend: (eventView) => {
          finishComposition(eventView)
          return false
        },
      },
      dispatchTransaction(tr) {
        const before = view.state
        if (!tr.docChanged) {
          const state = before.apply(tr)
          if (compositionStart) view.updateState(state)
          else update({ ...current, state })
          return
        }
        if (blocked()) {
          view.updateState(before)
          return
        }
        if (richLimit(tr.doc) !== undefined) {
          update({ ...current, notice: 'edit' })
          return
        }

        const origin: Origin =
          (tr.getMeta('markdownOrigin') as Origin | undefined) ??
          (tr.getMeta('uiEvent') === 'drop' ? 'drop' : 'input')
        const boundary = origin === 'paste' || origin === 'command'
        if (!isHistoryTransaction(tr) && (separateNextEdit || boundary))
          closeHistory(tr)
        const state = applyRichTransaction(before, tr).state
        const imageIds = tr.getMeta('markdownImageIds') as
          readonly string[] | undefined
        if (imageIds) {
          const inserted = new Set(
            markdownUploadMarkers(richResult(state).value).map(({ id }) => id),
          )
          if (imageIds.some((id) => !inserted.has(id))) return
        }
        if (compositionStart || view.composing) {
          compositionStart ??= before
          view.updateState(state)
          return
        }
        publish(state, before, origin)
        if (view.state === state) separateNextEdit = boundary
      },
    },
  )

  const run = (command: Command) =>
    !blocked() &&
    !view.composing &&
    command(
      view.state,
      (tr) => view.dispatch(tr.setMeta('markdownOrigin', 'command')),
      view,
    )

  function focus() {
    if (options.disabled) return
    if (blocked()) view.dom.focus()
    else view.focus()
  }

  return {
    focus,
    finishComposition: () => finishComposition(view),
    settleUpload(
      { id, url, before, next }: ImageUploadSettlement,
      send: () => string,
    ) {
      const accepted = whilePublishing(send)
      if (accepted === next) {
        const state = settleRichUpload(current.state, id, url)
        update({ ...current, accepted, state })
      } else if (accepted !== before) reset(accepted)
      return accepted
    },
    insertImages(
      text: string,
      ids: readonly string[],
      origin: Origin,
      event?: DragEvent,
    ) {
      if (blocked() || view.composing) return
      const state = view.state
      const location =
        event && view.posAtCoords({ left: event.clientX, top: event.clientY })
      const end = location?.pos ?? state.selection.to
      const position = state.doc.resolve(end)
      const selection = position.parent.inlineContent
        ? TextSelection.create(state.doc, end)
        : (Selection.findFrom(position, 1, true) ??
          Selection.findFrom(position, -1, true))
      if (!selection || selection.$head.parent.type.spec.code) return
      const slice = pastedMarkdown(text)
      if (!slice?.size) return
      view.dispatch(
        state.tr
          .setSelection(selection)
          .replaceSelection(slice)
          .setMeta('markdownOrigin', origin)
          .setMeta('markdownImageIds', ids)
          .scrollIntoView(),
      )
      focus()
    },
    format(command: Formatting) {
      if (run(formats[command])) focus()
    },
    formatTable(command: TableCommand) {
      if (run(editTable(command))) focus()
    },
    isPublishing: () => publishing,
    isComposing: () => view.composing || Boolean(compositionStart),
    sourceOffset: () => richSourceOffset(view, current.accepted),
    restoreSourceOffset: (offset: number) =>
      restoreRichSourceOffset(view, current.accepted, offset),
    linkRange: () => richLinkRange(view.state),
    setLink(range: RichLinkRange, url: string, label: string) {
      if (blocked() || view.composing || range.doc !== view.state.doc)
        return false
      const href = url ? resolveUrl(url, options.presentation)?.href : undefined
      if (url && !href && !(range.image && url === range.url)) return false
      const tr = linkTransaction(view.state, range, url || undefined, label)
      if (!tr.docChanged) return true
      const before = view.state
      view.dispatch(tr.setMeta('markdownOrigin', 'command'))
      return (
        view.state !== before &&
        !richResult(view.state).issue?.blocks.includes(
          before.selection.$head.index(0),
        )
      )
    },
    setTask(key: string, checked: boolean) {
      const task = tasks.get(key)
      if (!task || blocked() || view.composing || task.checked === checked)
        return
      const item = view.state.doc.nodeAt(task.position)
      if (item?.type === n.list_item) {
        view.dispatch(
          view.state.tr
            .setNodeMarkup(task.position, undefined, { ...item.attrs, checked })
            .setMeta('markdownOrigin', 'command'),
        )
      }
    },
    focusMarked() {
      const index = richResult(view.state).issue?.blocks[0]
      if (index === undefined || options.disabled) return
      let position = 0
      for (let i = 0; i < index && i < view.state.doc.childCount; i++)
        position += view.state.doc.child(i).nodeSize
      const state = view.state
      const node = state.doc.nodeAt(position)
      const selection = node?.isAtom
        ? NodeSelection.create(state.doc, position)
        : Selection.near(
            state.doc.resolve(Math.min(position + 1, state.doc.content.size)),
          )
      view.updateState(
        state.apply(state.tr.setSelection(selection).scrollIntoView()),
      )
      focus()
    },
    discardMarked() {
      if (richResult(current.state).issue) reset(readAccepted(), true)
    },
    synchronize(
      next: RichState,
      nextTasks: TaskLayout,
      nextOptions: RichOptions,
    ) {
      if (publishing) return
      if (options !== nextOptions) {
        const changed = options.presentation !== nextOptions.presentation
        options = nextOptions
        view.setProps({
          attributes,
          editable: () => !blocked(),
          ...(changed
            ? {
                nodeViews: richNodeViews(document, options.presentation),
                markViews: richMarkViews(document, options.presentation),
              }
            : {}),
        })
      }
      if (!compositionStart && !view.composing) install(next, nextTasks)
    },
    destroy: () => view.destroy(),
  }
}

export type RichSession = ReturnType<typeof mountRich>
