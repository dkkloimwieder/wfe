import { inspectComposition } from '../internal/controlDiagnostics'
import {
  resolveFileInputMessages,
  fileInputMessages,
  type FileInputMessages,
} from './inputMessages'
import type { ControlDecorationProps } from '../internal/controlDecoration'
import {
  For,
  Show,
  createEffect,
  createMemo,
  createSignal,
  createUniqueId,
  merge,
  omit,
  onCleanup,
  useContext,
  untrack,
} from 'solid-js'
import type { JSX } from '@solidjs/web'
import { Button } from './NativeFields'
import { FieldContext } from '../internal/fieldContext'
import { FileSelectionContext } from '../internal/fileSelection'
import { useLocaleScope } from '../internal/locale'
import { styledClasses } from '../internal/classes'
import {
  callHandler,
  nativeEventProps,
  ownedElementEvents,
} from '../internal/events'
import { createNativeFormResetListener } from '../internal/formReset'

export type FileRejection = Readonly<{
  file: File
  reason: 'type' | 'size' | 'multiple'
}>
export type FileInputProps = Omit<
  JSX.InputHTMLAttributes<HTMLInputElement>,
  | 'accept'
  | 'type'
  | 'value'
  | 'defaultValue'
  | 'name'
  | 'children'
  | 'size'
  | 'onDrop'
  | 'onDragOver'
  | 'onDragLeave'
> &
  ControlDecorationProps & {
    onDrop?: JSX.HTMLAttributes<HTMLDivElement>['onDrop']
    onDragOver?: JSX.HTMLAttributes<HTMLDivElement>['onDragOver']
    onDragLeave?: JSX.HTMLAttributes<HTMLDivElement>['onDragLeave']
    accept?: string
    type?: never
    value?: never
    defaultValue?: never
    name?: never
    messages?: Partial<FileInputMessages>
    label: string
    files: readonly File[]
    onFilesChange: (files: File[]) => void
    onFilesRejected?: (rejections: readonly FileRejection[]) => void
    maxFileSize?: number
    invalid?: boolean
    browseLabel?: string
    /** Hide this list when an AttachmentList renders the same selection. */
    showFiles?: boolean
    removeLabel?: (file: File) => string
  }

/** Controlled file selection. Applications own file contents and submission. */
export function FileInput(props: FileInputProps) {
  const selection = useContext(FileSelectionContext)
  const composition = inspectComposition('FileInput', { name: true })
  const locale = useLocaleScope()
  const messages = resolveFileInputMessages(() =>
    merge(locale.fileInputMessages() ?? {}, props.messages ?? {}),
  )
  const field = useContext(FieldContext)
  const generated = `file-input-${createUniqueId()}`
  const id = () => props.id || field?.baseControlId() || generated
  field?.registerControl(id)
  const disabled = () => props.disabled ?? field?.disabled()
  const readonly = () => props.readonly ?? field?.readonly()
  const locked = () => Boolean(disabled() || readonly())
  const required = () => props.required ?? field?.required()
  const invalid = () => props.invalid ?? field?.invalid()
  const [feedback, setFeedback] = createSignal<
    Array<{ name: string; reason: FileRejection['reason'] }>
  >([])
  const [attempted, setAttempted] = createSignal(false)
  const [dragging, setDragging] = createSignal<boolean>((previous) =>
    locked() ? false : (previous ?? false),
  )
  const feedbackId = `${generated}-feedback`
  const [resetTarget, setResetTarget] = createSignal<HTMLInputElement>()
  let root: HTMLDivElement | undefined
  let input: HTMLInputElement | undefined
  let browse: HTMLButtonElement | undefined
  let alive = true
  const configuration = createMemo(() => {
    const max = props.maxFileSize
    if (max !== undefined && (!Number.isSafeInteger(max) || max < 0))
      throw new Error(
        'FileInput maxFileSize must be a nonnegative safe integer in bytes',
      )
    return {
      max,
      types: (props.accept ?? '')
        .split(',')
        .map((value) => value.trim().toLowerCase())
        .filter(Boolean),
    }
  })
  function reason(file: File) {
    const { max, types } = configuration()
    const matches =
      !types.length ||
      types.some((type) =>
        type.startsWith('.')
          ? file.name.toLowerCase().endsWith(type)
          : type.endsWith('/*')
            ? file.type.toLowerCase().startsWith(type.slice(0, -1))
            : file.type.toLowerCase() === type,
      )
    return !matches
      ? 'type'
      : max !== undefined && file.size > max
        ? 'size'
        : undefined
  }
  const validityIssue = createMemo(() => {
    configuration()
    if (locked()) return undefined
    if (required() && props.files.length === 0) return 'requiredError' as const
    if (!props.multiple && props.files.length > 1) return 'singleError' as const
    if (props.files.some((file) => reason(file)))
      return 'selectionError' as const
    return undefined
  })
  const validityMessage = () => {
    const issue = validityIssue()
    return issue ? messages[issue] : ''
  }
  const showValidity = () =>
    Boolean(validityIssue() && (attempted() || props.files.length))
  const invalidState = () => invalid() || showValidity()
  const validityId = `${generated}-validity`
  const interactionLocked = () =>
    locked() || Boolean(input?.matches(':disabled'))
  const describedBy = () =>
    [
      field?.describedBy(),
      props['aria-describedby'],
      required() ? `${generated}-required` : undefined,
      feedback().length ? feedbackId : undefined,
      showValidity() ? validityId : undefined,
    ]
      .filter(Boolean)
      .join(' ') || undefined
  function choose(files: File[], event: Event) {
    if (!alive || interactionLocked() || !files.length) return
    const accepted: File[] = []
    const rejected: FileRejection[] = []
    setAttempted(true)
    for (const file of files) {
      const why =
        !props.multiple && files.length > 1 ? 'multiple' : reason(file)
      if (why) rejected.push({ file, reason: why })
      else accepted.push(file)
    }
    setFeedback(
      rejected.map(({ file, reason }) => ({ name: file.name, reason })),
    )
    if (rejected.length) props.onFilesRejected?.(rejected)
    if (!alive || !accepted.length) return
    if (selection) selection.choose(accepted, event)
    else
      props.onFilesChange(
        props.multiple ? [...props.files, ...accepted] : accepted,
      )
  }
  function reset() {
    if (!alive) return
    setFeedback([])
    setAttempted(false)
    setDragging(false)
    if (!interactionLocked()) props.onFilesChange([])
  }
  createNativeFormResetListener(resetTarget, reset)
  createEffect(
    () => {
      const issue = validityIssue()
      return issue ? messages[issue] || fileInputMessages[issue] : ''
    },
    (message) => {
      input?.setCustomValidity(message)
    },
  )
  const fileDrag = (event: DragEvent) =>
    Boolean(event.dataTransfer?.types.includes('Files'))
  const dropHandlers = {
    onDragOver(
      event: DragEvent & { currentTarget: HTMLDivElement; target: Element },
    ) {
      const canceled = callHandler(event, props.onDragOver)
      if (!alive || !fileDrag(event)) return
      event.preventDefault()
      if (event.dataTransfer)
        event.dataTransfer.dropEffect =
          interactionLocked() || canceled ? 'none' : 'copy'
      setDragging(!interactionLocked() && !canceled)
    },
    onDragLeave(
      event: DragEvent & { currentTarget: HTMLDivElement; target: Element },
    ) {
      callHandler(event, props.onDragLeave)
      if (
        !(event.relatedTarget instanceof Node) ||
        !event.currentTarget.contains(event.relatedTarget)
      )
        setDragging(false)
    },
    onDrop(
      event: DragEvent & { currentTarget: HTMLDivElement; target: Element },
    ) {
      const canceled = callHandler(event, props.onDrop)
      if (!alive || !fileDrag(event)) return
      event.preventDefault()
      setDragging(false)
      if (!canceled && !interactionLocked())
        choose(Array.from(event.dataTransfer?.files ?? []), event)
    },
  }
  const dropEvents = ownedElementEvents(dropHandlers)

  // An editor can use this picker for file events on its own text surfaces.
  createEffect(
    () => selection?.target(),
    (target) => {
      if (!target) return
      function fromSurface(event: Event) {
        return !root?.contains(event.target as Node)
      }
      type SurfaceDrag = Parameters<typeof dropHandlers.onDrop>[0]
      function dragOver(event: DragEvent) {
        if (fromSurface(event))
          untrack(() => dropHandlers.onDragOver(event as SurfaceDrag))
      }
      function dragLeave(event: DragEvent) {
        if (fromSurface(event))
          untrack(() => dropHandlers.onDragLeave(event as SurfaceDrag))
      }
      function drop(event: DragEvent) {
        if (!fromSurface(event) || !fileDrag(event)) return
        event.stopPropagation()
        untrack(() => dropHandlers.onDrop(event as SurfaceDrag))
      }
      function paste(event: ClipboardEvent) {
        const files = Array.from(event.clipboardData?.files ?? [])
        if (!files.length || !fromSurface(event)) return
        event.preventDefault()
        event.stopPropagation()
        untrack(() => choose(files, event))
      }
      target.addEventListener('dragover', dragOver, true)
      target.addEventListener('dragleave', dragLeave, true)
      target.addEventListener('drop', drop, true)
      target.addEventListener('paste', paste, true)
      return () => {
        target.removeEventListener('dragover', dragOver, true)
        target.removeEventListener('dragleave', dragLeave, true)
        target.removeEventListener('drop', drop, true)
        target.removeEventListener('paste', paste, true)
      }
    },
  )
  const events = ownedElementEvents(
    merge(omit(props, 'onDrop', 'onDragOver', 'onDragLeave'), {
      onChange(
        event: Event & {
          currentTarget: HTMLInputElement
          target: HTMLInputElement
        },
      ) {
        try {
          if (
            !callHandler(
              event,
              props.onChange as JSX.EventHandlerUnion<HTMLInputElement, Event>,
            )
          )
            choose(Array.from(event.currentTarget.files ?? []), event)
        } finally {
          event.currentTarget.value = ''
        }
      },
      onInvalid(
        event: Event & {
          currentTarget: HTMLInputElement
          target: HTMLInputElement
        },
      ) {
        if (callHandler(event, props.onInvalid)) return
        event.preventDefault()
        setAttempted(true)
        if (!locked()) browse?.focus({ preventScroll: true })
      },
    }),
  )
  const attributes = omit(
    props,
    'messages',
    'id',
    'ref',
    'class',
    'style',
    'label',
    'files',
    'onFilesChange',
    'onFilesRejected',
    'maxFileSize',
    'invalid',
    'decoration',
    'browseLabel',
    'showFiles',
    'removeLabel',
    'disabled',
    'readonly',
    'required',
    'name',
    'type',
    'value',
    'defaultValue',
    ...nativeEventProps,
  )
  onCleanup(() => {
    alive = false
    input = undefined
    browse = undefined
  })
  return (
    <div
      data-slot="file-input-root"
      data-ui=""
      data-ui-control-surface=""
      data-ui-control-decoration={
        props.decoration === false ? 'none' : props.decoration
      }
      class={styledClasses('ui-file-input', props.class)}
      style={props.style}
      role="group"
      aria-label={props.label}
      data-disabled={disabled() ? '' : undefined}
      data-readonly={readonly() ? '' : undefined}
      data-invalid={invalidState() ? '' : undefined}
      data-dragging={dragging() ? '' : undefined}
      ref={[
        (node: HTMLDivElement) => {
          root = node
        },
        dropEvents,
      ]}
    >
      <input
        data-slot="file-input-input"
        {...attributes}
        id={id()}
        type="file"
        class="ui-file-picker"
        tabindex={-1}
        aria-label={props['aria-label'] ?? props.label}
        aria-describedby={describedBy()}
        aria-invalid={
          props['aria-invalid'] ?? (invalidState() ? 'true' : undefined)
        }
        accept={props.accept}
        multiple={props.multiple}
        disabled={locked()}
        ref={[
          (node: HTMLInputElement) => {
            input = node
            setResetTarget(node)
          },
          props.ref,
          events,
          composition,
        ]}
      />
      <Show when={required()}>
        <span
          data-slot="file-input-required"
          id={`${generated}-required`}
          class="ui-help"
        >
          {messages.required}
        </span>
      </Show>
      <div data-slot="file-input-actions" class="ui-file-actions">
        <Button
          data-slot="file-input-browse-button"
          ref={(node) => {
            browse = node
          }}
          disabled={locked()}
          aria-describedby={describedBy()}
          aria-invalid={invalidState() ? 'true' : undefined}
          onClick={() => {
            if (alive && !interactionLocked()) input?.click()
          }}
        >
          {props.browseLabel ??
            (props.multiple ? messages.chooseFiles : messages.chooseFile)}
        </Button>
        <span data-slot="file-input-drop-help" class="ui-help">
          {messages.dropHelp(Boolean(props.multiple))}
        </span>
      </div>
      <Show when={props.showFiles !== false}>
        <Show
          when={props.files.length}
          fallback={
            <p data-slot="file-input-empty" class="ui-help">
              {messages.noFiles}
            </p>
          }
        >
          <ul data-slot="file-input-list" class="ui-file-list">
            <For
              each={props.files.map((file, index) => ({ file, index }))}
              keyed={(entry) => entry.index}
            >
              {(entry) => (
                <li data-slot="file-input-item">
                  <span
                    data-slot="file-input-name"
                    class="ui-file-name"
                    data-ui-text="value"
                  >
                    {entry().file.name}
                  </span>
                  <span
                    data-slot="file-input-size"
                    class="ui-file-size"
                    data-ui-text="value"
                  >
                    {messages.fileSize(entry().file.size)}
                  </span>
                  <Button
                    data-slot="file-input-remove-button"
                    disabled={locked()}
                    aria-label={
                      props.removeLabel?.(entry().file) ??
                      messages.removeFile(entry().file)
                    }
                    onClick={() => {
                      if (!alive || interactionLocked()) return
                      browse?.focus({ preventScroll: true })
                      setFeedback([])
                      props.onFilesChange(
                        props.files.filter(
                          (_, index) => index !== entry().index,
                        ),
                      )
                    }}
                  >
                    {messages.remove}
                  </Button>
                </li>
              )}
            </For>
          </ul>
        </Show>
      </Show>
      <Show when={showValidity()}>
        <p data-slot="file-input-error" id={validityId} class="ui-field-error">
          {validityMessage()}
        </p>
      </Show>
      <div
        data-slot="file-input-feedback"
        id={feedbackId}
        class="ui-field-error"
        role="status"
        aria-live="polite"
      >
        <For each={feedback()}>
          {(entry) => (
            <p>
              <span data-ui-text="value">{entry.name}</span>:{' '}
              {entry.reason === 'multiple'
                ? messages.singleError
                : entry.reason === 'type'
                  ? messages.typeError
                  : messages.sizeError}
            </p>
          )}
        </For>
      </div>
    </div>
  )
}

export type { FileInputMessages } from './inputMessages'
