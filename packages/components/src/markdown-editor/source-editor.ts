import { createEffect, createMemo, createSignal, untrack } from 'solid-js'
import { restoreTextValue } from '../internal/controlledText'
import { isCompositionKey } from '../internal/textComposition'
import { labelOf, parse, walk } from '../markdown/parse'
import type { ImageUploadSettlement } from './image-uploads'
import {
  changeFromInput,
  nativeText,
  settleSourceRevision,
  SourceHistory,
  sourceEdit,
  sourcePressed,
} from './source-commands'
import type { Edit, Range } from './source-commands'
import type { Formatting } from './rich-commands'
import type { MarkdownEditorChange } from './types'

const startRange = { start: 0, end: 0 }

export function rangeOf(node: HTMLTextAreaElement): Range {
  return { start: node.selectionStart, end: node.selectionEnd }
}

export function sourceLink(value: string, range: Range) {
  const text = nativeText(value)
  for (const node of walk(parse(text).tree)) {
    const start = node.position?.start.offset
    const end = node.position?.end.offset
    if (
      node.type === 'link' &&
      start !== undefined &&
      end !== undefined &&
      range.start >= start &&
      range.end <= end
    ) {
      return { start, end, label: labelOf(node), url: node.url, value }
    }
  }
  return { ...range, label: text.slice(range.start, range.end), url: '', value }
}

const formatKeys: Readonly<Record<string, Formatting>> = {
  b: 'bold',
  i: 'italic',
  e: 'code',
  ']': 'indent',
  '[': 'outdent',
}

type Origin = MarkdownEditorChange['origin']

export function createSourceEditor(options: {
  value: () => string
  active: () => boolean
  blocked: () => boolean
  request: (value: string, origin: Origin) => string
  openLink: () => boolean
  format: (command: Formatting) => void
}) {
  let textarea: HTMLTextAreaElement | undefined
  let beforeInput: Range | undefined
  let composing: { value: string; range: Range } | undefined
  let compositionEcho: string | undefined
  let requesting = false
  const sourceHistory = new SourceHistory()
  const [range, setRange] = createSignal<Range>(startRange)
  const pressed = createMemo(() => {
    if (!options.active()) return []
    const text = nativeText(options.value())
    return sourcePressed(parse(text).tree, text, range())
  })

  function readRange() {
    if (!textarea) return
    const next = rangeOf(textarea)
    const old = untrack(range)
    if (old.start !== next.start || old.end !== next.end) setRange(next)
  }

  function reset(value: string) {
    if (textarea) restoreTextValue(textarea, nativeText(value))
    sourceHistory.reset({
      value,
      range: textarea ? rangeOf(textarea) : startRange,
    })
  }

  createEffect(options.value, (value) => {
    if (!requesting && !composing && sourceHistory.current()?.value !== value)
      reset(value)
  })

  function request(value: string, origin: Origin) {
    return whileRequesting(() => options.request(value, origin))
  }

  function whileRequesting(send: () => string) {
    requesting = true
    try {
      return send()
    } finally {
      requesting = false
    }
  }

  function canEdit() {
    return (
      textarea &&
      !composing &&
      !options.blocked() &&
      !textarea.matches(':disabled, [readonly]')
    )
  }

  function replay(direction: -1 | 1) {
    const node = textarea
    const next = sourceHistory.target(direction)
    if (!node || !next || !canEdit()) return
    const value = options.value()
    if (sourceHistory.current()?.value !== value) {
      reset(value)
      return
    }
    const answer = request(next.value, direction < 0 ? 'undo' : 'redo')
    if (answer === next.value) {
      sourceHistory.move(direction)
      restoreTextValue(node, nativeText(answer))
      node.setSelectionRange(next.range.start, next.range.end)
      readRange()
    } else if (answer !== value) reset(answer)
  }

  function edit(edit: Edit, origin: Origin) {
    const node = textarea
    if (!node || !canEdit()) return false
    const value = options.value()
    const current = nativeText(value)
    if (node.value !== current) return false
    const previousRange = rangeOf(node)
    const next = sourceEdit(value, edit, edit.insert)
    const answer = request(next, origin)
    if (answer !== next) {
      if (answer !== value) reset(answer)
      return false
    }
    node.focus()
    restoreTextValue(node, nativeText(answer))
    node.setSelectionRange(edit.selection.start, edit.selection.end)
    sourceHistory.record(
      { value, range: previousRange },
      { value: answer, range: rangeOf(node) },
    )
    readRange()
    return true
  }

  function commit(
    before: string,
    beforeRange: Range,
    input: HTMLTextAreaElement,
    origin: Origin,
    typing = false,
  ) {
    const selection = rangeOf(input)
    const candidate = changeFromInput(before, input.value)
    const answer = options.blocked()
      ? options.value()
      : request(candidate, origin)
    if (nativeText(answer) !== input.value) {
      const direction = input.selectionDirection
      restoreTextValue(input, nativeText(answer))
      input.setSelectionRange(selection.start, selection.end, direction)
    }
    const revision = { value: answer, range: rangeOf(input) }
    if (answer === candidate) {
      if (origin === 'undo' || origin === 'redo')
        sourceHistory.reconcile(revision, origin === 'undo' ? -1 : 1)
      else
        sourceHistory.record(
          { value: before, range: beforeRange },
          revision,
          typing,
        )
    } else if (answer !== before) reset(answer)
    else sourceHistory.boundary()
    readRange()
  }

  return {
    pressed,
    edit,
    reset,
    settleUpload(
      { id, url, before, next }: ImageUploadSettlement,
      send: () => string,
    ) {
      const node = textarea
      const live = node && {
        value: composing ? changeFromInput(before, node.value) : before,
        range: rangeOf(node),
      }
      const direction = node?.selectionDirection
      const accepted = whileRequesting(send)
      if (accepted === next) {
        sourceHistory.settleUpload(id, url)
        if (composing) composing = settleSourceRevision(composing, id, url)
        if (beforeInput)
          beforeInput = settleSourceRevision(
            { value: before, range: beforeInput },
            id,
            url,
          ).range
        if (node && live) {
          const revision = settleSourceRevision(live, id, url)
          restoreTextValue(node, nativeText(revision.value))
          node.setSelectionRange(
            revision.range.start,
            revision.range.end,
            direction,
          )
          readRange()
        }
      } else if (accepted !== before) reset(accepted)
      return accepted
    },
    boundary: () => sourceHistory.boundary(),
    isComposing: () => Boolean(composing),
    textarea: () => textarea,
    ref: (node: HTMLTextAreaElement) => {
      textarea = node
    },
    onInput(this: void, _text: string, event: InputEvent) {
      const input = textarea
      if (!input || composing || event.isComposing) return
      const echo =
        compositionEcho === input.value &&
        (event.inputType === 'insertCompositionText' ||
          event.inputType === 'insertFromComposition')
      compositionEcho = undefined
      if (echo) return
      const kind = event.inputType
      commit(
        options.value(),
        beforeInput ?? untrack(range),
        input,
        kind === 'historyUndo'
          ? 'undo'
          : kind === 'historyRedo'
            ? 'redo'
            : kind === 'insertFromPaste'
              ? 'paste'
              : 'input',
        kind === 'insertText',
      )
      beforeInput = undefined
    },
    onBeforeInput(this: void, event: InputEvent) {
      const kind = event.inputType
      if (
        canEdit() &&
        event.cancelable &&
        (kind === 'historyUndo' || kind === 'historyRedo')
      ) {
        event.preventDefault()
        replay(kind === 'historyRedo' ? 1 : -1)
      } else if (textarea) beforeInput = rangeOf(textarea)
    },
    onKeyDown(this: void, event: KeyboardEvent) {
      if (
        isCompositionKey(event) ||
        (!event.ctrlKey && !event.metaKey) ||
        event.altKey ||
        !canEdit()
      )
        return
      const key = event.key.toLowerCase()
      if (key === 'z' || key === 'y') {
        event.preventDefault()
        replay(key === 'y' || event.shiftKey ? 1 : -1)
      } else if (key === 'k' || formatKeys[key]) {
        event.preventDefault()
        if (key === 'k') options.openLink()
        else options.format(formatKeys[key]!)
      }
    },
    onCompositionStart(this: void) {
      if (!textarea || !canEdit()) return
      composing = { value: options.value(), range: rangeOf(textarea) }
      compositionEcho = undefined
    },
    onCompositionEnd(this: void) {
      const initial = composing
      composing = undefined
      if (!initial || !textarea) return
      compositionEcho = textarea.value
      const value = options.value()
      if (initial.value === value)
        commit(value, initial.range, textarea, 'composition')
      else reset(value)
    },
    readRange,
  }
}
