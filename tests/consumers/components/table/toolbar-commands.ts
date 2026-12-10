// Generated from built declarations by tests/consumers/generate.mjs.
// Resolve only public package exports through the workspace node_modules links.
import type {
  nativeToolbarCommands,
  toolbarCommands,
} from '@wfe/components/table/toolbar-commands'
import type { AllTyped, Assert } from '../../assertions.js'

export type ExportedTypes = Assert<
  AllTyped<{
    nativeToolbarCommands: typeof nativeToolbarCommands
    toolbarCommands: typeof toolbarCommands
  }>
>
