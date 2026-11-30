import type { ClassValue } from '../internal/classes'
import type { TextDirection } from '../internal/locale'
import type { MarkdownViewProps } from '../markdown/types'
import type { MarkdownEditorMode } from './message-types'

export type {
  MarkdownEditorMode,
  MarkdownEditorMessages,
  MarkdownLockedReason,
} from './message-types'

export type MarkdownEditorChange = {
  origin:
    | 'input'
    | 'composition'
    | 'command'
    | 'undo'
    | 'redo'
    | 'paste'
    | 'drop'
    | 'upload'
}

export type MarkdownDraftState = {
  marked: boolean
  pendingUploads: number
  failedUploads: number
}

export type MarkdownImageUploadResult =
  | { url: string }
  | { error: string; retry: (upload: MarkdownImageUpload) => void }

export type MarkdownImageUpload = {
  /** The identifier of the marker in the accepted draft. */
  id: string
  /** Report the upload result. Returns false when the editor did not apply it. */
  complete: (result: MarkdownImageUploadResult) => boolean
}

export type MarkdownEditorHandle = {
  /** Request Rich text mode and focus the first marked edit when it is visible. */
  focusMarked(): void
  /** Discard marked edits and keep the accepted Markdown. */
  discardMarked(): void
}

export type MarkdownEditorProps = Pick<
  MarkdownViewProps,
  | 'baseUrl'
  | 'allowLink'
  | 'allowImage'
  | 'imageSource'
  | 'disabled'
  | 'readonly'
  | 'invalid'
> & {
  /** The accepted Markdown. Pair with onValueChange to accept edits. */
  value?: string
  /** Initial Markdown for an uncontrolled editor and its native reset. */
  defaultValue?: string
  onValueChange?: (next: string, change: MarkdownEditorChange) => void | false
  /** The controlled editing mode. */
  mode?: MarkdownEditorMode
  defaultMode?: MarkdownEditorMode
  onModeChange?: (mode: MarkdownEditorMode) => void | false
  /** Start an application-owned upload for each accepted image. */
  onImageUpload?: (file: File, upload: MarkdownImageUpload) => void
  /** FileInput media types and extensions. Defaults to image/*. */
  imageAccept?: string
  /** Maximum image size in bytes. */
  imageMaxFileSize?: number
  onDraftChange?: (draft: MarkdownDraftState) => void
  /** Receives the editor handle after the client mounts. */
  controlsRef?: (handle: MarkdownEditorHandle) => void
  label?: string
  id?: string
  'aria-label'?: string
  'aria-labelledby'?: string
  'aria-describedby'?: string
  name?: string
  form?: string
  compact?: boolean
  dir?: TextDirection
  class?: ClassValue
}
