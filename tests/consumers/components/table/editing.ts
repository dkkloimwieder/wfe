// Generated from built declarations by tests/consumers/generate.mjs.
// Resolve only public package exports through the workspace node_modules links.
import type {
  editing,
  TableChoice,
  TableChoiceEditor,
  TableChoiceEditorProps,
} from '@wfe/components/table/editing'
import type { AllTyped, Assert } from '../../assertions.js'

export type ExportedTypes = Assert<
  AllTyped<{
    editing: typeof editing
    TableChoice: TableChoice
    TableChoiceEditor: typeof TableChoiceEditor
    TableChoiceEditorProps: TableChoiceEditorProps
  }>
>
