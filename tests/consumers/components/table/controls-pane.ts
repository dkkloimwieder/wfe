// Generated from built declarations by tests/consumers/generate.mjs.
// Resolve only public package exports through the workspace node_modules links.
import type {
  controlsPane,
  ControlsPane,
  ControlsPaneProps,
  TableControlSection,
  TableControlsHandle,
  TablePaneBindings,
} from '@wfe/components/table/controls-pane'
import type { AllTyped, Assert } from '../../assertions.js'

export type ExportedTypes = Assert<
  AllTyped<{
    controlsPane: typeof controlsPane
    ControlsPane: typeof ControlsPane
    ControlsPaneProps: ControlsPaneProps
    TableControlSection: typeof TableControlSection
    TableControlsHandle: TableControlsHandle
    TablePaneBindings: TablePaneBindings
  }>
>
