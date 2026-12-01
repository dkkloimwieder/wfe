import { createMemo, createProjection, createSignal, untrack } from 'solid-js'
import type { ThemePreset } from '@wfe/components/theme'
import {
  schemeIndex,
  useDemoAppearance,
} from '../../shared/settings/demoAppearance'
import type { AppearanceChoice } from '../../shared/settings/demoAppearance'
import { presetDefaults } from '../../shared/appearance/appearance'
import { galleryOverrides, readRoute } from './catalog'

export function useGalleryAppearance() {
  const [url, publishUrl] = createSignal(new URL(window.location.href))
  function setUrl(next: URL) {
    if (next.href !== untrack(url).href) publishUrl(next)
  }
  const appearance = useDemoAppearance()
  // Block section navigation changes the hash alone.
  const queryUrl = createMemo(url, {
    equals: (previous, next) => previous.search === next.search,
  })
  const overrides = createMemo(() => galleryOverrides(queryUrl()), {
    equals: (left, right) =>
      left.preset === right.preset && left.scheme === right.scheme,
  })
  const preset = () => overrides().preset ?? appearance.preset()
  const choice = (): AppearanceChoice => {
    const { scheme, preset } = overrides()
    // Earlier direct links used the preset's mode when they omitted the scheme.
    return (
      scheme ??
      appearance.savedScheme() ??
      (preset ? presetDefaults[preset].mode : 'system')
    )
  }
  const mode = () => appearance.resolveMode(choice())
  const route = createProjection(() =>
    readRoute(queryUrl(), { preset: preset(), scheme: schemeIndex[mode()] }),
  )

  function replaceUrl(change: (params: URLSearchParams) => void) {
    const next = new URL(window.location.href)
    change(next.searchParams)
    if (next.href !== window.location.href)
      window.history.replaceState(null, '', next)
    setUrl(next)
  }

  async function setPreset(value: ThemePreset) {
    if (await appearance.savePreset(value)) {
      replaceUrl((params) => {
        for (const key of ['preset', 'canvas', 'pane', 'content'])
          params.delete(key)
      })
    }
  }

  async function setChoice(value: AppearanceChoice) {
    if (value === 'monochrome') {
      replaceUrl((params) => params.set('scheme', '0'))
      return true
    }
    if (!(await appearance.saveScheme(value))) return false
    replaceUrl((params) => params.delete('scheme'))
    return true
  }

  return {
    url,
    setUrl,
    overrides,
    route: () => route,
    choice,
    mode,
    setPreset,
    setChoice,
    failure: appearance.failure,
  }
}

export type GalleryAppearance = ReturnType<typeof useGalleryAppearance>
