import { For, Show, createUniqueId, onCleanup } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { createBlobUrl } from '../internal/blobUrl'
import { styledClasses, type ClassValue } from '../internal/classes'
import {
  iconFile,
  iconFileText,
  iconFilm,
  iconImage,
  iconEighthNote,
} from '../icons'
import { Avatar } from './Avatar'
import { Progress } from './Display'
import { Icon } from './Icon'
import { Button } from './NativeFields'
import { fileInputMessages } from './inputMessages'

export type Attachment = Readonly<
  {
    id: string | number
    file: File
  } & (
    | { state: 'idle' | 'done' }
    | { state: 'uploading'; progress: number }
    | { state: 'error'; message: string }
  )
>

export type AttachmentAction = {
  disabled: boolean
  request: () => void
}

export type AttachmentListProps = {
  items: readonly Attachment[]
  onRemove?: (item: Attachment) => boolean | void
  onRetry?: (item: Attachment) => boolean | void
  renderRemove?: (item: Attachment, action: AttachmentAction) => JSX.Element
  renderRetry?: (item: Attachment, action: AttachmentAction) => JSX.Element
  label?: string
  'aria-labelledby'?: string
  'aria-describedby'?: string
  emptyMessage?: string
  formatSize?: (bytes: number) => string
  disabled?: boolean
  readonly?: boolean
  invalid?: boolean
  class?: ClassValue
}

function typeIcon(type: string) {
  if (type.startsWith('image/')) return iconImage
  if (type.startsWith('text/')) return iconFileText
  if (type.startsWith('video/')) return iconFilm
  if (type.startsWith('audio/')) return iconEighthNote
  return iconFile
}

/** Controlled presentation for files and application-owned upload state. */
export function AttachmentList(props: AttachmentListProps) {
  let root: HTMLElement | undefined
  let disposed = false
  onCleanup(() => {
    disposed = true
  })
  const locked = () => Boolean(props.disabled || props.readonly)

  function remove(item: Attachment) {
    if (locked() || !props.onRemove || !root) return
    const index = props.items.findIndex((candidate) => candidate.id === item.id)
    if (index < 0) return
    const host = root
    const document = host.ownerDocument
    const active = document.activeElement
    const itemHadFocus = host
      .querySelectorAll('[data-slot="attachment-list-item"]')
      [index]?.contains(active)
    if (props.onRemove(item) === false || !itemHadFocus) return
    queueMicrotask(() => {
      if (
        disposed ||
        props.items.some((candidate) => candidate.id === item.id) ||
        (document.activeElement !== document.body &&
          document.activeElement !== active)
      )
        return
      const rows = host.querySelectorAll<HTMLElement>(
        '[data-slot="attachment-list-item"]',
      )
      const next = rows[Math.min(index, rows.length - 1)]
      const action = next?.querySelector<HTMLElement>(
        'button:not(:disabled), a[href], [tabindex="0"]',
      )
      ;(action ?? host).focus({ preventScroll: true })
    })
  }

  function Row(row: { item: Attachment }) {
    const file = () => row.item.file
    const url = createBlobUrl(() =>
      file().type.startsWith('image/') ? file() : undefined,
    )
    const filenameId = createUniqueId()
    const status = () => {
      const item = row.item
      if (item.state === 'error') return item.message
      if (item.state === 'uploading') return 'Uploading'
      if (item.state === 'done') return 'Complete'
      return 'Ready'
    }
    const requestRemove = () => remove(row.item)
    const requestRetry = () => {
      if (!locked() && row.item.state === 'error') props.onRetry?.(row.item)
    }
    return (
      <li data-slot="attachment-list-item" data-state={row.item.state}>
        <Avatar
          src={url()}
          alt=""
          fallback={<Icon glyph={typeIcon(file().type)} />}
        />
        <span
          id={filenameId}
          class="ui-file-name"
          data-ui-text="value"
          data-slot="attachment-list-name"
        >
          {file().name}
        </span>
        <span class="ui-file-size" data-ui-text="value">
          {(props.formatSize ?? fileInputMessages.fileSize)(file().size)}
        </span>
        <span
          class={row.item.state === 'error' ? 'ui-field-error' : 'ui-help'}
          role="status"
          data-slot="attachment-list-status"
        >
          {status()}
        </span>
        <Show when={props.onRetry && row.item.state === 'error'}>
          {props.renderRetry?.(row.item, {
            disabled: locked(),
            request: requestRetry,
          }) ?? (
            <Button
              type="button"
              aria-label={`Retry ${file().name}`}
              disabled={locked()}
              onClick={requestRetry}
            >
              Retry
            </Button>
          )}
        </Show>
        <Show when={props.onRemove}>
          {props.renderRemove?.(row.item, {
            disabled: locked(),
            request: requestRemove,
          }) ?? (
            <Button
              type="button"
              aria-label={fileInputMessages.removeFile(file())}
              disabled={locked()}
              onClick={requestRemove}
            >
              {fileInputMessages.remove}
            </Button>
          )}
        </Show>
        <Show when={row.item.state === 'uploading' ? row.item : undefined}>
          {(item) => (
            <Progress
              aria-labelledby={filenameId}
              max={100}
              value={item().progress}
            />
          )}
        </Show>
      </li>
    )
  }

  return (
    <section
      ref={(element) => {
        root = element
      }}
      class={styledClasses('ui-file-input ui-attachment-list', props.class)}
      data-ui=""
      data-slot="attachment-list"
      data-ui-control-surface=""
      data-disabled={props.disabled ? '' : undefined}
      data-readonly={props.readonly ? '' : undefined}
      data-invalid={props.invalid ? '' : undefined}
      role="group"
      aria-label={
        props['aria-labelledby'] ? undefined : (props.label ?? 'Attachments')
      }
      aria-labelledby={props['aria-labelledby']}
      aria-describedby={props['aria-describedby']}
      tabindex={-1}
    >
      <Show
        when={props.items.length}
        fallback={
          <p class="ui-help">{props.emptyMessage ?? 'No attachments'}</p>
        }
      >
        <ul class="ui-file-list" role="list">
          <For each={props.items} keyed={(item) => item.id}>
            {(item) => <Row item={item()} />}
          </For>
        </ul>
      </Show>
    </section>
  )
}
