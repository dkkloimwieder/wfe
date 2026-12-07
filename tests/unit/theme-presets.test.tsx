import {
  presetDefaults,
  themePresets,
} from '../../packages/components/src/theme/tokens'
import { afterEach, beforeEach, expect, expectTypeOf, test, vi } from 'vitest'
import { cleanup, render } from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
import {
  Theme,
  resolveThemeTokens,
  themeAttributes,
  themeTokens,
} from '../../packages/components/src/theme/Theme'
import type { ThemeOptions } from '../../packages/components/src/theme/Theme'
import { DisclosureIndicator } from '../../packages/components/src/components/DisclosureIndicator'
import * as decorations from '../../packages/components/src/theme/decorations'
import { agentPreset } from '../../examples/generator/ExampleAppearance'

type Controller = ReturnType<typeof decorations.decorateActions>
const controllers: Array<{ node: HTMLDivElement; controller: Controller }> = []

beforeEach(() => {
  controllers.length = 0
  vi.spyOn(decorations, 'decorateActions').mockImplementation((node) => {
    const controller = { configure: vi.fn(), dispose: vi.fn() }
    controllers.push({ node, controller })
    return controller
  })
})
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

test('generator agent accepts registered presets and ignores unknown choices', () => {
  for (const preset of themePresets)
    expect(agentPreset('agent', `/?preset=${preset}`)).toBe(preset)
  expect(agentPreset('agent', '/?preset=unknown')).toBeUndefined()
  expect(agentPreset('form', '/?preset=clean')).toBeUndefined()
})

test('each older theme scope resets the Clean-only presentation tokens', () => {
  const clean = themeTokens({ preset: 'clean' })
  const cleanOnlyTokens = [
    '--ui-main-surface',
    '--ui-button-inverted-face',
    '--ui-popup-border',
    '--ui-inline-action-border-width',
    '--ui-flat-control-border-width',
    '--ui-field-rest-fill',
    '--ui-field-hover-surface',
    '--ui-field-child-fill',
    '--ui-field-error-text',
    '--ui-field-invalid-underline',
    '--ui-column-header-divider-width',
    '--ui-docked-container-border-width',
    '--ui-drawer-border-width',
    '--ui-schedule-control-tint',
    '--ui-inline-action-pressed-fill',
    '--ui-menu-item-fill',
    '--ui-menu-option-outline',
    '--ui-menu-keyboard-decoration',
    '--ui-menu-inline-inset',
    '--ui-sidebar-group-border',
    '--ui-sidebar-child-indent',
    '--ui-kanban-board-surface',
    '--ui-kanban-card-border-width',
    '--ui-badge-hover-fill',
  ] as const
  for (const token of cleanOnlyTokens) {
    expect(clean[token]).not.toBe('initial')
    for (const preset of themePresets.filter((id) => id !== 'clean'))
      expect(themeTokens({ preset })[token]).toBe('initial')
  }
})

test.each(['light', 'dark'] as const)(
  'Clean shares the canvas surface across main panels in %s mode',
  (mode) => {
    const options = { preset: 'clean', mode } as const
    const tokens = resolveThemeTokens(options)

    expect(themeTokens(options)['--ui-main-surface']).toBe(
      'var(--ui-canvas-surface)',
    )
    expect(tokens['--ui-main-surface']).toBe(tokens['--ui-surface-1'])
    expect(tokens['--ui-kanban-board-surface']).toBe(
      tokens['--ui-main-surface'],
    )
    expect(tokens['--ui-pane-surface']).toBe(tokens['--ui-surface-2'])
    expect(tokens['--ui-surface']).toBe(tokens['--ui-surface-2'])
    expect(tokens['--ui-popup-surface']).toBe(
      tokens[mode === 'light' ? '--ui-surface-2' : '--ui-surface-3'],
    )
  },
)

test('the public Clean defaults type permits callers to omit primary', () => {
  type CleanDefaults = typeof presetDefaults.clean
  expectTypeOf<Omit<CleanDefaults, 'primary'>>().toExtend<CleanDefaults>()
  expect(presetDefaults.clean.primary).toBe('blue')
})

test.each(['light', 'dark'] as const)(
  'Clean uses its Blue palette by default in %s mode',
  (mode) => {
    const options = { preset: 'clean', mode } as const
    const defaults = resolveThemeTokens(options)
    const blue = resolveThemeTokens({ ...options, primary: 'blue' })
    const neutral = resolveThemeTokens({ ...options, primary: 'neutral' })
    expect(themeAttributes(options).attributes).not.toHaveProperty(
      'data-ui-primary',
    )
    expect(defaults['--ui-primary']).toBe(blue['--ui-primary'])
    expect(defaults['--ui-on-primary']).toBe(blue['--ui-on-primary'])
    expect(defaults['--ui-primary']).not.toBe(defaults['--ui-text'])
    expect(neutral['--ui-primary']).toBe(neutral['--ui-text'])
    expect(neutral['--ui-chart-series-3']).toBe(blue['--ui-primary'])
    expect(defaults['--ui-chart-series-3']).toBe(defaults['--ui-text'])
    expect(blue['--ui-chart-series-3']).toBe(blue['--ui-text'])
    expect(defaults['--ui-chart-heatmap-4']).toBe(
      neutral['--ui-chart-heatmap-4'],
    )
  },
)

test('Clean monochrome uses ink by default and preserves an explicit Blue', () => {
  const options = { preset: 'clean', mode: 'monochrome' } as const
  const defaults = resolveThemeTokens(options)
  const neutral = resolveThemeTokens({ ...options, primary: 'neutral' })
  const blue = resolveThemeTokens({ ...options, primary: 'blue' })
  const lightBlue = resolveThemeTokens({
    ...options,
    mode: 'light',
    primary: 'blue',
  })
  expect(defaults['--ui-primary']).toBe(neutral['--ui-primary'])
  expect(defaults['--ui-on-primary']).toBe(neutral['--ui-on-primary'])
  expect(blue['--ui-primary']).toBe(lightBlue['--ui-primary'])
  expect(blue['--ui-on-primary']).toBe(lightBlue['--ui-on-primary'])
  expect(defaults['--ui-chart-series-3']).toBe('initial')
  expect(blue['--ui-chart-series-3']).toBe('initial')
})

test('Gantt resize focus follows the Clean focus ring and resets in older presets', () => {
  for (const mode of ['light', 'dark', 'monochrome'] as const)
    for (const primary of [undefined, 'blue', 'teal', 'neutral'] as const) {
      const options = { preset: 'clean', mode, primary } as const
      expect(themeTokens(options)['--ui-gantt-resize-focus']).toBe(
        'var(--ui-focus-ring)',
      )
      const tokens = resolveThemeTokens(options)
      expect(tokens['--ui-gantt-resize-focus']).toBe(tokens['--ui-focus-ring'])
    }
  for (const preset of themePresets.filter((preset) => preset !== 'clean'))
    expect(themeTokens({ preset })['--ui-gantt-resize-focus']).toBe('initial')
})

test.each(themePresets.filter((preset) => preset !== 'default'))(
  '%s does not initialize decoration work when mode or geometry changes',
  (preset) => {
    const [mode, setMode] =
      createSignal<NonNullable<ThemeOptions['mode']>>('light')
    const [rotation, setRotation] = createSignal(1)
    const h = render(() => (
      <Theme
        preset={preset}
        mode={mode()}
        decorationGeometry={{ rotationReduction: rotation() }}
      >
        <button type="button">
          Open <DisclosureIndicator />
        </button>
      </Theme>
    ))
    flush()
    expect(decorations.decorateActions).not.toHaveBeenCalled()
    expect(h.container.querySelector('pattern')).toBeNull()
    expect(h.container.querySelector('.ui-disclosure-decoration')).toBeNull()
    for (const next of ['dark', 'monochrome', 'light'] as const) {
      setMode(next)
      setRotation(2)
      flush()
      expect(decorations.decorateActions).not.toHaveBeenCalled()
    }
    expect(h.getByRole('button', { name: 'Open' })).toBeTruthy()
  },
)

test('preset changes retain the input and focus while starting and disposing decoration work', () => {
  const [preset, setPreset] =
    createSignal<NonNullable<ThemeOptions['preset']>>('vanilla')
  const h = render(() => (
    <Theme preset={preset()}>
      <input aria-label="Draft" defaultValue="Initial" />
      <button type="button">
        Open <DisclosureIndicator />
      </button>
    </Theme>
  ))
  const input = h.getByRole<HTMLInputElement>('textbox')
  input.value = 'Unsubmitted draft'
  input.focus()
  flush()
  expect(controllers).toHaveLength(0)

  setPreset('default')
  flush()
  expect(controllers).toHaveLength(1)
  expect(controllers[0]!.controller.configure).toHaveBeenCalled()
  expect(h.container.querySelector('.ui-disclosure-decoration')).not.toBeNull()
  expect(h.getByRole('textbox')).toBe(input)
  expect(input.value).toBe('Unsubmitted draft')
  expect(document.activeElement).toBe(input)

  setPreset('vanilla')
  flush()
  expect(controllers[0]!.controller.dispose).toHaveBeenCalledOnce()
  expect(h.container.querySelector('.ui-disclosure-decoration')).toBeNull()
  expect(h.container.querySelector('pattern')).toBeNull()
  expect(h.getByRole('textbox')).toBe(input)
  expect(input.value).toBe('Unsubmitted draft')
  expect(document.activeElement).toBe(input)

  setPreset('laser')
  flush()
  expect(controllers).toHaveLength(1)
  expect(h.getByRole('textbox')).toBe(input)
  expect(document.activeElement).toBe(input)
  expect(input.value).toBe('Unsubmitted draft')

  setPreset('default')
  flush()
  expect(controllers).toHaveLength(2)
  h.unmount()
  expect(controllers[0]!.controller.dispose).toHaveBeenCalledOnce()
  expect(controllers[1]!.controller.dispose).toHaveBeenCalledOnce()
})

test('nested themes own their disclosure markup and decoration controllers', () => {
  const [outer, setOuter] =
    createSignal<NonNullable<ThemeOptions['preset']>>('default')
  const h = render(() => (
    <Theme id="outer" preset={outer()}>
      <button type="button" aria-label="Outer">
        <DisclosureIndicator />
      </button>
      <Theme id="middle" preset="vanilla">
        <button type="button" aria-label="Middle">
          <DisclosureIndicator />
        </button>
        <Theme id="inner">
          <button type="button" aria-label="Inner">
            <DisclosureIndicator />
          </button>
        </Theme>
      </Theme>
    </Theme>
  ))
  flush()
  const glyph = (name: string) =>
    h.getByRole('button', { name }).querySelector('.ui-disclosure-decoration')
  expect(glyph('Outer')).not.toBeNull()
  expect(glyph('Middle')).toBeNull()
  expect(glyph('Inner')).not.toBeNull()
  expect(controllers.map(({ node }) => node.id).sort()).toEqual([
    'inner',
    'outer',
  ])
  const inner = controllers.find(({ node }) => node.id === 'inner')!
  const outerController = controllers.find(({ node }) => node.id === 'outer')!
  setOuter('vanilla')
  flush()
  expect(glyph('Outer')).toBeNull()
  expect(glyph('Middle')).toBeNull()
  expect(glyph('Inner')).not.toBeNull()
  expect(outerController.controller.dispose).toHaveBeenCalledOnce()
  expect(inner.controller.dispose).not.toHaveBeenCalled()
  expect(
    h.container.querySelector('#inner')!.getAttribute('data-ui-preset'),
  ).toBe('default')
})

test('an omitted preset preserves the default controller lifecycle', () => {
  const h = render(() => (
    <Theme>
      <button type="button">Action</button>
    </Theme>
  ))
  flush()
  expect(controllers).toHaveLength(1)
  expect(controllers[0]!.node.getAttribute('data-ui-preset')).toBe('default')
  h.unmount()
  expect(controllers[0]!.controller.dispose).toHaveBeenCalledOnce()
})
