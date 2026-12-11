/** Presets covered by the Node browser runners, which can run from source. */
export const reviewPresetIds = ['default', 'vanilla', 'laser', 'clean'] as const

/** Exercise each preset and both viewport sizes for theme-independent behavior. */
export const reviewPresetSchemes = reviewPresetIds.map((preset, index) => ({
  preset,
  scheme: index % 2 === 0 ? 1 : 2,
}))
