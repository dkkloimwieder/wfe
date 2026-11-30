import type { MarkdownNodeOf } from '../markdown/types'
import type { MarkdownLockedReason } from './types'

type RichAttributes = {
  align: NonNullable<MarkdownNodeOf<'table'>['align']>[number]
  alt: string
  autolink: boolean
  checked: boolean | null
  definition: string | null
  header: boolean
  identifier: string | null
  label: string | null
  lang: string | null
  level: MarkdownNodeOf<'heading'>['depth']
  meta: string | null
  order: number
  raw: string
  reason: MarkdownLockedReason
  referenceType: MarkdownNodeOf<'linkReference'>['referenceType'] | null
  sourceKey: number | null
  spread: boolean
  title: string | null
  url: string
}

/** Read an attribute declared by the Markdown schema on the given node or mark. */
export function richAttribute<Key extends keyof RichAttributes>(
  subject: { attrs: Readonly<Record<string, unknown>> },
  key: Key,
): RichAttributes[Key] {
  return subject.attrs[key] as RichAttributes[Key]
}
