import { afterEach, beforeEach, expect, test, vi, describe } from 'vitest'
import { render, cleanup, screen } from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
import {
  Theme,
  DashboardShell,
  type ThemeDensity as RootDensity,
  LocaleProvider,
} from '@wfe/components'
import { type ThemeDensity, type ThemeProps } from '@wfe/components/theme'
import { useLocale } from '@wfe/components/locale'

describe('theme density', () => {
  beforeEach(() => {
    vi.stubGlobal('matchMedia', () => ({
      matches: false,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }))
  })
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  test('reactive density retains content and inherited dashboard metadata without changing nested themes', () => {
    const [density, setDensity] = createSignal<ThemeDensity>('default')
    const h = render(() => (
      <Theme density={density()} id="outer">
        <DashboardShell id="inherited">
          <input aria-label="Draft" defaultValue="Retained" />
        </DashboardShell>
        <DashboardShell id="explicit" density="comfortable">
          Explicit
        </DashboardShell>
        <Theme id="inner">
          <span>Nested</span>
        </Theme>
      </Theme>
    ))
    const input = h.getByRole('textbox')
    input.focus()
    const outer = h.container.querySelector('#outer')!
    expect(outer.getAttribute('data-ui-density')).toBe('default')
    expect(
      h.container.querySelector('#inherited')!.hasAttribute('data-ui-density'),
    ).toBe(false)
    for (const value of ['compact', 'comfortable', 'default'] as const) {
      setDensity(value)
      flush()
      expect(outer.getAttribute('data-ui-density')).toBe(value)
      expect(h.getByRole('textbox')).toBe(input)
      expect(document.activeElement).toBe(input)
      expect(
        h.container.querySelector('#explicit')!.getAttribute('data-ui-density'),
      ).toBe('comfortable')
      expect(
        h.container.querySelector('#inner')!.getAttribute('data-ui-density'),
      ).toBe('default')
    }
  })

  const rootDensity: RootDensity = 'default'
  const subpathDensity: ThemeDensity = rootDensity
  const supported: ThemeProps = { density: subpathDensity, children: null }
  // @ts-expect-error Theme density is a finite UI profile contract.
  const invalid: ThemeProps = { density: 'large', children: null }
  void [supported, invalid]
})

describe('locale', () => {
  function Settings(props: { label: string }) {
    const settings = useLocale()
    return (
      <output aria-label={props.label}>
        {settings.locale()}/{settings.dir()}
      </output>
    )
  }

  test('nested locale scopes inherit each setting independently and add no DOM wrapper', () => {
    const [locale, setLocale] = createSignal('de-DE')
    const { container } = render(() => (
      <LocaleProvider locale={locale()} dir="rtl">
        <Settings label="Outer" />
        <LocaleProvider dir="ltr">
          <Settings label="Direction override" />
        </LocaleProvider>
        <LocaleProvider locale="ja-JP">
          <Settings label="Locale override" />
        </LocaleProvider>
      </LocaleProvider>
    ))
    expect(container.children).toHaveLength(3)
    expect(screen.getByLabelText('Outer').textContent).toBe('de-DE/rtl')
    expect(screen.getByLabelText('Direction override').textContent).toBe(
      'de-DE/ltr',
    )
    expect(screen.getByLabelText('Locale override').textContent).toBe(
      'ja-JP/rtl',
    )
    setLocale('ar-EG')
    flush()
    expect(screen.getByLabelText('Direction override').textContent).toBe(
      'ar-EG/ltr',
    )
    expect(screen.getByLabelText('Locale override').textContent).toBe(
      'ja-JP/rtl',
    )
  })
})
