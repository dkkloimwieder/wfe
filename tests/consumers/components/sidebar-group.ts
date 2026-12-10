// Generated from built declarations by tests/consumers/generate.mjs.
// Resolve only public package exports through the workspace node_modules links.
import type {
  SidebarGroup,
  SidebarGroupProps,
} from '@wfe/components/sidebar-group'
import type { AllTyped, Assert } from '../assertions.js'

export type ExportedTypes = Assert<
  AllTyped<{
    SidebarGroup: typeof SidebarGroup
    SidebarGroupProps: SidebarGroupProps
  }>
>
