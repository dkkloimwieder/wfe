import type { fromMarkdown } from 'mdast-util-from-markdown'
import type { ClassValue } from '../internal/classes'
import type { MarkdownDestination } from './urls'
import type { MarkdownLimit } from './limits'

export type { MarkdownLimit } from './limits'

export type MarkdownTree = ReturnType<typeof fromMarkdown>
export type MarkdownContent = MarkdownTree['children'][number]
export type MarkdownNode = MarkdownTree | MarkdownContent
export type MarkdownNodeOf<T extends MarkdownContent['type']> = Extract<
  MarkdownContent,
  { type: T }
>

export type TaskItem = MarkdownNodeOf<'listItem'> & {
  data?: { marker?: number }
}

export type MarkdownTaskChange = {
  origin: 'task'
  /** Zero-based UTF-16 index of the changed checkbox marker. */
  offset: number
  checked: boolean
}

export type MarkdownMessages = {
  displayLimit: (limit: MarkdownLimit) => string
  tableLabel: string
  imageLabel: string
  taskLabel: string
}

export type MarkdownViewProps = {
  /** The current accepted Markdown source. */
  value: string
  /** To accept a proposed tick, supply the new value. */
  onValueChange?: (next: string, change: MarkdownTaskChange) => void | false
  /** A trusted HTTP or HTTPS base for relative destinations. */
  baseUrl?: string
  /** Reject destinations that passed the built-in URL policy. */
  allowLink?: (destination: MarkdownDestination) => boolean
  /** Allow a vetted destination to load as an image. */
  allowImage?: (src: string) => boolean
  /** Supply a display source for an approved image, including a local object URL. */
  imageSource?: (src: string) => string | undefined
  /** Generate document-local IDs and resolve links to those headings. */
  anchors?: boolean
  /** Add levels to heading tags, up to h6. */
  headingOffset?: number
  disabled?: boolean
  readonly?: boolean
  invalid?: boolean
  dir?: 'ltr' | 'rtl' | 'auto'
  class?: ClassValue
}
