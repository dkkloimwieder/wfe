// Generated from built declarations by tests/consumers/generate.mjs.
// Resolve only public package exports through the workspace node_modules links.
import type {
  CheckedScreen,
  ResolvedScreen,
  resolveScreenBindings,
  ScreenActionBinding,
  ScreenBindingCatalog,
  ScreenDocument,
  ScreenError,
  ScreenField,
  ScreenFieldRenderer,
  ScreenFieldType,
  ScreenResult,
  ScreenSource,
  ScreenSourceField,
  ScreenValues,
  ScreenView,
  ScreenViewProps,
  validateScreenShape,
} from '@wfe/generator/screen'
import type { AllTyped, Assert } from '../assertions.js'

export type ExportedTypes = Assert<
  AllTyped<{
    CheckedScreen: CheckedScreen
    ResolvedScreen: ResolvedScreen
    resolveScreenBindings: typeof resolveScreenBindings
    ScreenActionBinding: ScreenActionBinding
    ScreenBindingCatalog: ScreenBindingCatalog
    ScreenDocument: ScreenDocument
    ScreenError: ScreenError
    ScreenField: ScreenField
    ScreenFieldRenderer: ScreenFieldRenderer
    ScreenFieldType: ScreenFieldType
    ScreenResult: ScreenResult<unknown>
    ScreenSource: ScreenSource
    ScreenSourceField: ScreenSourceField
    ScreenValues: ScreenValues
    ScreenView: typeof ScreenView
    ScreenViewProps: ScreenViewProps
    validateScreenShape: typeof validateScreenShape
  }>
>
