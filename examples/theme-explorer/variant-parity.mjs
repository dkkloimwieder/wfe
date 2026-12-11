import { reviewPresetIds } from '../shared/appearance/theme-preset-cases.ts'
import assert from 'node:assert/strict'
import { openVariants, variantPages } from './variant-browser.mjs'
import {
  normalizeVariantBacking,
  paintDelta,
  readVariantPaint,
} from './variant-paint.mjs'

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
          pointerFocus: target.matches('.popup-option, .ui-menu-item'),
          name: target.className || target.tagName,
        },
      ]
    },
  )
}

function readProbe(target) {
  function paintSource(node, value) {
    const reference = /^url\(["']?#([^"')]+)["']?\)$/.exec(value)
    const pattern = reference && node.ownerDocument.getElementById(reference[1])
    if (!pattern || pattern.localName !== 'pattern') return value
    // Separate specimens get unique SVG IDs. Compare the referenced paint.
    const geometry = pattern.cloneNode(true)
    geometry.removeAttribute('id')
    return JSON.stringify([
      geometry.outerHTML,
      Array.from(pattern.children, (part) => {
        const style = getComputedStyle(part)
        return [
          style.fill,
          style.fillOpacity,
          style.stroke,
          style.strokeOpacity,
        ]
      }),
    ])
  }
  const nodes = [['control', target]]
  const frame = target.closest(
    '.ui-input-affix, .ui-input-group, .choice-control, .ui-control-frame, .ui-file-input',
  )
  if (frame && frame !== target) nodes.push(['frame', frame])
  const check = target
    .closest('.ui-toggle, .ui-radio-item')
    ?.querySelector('.ui-check-control, .ui-radio-control, .ui-switch-control')
  if (check && check !== target) nodes.push(['check', check])
  target
    .querySelectorAll(
      'svg, img, .ui-disclosure-arrow, .ui-disclosure-decoration',
    )
    .forEach((node, index) => {
      const owner = node.closest(
        'button, a[href], summary, [tabindex], [role="option"], [data-ui-action], .column-resize, .ui-menu-item, .ui-check-control, .ui-radio-control, .ui-switch-control',
      )
      if (owner === target || !target.contains(owner))
        nodes.push([`part ${index + 1}`, node])
    })
  return Object.fromEntries(
    nodes.flatMap(([label, node]) =>
      Object.entries(globalThis.readVariantPaint(node)).map(([name, value]) => [
        `${label} ${name}`,
        paintSource(node, value),
      ]),
    ),
  )
}

export async function checkVariantParity(page, url) {
  const problems = []
  let comparisons = 0
  const context = page.context()
  // Chromium can match :active without also hovering, focusing, or invoking
  // the action. The pressed specimen isolates the same single pseudo-class.
  const activeProbe =
    context.browser()?.browserType().name() === 'chromium'
      ? await context.newCDPSession(page)
      : null
  await activeProbe?.send('DOM.enable')
  await activeProbe?.send('CSS.enable')
  await page.setViewportSize({ width: 1600, height: 1000 })
  for (const { group, mode } of variantPages()) {
    await openVariants(page, url, group, mode, { allFocus: true })
    const nativeDocument = await activeProbe?.send('DOM.getDocument', {
      depth: 0,
    })
    await normalizeVariantBacking(page)
    await page.addStyleTag({
      // Each state sits in a different part of the grid. Compare the authored
      // inset with the same fit on both specimens. The geometry cases check
      // how the ring fits its actual neighbors and scroll container.
      content: `
        [data-variants-page] *, [data-variants-page] *::before, [data-variants-page] *::after {
          transition: none;
          animation: none;
        }
        .variant-sample *::before {
          --_ui-decoration-fit-top: 0px !important;
          --_ui-decoration-fit-right: 0px !important;
          --_ui-decoration-fit-bottom: 0px !important;
          --_ui-decoration-fit-left: 0px !important;
        }
      `,
    })
    await page.addScriptTag({
      content: `
        globalThis.readVariantPaint = ${readVariantPaint.toString()};
        globalThis.readVariantProbe = ${readProbe.toString()};
      `,
    })
    await page.evaluate(() => {
      const anchor = document.createElement('button')
      anchor.id = 'variant-probe-focus-sink'
      anchor.tabIndex = -1
      anchor.style.cssText =
        'position:fixed;top:0;left:0;width:4px;height:4px;opacity:0;z-index:10000'
      document.body.append(anchor)
    })
    const rows = await page.evaluate(() => {
      // Keep the original mounted controls and event handlers. Attaching one
      // row at a time keeps focus and hover from relaying out the whole page.
      const body = document.querySelector('.variants-grid > tbody')
      const entries = [...body.children]
        .filter((node) => {
          // Decoration color rows only show hover. A native comparison needs
          // the matching resting specimen to receive the pointer input.
          const states = node.dataset.variantStates.split(' ')
          return states.includes('rest') && states.includes('hover')
        })
        .map((node) => [node.dataset.variantRow, node])
      globalThis.variantParityRows = new Map(entries)
      body.replaceChildren()
      return [...globalThis.variantParityRows.keys()]
    })
    for (const preset of reviewPresetIds) {
      const previousProblemCount = problems.length
      for (const row of rows) {
        await page.evaluate((name) => {
          document
            .querySelector('.variants-grid > tbody')
            .replaceChildren(globalThis.variantParityRows.get(name))
          // Reattaching a specimen can restore its last focused control.
          // Hover and active probes start without that retained focus.
          document.activeElement?.blur?.()
        }, row)
        const sample = (state) =>
          page.locator(
            `[data-preset="${preset}"][data-variant="${row}/${state}"]`,
          )
        const rest = sample('rest')
        const rowTargets = await rest.evaluate(readTargets, targets)
        const forcedStates = await rest.evaluate(
          (rest, { selectors, indices }) =>
            Object.fromEntries(
              [
                ...rest.parentElement.querySelectorAll(
                  ':scope > .variant-sample:is([data-variant-state="hover"], [data-variant-state="focus"], [data-variant-state="pressed"])',
                ),
              ].map((sample) => {
                const nodes = sample.querySelectorAll(selectors)
                return [
                  sample.dataset.variantState,
                  Object.fromEntries(
                    indices.map((index) => [
                      index,
                      globalThis.readVariantProbe(nodes[index]),
                    ]),
                  ),
                ]
              }),
            ),
          { selectors: targets, indices: rowTargets.map(({ index }) => index) },
        )
        for (const {
          index,
          focus,
          pointer,
          pointerFocus,
          name,
        } of rowTargets) {
          const target = rest.locator(targets).nth(index)
          const compare = async (state) => {
            const actual = await target.evaluate((node, probeState) => {
              if (probeState !== 'focus' && node.matches(':focus-visible')) {
                // Mount callbacks can restore focus after the row was attached.
                // Move it outside the specimen before isolating another state.
                document
                  .getElementById('variant-probe-focus-sink')
                  .focus({ preventScroll: true })
              }
              return globalThis.readVariantProbe(node)
            }, state)
            const forced = forcedStates[state][index]
            const difference = paintDelta(actual, forced)
            if (
              state === 'focus' &&
              actual['control outline-style'] === 'auto' &&
              forced['control outline-style'] === 'none'
            ) {
              // The browser can supply its own focus outline. The specimen
              // mirrors author rules, which do not set an outline here.
              delete difference['control outline-color']
              delete difference['control outline-style']
              delete difference['control outline-width']
            }
            comparisons++
            if (Object.keys(difference).length > 0) {
              const native = await target.evaluate((node) => ({
                hover: node.matches(':hover'),
                focusVisible: node.matches(':focus-visible'),
                active: node.matches(':active'),
                highlighted: node.hasAttribute('data-highlighted'),
              }))
              problems.push({
                mode,
                preset,
                row,
                name,
                index,
                state,
                native,
                difference,
              })
            }
          }
          if (forcedStates.pressed && nativeDocument) {
            const attribute = 'data-variant-native-active'
            await target.evaluate(
              (node, name) => node.setAttribute(name, ''),
              attribute,
            )
            const { nodeId } = await activeProbe.send('DOM.querySelector', {
              nodeId: nativeDocument.root.nodeId,
              selector: `[${attribute}]`,
            })
            await target.evaluate(
              (node, name) => node.removeAttribute(name),
              attribute,
            )
            assert.ok(nodeId, 'Expected a node for the native :active probe')
            await activeProbe.send('CSS.forcePseudoState', {
              nodeId,
              forcedPseudoClasses: ['active'],
            })
            try {
              await compare('pressed')
            } finally {
              await activeProbe.send('CSS.forcePseudoState', {
                nodeId,
                forcedPseudoClasses: [],
              })
            }
          }
          if (pointer) {
            // A pointer move can give a menu option focus. Start in pointer
            // modality so an earlier keyboard probe cannot add a focus ring.
            if (pointerFocus) await page.mouse.click(2, 2)
            const point = await target.evaluate((node) => {
              const hit = () => {
                const rect = node.getBoundingClientRect()
                const x = rect.left + rect.width / 2
                const y = rect.top + rect.height / 2
                return node.contains(document.elementFromPoint(x, y))
                  ? { x, y }
                  : null
              }
              const current = hit()
              if (current) return current
              node.scrollIntoView({ block: 'center', inline: 'center' })
              return hit()
            })
            assert.ok(
              point,
              `${mode}/${preset}/${row}: target ${index} missed hit testing`,
            )
            await page.mouse.move(point.x, point.y)
            await compare('hover')
            await page.mouse.move(0, 0)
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
            await compare('focus')
            await target.evaluate((node) => node.blur())
          }
        }
      }
      console.log(
        `Variants parity ${mode}/${group}/${preset}: ${comparisons} comparisons, ${problems.length} differences so far`,
      )
      if (problems.length > previousProblemCount)
        console.log(
          problems.slice(previousProblemCount, previousProblemCount + 3),
        )
    }
  }
  await activeProbe?.detach()
  return { comparisons, problems }
}
