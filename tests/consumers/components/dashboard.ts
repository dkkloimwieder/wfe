// Generated from built declarations by tests/consumers/generate.mjs.
// Resolve only public package exports through the workspace node_modules links.
import type {
  DashboardGrid,
  DashboardGridProps,
  DashboardHeaderActions,
  DashboardHeaderActionsProps,
  DashboardNavigation,
  DashboardPanel,
  DashboardPanelProps,
  DashboardShell,
  DashboardShellProps,
} from '@wfe/components/dashboard'
import type { AllTyped, Assert } from '../assertions.js'

export type ExportedTypes = Assert<
  AllTyped<{
    DashboardGrid: typeof DashboardGrid
    DashboardGridProps: DashboardGridProps
    DashboardHeaderActions: typeof DashboardHeaderActions
    DashboardHeaderActionsProps: DashboardHeaderActionsProps
    DashboardNavigation: DashboardNavigation
    DashboardPanel: typeof DashboardPanel
    DashboardPanelProps: DashboardPanelProps
    DashboardShell: typeof DashboardShell
    DashboardShellProps: DashboardShellProps
  }>
>
