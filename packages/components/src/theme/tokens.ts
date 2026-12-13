// Open Props samples. MIT, Copyright (c) 2021 Adam Argyle.
// License: ../styles/OPEN-PROPS-LICENSE
// Source: https://raw.githubusercontent.com/argyleink/open-props/f39ab7c377a0e047f930982e3611bbc95254a260/src/props.colors.js
// Source SHA-256: 9197aaccf67264fa1f4acc6c19504f3b79fa7c4c1d684af7e29368dcca4cf39f
// Accent and table-divider samples in palette.ts retain the provenance above.
//
// The theme token base. Every --ui-* token has one default here, and each
// preset, mode, density and application choice is a block of token values.
// scripts/theme-tokens.mjs writes these blocks to styles/tokens.css, and
// resolveThemeTokens applies the same blocks in TypeScript.
// This module imports values only from import-free modules, so Node can run it.
//
// Optional tokens. Sketchy leaves these unset, so each component keeps its
// resting paint. The plain presets can set them in their presentation blocks.
//   --ui-toggle-checked-surface, --ui-toggle-checked-border,
//   --ui-toggle-checked-text: checked checkbox, switch and radio paint.
//   --ui-switch-track, --ui-switch-thumb, --ui-switch-checked-thumb: switch parts.
//   --ui-textarea-radius: multi-line field corners.
import type { PaletteColor, SurfaceScheme, PaletteRoles } from './palette'

export type TokenPreset = keyof typeof presetDefaults
export type TokenMode = 'light' | 'dark' | 'monochrome'
export type TokenDensity = 'default' | 'compact' | 'comfortable'
export type TokenLevel = 0 | 1 | 2 | 3
const paletteRoles = ['primary', 'secondary', 'accent'] as const
type PaletteRole = (typeof paletteRoles)[number]
export const colorRoles = ['neutral', ...paletteRoles] as const
export type ColorRole = (typeof colorRoles)[number]
export type TokenDecorationColor = ColorRole
export type TokenInputDecoration = 'none' | TokenDecorationColor

/** The application choices that select token blocks. */
export type TokenChoices = {
  preset: TokenPreset
  mode: TokenMode
  density: TokenDensity
  primary?: string
  secondary?: string
  accent?: string
  canvas?: TokenLevel
  pane?: TokenLevel
  content?: TokenLevel
  rowDivider?: TokenLevel
  columnDivider?: TokenLevel
  dotColor?: TokenDecorationColor
  borderColor?: TokenDecorationColor
  inputDecoration?: TokenInputDecoration
}

/** A block applies when every listed choice matches. `null` means unset. */
export type TokenCondition = {
  preset?: TokenPreset | readonly TokenPreset[]
  mode?: TokenMode
  density?: TokenDensity
  primary?: string | null
  secondary?: string
  accent?: string
  canvas?: TokenLevel
  pane?: TokenLevel
  content?: TokenLevel
  rowDivider?: TokenLevel
  columnDivider?: TokenLevel
  dotColor?: TokenDecorationColor
  borderColor?: TokenDecorationColor
  inputDecoration?: TokenInputDecoration
}
export type TokenBlock = {
  title: string
  when: TokenCondition
  tokens: Readonly<Record<string, string>>
}

/** Data attribute for each choice. Theme writes these on its root. */
export const tokenAttributes: Record<keyof TokenChoices, string> = {
  preset: 'data-ui-preset',
  mode: 'data-ui-mode',
  density: 'data-ui-density',
  primary: 'data-ui-primary',
  secondary: 'data-ui-secondary',
  accent: 'data-ui-accent',
  canvas: 'data-ui-canvas',
  pane: 'data-ui-pane',
  content: 'data-ui-content',
  rowDivider: 'data-ui-row-divider',
  columnDivider: 'data-ui-column-divider',
  dotColor: 'data-ui-dot-color',
  borderColor: 'data-ui-border-color',
  inputDecoration: 'data-ui-input-decoration',
}

export type TokenSources = {
  schemes: readonly SurfaceScheme[]
  primaryColors: readonly PaletteColor[]
  secondaryColors: readonly PaletteColor[]
  accentColors: readonly PaletteColor[]
  roles: PaletteRoles
  densities: Readonly<
    Record<
      'compact' | 'comfortable',
      {
        rowHeight: number
        controlHeight: number
        headerHeight: number
        fontSize: number
        smallFontSize: number
        cellPaddingY: number
        cellPaddingX: number
        controlPaddingY: number
        gap: number
      }
    >
  >
}

export const paletteColorName = (color: PaletteColor) =>
  color.name.toLowerCase().replaceAll(' ', '-')

/** Black or white text for a filled color, by relative luminance. */
export function contrastText(color: string) {
  const channels = color
    .slice(1)
    .match(/../g)!
    .map((part) => {
      const value = parseInt(part, 16) / 255
      return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
    })
  const luminance =
    channels[0]! * 0.2126 + channels[1]! * 0.7152 + channels[2]! * 0.0722
  return luminance > 0.179 ? '#000000' : '#ffffff'
}

const cleanSchemes = {
  // Light canvas, white panes and content, then the row and menu fill.
  // Surface 4 stays between the canvas and surface 3.
  light: ['#eeeeed', '#ffffff', '#fafafa', '#f4f4f3'],
  dark: ['#121211', '#1a1a19', '#212120', '#282827'],
  monochrome: ['#ffffff', '#ffffff', '#ffffff', '#ffffff'],
} as const

/** Plain preset surfaces. Vanilla surfaces 2 to 4 use 98.5% of the Sketchy channels. */
export const presetSchemes = {
  vanilla: {
    light: ['#ffffff', '#f8f8f9', '#f1f1f1', '#e2e2e2'],
    dark: ['#171717', '#1b1b1b', '#252525', '#3f3f3f'],
    monochrome: ['#ffffff', '#ffffff', '#ffffff', '#ffffff'],
  },
  laser: {
    light: ['#edf2fb', '#ffffff', '#e3ebf7', '#c6d3e6'],
    dark: ['#050505', '#0b0b0b', '#121b2b', '#222d43'],
    monochrome: ['#ffffff', '#ffffff', '#ffffff', '#ffffff'],
  },
  clean: cleanSchemes,
  // Temporary comparison preset. Surface order: UI SDK canvas, background, card, muted.
  'clean-alt': {
    light: ['#f8f8f8', '#ffffff', '#ffffff', '#f5f5f5'],
    dark: ['#101010', '#0a0a0a', '#171717', '#262626'],
    monochrome: cleanSchemes.monochrome,
  },
} as const

const cleanDefaults = {
  mode: 'light',
  decoration: false,
  glow: false,
  layers: { canvas: 0, pane: 1, content: 1 },
} as const

const cleanPrimary = 'blue'
const publicCleanDefaults: typeof cleanDefaults & {
  readonly primary?: typeof cleanPrimary
} = { ...cleanDefaults, primary: cleanPrimary }

/** Default choices per preset. Explicit choices override them. */
export const presetDefaults = {
  default: {
    mode: 'light',
    decoration: true,
    glow: false,
    layers: { canvas: 0, pane: 2, content: 1 },
  },
  vanilla: {
    mode: 'light',
    decoration: false,
    glow: false,
    layers: { canvas: 1, pane: 0, content: 0 },
  },
  laser: {
    mode: 'dark',
    decoration: false,
    glow: true,
    layers: { canvas: 0, pane: 1, content: 1 },
  },
  clean: publicCleanDefaults,
  'clean-alt': {
    ...publicCleanDefaults,
    layers: { ...cleanDefaults.layers, content: 2 },
  },
} as const

const cleanPresets = ['clean', 'clean-alt'] as const

export const themePresets = Object.keys(
  presetDefaults,
) as readonly TokenPreset[]

const surfaces = (values: readonly string[]) =>
  Object.fromEntries(values.map((value, i) => [`--ui-surface-${i + 1}`, value]))
const dividers = (values: readonly string[]) =>
  Object.fromEntries(values.map((value, i) => [`--ui-divider-${i + 1}`, value]))

// Palette steps that need more contrast on Clean surfaces and hover fills.
const cleanPalette: Readonly<
  Record<string, Partial<Pick<PaletteColor, 'light' | 'dark'>>>
> = {
  blue: { light: '#145b9d' },
  teal: { light: '#087756' },
  green: { light: '#257735' },
  violet: { dark: '#aa8efb' },
  orange: { light: '#af4905' },
  yellow: { light: '#81640d' },
  'light-blue': { light: '#416c8d' },
  'dark-blue': { dark: '#49a5f2' },
}

function paletteTokens(role: PaletteRole, color: PaletteColor) {
  return {
    [`--ui-${role}-light`]: color.light,
    [`--ui-${role}-dark`]: color.dark,
    [`--ui-on-${role}-light`]: contrastText(color.light),
    [`--ui-on-${role}-dark`]: contrastText(color.dark),
  }
}

function modeColorTokens(mode: 'light' | 'dark') {
  return Object.fromEntries(
    paletteRoles.flatMap((role) => [
      [`--ui-${role}`, `var(--ui-${role}-${mode})`],
      [`--ui-on-${role}`, `var(--ui-on-${role}-${mode})`],
    ]),
  )
}

/** Every token block in cascade order. Later blocks win. */
export function tokenBlocks(source: TokenSources): TokenBlock[] {
  const surfaceDividers = dividers(
    [1, 2, 3, 4].map((n) => `var(--ui-surface-${n})`),
  )
  const plain = themePresets.filter(
    (preset) => !presetDefaults[preset].decoration,
  )
  const [mono, light, dark] = source.schemes as [
    SurfaceScheme,
    SurfaceScheme,
    SurfaceScheme,
  ]
  const blue = source.primaryColors[1]!
  const yellow = source.secondaryColors.find((c) => c.name === 'Yellow')!
  const darkBlue = source.secondaryColors.find((c) => c.name === 'Dark blue')!
  const roleDefaults = { primary: blue, secondary: darkBlue, accent: yellow }
  const roles = source.roles
  const blocks: TokenBlock[] = [
    {
      title: 'Base: Sketchy, light mode, default density',
      when: {},
      tokens: {
        // Typography
        '--ui-font-family': '"Fira Code Variable", ui-monospace, monospace',
        '--ui-font-size': '12px',
        '--ui-small-font-size': '12px',
        '--ui-line-height': '1.625',
        '--ui-control-line-height': '16px',
        '--ui-label-line-height': '12px',
        '--ui-label-weight': '500',
        '--ui-heading-font-size': '14px',
        '--ui-heading-line-height': '20px',
        '--ui-heading-weight': '600',
        '--ui-sidebar-heading-weight': '500',
        '--ui-kanban-heading-weight': '500',
        '--ui-button-font-weight': '500',
        '--ui-system-text-transform': 'uppercase',
        // Sizing
        '--ui-row-height': '32px',
        '--ui-header-height': '22px',
        '--ui-control-height': '32px',
        '--ui-table-control-height': '26px',
        '--ui-field-max-width': '30rem',
        '--ui-form-max-width': '30rem',
        '--ui-tree-row-min-height': '30px',
        '--ui-tree-toggle-size': '24px',
        '--ui-tree-symbol-size': '12px',
        '--ui-tree-indent': '20px',
        '--ui-icon-stroke-width': '1',
        '--ui-clear-icon-size': '14px',
        '--ui-connector-stroke-width': '1.5',
        // Spacing
        '--ui-gap': '8px',
        // Space between panels equals the space around them.
        '--ui-field-gap': 'var(--ui-layout-inset)',
        // Side regions: one token for the region edge and between its panels.
        '--ui-region-gap': 'var(--ui-gap)',
        '--ui-layout-inset': '16px',
        '--ui-control-padding-x': '10px',
        '--ui-control-padding-y': '4px',
        '--ui-input-padding-x': '10px',
        '--ui-cell-padding-x': '8px',
        '--ui-cell-padding-y': '6px',
        // Borders and radius
        '--ui-border-width': '1px',
        '--ui-control-border-width': 'var(--ui-border-width)',
        '--ui-inline-action-border-width': 'initial',
        '--ui-flat-control-border-width': 'initial',
        '--ui-field-panel-border': 'initial',
        '--ui-field-rest-fill': 'initial',
        '--ui-field-hover-surface': 'initial',
        '--ui-field-rest-tint': 'initial',
        '--ui-field-hover-tint': 'initial',
        '--ui-field-child-fill': 'initial',
        '--ui-field-error-text': 'initial',
        '--ui-slider-thumb-fill': 'initial',
        '--ui-slider-invalid-thumb-fill': 'initial',
        '--ui-slider-disabled-thumb-fill': 'initial',
        '--ui-action-invalid-shadow': 'initial',
        '--ui-field-open-fill': 'initial',
        '--ui-file-drag-outline': 'initial',
        '--ui-field-outline-color': 'initial',
        '--ui-column-header-divider-width': 'initial',
        '--ui-schedule-control-tint': 'initial',
        '--ui-schedule-control-hover': 'initial',
        '--ui-schedule-focus-width': 'initial',
        '--ui-critical-schedule-color': 'initial',
        '--ui-docked-container-border-width': 'initial',
        '--ui-panel-border': 'initial',
        '--ui-drawer-border-width': 'initial',
        '--ui-diagram-canvas-fill': 'initial',
        '--ui-divider-width': 'var(--ui-border-width)',
        '--ui-radius': '0px',
        '--ui-control-radius': 'var(--ui-radius)',
        '--ui-popup-radius': 'var(--ui-radius)',
        '--ui-panel-radius': 'var(--ui-radius)',
        '--ui-radio-radius': 'var(--ui-control-radius)',
        '--ui-checkbox-radius': 'var(--ui-control-radius)',
        '--ui-switch-radius': 'var(--ui-control-radius)',
        // Surfaces
        ...surfaces(light.surfaces),
        ...dividers(roles.lightDividers),
        '--ui-color-scheme': 'light',
        '--ui-canvas-surface': 'var(--ui-surface-1)',
        '--ui-main-surface': 'initial',
        '--ui-pane-surface': 'var(--ui-surface-3)',
        '--ui-surface': 'var(--ui-surface-2)',
        '--ui-muted-surface': 'var(--ui-surface)',
        '--ui-skeleton-surface': 'var(--ui-surface-3)',
        '--ui-popup-surface': 'var(--ui-surface)',
        '--ui-control-surface': 'var(--ui-surface)',
        '--ui-highlight': 'var(--ui-surface-3)',
        '--ui-control-hover': 'var(--ui-control-surface)',
        '--ui-overlay': 'rgb(0 0 0 / 40%)',
        // Text
        '--ui-text': light.text[0],
        '--ui-muted-text': light.text[1],
        '--ui-chart-muted-text': 'initial',
        '--ui-chart-series-2': 'initial',
        '--ui-chart-series-3': 'initial',
        '--ui-chart-series-4': 'initial',
        '--ui-chart-series-5': 'initial',
        '--ui-chart-heatmap-1': 'initial',
        '--ui-chart-heatmap-2': 'initial',
        '--ui-chart-heatmap-3': 'initial',
        '--ui-chart-heatmap-4': 'initial',
        '--ui-heading-color':
          'color-mix(in srgb, var(--ui-text) 80%, var(--ui-muted-text))',
        '--ui-sidebar-neutral': 'var(--ui-text)',
        // Borders
        '--ui-border': 'var(--ui-surface-4)',
        '--ui-control-border': 'var(--ui-border)',
        '--ui-button-border': 'var(--ui-control-border)',
        '--ui-neutral-button-border':
          'var(--ui-button-color, var(--ui-button-border))',
        '--ui-table-row-divider': 'var(--ui-divider-2)',
        '--ui-table-column-divider': 'var(--ui-divider-2)',
        // Color and status
        ...Object.fromEntries(
          paletteRoles.flatMap((role) =>
            Object.entries(paletteTokens(role, roleDefaults[role])),
          ),
        ),
        ...modeColorTokens('light'),
        '--ui-sidebar-primary': 'var(--ui-primary)',
        '--ui-button-color': 'var(--ui-primary)',
        '--ui-button-on-color': 'var(--ui-on-primary)',
        '--ui-button-inverted-face': 'initial',
        ...Object.fromEntries(
          paletteRoles.flatMap((role) => [
            [`--ui-${role}-hover`, `var(--ui-${role})`],
            [`--ui-${role}-inverted-hover`, `var(--ui-on-${role})`],
          ]),
        ),
        '--ui-success': '#37734c',
        '--ui-warning-surface': '#fff7d9',
        '--ui-warning-text': '#765200',
        '--ui-warning-border': '#a78d4d',
        '--ui-error': '#9d251e',
        // Focus
        '--ui-focus-ring': roles.lightRing,
        '--ui-gantt-resize-focus': 'initial',
        '--ui-focus-width': '1px',
        '--ui-focus-offset': '0px',
        // States. The muted surface is the sunken surface of disabled and read-only fields.
        // Every preset dims disabled controls with this one opacity.
        '--ui-disabled-opacity': '0.5',
        '--ui-disabled-fill': 'var(--ui-surface-4)',
        '--ui-disabled-fill-text': 'var(--ui-muted-text)',
        // Disabled foreground: text and borders mixed toward the surface at the ratio
        // above. Backgrounds stay opaque, so no layer shows through a disabled control.
        '--ui-disabled-text':
          'color-mix(in srgb, var(--ui-text) calc(var(--ui-disabled-opacity) * 100%), var(--ui-surface))',
        '--ui-disabled-primary':
          'color-mix(in srgb, var(--ui-primary) calc(var(--ui-disabled-opacity) * 100%), var(--ui-surface))',
        '--ui-disabled-border':
          'color-mix(in srgb, var(--ui-control-border) calc(var(--ui-disabled-opacity) * 100%), var(--ui-surface))',
        // Shadows
        '--ui-panel-shadow': 'none',
        '--ui-popup-shadow': 'none',
        '--ui-laser-inset-glow-strength': '0.6',
        '--ui-laser-guide-visibility': '0',
        // Default-tone outline buttons: 100% uses the button color, 0% the neutral text and border.
        '--ui-outline-primary-weight': '100%',
        '--ui-action-hover-fill': 'none',
        '--ui-selection-outline-style': 'initial',
        '--ui-selection-focus-decoration': 'initial',
        '--ui-tab-selected-surface': 'initial',
        '--ui-tab-selected-text': 'initial',
        '--ui-tab-selected-image': 'initial',
        '--ui-popup-border': 'initial',
        '--ui-inline-action-surface': 'initial',
        '--ui-inline-action-state-shadow': 'initial',
        '--ui-inline-action-tone-weight': 'initial',
        '--ui-inline-action-pressed-fill': 'initial',
        '--ui-table-header-action-fill': 'initial',
        '--ui-table-header-action-padding': 'initial',
        '--ui-table-header-chevron': 'initial',
        '--ui-table-header-choice-icon-display': 'initial',
        '--ui-table-sort-pointer-ring': 'initial',
        '--ui-table-sort-pointer-fill': 'initial',
        '--ui-table-row-interaction-fill': 'initial',
        '--ui-table-row-hover-outline': 'initial',
        '--ui-table-row-focus-outline': 'initial',
        '--ui-table-row-focus-outline-offset': 'initial',
        '--ui-menu-item-fill': 'initial',
        '--ui-menu-item-text': 'initial',
        '--ui-menu-item-image': 'initial',
        '--ui-menu-item-shadow': 'initial',
        '--ui-menu-item-radius': 'initial',
        '--ui-menu-item-border-width': 'initial',
        '--ui-menu-option-outline': 'initial',
        '--ui-menu-keyboard-decoration': 'initial',
        '--ui-menu-inline-inset': 'initial',
        '--ui-menu-surface-bleed': 'initial',
        '--ui-sidebar-group-border': 'initial',
        '--ui-sidebar-child-indent': 'initial',
        '--ui-sidebar-focus-offset': 'initial',
        '--ui-kanban-board-surface': 'initial',
        '--ui-kanban-card-border-width': 'initial',
        '--ui-action-pressed-overlay': 'initial',
        '--ui-badge-hover-fill': 'initial',
        '--ui-badge-tint': 'initial',
        '--ui-badge-success-text': 'initial',
        '--ui-badge-warning-text': 'initial',
        '--ui-badge-error-text': 'initial',
        '--ui-choice-hover-fill': 'initial',
        '--ui-choice-hover-text-shadow': 'none',
        '--ui-choice-selected-fill': 'var(--ui-highlight)',
        '--ui-choice-row-hover-surface': 'initial',
        '--ui-choice-row-outline-style': 'initial',
        '--ui-choice-label-surface': 'initial',
        '--ui-choice-label-text': 'initial',
        '--ui-field-frame-focus-offset': 'initial',
        '--ui-choice-selected-row-surface': 'initial',
        '--ui-choice-selected-row-text': 'initial',
        '--ui-option-selected-surface': 'initial',
        '--ui-option-selected-text': 'initial',
        '--ui-field-hover-fill': 'var(--ui-action-hover-fill)',
        '--ui-field-hover-overlay': 'transparent',
        '--ui-state-invalid-shadow':
          'inset 0 0 0 var(--ui-border-width) var(--ui-error)',
        '--ui-invalid-decoration-color': 'var(--ui-error)',
        '--ui-invalid-decoration-opacity': '1',
        '--ui-state-readonly-shadow':
          'inset 0 0 0 var(--ui-border-width) var(--ui-muted-text)',
        '--ui-state-open-shadow':
          '0 0 0 var(--ui-border-width) var(--ui-primary)',
        '--ui-action-hover-shadow': '0 0 transparent',
        '--ui-state-selected-shadow':
          'inset 0 0 0 var(--ui-border-width) var(--ui-primary)',
        '--ui-action-outline-opacity': '100%',
        // Glyphs and choice lists
        '--ui-disclosure-overflow': 'visible',
        '--ui-disclosure-width': '10.5px',
        '--ui-disclosure-height': '15.75px',
        '--ui-caret-width': '6px',
        '--ui-sort-indicator-gap': '2px',
        '--ui-sort-indicator-hover-fill': 'initial',
        '--ui-listbox-padding': '6px',
        '--ui-option-margin-y': '2px',
        // Sketchy decoration
        '--ui-neutral-dot-color': light.text[1],
        '--ui-neutral-border-color': light.text[1],
        '--ui-decoration-dot-color': 'var(--ui-neutral-dot-color)',
        '--ui-decoration-border-color': 'var(--ui-neutral-border-color)',
        '--ui-decoration-dot-opacity': '50%',
        '--ui-decoration-border-opacity': '100%',
        '--ui-action-dot-visibility': '0%',
        '--ui-decoration-border':
          'color-mix(in srgb, var(--ui-decoration-border-color) var(--ui-decoration-border-opacity), transparent)',
        // decoration.css defines the one dot pattern; the canvas reads it. Without
        // decoration the pattern is unset, so the canvas has no dots.
        '--ui-canvas-pattern': 'var(--ui-dot-pattern)',
        // An absolute size keeps the dot spacing equal on every surface.
        '--ui-canvas-pattern-size':
          'calc(var(--ui-font-size) * 0.3) calc(var(--ui-font-size) * 0.3)',
        '--ui-input-decoration-display': 'block',
        '--ui-input-disclosure-arrow-visibility': 'hidden',
        '--ui-input-decoration-dot-color': 'var(--ui-neutral-dot-color)',
        '--ui-input-decoration-border-color': 'var(--ui-neutral-border-color)',
        // Optional tokens: unset in Sketchy, reset at every root.
        '--ui-toggle-checked-surface': 'initial',
        '--ui-toggle-checked-border': 'initial',
        '--ui-toggle-checked-text': 'initial',
        '--ui-checkbox-checked-fill': 'initial',
        '--ui-checkbox-checked-mark': 'initial',
        '--ui-checkbox-checked-shadow': 'initial',
        '--ui-popup-caret-display': 'initial',
        '--ui-popup-caret-fallback-display': 'contents',
        '--ui-popup-caret-fill': 'initial',
        '--ui-popup-caret-background-size': 'initial',
        '--ui-popup-caret-grid-area': 'initial',
        '--ui-popup-caret-legacy-content': 'initial',
        '--ui-details-caret-content': 'initial',
        '--ui-details-marker-content': 'initial',
        '--ui-switch-track': 'initial',
        '--ui-switch-thumb': 'initial',
        '--ui-switch-checked-thumb': 'initial',
        '--ui-textarea-radius': 'initial',
        // Compatibility aliases. Components read the canonical token on the right.
        '--ui-subtle-text': 'var(--ui-muted-text)',
        '--ui-hover': 'var(--ui-highlight)',
        '--ui-divider': 'var(--ui-border)',
        '--ui-focus': 'var(--ui-focus-ring)',
        '--ui-field-focus-border': 'var(--ui-focus-ring)',
        '--ui-selection': 'var(--ui-primary)',
        '--ui-text-selection-background': 'initial',
        '--ui-text-selection-color': 'initial',
        '--ui-on-selection': 'var(--ui-on-primary)',
      },
    },
    {
      title: 'Dark mode',
      when: { mode: 'dark' },
      tokens: {
        ...surfaces(dark.surfaces),
        ...dividers(roles.darkDividers),
        '--ui-color-scheme': 'dark',
        '--ui-control-surface':
          'color-mix(in srgb, var(--ui-surface) 95.5%, white)',
        '--ui-text': dark.text[0],
        '--ui-muted-text': dark.text[1],
        '--ui-border': roles.darkBorder,
        '--ui-neutral-button-border': roles.darkBorder,
        ...modeColorTokens('dark'),
        '--ui-success': '#8ce99a',
        '--ui-warning-surface': '#39301c',
        '--ui-warning-text': '#f1d68c',
        '--ui-error': '#ffa69b',
        '--ui-focus-ring': roles.darkRing,
        '--ui-neutral-dot-color': roles.darkNeutralDot,
        '--ui-neutral-border-color': roles.darkBorder,
      },
    },
    {
      title: 'Black and white mode',
      when: { mode: 'monochrome' },
      tokens: {
        ...surfaces(mono.surfaces),
        '--ui-text': mono.text[0],
        '--ui-muted-text': mono.text[1],
        // The monochrome surfaces are all white. Reuse the neutral light fill.
        '--ui-disabled-fill': light.surfaces[3],
        '--ui-border': mono.text[0],
        '--ui-success': mono.text[0],
        '--ui-warning-surface': 'var(--ui-surface)',
        '--ui-warning-text': 'var(--ui-text)',
        '--ui-warning-border': 'var(--ui-border)',
        '--ui-error': mono.text[0],
        '--ui-neutral-dot-color': mono.text[1],
        '--ui-neutral-border-color': mono.text[1],
      },
    },
    {
      title: 'Sketchy, light mode',
      when: { preset: 'default', mode: 'light' },
      // This neutral meets 3:1 on surface 4.
      tokens: { '--ui-disabled-fill-text': roles.darkRing },
    },
  ]
  for (const density of ['compact', 'comfortable'] as const) {
    const value = source.densities[density]
    blocks.push({
      title: `${density} density`,
      when: { density },
      tokens: {
        '--ui-row-height': `${value.rowHeight}px`,
        '--ui-control-height': `${value.controlHeight}px`,
        '--ui-table-control-height': `${value.controlHeight}px`,
        '--ui-header-height': `${value.headerHeight}px`,
        '--ui-font-size': `${value.fontSize}px`,
        '--ui-small-font-size': `${value.smallFontSize}px`,
        '--ui-cell-padding-y': `${value.cellPaddingY}px`,
        '--ui-cell-padding-x': `${value.cellPaddingX}px`,
        '--ui-control-padding-y': `${value.controlPaddingY}px`,
        '--ui-gap': `${value.gap}px`,
        '--ui-tree-row-min-height': 'var(--ui-row-height)',
        '--ui-tree-toggle-size': 'calc(var(--ui-control-height) - 2px)',
        '--ui-tree-symbol-size': 'calc(var(--ui-control-height) / 2)',
        '--ui-tree-indent': 'calc(var(--ui-control-height) - 6px)',
      },
    })
  }
  blocks.push(
    {
      title: 'Plain presentation shared by undecorated presets',
      when: { preset: plain },
      tokens: {
        ...surfaceDividers,
        '--ui-font-family': 'ui-sans-serif, system-ui, sans-serif',
        '--ui-line-height': '1.5',
        '--ui-control-line-height': '1.5',
        '--ui-label-line-height': '1.5',
        '--ui-heading-line-height': '1.5',
        '--ui-icon-stroke-width': '1.5',
        '--ui-error': '#b91c1c',
        '--ui-invalid-decoration-color': 'initial',
        '--ui-invalid-decoration-opacity': 'initial',
        '--ui-popup-surface': 'var(--ui-surface)',
        '--ui-control-surface': 'var(--ui-surface)',
        '--ui-muted-surface': 'var(--ui-highlight)',
        '--ui-skeleton-surface': 'var(--ui-highlight)',
        '--ui-control-hover': 'var(--ui-highlight)',
        '--ui-heading-color': 'var(--ui-text)',
        '--ui-control-border': 'var(--ui-border)',
        '--ui-button-border': 'var(--ui-control-border)',
        '--ui-focus-offset': '2px',
        '--ui-decoration-dot-opacity': '0%',
        '--ui-input-decoration-display': 'none',
        '--ui-input-disclosure-arrow-visibility': 'visible',
        '--ui-toggle-checked-surface': 'var(--ui-primary)',
        '--ui-toggle-checked-border': 'var(--ui-primary)',
        '--ui-toggle-checked-text': 'var(--ui-on-primary)',
        '--ui-switch-track': 'var(--ui-border)',
        '--ui-switch-thumb': 'var(--ui-text)',
        '--ui-switch-checked-thumb': 'var(--ui-on-primary)',
        '--ui-outline-primary-weight': '0%',
        '--ui-action-hover-fill':
          'linear-gradient(var(--ui-action-hover-overlay), var(--ui-action-hover-overlay))',
        '--ui-check-hover-fill': 'var(--ui-action-hover-fill)',
        '--ui-choice-hover-fill': 'var(--ui-action-hover-fill)',
        '--ui-action-hover-overlay':
          'color-mix(in srgb, var(--ui-highlight) 50%, transparent)',
        '--ui-disclosure-overflow': 'hidden',
        '--ui-disclosure-width': '12px',
        '--ui-disclosure-height': '16px',
        '--ui-listbox-padding': 'initial',
        '--ui-option-margin-y': '0px',
      },
    },
    {
      title: 'Plain presentation, dark mode',
      when: { preset: plain, mode: 'dark' },
      tokens: { '--ui-error': '#f87171' },
    },
    {
      title: 'Plain presentation, black and white mode',
      when: { preset: plain, mode: 'monochrome' },
      tokens: { '--ui-error': '#000000' },
    },
    {
      title: 'Plain presentation, default density spacing',
      when: { preset: plain, density: 'default' },
      tokens: {
        '--ui-control-padding-x': '8px',
        '--ui-input-padding-x': '8px',
        '--ui-gap': '6px',
        '--ui-layout-inset': '12px',
      },
    },
    {
      title: 'Vanilla',
      when: { preset: 'vanilla' },
      tokens: {
        ...surfaces(presetSchemes.vanilla.light),
        '--ui-radius': '0.375rem',
        '--ui-panel-radius': '0.5rem',
        '--ui-radio-radius': '50%',
        '--ui-switch-radius': '999px',
        '--ui-canvas-surface': 'var(--ui-surface-2)',
        '--ui-pane-surface': 'var(--ui-surface-1)',
        '--ui-surface': 'var(--ui-surface-1)',
        '--ui-highlight': '#f4f4f5',
        '--ui-text': '#09090b',
        '--ui-muted-text': '#71717a',
        '--ui-border': '#e4e4e7',
        '--ui-table-row-divider': 'var(--ui-border)',
        '--ui-table-column-divider': 'var(--ui-border)',
        '--ui-focus-ring': roles.darkRing,
        '--ui-focus-width': '2px',
        '--ui-popup-shadow': '0 4px 12px rgb(0 0 0 / 10%)',
      },
    },
    {
      title: 'Vanilla, dark mode',
      when: { preset: 'vanilla', mode: 'dark' },
      tokens: {
        ...surfaces(presetSchemes.vanilla.dark),
        '--ui-highlight': '#27272a',
        '--ui-text': '#fafafa',
        '--ui-muted-text': '#a1a1aa',
        '--ui-focus-ring': roles.lightRing,
        '--ui-border': '#27272a',
      },
    },
    {
      title: 'Vanilla, black and white mode',
      when: { preset: 'vanilla', mode: 'monochrome' },
      tokens: {
        ...surfaces(presetSchemes.vanilla.monochrome),
        '--ui-text': '#000000',
        '--ui-muted-text': '#000000',
        '--ui-border': '#000000',
      },
    },
    {
      title: 'Vanilla without an application primary color',
      when: { preset: 'vanilla', primary: null },
      tokens: { '--ui-primary': '#18181b', '--ui-on-primary': '#fafafa' },
    },
    {
      title: 'Vanilla without an application primary color, dark mode',
      when: { preset: 'vanilla', primary: null, mode: 'dark' },
      tokens: { '--ui-primary': '#fafafa', '--ui-on-primary': '#18181b' },
    },
    {
      title:
        'Vanilla without an application primary color, black and white mode',
      when: { preset: 'vanilla', primary: null, mode: 'monochrome' },
      tokens: { '--ui-primary': '#000000', '--ui-on-primary': '#ffffff' },
    },
    {
      title: 'Laser',
      when: { preset: 'laser' },
      tokens: {
        ...surfaces(presetSchemes.laser.light),
        '--ui-canvas-surface': 'var(--ui-surface-1)',
        '--ui-pane-surface': 'var(--ui-surface-2)',
        '--ui-surface': 'var(--ui-surface-2)',
        '--ui-input-padding-x': '12px',
        '--ui-text': '#172642',
        '--ui-muted-text': '#526480',
        '--ui-border': '#b7c7de',
        '--ui-table-row-divider': 'var(--ui-border)',
        '--ui-table-column-divider': 'var(--ui-border)',
        '--ui-highlight':
          'color-mix(in srgb, var(--ui-primary) 7%, var(--ui-surface))',
        '--ui-action-hover-fill': 'none',
        '--ui-action-hover-shadow': 'initial',
        '--ui-check-hover-fill': 'none',
        '--ui-choice-hover-fill': 'none',
        '--ui-choice-hover-text-shadow': 'initial',
        '--ui-field-hover-fill':
          'linear-gradient(var(--ui-field-hover-overlay), var(--ui-field-hover-overlay))',
        '--ui-field-hover-overlay':
          'var(--ui-laser-action-surface, color-mix(in srgb, var(--ui-primary) 12%, transparent))',
        '--ui-laser-shadow-y': '2px',
        '--ui-laser-shadow-blur': '12px',
        '--ui-laser-shadow-spread': '4px',
        '--ui-laser-shadow-color': 'rgb(255 255 255 / 70%)',
        '--ui-laser-elevation':
          '0 var(--ui-laser-shadow-y) var(--ui-laser-shadow-blur) var(--ui-laser-shadow-spread) var(--ui-laser-shadow-color)',
        '--ui-laser-glow': 'initial',
        '--ui-laser-icon-shadow': 'initial',
        '--ui-laser-text-glow': 'initial',
        '--ui-laser-glow-width': '1px',
        '--ui-laser-glow-blur': '8px',
        '--ui-laser-glow-ring-opacity': '55%',
        '--ui-laser-glow-opacity': '16%',
        '--ui-laser-inset-glow-strength': '0.3',
        '--ui-laser-guide-visibility': '1',
        '--ui-laser-text-glow-blur': '6px',
        '--ui-laser-text-glow-opacity': '22%',
        '--ui-laser-icon-elevation': '0 3px 3px rgb(255 255 255 / 95%)',
        '--ui-laser-icon-glow-blur': '4px',
        '--ui-laser-icon-glow-opacity': '40%',
        '--ui-panel-shadow': 'var(--ui-laser-elevation)',
        '--ui-popup-shadow': 'initial',
      },
    },
    {
      title: 'Laser, dark mode',
      when: { preset: 'laser', mode: 'dark' },
      tokens: {
        ...surfaces(presetSchemes.laser.dark),
        '--ui-text': '#e0eaff',
        '--ui-muted-text': '#a4b4d0',
        '--ui-border': '#252c39',
        ...Object.fromEntries(
          paletteRoles.flatMap((role) => [
            [
              `--ui-${role}`,
              `color-mix(in srgb, var(--ui-${role}-dark) 80%, white)`,
            ],
            [`--ui-on-${role}`, '#050505'],
          ]),
        ),
        '--ui-highlight':
          'color-mix(in srgb, var(--ui-primary) 12%, var(--ui-surface))',
        '--ui-laser-shadow-color': 'transparent',
        '--ui-laser-glow-blur': '14px',
        '--ui-laser-glow-ring-opacity': '65%',
        '--ui-laser-glow-opacity': '40%',
        '--ui-laser-text-glow-blur': '10px',
        '--ui-laser-text-glow-opacity': '55%',
        '--ui-laser-icon-elevation': '0 0 0 transparent',
        '--ui-laser-icon-glow-opacity': '65%',
      },
    },
    {
      title: 'Laser, black and white mode',
      when: { preset: 'laser', mode: 'monochrome' },
      tokens: {
        ...surfaces(presetSchemes.laser.monochrome),
        '--ui-text': '#000000',
        '--ui-muted-text': '#000000',
        '--ui-border': '#000000',
        ...Object.fromEntries(
          paletteRoles.flatMap((role) => [
            [`--ui-${role}`, '#000000'],
            [`--ui-on-${role}`, '#ffffff'],
          ]),
        ),
        '--ui-laser-elevation': 'none',
        '--ui-laser-glow': 'none',
        '--ui-laser-icon-shadow': 'none',
        '--ui-laser-text-glow': 'none',
        '--ui-popup-shadow': 'none',
      },
    },
    {
      title: 'Clean',
      when: { preset: cleanPresets },
      tokens: {
        ...surfaces(presetSchemes.clean.light),
        ...paletteTokens('secondary', darkBlue),
        ...paletteTokens('accent', yellow),
        '--ui-canvas-surface': 'var(--ui-surface-1)',
        '--ui-main-surface': 'var(--ui-canvas-surface)',
        '--ui-pane-surface': 'var(--ui-surface-2)',
        '--ui-surface': 'var(--ui-surface-2)',
        '--ui-popup-surface': 'var(--ui-surface-2)',
        '--ui-radius': '0px',
        '--ui-radio-radius': '50%',
        '--ui-button-inverted-face':
          'color-mix(in srgb, var(--ui-text) 12%, var(--ui-control-surface))',
        '--ui-text': '#171717',
        '--ui-muted-text': '#4b4b49',
        // The chart engine applies its own opacity to tick labels.
        '--ui-chart-muted-text': 'var(--ui-text)',
        '--ui-chart-series-2': 'var(--ui-success)',
        '--ui-chart-series-3': cleanPalette.blue?.light ?? blue.light,
        '--ui-chart-series-4': 'var(--ui-error)',
        '--ui-chart-series-5': 'var(--ui-warning-text)',
        // Keep labels legible over every step of a labeled heatmap.
        '--ui-chart-heatmap-1':
          'color-mix(in srgb, var(--ui-text) 10%, var(--ui-surface))',
        '--ui-chart-heatmap-2':
          'color-mix(in srgb, var(--ui-text) 18%, var(--ui-surface))',
        '--ui-chart-heatmap-3':
          'color-mix(in srgb, var(--ui-text) 26%, var(--ui-surface))',
        '--ui-chart-heatmap-4':
          'color-mix(in srgb, var(--ui-text) 35%, var(--ui-surface))',
        '--_ui-clean-border-color': '#e5e5e5',
        '--ui-border':
          'var(--_ui-forced-border-color, var(--_ui-clean-border-color))',
        '--ui-popup-border': 'var(--ui-border)',
        // Unchecked checkboxes, radios and switches retain a visible edge.
        '--ui-control-border': `var(--_ui-forced-control-border-color, ${roles.darkRing})`,
        '--ui-inline-action-border-width': '0px',
        '--ui-flat-control-border-width': '0px',
        // A tint is a color and its share of the field fill. Each field mixes
        // it into the surface of its own layer, so the fill stays opaque.
        '--ui-field-rest-tint': '#000 9%',
        '--ui-field-hover-tint': '#000 14.46%',
        '--ui-field-child-fill': 'transparent',
        '--ui-field-error-text': '#a60020',
        '--ui-slider-thumb-fill': 'var(--ui-control-border)',
        '--ui-slider-invalid-thumb-fill': 'var(--ui-error)',
        '--ui-slider-disabled-thumb-fill': 'var(--ui-disabled-border)',
        // Reserve the field outline for validation and use a fill when open.
        '--ui-field-outline-color': 'transparent',
        '--ui-field-open-fill': 'var(--ui-inline-action-pressed-fill)',
        '--ui-file-drag-outline':
          'var(--ui-focus-width) solid var(--ui-focus-ring)',
        '--ui-column-header-divider-width':
          'var(--_ui-forced-border-width, 0px)',
        '--ui-schedule-control-tint': '16%',
        '--ui-schedule-control-hover': 'var(--ui-action-hover-fill)',
        '--ui-schedule-focus-width': 'var(--ui-focus-width)',
        '--ui-critical-schedule-color': 'var(--ui-error)',
        '--ui-docked-container-border-width':
          'var(--_ui-forced-border-width, 0px)',
        '--ui-drawer-border-width': 'var(--ui-border-width)',
        '--ui-diagram-canvas-fill': 'var(--ui-muted-surface)',
        '--ui-inline-action-surface': 'transparent',
        '--ui-inline-action-state-shadow': '0 0 transparent',
        '--ui-table-header-action-fill': 'var(--ui-menu-item-image)',
        '--ui-table-header-action-padding': '5px',
        '--ui-table-header-chevron': '""',
        '--ui-table-header-choice-icon-display': 'none',
        '--ui-inline-action-tone-weight': '65%',
        '--ui-menu-item-fill': 'var(--ui-surface-4)',
        '--ui-menu-item-text': 'var(--ui-text)',
        '--ui-menu-item-image':
          'linear-gradient(var(--ui-menu-item-fill), var(--ui-menu-item-fill))',
        '--ui-menu-item-shadow': 'none',
        '--ui-menu-item-radius': '0px',
        '--ui-menu-item-border-width': 'var(--_ui-forced-border-width, 0px)',
        '--ui-menu-option-outline': 'none',
        '--ui-menu-keyboard-decoration': 'underline',
        '--ui-menu-inline-inset': '0px',
        '--ui-menu-surface-bleed':
          'calc(-1 * var(--ui-layout-inset, var(--ui-cell-padding-x, 8px)))',
        '--ui-sidebar-group-border': 'var(--_ui-forced-sidebar-border, none)',
        '--ui-sidebar-child-indent':
          'calc(var(--ui-sidebar-control-height, var(--ui-control-height)) / 2 + 2 * var(--ui-gap) + var(--ui-border-width))',
        '--ui-sidebar-focus-offset': '-2px',
        '--ui-kanban-board-surface': 'var(--ui-main-surface)',
        '--ui-kanban-card-border-width': '0px',
        '--ui-badge-hover-fill': 'var(--ui-action-hover-fill)',
        '--ui-badge-tint': '8%',
        '--ui-badge-success-text':
          'color-mix(in srgb, var(--ui-success) 70%, var(--ui-text))',
        '--ui-badge-warning-text': 'var(--ui-warning-text)',
        '--ui-badge-error-text':
          'color-mix(in srgb, var(--ui-error) 65%, var(--ui-text))',
        '--ui-table-row-divider': 'var(--ui-border)',
        '--ui-table-column-divider': 'transparent',
        '--ui-highlight': '#f4f4f3',
        '--ui-choice-selected-fill':
          'color-mix(in srgb, var(--ui-primary) 12%, var(--ui-surface))',
        '--ui-action-hover-overlay': 'rgb(0 0 0 / 6%)',
        '--ui-inline-action-pressed-fill':
          'linear-gradient(var(--ui-action-pressed-overlay), var(--ui-action-pressed-overlay))',
        '--ui-action-pressed-overlay': 'rgb(0 0 0 / 9%)',
        '--ui-switch-track': 'var(--ui-control-surface)',
        '--ui-switch-thumb': 'var(--ui-control-border)',
        '--ui-disabled-border': 'var(--ui-border)',
        '--ui-disabled-text': '#a8a8a6',
        // Reset a dotted canvas inherited from an enclosing decorated Theme.
        '--ui-dot-pattern': 'none',
        '--ui-focus-ring': 'var(--ui-text)',
        '--ui-gantt-resize-focus': 'var(--ui-focus-ring)',
        '--ui-focus-width': '2px',
        // Error text keeps 4.5:1 on the Clean canvas (surface 1).
        '--ui-error': '#c2001d',
        '--ui-warning-border': '#a48a49',
        '--ui-overlay': 'rgb(250 250 250 / 72%)',
        '--ui-popup-shadow':
          '0 2px 4px -1px rgb(23 23 23 / 6%), 0 9px 22px -6px rgb(23 23 23 / 16%)',
      },
    },
    {
      title: 'Clean, default density sizing',
      when: { preset: cleanPresets, density: 'default' },
      tokens: {
        '--ui-control-height': '34px',
        '--ui-gap': '8px',
        '--ui-control-padding-x': '10px',
        '--ui-input-padding-x': '10px',
      },
    },
    {
      title: 'Clean, dark mode',
      when: { preset: cleanPresets, mode: 'dark' },
      tokens: {
        ...surfaces(presetSchemes.clean.dark),
        '--ui-popup-surface': 'var(--ui-surface-3)',
        '--ui-text': '#dedcd7',
        '--ui-muted-text': '#b7b5b0',
        '--ui-chart-series-3': blue.dark,
        '--_ui-clean-border-color': '#3f3f3f',
        '--ui-action-hover-overlay': 'rgb(255 255 255 / 8%)',
        '--ui-field-rest-tint': '#fff 10%',
        '--ui-field-hover-tint': '#fff 17.2%',
        '--ui-field-error-text': 'initial',
        '--ui-action-pressed-overlay': 'rgb(255 255 255 / 13%)',
        '--ui-badge-success-text': 'var(--ui-success)',
        '--ui-badge-error-text':
          'color-mix(in srgb, var(--ui-error) 55%, white)',
        '--ui-highlight': '#262625',
        '--ui-disabled-text': '#5f5e5b',
        '--ui-focus-ring': '#dedede',
        '--ui-error': '#ec7a72',
        '--ui-overlay': 'rgb(10 10 10 / 72%)',
        '--ui-popup-shadow': '0 2px 4px -1px #0008, 0 9px 22px -6px #000c',
      },
    },
    {
      title: 'Clean, light mode',
      when: { preset: cleanPresets, mode: 'light' },
      // Success text keeps 4.5:1 on the Clean canvas (surface 1).
      tokens: { '--ui-success': '#336b47' },
    },
    {
      title: 'Clean alternate, shared surfaces and outlines',
      when: { preset: 'clean-alt' },
      tokens: {
        '--ui-surface': 'var(--ui-surface-3)',
        '--ui-muted-surface': 'var(--ui-surface-4)',
        '--ui-highlight': 'var(--ui-muted-surface)',
        '--ui-docked-container-border-width': 'var(--ui-border-width)',
        '--ui-panel-border': 'var(--ui-border-width) solid var(--ui-border)',
        '--ui-kanban-card-border-width': 'var(--ui-border-width)',
        '--ui-column-header-divider-width': 'var(--ui-divider-width)',
        '--ui-table-column-divider': 'var(--ui-border)',
        '--ui-table-row-interaction-fill':
          'color-mix(in srgb, var(--ui-muted-surface) 97%, var(--ui-text))',
        '--ui-table-row-hover-outline': 'none',
        '--ui-table-row-focus-outline':
          'var(--ui-focus-width) solid var(--ui-text)',
        '--ui-table-row-focus-outline-offset':
          'calc(-2px - var(--ui-focus-width))',
        '--ui-table-sort-pointer-ring': '0',
        '--ui-table-sort-pointer-fill': 'none',
        '--ui-sort-indicator-hover-fill':
          'color-mix(in srgb, var(--ui-text) 75%, var(--ui-pane-surface))',
        '--ui-control-border':
          'var(--_ui-forced-control-border-color, var(--ui-text))',
        '--ui-checkbox-checked-fill': 'var(--ui-text)',
        '--ui-checkbox-checked-mark': 'var(--ui-control-surface)',
        '--ui-checkbox-checked-shadow': '0 0 transparent',
        '--ui-popup-caret-display': 'inline-block',
        '--ui-popup-caret-fallback-display': 'none',
        '--ui-popup-caret-fill': 'var(--ui-text)',
        '--ui-popup-caret-background-size': '0 0',
        '--ui-popup-caret-grid-area': '1 / 1',
        '--ui-popup-caret-legacy-content': 'none',
        '--ui-details-caret-content': '""',
        '--ui-details-marker-content': '""',
        '--ui-outline-primary-weight': '0%',
        '--ui-selection-outline-style': 'none',
        '--ui-selection-focus-decoration': 'underline',
        '--ui-tab-selected-surface': 'var(--ui-text)',
        '--ui-tab-selected-text': 'var(--ui-pane-surface)',
        '--ui-tab-selected-image': 'none',
        '--ui-choice-row-hover-surface': 'var(--ui-table-row-interaction-fill)',
        '--ui-choice-row-outline-style': 'none',
        '--ui-choice-label-surface': 'transparent',
        '--ui-choice-label-text': 'currentColor',
        '--ui-field-frame-focus-offset':
          'calc(-1 * var(--ui-control-border-width))',
        '--ui-choice-selected-row-surface': 'var(--ui-text)',
        '--ui-choice-selected-row-text': 'var(--ui-pane-surface)',
        '--ui-option-selected-surface': 'var(--ui-popup-text, var(--ui-text))',
        '--ui-option-selected-text': 'var(--ui-popup-surface)',
        '--ui-inline-action-border-width': 'var(--ui-control-border-width)',
        '--ui-flat-control-border-width': 'var(--ui-control-border-width)',
        '--ui-field-outline-color': 'initial',
        '--ui-field-panel-border': 'var(--ui-control-border)',
        '--ui-field-rest-fill': 'var(--ui-pane-surface)',
        '--ui-field-rest-tint': 'initial',
        '--ui-field-hover-tint': 'initial',
        '--ui-inline-action-surface': 'var(--ui-pane-surface)',
      },
    },
    // UI SDK uses --frame for its homepage panels and --foreground for
    // the Color field and neutral outline buttons. See https://ui-sdk.dev/.
    {
      title: 'Clean alternate, light mode',
      when: { preset: 'clean-alt', mode: 'light' },
      tokens: {
        ...surfaces(presetSchemes['clean-alt'].light),
        '--ui-text': '#0a0a0a',
        '--ui-muted-text': '#6f6f6f',
        '--_ui-clean-border-color': '#c8c8c8',
        '--ui-focus-ring': '#a1a1a1',
        '--ui-selection': '#cce1ff',
        '--ui-on-selection': 'var(--ui-text)',
        '--ui-text-selection-background': 'var(--ui-selection)',
        '--ui-text-selection-color': 'var(--ui-on-selection)',
      },
    },
    {
      title: 'Clean alternate, dark mode',
      when: { preset: 'clean-alt', mode: 'dark' },
      tokens: {
        ...surfaces(presetSchemes['clean-alt'].dark),
        '--ui-text': '#fafafa',
        '--ui-muted-text': '#a1a1a1',
        '--_ui-clean-border-color': '#303030',
        '--ui-focus-ring': '#737373',
        '--ui-selection': '#0b3d91',
        '--ui-on-selection': 'var(--ui-text)',
        '--ui-text-selection-background': 'var(--ui-selection)',
        '--ui-text-selection-color': 'var(--ui-on-selection)',
      },
    },
  )
  const neutralPrimary = {
    '--ui-primary': 'var(--ui-text)',
    '--ui-on-primary': 'var(--ui-control-surface)',
  }
  blocks.push(
    {
      title: 'Clean default primary',
      when: { preset: cleanPresets, primary: null },
      tokens: {
        ...paletteTokens('primary', { ...blue, ...cleanPalette[cleanPrimary] }),
        '--ui-chart-series-3': 'var(--ui-text)',
      },
    },
    {
      title: 'Clean with neutral primary',
      when: { preset: cleanPresets, primary: 'neutral' },
      tokens: neutralPrimary,
    },
  )
  for (const role of paletteRoles)
    for (const color of source[`${role}Colors`]) {
      const name = paletteColorName(color)
      blocks.push({
        title: `${color.name} ${role}`,
        when: { [role]: name },
        tokens: paletteTokens(role, color),
      })
      const steps = cleanPalette[name]
      if (steps)
        blocks.push({
          title: `Clean ${color.name} ${role}`,
          when: { preset: cleanPresets, [role]: name },
          tokens: {
            ...paletteTokens(role, { ...color, ...steps }),
            ...(role === 'primary' && name === cleanPrimary
              ? { '--ui-chart-series-3': 'var(--ui-text)' }
              : {}),
          },
        })
    }
  blocks.push(
    {
      title: 'Clean, black and white mode',
      when: { preset: cleanPresets, mode: 'monochrome' },
      tokens: {
        ...surfaces(presetSchemes.clean.monochrome),
        '--ui-text': '#000000',
        '--ui-chart-series-3': 'initial',
        '--ui-muted-text': '#000000',
        '--ui-border': '#000000',
        '--ui-control-border': '#000000',
        '--ui-menu-item-fill': '#8a8a8a',
        '--ui-disabled-border': '#e2e2e0',
        '--ui-highlight': '#f4f4f4',
        '--ui-error': '#000000',
        '--ui-field-error-text': 'initial',
        '--ui-warning-border': 'var(--ui-border)',
        '--ui-popup-shadow': 'none',
      },
    },
    {
      title: 'Clean default primary, black and white mode',
      when: { preset: cleanPresets, mode: 'monochrome', primary: null },
      tokens: neutralPrimary,
    },
  )
  for (const level of [0, 1, 2] as const) {
    const surface = `var(--ui-surface-${level + 1})`
    blocks.push(
      {
        title: `Canvas on surface ${level + 1}`,
        when: { canvas: level },
        tokens: { '--ui-canvas-surface': surface },
      },
      {
        title: `Panes on surface ${level + 1}`,
        when: { pane: level },
        tokens: { '--ui-pane-surface': surface },
      },
      {
        title: `Content on surface ${level + 1}`,
        when: { content: level },
        tokens: { '--ui-surface': surface },
      },
    )
  }
  for (const level of [0, 1, 2, 3] as const) {
    const divider = `var(--ui-divider-${level + 1})`
    blocks.push(
      {
        title: `Row dividers ${level + 1}`,
        when: { rowDivider: level },
        tokens: { '--ui-table-row-divider': divider },
      },
      {
        title: `Column dividers ${level + 1}`,
        when: { columnDivider: level },
        tokens: { '--ui-table-column-divider': divider },
      },
    )
  }
  for (const role of paletteRoles) {
    const color = `var(--ui-${role})`
    blocks.push(
      {
        title: `${role} decoration dots`,
        when: { dotColor: role },
        tokens: { '--ui-decoration-dot-color': color },
      },
      {
        title: `${role} decoration borders`,
        when: { borderColor: role },
        tokens: { '--ui-decoration-border-color': color },
      },
      {
        title: `${role} input decoration`,
        when: { inputDecoration: role },
        tokens: {
          '--ui-input-decoration-dot-color': color,
          '--ui-input-decoration-border-color': color,
        },
      },
    )
  }
  blocks.push({
    title: 'Input decoration turned off',
    when: { inputDecoration: 'none' },
    tokens: {
      '--ui-input-decoration-display': 'none',
      '--ui-input-disclosure-arrow-visibility': 'visible',
    },
  })
  return blocks
}

const quote = (value: string) => `'${value}'`

/** The CSS selector for one block. Zero specificity leaves consumer CSS in control. */
export function tokenSelector(when: TokenCondition) {
  const parts = ['[data-ui-tokens]']
  for (const [key, value] of Object.entries(when) as [
    keyof TokenCondition,
    string | number | null | readonly string[],
  ][]) {
    const attribute = tokenAttributes[key]
    if (value === null) parts.push(`:not([${attribute}])`)
    else if (Array.isArray(value))
      parts.push(
        `:is(${value.map((item: string) => `[${attribute}=${quote(item)}]`).join(', ')})`,
      )
    else parts.push(`[${attribute}=${quote(String(value))}]`)
  }
  return `:where(${parts.join('')})`
}

export function tokenCss(blocks: readonly TokenBlock[]) {
  return blocks
    .map(
      (block) =>
        `/* ${block.title} */\n${tokenSelector(block.when)} {\n${Object.entries(
          block.tokens,
        )
          .map(([name, value]) => `  ${name}: ${value};`)
          .join('\n')}\n}`,
    )
    .join('\n\n')
}

function matches(when: TokenCondition, choices: TokenChoices) {
  return (Object.entries(when) as [keyof TokenCondition, unknown][]).every(
    ([key, value]) => {
      const chosen = choices[key]
      if (value === null) return chosen === undefined
      if (Array.isArray(value)) return value.includes(chosen)
      return chosen === value
    },
  )
}

/** The title of the block that sets each token for one set of choices. */
export function resolveTokenSources(
  blocks: readonly TokenBlock[],
  choices: TokenChoices,
) {
  const sources: Record<string, string> = {}
  for (const block of blocks)
    if (matches(block.when, choices))
      for (const name of Object.keys(block.tokens)) sources[name] = block.title
  return sources
}

/** The declared token values for one set of choices, in cascade order. */
export function resolveTokenBlocks(
  blocks: readonly TokenBlock[],
  choices: TokenChoices,
) {
  const tokens: Record<string, string> = {}
  for (const block of blocks)
    if (matches(block.when, choices)) Object.assign(tokens, block.tokens)
  return tokens
}
