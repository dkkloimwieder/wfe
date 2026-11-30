import type { MarkdownLimit } from '../markdown/limits'

export type MarkdownEditorMode = 'rich' | 'markdown'

export type ListKind = 'bullet' | 'numbered' | 'checklist'
export type Formatting =
  | 'bold'
  | 'italic'
  | ListKind
  | 'code'
  | 'indent'
  | 'outdent'
  | 'text'
  | 'h1'
  | 'h2'
  | 'h3'
export type TableCommand =
  | 'row-before'
  | 'row-after'
  | 'row-remove'
  | 'column-before'
  | 'column-after'
  | 'column-remove'

export type MarkdownEditorMessages = {
  modes: Readonly<Record<MarkdownEditorMode, string>>
  formatting: Readonly<Record<Formatting, string>>
  tableCommands: Readonly<Record<TableCommand, string>>
  editor: string
  mode: string
  modeUploadLocked?: string
  toolbar: string
  link: string
  image: string
  task: string
  heading: string
  table: string
  addImages: string
  uploadingImage: string
  imageUploadFailed: string
  imageUploadUnavailable: string
  imageUploadStale?: string
  imageUploadAddress: string
  imageUploadPosition: string
  retryImage: string
  editImage: string
  editLink: string
  linkDescription: string
  imageDescription: string
  linkText: string
  address: string
  apply: string
  removeImage: string
  removeLink: string
  cancel: string
  invalidAddress: string
  staleLink: string
  rejectedLink: string
  locked: string
  lockedReasons: Readonly<Record<MarkdownLockedReason, string>>
  emptyLink: string
  displayLimit: (limit: MarkdownLimit) => string
  pasteLimit: string
  editLimit: string
  markedInSource: string
  usedDefinition: string
  marked: string
}

export type MarkdownLockedReason =
  | 'raw HTML'
  | 'reference definition'
  | 'nested links'
  | 'unsupported syntax'
  | 'task marker'
  | 'display limit'
