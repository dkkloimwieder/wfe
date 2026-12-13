/** Presets covered by the Node browser runners, which can run from source. */
export const reviewPresetIds = ['default', 'vanilla', 'laser', 'clean'] as const

/** The gate samples one scheme and viewport per preset. Full runs cover both. */
const gate = process.argv.includes('--gate')
export const reviewPresetSchemes = reviewPresetIds.flatMap((preset, index) =>
  (gate ? [(index % 2) + 1] : [1, 2]).map((scheme) => ({ preset, scheme })),
)
