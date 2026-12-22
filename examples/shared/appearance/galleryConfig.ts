import type { ThemeOptions } from '@wfe/components/theme'
import {
  accentColors,
  paletteColorName,
  primaryColors,
  defaultDecorations,
  defaultLayers,
  presetDefaults,
  secondaryColors,
} from './appearance'
import type { Decorations } from './appearance'

/** Gallery presentation defaults shared by the gallery and the theme explorer. */
export const states = ['normal', 'disabled', 'readonly', 'invalid'] as const
export type GalleryState = (typeof states)[number]
export type GalleryConfig = {
  preset: NonNullable<ThemeOptions['preset']>
  decorations: Decorations
  scheme: number
  primary?: number
  accent: number
  layers: { canvas: 0 | 1 | 2; pane: 0 | 1 | 2; content: 0 | 1 | 2 }
  state: GalleryState
}
/** The theme owns preset defaults; the gallery only copies them into its route. */
export const layersForPreset = (
  preset: GalleryConfig['preset'],
): GalleryConfig['layers'] => ({ ...presetDefaults[preset].layers })
/** Surface scheme index of the preset's default mode: 0 black and white, 1 light, 2 dark. */
export const schemeForPreset = (preset: GalleryConfig['preset']) =>
  ({ monochrome: 0, light: 1, dark: 2 })[presetDefaults[preset].mode]
export const defaultPrimaryChoice = (preset: GalleryConfig['preset']) =>
  ['vanilla-alt', 'clean', 'clean-alt', 'clean-ui'].includes(preset)
    ? undefined
    : defaults.primary
export const galleryPrimaryColor = (route: GalleryConfig) => {
  const choice = route.primary ?? defaultPrimaryChoice(route.preset)
  if (choice !== undefined) return primaryColors[choice]!
  const preset = presetDefaults[route.preset]
  if ('primary' in preset)
    return primaryColors.find(
      (color) => paletteColorName(color) === preset.primary,
    )
  return undefined
}
export const galleryThemeOptions = (route: GalleryConfig) => ({
  // Decoration choices configure Sketchy only, as in the appearance review.
  decorations:
    route.preset === 'default'
      ? {
          dots: route.decorations.dots,
          border: route.decorations.border,
          inside: route.decorations.inside,
          dotColor: route.decorations.dotColor,
          borderColor: route.decorations.borderColor,
        }
      : undefined,
  primary: galleryPrimaryOption(route),
  accent: paletteColorName(
    accentColors[route.accent]!,
  ) as ThemeOptions['accent'],
  secondary: paletteColorName(
    secondaryColors[route.decorations.secondary]!,
  ) as ThemeOptions['secondary'],
  layers: route.layers,
})

function galleryPrimaryOption(route: GalleryConfig): ThemeOptions['primary'] {
  const choice = route.primary ?? defaultPrimaryChoice(route.preset)
  if (choice !== undefined)
    return paletteColorName(primaryColors[choice]!) as ThemeOptions['primary']
  return undefined
}

export const defaults: GalleryConfig & { primary: number } = {
  preset: 'default',
  decorations: {
    ...defaultDecorations,
    secondary: secondaryColors.findIndex(({ name }) => name === 'Dark blue'),
  },
  scheme: 1,
  primary: 1,
  accent: accentColors.findIndex(({ name }) => name === 'Yellow'),
  layers: { ...defaultLayers },
  state: 'normal',
}

/** Preset defaults for the example routes and appearance pickers. */
export function defaultsForPreset(
  preset: GalleryConfig['preset'],
): GalleryConfig {
  const plainDashboard = preset === 'vanilla-alt'
  return {
    ...defaults,
    preset,
    decorations: {
      ...defaults.decorations,
      secondary: plainDashboard
        ? secondaryColors.findIndex(({ name }) => name === 'Neutral')
        : defaults.decorations.secondary,
    },
    accent: plainDashboard
      ? accentColors.findIndex(({ name }) => name === 'Neutral')
      : defaults.accent,
    layers: layersForPreset(preset),
  }
}
