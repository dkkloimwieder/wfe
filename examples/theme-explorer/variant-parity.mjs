import { reviewPresetIds } from '../shared/appearance/theme-preset-cases.ts'
import assert from 'node:assert/strict'
import { openVariants, variantPages } from './variant-browser.mjs'

const targets = [
  'button:not(:disabled)',
  'a[href]:not([aria-disabled="true"])',
  'summary',
  'input:not(:disabled, [type="hidden"], [type="file"])',
  'textarea:not(:disabled)',
  'select:not(:disabled)',
  '[tabindex]:not([aria-disabled="true"], [data-disabled])',
  '[role="option"]',
  '.ui-check-control',
  '.ui-radio-control',
  '.ui-switch-control',
].join(', ')

function readTargets(sample, selectors) {
  const seen = new Set()
  const stateTarget = sample.dataset.variantStateTarget
  return Array.from(sample.querySelectorAll(selectors)).flatMap(
    (target, index) => {
      if (
        (stateTarget && !target.matches(stateTarget)) ||
        target.matches(':disabled, [aria-disabled="true"], [data-disabled]') ||
        !target.checkVisibility({ visibilityProperty: true })
      )
        return []
      const { width, height } = target.getBoundingClientRect()
      const pointer = width > 2 && height > 2
      const focus = target.matches(
        'button, a[href], summary, input, textarea, select, [tabindex]',
      )
      if (!pointer && !focus) return []
      // A calendar repeats the same day button for each date. Exercise each
      // distinct kind, plus every navigation button.
      if (target.closest('[role="gridcell"]')) {
        const key = [...target.attributes]
          .filter(({ name }) => name.startsWith('data-') || name === 'tabindex')
          .map(({ name }) => name)
          .join(' ')
        if (seen.has(key)) return []
        seen.add(key)
      }
      return [
        {
          index,
          focus,
          pointer,
        },
      ]
    },
  )
}

function representativeRow(row) {
  // The matrix already checks the render and forced state of every icon and
  // button. Probe each button form, treatment, and tone without crossing
  // all three, and use the refresh button for native input on nested icons.
  if (row.startsWith('icon/') && row.endsWith('/button')) return false
  const button = /^button\/([^/]+)\/([^/]+)\/([^/]+)$/.exec(row)
  if (!button) return true
  const [, form, tone, treatment] = button
  return form === 'text'
    ? tone === 'default' || treatment === 'outline'
    : tone === 'default' && treatment === 'outline'
}

export async function checkVariantTargets(
  page,
  url,
  { representative = false } = {},
) {
  let targetsChecked = 0
  await page.setViewportSize({ width: 1600, height: 1000 })
  for (const { group, mode } of variantPages()) {
    await openVariants(page, url, group, mode, { allFocus: true })
    const rows = await page.evaluate(() => {
      // Keep the original mounted controls and event handlers. Attaching one
      // row at a time keeps focus and hover from relaying out the whole page.
      const body = document.querySelector('.variants-grid > tbody')
      const entries = [...body.children]
        .filter((node) => {
          const states = node.dataset.variantStates.split(' ')
          return states.includes('rest') && states.includes('hover')
        })
        .map((node) => [node.dataset.variantRow, node])
      globalThis.variantTargetRows = new Map(entries)
      body.replaceChildren()
      return [...globalThis.variantTargetRows.keys()]
    })
    // Run each distinct row with real input once. Rotate through the presets
    // and schemes. The layout case checks all combinations.
    const selectedRows = representative ? rows.filter(representativeRow) : rows
    for (const [presetIndex, preset] of reviewPresetIds.entries()) {
      if (representative && presetIndex % 2 !== (mode === 'dark' ? 1 : 0))
        continue
      const probeRows = representative
        ? selectedRows.filter(
            (_, index) => index % reviewPresetIds.length === presetIndex,
          )
        : selectedRows
      for (const row of probeRows) {
        await page.evaluate((name) => {
          document
            .querySelector('.variants-grid > tbody')
            .replaceChildren(globalThis.variantTargetRows.get(name))
          // Reattaching a specimen can restore its last focused control.
          // Start hit testing without that retained focus.
          document.activeElement?.blur?.()
        }, row)
        const rest = page.locator(
          `[data-preset="${preset}"][data-variant="${row}/rest"]`,
        )
        const rowTargets = await rest.evaluate(readTargets, targets)
        for (const { index, focus, pointer } of rowTargets) {
          const target = rest.locator(targets).nth(index)
          targetsChecked++
          if (pointer) {
            const reachable = await target.evaluate((node) => {
              const hit = () => {
                const rect = node.getBoundingClientRect()
                const x = rect.left + rect.width / 2
                const y = rect.top + rect.height / 2
                return node.contains(document.elementFromPoint(x, y))
              }
              if (hit()) return true
              node.scrollIntoView({ block: 'center', inline: 'center' })
              return hit()
            })
            assert.ok(
              reachable,
              `${mode}/${preset}/${row}: target ${index} missed hit testing`,
            )
          }
          if (focus) {
            // Roving-focus widgets move focus programmatically after a key
            // press. Establish keyboard modality for each of their targets.
            await target.focus()
            await page.keyboard.press('Shift')
            assert.ok(
              await target.evaluate((node) => node.matches(':focus-visible')),
              `${mode}/${preset}/${row}: target ${index} missed keyboard focus`,
            )
            await target.evaluate((node) => node.blur())
          }
        }
      }
    }
  }
  return targetsChecked
}
