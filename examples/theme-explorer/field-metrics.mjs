// Measures the outer frame of each one-line field kind on a variants page.
// Fields that share a form row have the same height within each preset.

export const rowFieldKinds = [
  'input/text',
  'number-input/default',
  'native-select/single',
  'select-field/single',
  'select/single',
  'combobox/single',
  'date-picker/default',
  'date-time-picker/clock',
  'time-picker/clock',
  'date-range-picker/default',
  'input-group/default',
  'field-value/boolean',
]

function frameMetrics(kinds) {
  const selector = [
    '.ui-input-group',
    '.ui-field-value',
    '.ui-input-affix',
    '.choice-control',
    '.ui-control-frame',
    '.popup-trigger',
    'select.ui-native-select',
    'input.ui-input',
  ].join(', ')
  const results = []
  for (const cell of document.querySelectorAll(
    '[data-variant-row] [data-preset][data-variant-state]',
  )) {
    const kind = cell.closest('[data-variant-row]').dataset.variantRow
    if (!kinds.includes(kind)) continue
    // A value display has only a read-only state.
    const state = kind.startsWith('field-value/') ? 'read-only' : 'rest'
    if (cell.dataset.variantState !== state) continue
    const frame = Array.from(cell.querySelectorAll(selector)).find(
      (node) => !node.parentElement.closest(selector),
    )
    if (!frame) continue
    const bounds = frame.getBoundingClientRect()
    results.push({
      kind,
      preset: cell.dataset.preset,
      height: Math.round(bounds.height * 4) / 4,
    })
  }
  return results
}

export async function measureFieldFrames(page, kinds = rowFieldKinds) {
  return page.evaluate(frameMetrics, kinds)
}

/** Lists presets with different field heights in the same row. */
export function fieldFrameProblems(metrics) {
  const problems = []
  const presets = new Set(metrics.map(({ preset }) => preset))
  for (const preset of presets) {
    const own = metrics.filter((entry) => entry.preset === preset)
    if (new Set(own.map((entry) => entry.height)).size > 1)
      problems.push(
        `${preset}: ${own.map((entry) => `${entry.kind}=${entry.height}`).join(', ')}`,
      )
  }
  return problems
}
