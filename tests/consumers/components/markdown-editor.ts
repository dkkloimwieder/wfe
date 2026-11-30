// Generated from built declarations by tests/consumers/generate.mjs.
// Resolve only public package exports through the workspace node_modules links.
import type {
  MarkdownDraftState,
  MarkdownEditor,
  MarkdownEditorChange,
  MarkdownEditorHandle,
  MarkdownEditorMessages,
  MarkdownEditorMode,
  MarkdownEditorProps,
  MarkdownImageUpload,
  MarkdownImageUploadResult,
  MarkdownLockedReason,
} from '@wfe/components/markdown-editor'
import type { AllTyped, Assert } from '../assertions.js'

export type ExportedTypes = Assert<
  AllTyped<{
    MarkdownDraftState: MarkdownDraftState
    MarkdownEditor: typeof MarkdownEditor
    MarkdownEditorChange: MarkdownEditorChange
    MarkdownEditorHandle: MarkdownEditorHandle
    MarkdownEditorMessages: MarkdownEditorMessages
    MarkdownEditorMode: MarkdownEditorMode
    MarkdownEditorProps: MarkdownEditorProps
    MarkdownImageUpload: MarkdownImageUpload
    MarkdownImageUploadResult: MarkdownImageUploadResult
    MarkdownLockedReason: MarkdownLockedReason
  }>
>
