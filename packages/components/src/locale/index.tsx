import { merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { LocaleContext, useLocale, useLocaleScope } from '../internal/locale'
import type { LocalePreferences } from '../internal/locale'
import type { FileInputMessages } from '../components/inputMessages'
import type { MarkdownEditorMessages } from '../markdown-editor/message-types'
import type { MarkdownMessages } from '../markdown/types'

export { useLocale }
export { resolveMessages } from '../internal/messages'
export type {
  LocalePreferences,
  LocaleSettings,
  TextDirection,
} from '../internal/locale'

export type LocaleProviderProps = LocalePreferences & {
  children?: JSX.Element
  fileInputMessages?: Partial<FileInputMessages>
  markdownEditorMessages?: Partial<MarkdownEditorMessages>
  markdownMessages?: Partial<MarkdownMessages>
}

/** Share optional formatting and reading direction defaults with descendant controls. */
export function LocaleProvider(props: LocaleProviderProps) {
  const parent = useLocaleScope()
  const settings = {
    locale: () => props.locale ?? parent.locale(),
    localizedDefaults: () =>
      props.locale !== undefined || parent.localizedDefaults(),
    dir: () => props.dir ?? parent.dir(),
    fileInputMessages: () =>
      merge(parent.fileInputMessages() ?? {}, props.fileInputMessages ?? {}),
    markdownEditorMessages: () =>
      merge(
        parent.markdownEditorMessages() ?? {},
        props.markdownEditorMessages ?? {},
      ),
    markdownMessages: () =>
      merge(parent.markdownMessages() ?? {}, props.markdownMessages ?? {}),
  }
  return <LocaleContext value={settings}>{props.children}</LocaleContext>
}
