// Generated from built declarations by tests/consumers/generate.mjs.
// Resolve only public package exports through the workspace node_modules links.
import type {
  Attachment,
  AttachmentAction,
  AttachmentList,
  AttachmentListProps,
} from '@wfe/components/attachment-list'
import type { AllTyped, Assert } from '../assertions.js'

export type ExportedTypes = Assert<
  AllTyped<{
    Attachment: Attachment
    AttachmentAction: AttachmentAction
    AttachmentList: typeof AttachmentList
    AttachmentListProps: AttachmentListProps
  }>
>
