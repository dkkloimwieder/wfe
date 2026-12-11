// Measures the outer frame of each one-line field kind on a variants page.
// Fields that can share a form row must have one height and one visible border
// in each preset. Number fields align their value at the end.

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
  // The visible top edge is the widest border on the frame top line.
  function visibleBorder(frame) {
    const box = frame.getBoundingClientRect()
    let width = 0
    for (const node of [frame, ...frame.querySelectorAll('*')]) {
      const bounds = node.getBoundingClientRect()
      if (Math.abs(bounds.top - box.top) > 0.5) continue
      if (bounds.width < box.width / 2) continue
      const style = getComputedStyle(node)
      if (style.borderTopStyle === 'none') continue
      width = Math.max(width, parseFloat(style.borderTopWidth) || 0)
    }
    return width
  }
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
    const numeric = frame.querySelector(
      'input[inputmode="decimal"], input[inputmode="numeric"]',
    )
    results.push({
      kind,
      preset: cell.dataset.preset,
      height: Math.round(bounds.height * 4) / 4,
      border: visibleBorder(frame),
      align: numeric ? getComputedStyle(numeric).textAlign : undefined,
    })
  }
  return results
}

export async function measureFieldFrames(page, kinds = rowFieldKinds) {
  return page.evaluate(frameMetrics, kinds)
}

/** Lists each preset whose row fields differ in height or visible border. */
export function fieldFrameProblems(metrics) {
  const problems = []
  const presets = new Set(metrics.map(({ preset }) => preset))
  for (const preset of presets) {
    const own = metrics.filter((entry) => entry.preset === preset)
    for (const key of ['height', 'border']) {
      const values = new Set(own.map((entry) => entry[key]))
      if (values.size > 1)
        problems.push(
          `${preset} ${key}: ${own.map((entry) => `${entry.kind}=${entry[key]}`).join(', ')}`,
        )
    }
    for (const entry of own)
      if (entry.align !== undefined && !['end', 'right'].includes(entry.align))
        problems.push(`${preset} ${entry.kind} aligns numbers ${entry.align}`)
  }
  return problems
}
