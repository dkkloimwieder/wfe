// Checks rendered field rows in an application scope.
// Fields on one row share one height and one visible border.
// Number inputs and number value displays align their value at the end.

function rowProblems(scope) {
  const selector = [
    '.ui-input-group',
    '.ui-field-value',
    '.ui-input-affix',
    '.choice-control',
    '.ui-control-frame',
    '.popup-trigger',
    'select',
    'input:not([type="checkbox"], [type="radio"], [type="range"], [type="hidden"], [type="file"])',
  ].join(', ')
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
  const label = (frame) =>
    frame
      .closest('.ui-field, .table-filter, label')
      ?.querySelector('.ui-label, label')
      ?.textContent?.trim() ||
    frame.getAttribute('aria-label') ||
    frame.querySelector('[aria-label]')?.getAttribute('aria-label') ||
    frame.className
  const frames = Array.from(scope.querySelectorAll(selector)).filter((node) => {
    if (node.parentElement.closest(selector)) return false
    if (node.querySelector('textarea') || node.matches('textarea')) return false
    const bounds = node.getBoundingClientRect()
    return bounds.width > 0 && bounds.height > 0 && !node.closest('[hidden]')
  })
  const problems = []
  // Frames that overlap by half their height share a row, even when a
  // taller frame starts higher.
  const rows = []
  for (const frame of frames) {
    const bounds = frame.getBoundingClientRect()
    let row = rows.find(
      ({ top, bottom }) =>
        Math.min(bottom, bounds.bottom) - Math.max(top, bounds.top) >=
        Math.min(bottom - top, bounds.height) / 2,
    )
    if (!row) {
      row = { top: bounds.top, bottom: bounds.bottom, entries: [] }
      rows.push(row)
    }
    row.entries.push({
      label: label(frame),
      height: Math.round(bounds.height * 4) / 4,
      border: visibleBorder(frame),
    })
    // One field has one control surface, so it paints one frame and ring.
    if (
      frame.matches('[data-ui-control-surface]') &&
      frame.querySelector('[data-ui-control-surface]')
    )
      problems.push(`${label(frame)} nests a control surface`)
    const input = frame.matches('input')
      ? frame
      : frame.querySelector(
          'input[inputmode="decimal"], input[inputmode="numeric"]',
        )
    const numberInput = input?.matches(
      '[inputmode="decimal"], [inputmode="numeric"]',
    )
    const numberValue =
      frame.matches('.ui-field-value') &&
      /^[-+]?\d[\d,.]*(\s+\p{L}+)?$/u.test(frame.textContent.trim())
    const align = getComputedStyle(numberInput ? input : frame).textAlign
    if ((numberInput || numberValue) && !['end', 'right'].includes(align))
      problems.push(`${label(frame)} aligns a number ${align}`)
  }
  for (const { top, entries } of rows) {
    if (entries.length < 2) continue
    for (const key of ['height', 'border'])
      if (new Set(entries.map((entry) => entry[key])).size > 1)
        problems.push(
          `row ${Math.round(top)} ${key}: ${entries.map((entry) => `${entry.label}=${entry[key]}`).join(', ')}`,
        )
  }
  return problems
}

/** Lists field rows in the scope that differ in height or border, and numbers that do not align at the end. */
export async function fieldRowProblems(locator) {
  return locator.evaluate(rowProblems)
}

/** Lists fields in the scope whose height differs from the first field. */
export async function fieldHeights(locator) {
  return locator.evaluate((scope) =>
    Array.from(
      scope.querySelectorAll(
        '[data-ui-control-surface], .ui-field-value, select, .popup-trigger',
      ),
    )
      .filter(
        (node) =>
          !node.parentElement.closest(
            '[data-ui-control-surface], .ui-field-value',
          ) &&
          !node.matches(':has(textarea), textarea') &&
          node.getBoundingClientRect().height > 0,
      )
      .map((node) => Math.round(node.getBoundingClientRect().height * 4) / 4),
  )
}
