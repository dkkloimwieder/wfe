// Generated from built declarations by tests/consumers/generate.mjs.
// Resolve only public package exports through the workspace node_modules links.
import type {
  LocalePreferences,
  LocaleProvider,
  LocaleProviderProps,
  LocaleSettings,
  resolveMessages,
  TextDirection,
  useLocale,
} from '@wfe/components/locale'
import type { AllTyped, Assert } from '../assertions.js'

export type ExportedTypes = Assert<
  AllTyped<{
    LocalePreferences: LocalePreferences
    LocaleProvider: typeof LocaleProvider
    LocaleProviderProps: LocaleProviderProps
    LocaleSettings: LocaleSettings
    resolveMessages: typeof resolveMessages
    TextDirection: TextDirection
    useLocale: typeof useLocale
  }>
>
