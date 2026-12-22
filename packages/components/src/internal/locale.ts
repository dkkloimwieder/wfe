import { createContext, createSignal, onSettled, useContext } from 'solid-js'
import type { Accessor } from 'solid-js'
import type { FileInputMessages } from '../components/inputMessages'
import type { MarkdownEditorMessages } from '../markdown-editor/message-types'
import type { MarkdownMessages } from '../markdown/types'

export type TextDirection = 'ltr' | 'rtl'

export type LocalePreferences = {
  locale?: string
  dir?: TextDirection
}

export type LocaleSettings = {
  locale: Accessor<string | undefined>
  dir: Accessor<TextDirection | undefined>
}

type LocaleScope = LocaleSettings & {
  localizedDefaults: Accessor<boolean>
  fileInputMessages: Accessor<Partial<FileInputMessages> | undefined>
  markdownEditorMessages: Accessor<Partial<MarkdownEditorMessages> | undefined>
  markdownMessages: Accessor<Partial<MarkdownMessages> | undefined>
}

export const LocaleContext = createContext<LocaleScope>({
  locale: () => undefined,
  localizedDefaults: () => false,
  fileInputMessages: () => undefined,
  markdownMessages: () => undefined,
  markdownEditorMessages: () => undefined,
  dir: () => undefined,
})

/** Read the nearest locale and direction settings. An unset value is undefined. */
export function useLocale(): LocaleSettings {
  return useLocaleScope()
}

export function useLocaleScope() {
  return useContext(LocaleContext)
}

export function asTextDirection(
  value: string | false | null | undefined,
): TextDirection | undefined {
  const direction = typeof value === 'string' ? value.toLowerCase() : undefined
  return direction === 'ltr' || direction === 'rtl' ? direction : undefined
}

/** Read a browser language only for consumers that already default to it. */
export function browserLocale() {
  if (typeof navigator === 'undefined') return undefined
  return (
    navigator.language ||
    (navigator as Navigator & { userLanguage?: string }).userLanguage
  )
}

export function readElementDirection(
  element: Element | null | undefined,
): TextDirection | undefined {
  if (!element) return undefined
  const declared = element
    .closest('[dir="ltr" i], [dir="rtl" i], [dir="auto" i]')
    ?.getAttribute('dir')
    ?.toLowerCase()
  if (declared === 'ltr' || declared === 'rtl') return declared
  const computed =
    element.ownerDocument.defaultView?.getComputedStyle(element).direction
  return computed === 'rtl' ? 'rtl' : declared === 'auto' ? 'ltr' : undefined
}

export function getElementDirection(
  element: Element | null | undefined,
): TextDirection {
  return readElementDirection(element) ?? 'ltr'
}

/** Carry the trigger's reading settings across a portal boundary. */
export function createAnchorLocale(
  preferences: {
    locale?: string
    dir?: TextDirection | 'auto' | false | null
  } = {},
  fallbackAnchor?: () => Element | null | undefined,
) {
  const parent = useLocaleScope()
  const [anchor, setAnchor] = createSignal<HTMLElement | undefined>(undefined, {
    ownedWrite: true,
  })
  const [settled, setSettled] = createSignal(false)
  onSettled(() => {
    setSettled(true)
  })
  const preferredDir = () => preferences.dir ?? parent.dir()
  return {
    preferredDir,
    localizedDefaults: parent.localizedDefaults,
    fileInputMessages: parent.fileInputMessages,
    markdownMessages: parent.markdownMessages,
    markdownEditorMessages: parent.markdownEditorMessages,
    locale: () => preferences.locale ?? parent.locale(),
    dir: () => {
      return (
        asTextDirection(preferredDir()) ??
        (settled()
          ? readElementDirection(anchor() ?? fallbackAnchor?.())
          : undefined)
      )
    },
    anchor,
    setAnchor,
  }
}
