// Generated from built declarations by tests/consumers/generate.mjs.
// Resolve only public package exports through the workspace node_modules links.
import type {
  finishMarkdownImageUpload,
  MarkdownDestination,
  MarkdownLimit,
  MarkdownMessages,
  MarkdownTaskChange,
  MarkdownView,
  MarkdownViewProps,
} from '@wfe/components/markdown'
import type { AllTyped, Assert } from '../assertions.js'

export type ExportedTypes = Assert<
  AllTyped<{
    finishMarkdownImageUpload: typeof finishMarkdownImageUpload
    MarkdownDestination: MarkdownDestination
    MarkdownLimit: MarkdownLimit
    MarkdownMessages: MarkdownMessages
    MarkdownTaskChange: MarkdownTaskChange
    MarkdownView: typeof MarkdownView
    MarkdownViewProps: MarkdownViewProps
  }>
>
