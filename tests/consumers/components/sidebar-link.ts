// Generated from built declarations by tests/consumers/generate.mjs.
// Resolve only public package exports through the workspace node_modules links.
import type {
  SidebarLink,
  SidebarLinkProps,
} from '@wfe/components/sidebar-link'
import type { AllTyped, Assert } from '../assertions.js'

export type ExportedTypes = Assert<
  AllTyped<{
    SidebarLink: typeof SidebarLink
    SidebarLinkProps: SidebarLinkProps
  }>
>
