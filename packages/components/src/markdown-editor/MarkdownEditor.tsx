import {
  createEffect,
  createMemo,
  createSignal,
  createUniqueId,
  flush,
  lazy,
  Loading,
  onSettled,
  Show,
  untrack,
} from 'solid-js'
import { InlineAlert } from '../components/Display'
import { FileInput } from '../components/FileInput'
import { Input, Textarea } from '../components/NativeFields'
import { ToggleGroup } from '../components/Toggle'
import { styledClasses } from '../internal/classes'
import {
  createCompoundField,
  createCompoundFieldTarget,
} from '../internal/compoundField'
import { ControlFrame } from '../internal/controlDecoration'
import { FieldContext } from '../internal/fieldContext'
import { renderAfterRegistration } from '../internal/fieldRendering'
import { FileSelectionContext } from '../internal/fileSelection'
import { useLocaleScope } from '../internal/locale'
import { resolveMessages } from '../internal/messages'
import { createControllableSignal } from '../vendor/kobalte/core/src/primitives'
import { excerpt, parse, walk } from '../markdown/parse'
import {
  finishMarkdownImageUpload,
  markdownUploadDestination,
  markdownUploadMarkers,
} from '../markdown/uploads'
import { EditorToolbar } from './EditorToolbar'
import { createImageUploads } from './image-uploads'
import { ImageUploadFeedback } from './ImageUploadFeedback'
import { createLinkEditor } from './LinkEditor'
import { markdownEditorMessages } from './messages'
import type { Formatting } from './rich-commands'
import type { RichSession } from './rich-runtime'
import type { RichStatus } from './rich-state'
import {
  insertion,
  nativeText,
  planFormat,
  printLink,
  sourceEdit,
} from './source-commands'
import { createSourceEditor, rangeOf, sourceLink } from './source-editor'
import type {
  MarkdownDraftState,
  MarkdownEditorChange,
  MarkdownEditorHandle,
  MarkdownEditorMode,
  MarkdownEditorProps,
} from './types'

const RichSurface = lazy(() => import('./EditorSurface'))

type Connection = { session: RichSession; status: () => RichStatus }

export function MarkdownEditor(props: MarkdownEditorProps) {
  const scope = useLocaleScope()
  const messages = resolveMessages<typeof markdownEditorMessages>(
    markdownEditorMessages,
    scope.markdownEditorMessages,
  )
  const [readValue, setValue] = createControllableSignal({
    value: () => props.value,
    defaultValue: () => props.defaultValue ?? '',
  })
  const [readMode, setMode] = createControllableSignal({
    value: () => props.mode,
    defaultValue: () => props.defaultMode ?? 'rich',
  })
  const value = () => readValue() ?? ''
  const mode = () => readMode() ?? 'rich'
  const dir = () => props.dir ?? scope.dir()
  const label = () => props['aria-label'] ?? props.label
  const field = createCompoundField(props)
  const target = createCompoundFieldTarget(
    {
      get id() {
        return props.id
      },
      get 'aria-label'() {
        return label()
      },
      get 'aria-labelledby'() {
        return props['aria-labelledby']
      },
      get 'aria-describedby'() {
        return props['aria-describedby']
      },
    },
    false,
  )
  const id = () => target.id ?? props.id
  const labelledBy = () => target['aria-labelledby'] ?? props['aria-labelledby']
  const describedBy = () =>
    target['aria-describedby'] ?? props['aria-describedby']
  const invalid = () => field.validationState() === 'invalid'
  const accessibleLabel = () =>
    label() ?? (labelledBy() ? undefined : messages.editor)
  const [mounted, setMounted] = createSignal(false)
  const [connection, setConnection] = createSignal<Connection>()
  const session = () => connection()?.session
  const status = () => connection()?.status()
  const marked = createMemo(() => Boolean(status()?.issue))
  const formattingLocked = () =>
    blocked() ||
    (mode() === 'rich' && (!connection() || Boolean(status()?.limit)))
  let formValue: HTMLInputElement | undefined
  let live = false
  let pendingMarkedFocus = false
  let reportedDraft: MarkdownDraftState = {
    marked: false,
    pendingUploads: 0,
    failedUploads: 0,
  }
  let picker: HTMLInputElement | undefined
  const [host, setHost] = createSignal<HTMLDivElement>()
  const fileSelection = { target: host, choose: chooseImages }
  const [imageNotice, setImageNotice] = createSignal(false)
  const resetValue = untrack(() => props.defaultValue ?? '')

  function blocked() {
    return Boolean(
      field.disabled() ||
      field.readonly() ||
      host()?.closest('fieldset:disabled'),
    )
  }

  function request(next: string, origin: MarkdownEditorChange['origin']) {
    const current = untrack(value)
    if (current === next || (origin !== 'upload' && blocked())) return current
    if (/\b(?:blob|data)\s*:|&(?:#|[a-z])/i.test(next)) {
      for (const node of walk(parse(next).tree)) {
        if ('url' in node && /^\s*(?:blob|data):/i.test(node.url))
          return current
      }
    }
    flush(() => {
      if (props.onValueChange?.(next, { origin }) !== false) setValue(next)
    })
    return untrack(value)
  }

  const uploads = createImageUploads({
    value,
    request: (next) => request(next, 'upload'),
    settle: settleUpload,
    blocked,
    invalidAddress: () => messages.imageUploadAddress,
    failed: () => messages.imageUploadFailed,
    unavailable: () => messages.imageUploadUnavailable,
    stale: () => messages.imageUploadStale,
    rejected: () => messages.rejectedLink,
  })
  const modeUploadReasonId = createUniqueId()
  const modeUploadLocked = () => uploads.pending() > 0
  const imagePickerLocked = () => !mounted() || formattingLocked()

  function settleUpload(id: string, url: string) {
    const rich = session()
    rich?.finishComposition()
    const before = value()
    const next = finishMarkdownImageUpload(before, id, url)
    const settlement = { id, url, before, next }
    const send = () => request(next, 'upload')
    const accepted = source.settleUpload(settlement, () =>
      rich ? rich.settleUpload(settlement, send) : send(),
    )
    return (
      accepted === next ||
      !markdownUploadMarkers(accepted).some((marker) => marker.id === id)
    )
  }

  function chooseImages(files: File[], event: Event) {
    const send = props.onImageUpload
    if (!send || imagePickerLocked()) return
    setImageNotice(false)
    const entries = files.map((file) => {
      const bytes = crypto.getRandomValues(new Uint8Array(16))
      const id = Array.from(bytes, (byte) =>
        byte.toString(16).padStart(2, '0'),
      ).join('')
      const label =
        file.name.replace(/[\u0000-\u001f\u007f]/g, ' ').trim() ||
        messages.image
      return {
        id,
        file,
        marker: printLink(label, markdownUploadDestination(id)),
      }
    })
    const text = entries.map(({ marker }) => marker).join(' ')
    const ids = entries.map(({ id }) => id)
    const origin =
      event.type === 'paste' || event.type === 'drop' ? event.type : 'command'
    uploads.reserve(ids)
    if (mode() === 'rich') {
      session()?.insertImages(
        text,
        ids,
        origin,
        event.type === 'drop' ? (event as DragEvent) : undefined,
      )
    } else {
      const textarea = source.textarea()
      if (textarea) {
        const start = textarea.selectionEnd
        const beforeBlock =
          (start === 0 || textarea.value[start - 1] === '\n') &&
          parse(textarea.value).tree.children.some(
            (block) =>
              block.type !== 'paragraph' &&
              block.position?.start.offset === start,
          )
        const edit = insertion(
          { start, end: start },
          beforeBlock ? text + '\n\n' : text,
        )
        const candidate = sourceEdit(value(), edit, edit.insert)
        const markers = new Set(
          markdownUploadMarkers(candidate).map(({ id }) => id),
        )
        if (ids.every((id) => markers.has(id))) source.edit(edit, origin)
      }
    }
    const inserted = new Set(untrack(uploads.anchors).map(({ id }) => id))
    const rejected = ids.filter((id) => !inserted.has(id))
    if (rejected.length) {
      uploads.abandon(rejected)
      setImageNotice(true)
    }
    for (const { id, file } of entries)
      if (inserted.has(id)) uploads.start(id, (upload) => send(file, upload))
  }

  const source = createSourceEditor({
    value,
    active: () => mode() === 'markdown',
    blocked,
    request,
    openLink: () => link.open(),
    format,
  })
  const link = createLinkEditor({
    blocked: formattingLocked,
    select(imageOnly) {
      if (source.isComposing()) return
      if (mode() === 'rich') {
        const rich = session()
        if (!rich || rich.isComposing()) return
        const range = rich.linkRange()
        if (imageOnly && !range.image) return
        return {
          url: range.url,
          label: range.label,
          image: Boolean(range.image),
          apply(url, label) {
            if (
              mode() !== 'rich' ||
              session() !== rich ||
              rich.linkRange().doc !== range.doc
            )
              return 'stale'
            if (!rich.setLink(range, url, label)) return 'rejected'
            return undefined
          },
        }
      }
      const textarea = source.textarea()
      if (!textarea || imageOnly) return
      const range = sourceLink(value(), rangeOf(textarea))
      return {
        url: range.url,
        label: range.label,
        image: false,
        apply(url, label) {
          if (mode() !== 'markdown' || range.value !== value()) return 'stale'
          if (
            !source.edit(
              insertion(range, url ? printLink(label, url) : label),
              'command',
            )
          )
            return 'rejected'
          return undefined
        },
      }
    },
  })

  function format(command: Formatting) {
    if (formattingLocked()) return
    if (mode() === 'rich') session()?.format(command)
    else {
      const textarea = source.textarea()
      if (textarea)
        source.edit(
          planFormat(textarea.value, rangeOf(textarea), command),
          'command',
        )
    }
  }

  function refocus() {
    if (mode() === 'rich') session()?.focus()
    else source.textarea()?.focus()
  }

  function requestMode(next: MarkdownEditorMode) {
    if (field.disabled() || mode() === next) return
    link.close()
    flush(() => {
      if (props.onModeChange?.(next) !== false) setMode(next)
    })
  }

  const controls: MarkdownEditorHandle = {
    focusMarked() {
      if (!live || !untrack(marked) || untrack(field.disabled)) return
      if (mode() === 'rich') session()?.focusMarked()
      else {
        pendingMarkedFocus = true
        requestMode('rich')
        if (mode() !== 'rich') pendingMarkedFocus = false
      }
    },
    discardMarked() {
      if (!live) return
      pendingMarkedFocus = false
      session()?.discardMarked()
    },
  }

  onSettled(() => {
    live = true
    setMounted(true)
    props.controlsRef?.(controls)
    const input = formValue
    function reset(event: Event) {
      if (event.defaultPrevented || event.target !== input?.form) return
      const accepted = props.value ?? resetValue
      flush(() => setValue(accepted))
      source.reset(accepted)
      controls.discardMarked()
    }
    input?.ownerDocument.addEventListener('reset', reset)
    return () => {
      live = false
      input?.ownerDocument.removeEventListener('reset', reset)
    }
  })

  function reportDraft(next: boolean) {
    const pendingUploads = untrack(uploads.pending)
    const failedUploads = untrack(uploads.failed)
    if (
      next === reportedDraft.marked &&
      pendingUploads === reportedDraft.pendingUploads &&
      failedUploads === reportedDraft.failedUploads
    )
      return
    reportedDraft = { marked: next, pendingUploads, failedUploads }
    props.onDraftChange?.(reportedDraft)
  }

  // Most notifications come from editor events. External replacements can also
  // resolve a draft when the accepted change already applies the marked edit.
  createEffect(
    () => [marked(), uploads.pending(), uploads.failed()] as const,
    ([next]) => reportDraft(next),
  )

  let lastMode: MarkdownEditorMode | undefined
  let richVisited = false
  let sourceVisited = false
  createEffect(
    () => [mode(), session()] as const,
    ([active, rich]) => {
      const previous = lastMode
      lastMode = active
      const textarea = source.textarea()
      if (!previous || active === previous) {
        if (active === 'rich' && rich) richVisited = true
        if (active === 'markdown') sourceVisited = true
        return
      }
      source.boundary()
      if (active === 'rich') {
        if (pendingMarkedFocus) {
          pendingMarkedFocus = false
          rich?.focusMarked()
        } else {
          if (!richVisited && textarea)
            rich?.restoreSourceOffset(textarea.selectionStart)
          rich?.focus()
        }
        richVisited = Boolean(rich)
      } else if (textarea) {
        if (!sourceVisited && rich) {
          const offset = rich.sourceOffset()
          textarea.setSelectionRange(offset, offset)
        }
        sourceVisited = true
        textarea.focus()
      }
    },
  )

  const pressed = createMemo(
    () => new Set(mode() === 'rich' ? status()?.pressed : source.pressed()),
  )
  const modes = createMemo(() => [
    { value: 'rich', label: messages.modes.rich },
    { value: 'markdown', label: messages.modes.markdown },
  ])
  function guardMessage() {
    const info = status()
    if (!info) return ''
    if (mode() === 'rich' && info.limit)
      return messages.displayLimit(info.limit)
    if (!info.issue)
      return info.notice === 'paste'
        ? messages.pasteLimit
        : info.notice === 'edit'
          ? messages.editLimit
          : ''
    if (mode() === 'markdown') return messages.markedInSource
    if (info.issue.cause === 'definition still in use')
      return messages.usedDefinition
    if (info.issue.cause === 'document limit') return messages.editLimit
    return messages.marked
  }

  const placeholder = () => (
    <pre
      id={mode() === 'rich' ? id() : undefined}
      class="ui-markdown-rich ui-textarea md-rich"
      role="textbox"
      aria-label={accessibleLabel()}
      aria-labelledby={labelledBy()}
      aria-describedby={describedBy()}
      aria-multiline="true"
      aria-readonly="true"
      aria-invalid={invalid() ? 'true' : undefined}
      aria-disabled={field.disabled() ? 'true' : undefined}
      tabindex={field.disabled() ? -1 : 0}
      data-ui-text="prose"
      data-compact={props.compact ? '' : undefined}
    >
      {excerpt(value())}
    </pre>
  )

  return renderAfterRegistration(() => (
    <div
      data-ui=""
      data-slot="markdown-editor"
      ref={(node) => setHost(node)}
      class={styledClasses(
        'ui-markdown-editor ui-dashboard-region-panel',
        props.class,
      )}
      role="group"
      aria-label={accessibleLabel()}
      aria-labelledby={labelledBy()}
      dir={dir()}
    >
      <FieldContext value={null}>
        <ToggleGroup
          aria-label={messages.mode}
          aria-describedby={modeUploadLocked() ? modeUploadReasonId : undefined}
          items={modes()}
          value={mode()}
          disabled={field.disabled() || modeUploadLocked()}
          direction={dir()}
          onValueChange={(next) => {
            if (next === 'rich' || next === 'markdown') requestMode(next)
          }}
        />
        <Show when={modeUploadLocked()}>
          <span class="sr-only" id={modeUploadReasonId}>
            {messages.modeUploadLocked}
          </span>
        </Show>
        <EditorToolbar
          messages={messages}
          link={link}
          policy={props}
          disabled={formattingLocked()}
          table={mode() === 'rich' && Boolean(status()?.table)}
          addImages={props.onImageUpload ? () => picker?.click() : undefined}
          imagesDisabled={imagePickerLocked()}
          editImage={mode() === 'rich' && Boolean(status()?.image)}
          dir={dir()}
          pressed={pressed()}
          format={format}
          refocus={refocus}
          formatTable={(command) => session()?.formatTable(command)}
        />
        <div hidden={mode() !== 'rich'}>
          <ControlFrame frameClass="md-editor-frame" scrollable>
            <Show when={mounted()} fallback={placeholder()}>
              <Loading fallback={placeholder()}>
                <RichSurface
                  inputId={mode() === 'rich' ? id() : undefined}
                  label={accessibleLabel()}
                  labelledBy={labelledBy()}
                  describedBy={describedBy()}
                  value={value()}
                  request={request}
                  openLink={() => link.open()}
                  disabled={Boolean(field.disabled())}
                  readonly={Boolean(field.readonly())}
                  invalid={invalid()}
                  baseUrl={props.baseUrl}
                  allowLink={props.allowLink}
                  allowImage={props.allowImage}
                  imageSource={props.imageSource}
                  compact={props.compact}
                  dir={dir()}
                  messages={messages}
                  connect={setConnection}
                  reportDraft={reportDraft}
                />
              </Loading>
            </Show>
          </ControlFrame>
        </div>
        <div hidden={mode() !== 'markdown'}>
          <Textarea
            ref={source.ref}
            id={mode() === 'markdown' ? id() : undefined}
            rows={props.compact ? 4 : 13}
            defaultValue={nativeText(value())}
            readonly={!mounted() || field.readonly()}
            disabled={field.disabled()}
            invalid={invalid()}
            dir={dir()}
            aria-label={accessibleLabel()}
            aria-labelledby={labelledBy()}
            aria-describedby={describedBy()}
            onValueChange={source.onInput}
            onBeforeInput={source.onBeforeInput}
            onKeyDown={source.onKeyDown}
            onSelect={source.readRange}
            onKeyUp={source.readRange}
            onPointerUp={source.readRange}
            onCompositionStart={source.onCompositionStart}
            onCompositionEnd={source.onCompositionEnd}
          />
        </div>
        <Show when={props.onImageUpload}>
          <FileSelectionContext value={fileSelection}>
            <FileInput
              label={messages.addImages}
              ref={(node) => {
                picker = node
              }}
              accept={props.imageAccept ?? 'image/*'}
              maxFileSize={props.imageMaxFileSize}
              files={[]}
              multiple
              showFiles={false}
              disabled={imagePickerLocked()}
              readonly={field.readonly()}
              onFilesChange={() => {}}
            />
          </FileSelectionContext>
        </Show>
        <ImageUploadFeedback
          refocus={refocus}
          uploads={uploads}
          messages={messages}
          blocked={blocked()}
        />
        <Show when={imageNotice()}>
          <InlineAlert tone="warning" announce="polite">
            {messages.imageUploadPosition}
          </InlineAlert>
        </Show>
        <Show when={guardMessage()}>
          <InlineAlert tone="warning" announce="polite">
            {guardMessage()}
          </InlineAlert>
        </Show>
        <Input
          data-slot="markdown-editor-value"
          type="hidden"
          name={props.name}
          form={props.form}
          value={value()}
          disabled={field.disabled()}
          ref={(node) => {
            formValue = node
          }}
        />
      </FieldContext>
    </div>
  ))
}
