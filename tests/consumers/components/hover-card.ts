// Generated from built declarations by tests/consumers/generate.mjs.
// Resolve only public package exports through the workspace node_modules links.
import type {
  HoverCard,
  HoverCardProps,
  HoverPreview,
  PreviewGroup,
} from '@wfe/components/hover-card'
import type { AllTyped, Assert } from '../assertions.js'

export type ExportedTypes = Assert<
  AllTyped<{
    HoverCard: typeof HoverCard
    HoverCardProps: HoverCardProps
    HoverPreview: typeof HoverPreview
    PreviewGroup: PreviewGroup
  }>
>
