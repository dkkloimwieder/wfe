import { reviewPresetIds } from '../shared/appearance/theme-preset-cases.ts'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { createServer, preview } from 'vite'
import { chromium, expect } from '@playwright/test'
import { choiceControl } from '../shared/controls/select-review.mjs'
import {
  loadPage,
  attachDiagnostics,
  createRecorder,
  errorDetails,
  errorText,
  finalizeReport,
  launchBrowser,
  selectGroups,
} from '../shared/browser/runner.mjs'
import { withArtifactRun } from '../../scripts/artifacts.mjs'
import { openVariants, variantPages } from './variant-browser.mjs'
import { measureTextCentering } from './text-centering.mjs'
import {
  fieldFrameProblems,
  measureFieldFrames,
  rowFieldKinds,
} from './field-metrics.mjs'
import { checkVariantParity } from './variant-parity.mjs'
import { matchesVariantState } from './variant-state-policy.mjs'
import statePaintExceptions from './variant-state-exceptions.json' with { type: 'json' }
import {
  measureVariants,
  variantStateGroups,
  writeVariantAudit,
} from './variant-audit.mjs'

const presetLabels = reviewPresetIds.map((preset) =>
  preset === 'default' ? 'Sketchy' : preset[0].toUpperCase() + preset.slice(1),
)
const statePaintByProfile = new Map(
  statePaintExceptions.flatMap(({ profiles, exceptions }) =>
    profiles.map((profile) => [profile, exceptions]),
  ),
)

const stateExceptions = [
  {
    name: 'Passive display samples',
    reason:
      'The breadcrumb link owns interactive paint. The breadcrumb container and other display roles show content.',
    matches: ({ role }) => role === 'display',
  },
  {
    name: 'Surface visibility',
    reason:
      'A surface mounts on open. Its trigger or nested control owns pointer, focus and selection paint.',
    matches: ({ role, state }) => role === 'surfaces' && state !== 'disabled',
  },
  {
    name: 'Closed disclosure',
    reason: 'The closed specimen repeats the resting state.',
    matches: ({ state }) => state === 'closed',
  },
  {
    name: 'Open disclosure headers',
    reason:
      'The disclosure glyph shows the expanded state. The header has no outer shadow.',
    matches: ({ role, state, component }) =>
      role === 'actions' &&
      state === 'open' &&
      component === 'ui-disclosure-trigger',
  },
  {
    name: 'Sidebar card backing',
    reason: 'The navigation card owns its dotted hover backing.',
    matches: ({ preset, role, state, row, component }) =>
      preset === 'default' &&
      role === 'actions' &&
      state === 'hover' &&
      row.startsWith('sidebar-group/') &&
      component === 'ui-disclosure-trigger',
  },
  {
    name: 'Selected sidebar link backing',
    reason: 'Sketchy marks the current link with a dotted backing and border.',
    matches: ({ preset, role, state, row, component }) =>
      preset === 'default' &&
      role === 'actions' &&
      state === 'selected' &&
      row.startsWith('sidebar-group/') &&
      component === 'a',
  },
  {
    name: 'Selected tab hover',
    reason: 'The current tab keeps its selected appearance on hover.',
    matches: ({ preset, role, row, state, selected }) =>
      preset !== 'default' &&
      role === 'actions' &&
      row.startsWith('tabs/') &&
      state === 'hover' &&
      selected,
  },
  {
    name: 'Open field adornments',
    reason:
      'The surrounding field shows the open state for an attached trigger.',
    matches: ({ role, state, fieldAdornment }) =>
      role === 'actions' && state === 'open' && fieldAdornment,
  },
  {
    name: 'Hover over an expanded choice field',
    reason:
      'The open frame already shows its active paint when the list stays open.',
    matches: ({ role, state, row, open }) =>
      role === 'fields' && state === 'hover' && open && row.endsWith('-items'),
  },
  {
    name: 'Disabled filled buttons',
    reason: 'Filled buttons share a disabled fill, border and text color.',
    matches: ({ role, row, state }) =>
      role === 'actions' &&
      state === 'disabled' &&
      row.startsWith('button/') &&
      row.endsWith('/filled'),
  },
  {
    name: 'Calendar range underlay',
    reason: 'The continuous fill shows which dates fall between the two ends.',
    matches: ({ role, row, state }) =>
      role === 'choices' &&
      state === 'selected' &&
      row.startsWith('range-calendar/'),
    ignore: ['background-image', 'background-size'],
  },
  {
    name: 'Select active descendant',
    reason:
      'Opening a list with a selected value also highlights its keyboard starting point.',
    matches: ({ role, row, state }) =>
      role === 'choices' && state === 'selected' && row.startsWith('select/'),
    ignore: [
      'outline-color',
      'outline-offset',
      'outline-style',
      'outline-width',
    ],
  },
  {
    name: 'Open Clean triggers',
    reason:
      'A Clean trigger keeps its pressed fill while its menu is open, so hover adds no paint.',
    matches: ({ preset, role, state, open }) =>
      preset === 'clean' && role === 'actions' && state === 'hover' && open,
  },
  {
    name: 'Clean command starting point',
    reason:
      'The first command result is the keyboard starting point and already shows the shared row fill.',
    matches: ({ preset, role, state, row, component, index }) =>
      preset === 'clean' &&
      role === 'choices' &&
      ['hover', 'focus'].includes(state) &&
      row.startsWith('command/') &&
      component === 'ui-menu-item' &&
      index === 0,
  },
  {
    name: 'Expanded Clean tree rows',
    reason:
      'Clean rows have no open ring. The tree toggle shows the expanded state.',
    matches: ({ preset, role, state, row }) =>
      preset === 'clean' &&
      role === 'choices' &&
      state === 'open' &&
      row === 'tree/items',
  },
  {
    name: 'Field adornments',
    reason: 'The field frame draws the focus ring for its inner actions.',
    matches: ({ role, state, fieldAdornment }) =>
      role === 'actions' && state === 'focus' && fieldAdornment,
  },
]

const roleStates = {
  actions: [
    'hover',
    'focus',
    'selected',
    'open',
    'disabled',
    'invalid',
    'read-only',
  ],
  fields: ['hover', 'focus', 'open', 'disabled', 'invalid', 'read-only'],
  choices: ['hover', 'focus', 'selected', 'open', 'disabled', 'read-only'],
  checks: ['hover', 'focus', 'selected', 'disabled', 'invalid', 'read-only'],
  surfaces: ['disabled'],
}

const groups = [
  'surfaces',
  'text',
  'borders',
  'colors',
  'sizing',
  'radius',
  'shadows',
  'spacing',
]

await withArtifactRun({ suite: 'theme-explorer' }, async (artifacts) => {
  // Contrast below target is a finding. It never fails a case or the run.
  const report = { cases: [], errors: [], warnings: [], contrastFindings: [] }
  const reportContrast = (finding) => {
    report.contrastFindings.push(finding)
    console.log(
      `CONTRAST ${finding.case}: ${finding.pair} ${finding.ratio.toFixed(2)}:1, target ${finding.target}:1`,
    )
  }
  let closeServer, browser, page, detach
  try {
    report.groups = selectGroups({ 'theme-explorer': true })
    const casePattern = process.env.THEME_CASE_PATTERN
      ? new RegExp(process.env.THEME_CASE_PATTERN)
      : undefined
    let explorerUrl = process.env.THEME_URL
    if (!explorerUrl) {
      const configFile = 'examples/theme-explorer/vite.config.ts'
      if (casePattern) {
        const server = await createServer({
          configFile,
          cacheDir: `${artifacts.directory}/vite-cache`,
          server: { host: '127.0.0.1', port: 0 },
        })
        closeServer = () => server.close()
        await server.listen()
        explorerUrl = server.resolvedUrls.local[0]
      } else {
        execFileSync(
          'pnpm',
          ['exec', 'vite', 'build', '--config', configFile],
          {
            stdio: 'inherit',
          },
        )
        const server = await preview({
          configFile,
          preview: { host: '127.0.0.1', port: 0 },
        })
        closeServer = () =>
          new Promise((resolve, reject) =>
            server.httpServer.close((error) =>
              error ? reject(error) : resolve(),
            ),
          )
        explorerUrl = server.resolvedUrls.local[0]
      }
    }
    browser = await launchBrowser({
      chromium,
      launchOptions: {
        args: ['--no-sandbox'],
        ignoreDefaultArgs: ['--hide-scrollbars'],
      },
    })
    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      permissions: ['clipboard-read', 'clipboard-write'],
    })
    page = await context.newPage()
    detach = attachDiagnostics(page, report)
    const recordCase = createRecorder(report)
    function record(name, work) {
      if (!casePattern || casePattern.test(name)) return recordCase(name, work)
    }
    function recordExplorer(name, work) {
      return record(name, async () => {
        if (casePattern || !report.cases.length)
          await loadPage(page, explorerUrl)
        await work()
      })
    }
    const root = page.locator('.ui-theme').first()
    const token = (name) => page.locator(`[data-token="${name}"]`)
    const rootValue = (name) =>
      root.evaluate(
        (node, name) => getComputedStyle(node).getPropertyValue(name).trim(),
        name,
      )
    const css = page.getByRole('textbox', {
      name: 'Changed tokens as CSS',
      exact: true,
    })
    async function choose(label, option) {
      await choiceControl(page, { name: label, exact: true }).click()
      await page.getByRole('option', { name: option, exact: true }).click()
    }

    await recordExplorer(
      'Explorer lists grouped tokens with live values',
      async () => {
        await expect(token('--ui-radius').locator('input')).not.toHaveValue('')
        // Each token group is a section titled by its summary label.
        const listed = await page
          .getByRole('navigation', { name: 'Theme tokens' })
          .locator(':scope > .ui-section .ui-section-label')
          .evaluateAll((nodes) =>
            nodes.map((node) => node.firstChild?.textContent),
          )
        for (const group of groups) assert.ok(listed.includes(group), group)
        const mismatches = await page.evaluate(() => {
          const style = getComputedStyle(document.querySelector('.ui-theme'))
          return [...document.querySelectorAll('[data-token]')].flatMap(
            (field) => {
              const name = field.getAttribute('data-token')
              const shown = field.querySelector('input').value
              const actual = style.getPropertyValue(name).trim()
              return shown === actual ? [] : [{ name, shown, actual }]
            },
          )
        })
        assert.deepEqual(mismatches, [])
      },
    )

    await recordExplorer(
      'Editing a token applies live, exports CSS and resets',
      async () => {
        const field = token('--ui-radius')
        const input = field.locator('input')
        const original = await input.inputValue()
        const reset = field.getByRole('button', { name: 'Reset --ui-radius' })
        await expect(reset).toBeDisabled()
        await input.fill('7px')
        await expect.poll(() => rootValue('--ui-radius')).toBe('7px')
        const button = page
          .getByRole('group', { name: 'primary buttons' })
          .getByRole('button', { name: 'outline' })
        await expect
          .poll(() =>
            button.evaluate(
              (node) => getComputedStyle(node).borderTopLeftRadius,
            ),
          )
          .toBe('7px')
        await expect(css).toHaveValue(/--ui-radius: 7px;/)
        await expect(css).toHaveValue(/data-ui-preset='default'/)
        await page
          .getByRole('button', { name: 'Copy changes as CSS', exact: true })
          .click()
        await expect(page.locator('[data-copy-status]')).toHaveText(
          'Copied the changed tokens.',
        )
        assert.equal(
          await page.evaluate(() => navigator.clipboard.readText()),
          await css.inputValue(),
        )
        await reset.click()
        await expect.poll(() => rootValue('--ui-radius')).toBe(original)
        await expect(input).toHaveValue(original)
        await expect(css).toHaveValue('')
        await expect(reset).toBeDisabled()
      },
    )

    await recordExplorer(
      'Preset switch replaces tokens and keeps edits per preset',
      async () => {
        await token('--ui-gap').locator('input').fill('13px')
        await expect.poll(() => rootValue('--ui-gap')).toBe('13px')
        await choose('Preset', 'Laser')
        await expect(root).toHaveAttribute('data-ui-preset', 'laser')
        await expect(page.locator('[data-token-panel]')).toHaveAttribute(
          'data-token-panel',
          'laser',
        )
        await expect.poll(() => rootValue('--ui-gap')).not.toBe('13px')
        await expect(css).toHaveValue('')
        // Each token names the tokens.css block that sets it.
        await expect(
          token('--ui-radius').locator('[data-token-source]'),
        ).toHaveText(/^Base/)
        const laserGlow = token('--ui-laser-glow-width')
        await expect(laserGlow.locator('[data-token-source]')).toHaveText(
          'Laser',
        )
        await expect(
          token('--ui-font-size').locator('[data-token-source]'),
        ).toHaveText(/^Base/)
        const all = await page.locator('[data-token]').count()
        await page
          .getByText('Show only tokens that a block overrides', { exact: true })
          .click()
        await expect
          .poll(() => page.locator('[data-token]').count())
          .toBeLessThan(all)
        await expect(token('--ui-font-size')).toHaveCount(0)
        await expect(token('--ui-radius')).toHaveCount(0)
        await expect(laserGlow).toHaveCount(1)
        await page
          .getByText('Show only tokens that a block overrides', { exact: true })
          .click()
        await expect.poll(() => page.locator('[data-token]').count()).toBe(all)
        await expect
          .poll(
            async () =>
              (await laserGlow.locator('input').inputValue()) ===
              (await rootValue('--ui-laser-glow-width')),
          )
          .toBe(true)
        await choose('Preset', 'Vanilla')
        await expect(root).toHaveAttribute('data-ui-preset', 'vanilla')
        await choose('Preset', 'Clean')
        await expect(root).toHaveAttribute('data-ui-preset', 'clean')
        await expect(
          token('--ui-radius').locator('[data-token-source]'),
        ).toHaveText('Clean')
        await token('--ui-gap').locator('input').fill('11px')
        await expect.poll(() => rootValue('--ui-gap')).toBe('11px')
        await choose('Preset', 'Sketchy')
        await expect(root).toHaveAttribute('data-ui-preset', 'default')
        await expect.poll(() => rootValue('--ui-gap')).toBe('13px')
        await expect(css).toHaveValue(/--ui-gap: 13px;/)
        await page
          .getByRole('button', { name: 'Reset all', exact: true })
          .click()
        await expect(css).toHaveValue('')
        await expect.poll(() => rootValue('--ui-gap')).not.toBe('13px')
        await choose('Preset', 'Clean')
        await expect.poll(() => rootValue('--ui-gap')).toBe('11px')
        await page
          .getByRole('button', { name: 'Reset all', exact: true })
          .click()
        await choose('Preset', 'Sketchy')
      },
    )

    await recordExplorer(
      'Dialog and sheet stay in the theme and restore focus',
      async () => {
        for (const [trigger, title] of [
          ['Open dialog', 'Record information'],
          ['Open sheet', 'Display details'],
        ]) {
          const opener = page.getByRole('button', {
            name: trigger,
            exact: true,
          })
          await opener.click()
          const dialog = page.getByRole('dialog', { name: title })
          await expect(dialog).toBeVisible()
          assert.equal(
            await dialog.evaluate((node) =>
              Boolean(node.closest('.ui-theme[data-ui-preset="default"]')),
            ),
            true,
          )
          await page.keyboard.press('Escape')
          await expect(dialog).toBeHidden()
          await expect(opener).toBeFocused()
        }
      },
    )

    await recordExplorer(
      'Disabled controls stay opaque so no layer shows through',
      async () => {
        // Element opacity would let the dotted backing behind a control show through.
        const opaque = (locator) =>
          locator.evaluate((node) => {
            const style = getComputedStyle(node)
            // rgba(r, g, b, a), rgb(r g b / a) and color(srgb r g b / a) carry alpha last.
            const color = style.backgroundColor
            const parts = color.slice(color.indexOf('(') + 1, -1)
            const alpha = parts.includes('/')
              ? parts.split('/')[1]
              : color.startsWith('rgba(')
                ? parts.split(',')[3]
                : '1'
            return { opacity: style.opacity, alpha: Number(alpha) }
          })
        for (const preset of presetLabels) {
          await choose('Preset', preset)
          const field = token('--ui-radius')
          await field.locator('input').focus()
          await field.locator('input').hover()
          const reset = field.getByRole('button', { name: 'Reset --ui-radius' })
          await expect(reset).toBeDisabled()
          const sections = page.getByRole('tablist', {
            name: 'Record sections',
            exact: true,
          })
          const tab = sections.getByRole('tab', {
            name: 'Unavailable',
            exact: true,
          })
          const resetPaint = await opaque(reset)
          assert.equal(resetPaint.opacity, '1', preset)
          // The decorated reset has a face. The plain frame paints behind its action.
          const resetSurface =
            preset === 'Sketchy'
              ? resetPaint
              : await opaque(field.locator('.ui-input-group'))
          assert.deepEqual(resetSurface, { opacity: '1', alpha: 1 }, preset)
          // Clean tabs are flat. A face is absent or opaque, and the disabled
          // tab keeps the face of its unselected sibling in the same list.
          const restingTab = sections.getByRole('tab', {
            name: 'Notes',
            exact: true,
          })
          const tabFace =
            preset === 'Clean' ? (await opaque(restingTab)).alpha : 1
          assert.ok([0, 1].includes(tabFace), `${preset} tab face ${tabFace}`)
          assert.deepEqual(
            await opaque(tab),
            { opacity: '1', alpha: tabFace },
            preset,
          )
        }
        await choose('Preset', 'Sketchy')
      },
    )

    await recordExplorer(
      'The token rail has cards and the table filter pane stays flush',
      async () => {
        for (const preset of presetLabels) {
          await choose('Preset', preset)
          const padding = []
          for (const selector of [
            '.ui-dashboard-navigation',
            '.table-workspace-controls-body',
          ]) {
            const { gaps, content, sidebarGap } = await page
              .locator(selector)
              .evaluate((rail) => {
                const sections = [
                  ...rail.querySelectorAll(':scope > .ui-section'),
                ]
                const frame = rail.getBoundingClientRect()
                const left = frame.left + rail.clientLeft
                const right = left + rail.clientWidth
                let previousBottom = frame.top + rail.clientTop - rail.scrollTop
                const gaps = sections.map((section) => {
                  const box = section.getBoundingClientRect()
                  const gap = [
                    box.left - left,
                    right - box.right,
                    box.top - previousBottom,
                  ]
                  previousBottom = box.bottom
                  return gap
                })
                return {
                  gaps,
                  sidebarGap: parseFloat(
                    getComputedStyle(rail).getPropertyValue(
                      '--ui-control-padding-y',
                    ),
                  ),
                  content: getComputedStyle(
                    sections[0].querySelector(
                      ':scope > .ui-collapsible-content',
                    ),
                  ).padding,
                }
              })
            const detail = `${preset} ${selector} ${JSON.stringify(gaps)}`
            assert.ok(gaps.length > 2, detail)
            const expected =
              selector === '.ui-dashboard-navigation' ? sidebarGap : 0
            assert.ok(
              gaps.flat().every((gap) => Math.abs(gap - expected) < 0.5),
              detail,
            )
            padding.push(content)
          }
          assert.equal(padding[0], padding[1], preset)
        }
        await choose('Preset', 'Sketchy')
      },
    )

    await recordExplorer(
      'Section and table band decoration paints in view and on top',
      async () => {
        for (const preset of presetLabels) {
          await choose('Preset', preset)
          await page.mouse.move(0, 0)
          // Clean docks its sections without a border.
          const borderless = preset === 'Clean'
          // The theme fits rings again in a frame after a scroll.
          await page.evaluate(async () => {
            document
              .querySelector('.table-workspace-header')
              .scrollIntoView({ block: 'nearest' })
            await new Promise((resolve) => setTimeout(resolve, 250))
            await new Promise((resolve) =>
              requestAnimationFrame(() => requestAnimationFrame(resolve)),
            )
          })
          const report = await page.evaluate((borderless) => {
            const problems = []
            for (const section of document.querySelectorAll('.ui-section')) {
              const name = section.querySelector('summary').textContent.trim()
              const face = getComputedStyle(section)
              const card = section.classList.contains('ui-sidebar-group-panel')
              const decorated = Boolean(
                card &&
                section
                  .closest('[data-ui-tokens]')
                  ?.hasAttribute('data-ui-decoration'),
              )
              const hasLayer =
                getComputedStyle(section, '::before').content !== 'none'
              if (hasLayer !== decorated)
                problems.push(
                  `${name}: unexpected decoration layer (${hasLayer})`,
                )
              if (
                face.outlineStyle !== 'none' ||
                (face.borderStyle === 'solid') !== (card && !borderless)
              )
                problems.push(
                  `${name}: unexpected section frame (${face.borderStyle})`,
                )
            }
            const header = document.querySelector('.table-workspace-header')
            header.scrollIntoView({ block: 'nearest' })
            const headers = [...header.querySelectorAll('.ui-button')]
            let decorated = 0
            for (const node of headers) {
              const layer = getComputedStyle(node, '::before')
              if (layer.content === 'none' || layer.position !== 'absolute')
                continue
              decorated++
              const name = `${node.className} ${node.textContent.trim().slice(0, 24)}`
              const box = node.getBoundingClientRect()
              const face = getComputedStyle(node)
              const inset = (side) =>
                parseFloat(layer[side]) +
                parseFloat(face.getPropertyValue(`border-${side}-width`))
              const ring = {
                left: box.left + inset('left'),
                top: box.top + inset('top'),
                right: box.right - inset('right'),
                bottom: box.bottom - inset('bottom'),
              }
              // The parent surface sits below the ring and the action face sits above it.
              if (getComputedStyle(node.parentElement).isolation !== 'isolate')
                problems.push(`${name}: no shared stacking context`)
              if (layer.pointerEvents !== 'none')
                problems.push(`${name}: decoration takes input`)
              // Use the transformed corners when the decoration tilts.
              if (layer.transform !== 'none') {
                const [originX, originY] = layer.transformOrigin
                  .split(' ')
                  .map(parseFloat)
                const matrix = new DOMMatrix(layer.transform)
                const width = ring.right - ring.left
                const height = ring.bottom - ring.top
                const corners = [
                  [0, 0],
                  [width, 0],
                  [0, height],
                  [width, height],
                ].map(([x, y]) =>
                  matrix.transformPoint({ x: x - originX, y: y - originY }),
                )
                const xs = corners.map(
                  ({ x, w }) => ring.left + originX + x / w,
                )
                const ys = corners.map(({ y, w }) => ring.top + originY + y / w)
                Object.assign(ring, {
                  left: Math.min(...xs),
                  right: Math.max(...xs),
                  top: Math.min(...ys),
                  bottom: Math.max(...ys),
                })
              }
              for (
                let parent = node.parentElement;
                parent && parent !== document.body;
                parent = parent.parentElement
              ) {
                const style = getComputedStyle(parent)
                const frame = parent.getBoundingClientRect()
                const left = frame.left + parent.clientLeft
                const right = left + parent.clientWidth
                const top = frame.top + parent.clientTop
                const bottom = top + parent.clientHeight
                const horizontal =
                  style.overflowX !== 'visible' &&
                  (ring.left < left - 0.5 || ring.right > right + 0.5)
                const vertical =
                  style.overflowY !== 'visible' &&
                  (ring.top < top - 0.5 || ring.bottom > bottom + 0.5)
                if (horizontal || vertical)
                  problems.push(
                    `${name}: clipped by ${parent.className} ${JSON.stringify({ ring, left, right, top, bottom })}`,
                  )
              }
              const middleX = (box.left + box.right) / 2
              const middleY = (box.top + box.bottom) / 2
              for (const [x, y] of [
                [box.left + 1, middleY],
                [box.right - 1, middleY],
                [middleX, box.top + 1],
              ]) {
                const hit = document.elementFromPoint(x, y)
                if (!hit || !(hit === node || node.contains(hit)))
                  problems.push(
                    `${name}: covered at ${Math.round(x)},${Math.round(y)} by ${hit?.className}`,
                  )
              }
            }
            return { decorated, headers: headers.length, problems }
          }, borderless)
          assert.ok(report.headers > 0, preset)
          assert.equal(
            report.decorated,
            preset === 'Sketchy' ? report.headers : 0,
            preset,
          )
          assert.deepEqual(report.problems, [], preset)
          if (preset === 'Sketchy') {
            // Header actions keep the shared tilt and use the accent ring and
            // dots, even when the theme chooses neutral decoration borders.
            const paint = await page.evaluate(() => {
              const root = document
                .querySelector('.table-workspace-header')
                .closest('[data-ui-tokens]')
              const choice = root.getAttribute('data-ui-border-color')
              const dots = root.getAttribute('data-ui-dot-color')
              root.setAttribute('data-ui-border-color', 'neutral')
              root.setAttribute('data-ui-dot-color', 'neutral')
              const probe = document.createElement('span')
              root.append(probe)
              const resolve = (color) => {
                probe.style.color = color
                return getComputedStyle(probe).color
              }
              const ring = resolve(
                'color-mix(in srgb, var(--ui-accent) var(--ui-decoration-border-opacity, 100%), transparent)',
              )
              const dot = resolve(
                'color-mix(in srgb, var(--ui-accent) var(--ui-decoration-dot-opacity, 50%), transparent)',
              )
              probe.remove()
              const paint = [
                ...document.querySelectorAll(
                  '.table-workspace-header .ui-button:not(.table-workspace-title-face)',
                ),
              ].map((node) => {
                const layer = getComputedStyle(node, '::before')
                return {
                  name: node.getAttribute('aria-label') || node.textContent,
                  tilted: layer.transform !== 'none',
                  border: layer.borderTopColor === ring,
                  dots: layer.backgroundImage.includes(dot),
                }
              })
              if (choice === null) root.removeAttribute('data-ui-border-color')
              else root.setAttribute('data-ui-border-color', choice)
              if (dots === null) root.removeAttribute('data-ui-dot-color')
              else root.setAttribute('data-ui-dot-color', dots)
              return paint
            })
            assert.ok(paint.length > 0, 'Sketchy header actions')
            for (const action of paint)
              assert.deepEqual(
                action,
                { ...action, tilted: true, border: true, dots: true },
                `Sketchy header action ${action.name}`,
              )
            const toggle = page.getByRole('button', { name: 'Table controls' })
            await toggle.hover()
            await toggle.focus()
            await page.keyboard.press('Shift')
            await expect(toggle).toBeFocused()
            await expect(
              toggle.and(page.locator(':focus-visible')),
            ).toBeVisible()
            const header = page.locator('.table-workspace-header')
            const shown = await header.screenshot({ animations: 'disabled' })
            const hidden = await header.screenshot({
              animations: 'disabled',
              style:
                '.table-controls-toggle::before { visibility: hidden !important; }',
            })
            assert.ok(
              !shown.equals(hidden),
              'The hovered table control still has a ring with keyboard focus',
            )
          }
        }
        await choose('Preset', 'Sketchy')
      },
    )

    await recordExplorer(
      'Sketchy sections show the dotted indicator on hover, focus and open',
      async () => {
        await choose('Preset', 'Sketchy')
        const section = page
          .getByRole('navigation', { name: 'Theme tokens' })
          .locator(':scope > .ui-section')
          .first()
        const summary = section.locator('summary')
        const glyph = summary.locator('.ui-disclosure-decoration')
        const glyphUses = (role) =>
          glyph.evaluate((path, role) => {
            const svg = path.ownerSVGElement
            const dots = svg.querySelector('pattern circle')
            const color = getComputedStyle(path).stroke
            svg.style.color = `var(--ui-${role})`
            const expected = getComputedStyle(svg).color
            svg.style.removeProperty('color')
            return (
              color === expected && getComputedStyle(dots).fill === expected
            )
          }, role)
        const appearance = () =>
          glyph.evaluate((path) => {
            const style = getComputedStyle(path)
            const arrow = path.ownerSVGElement.querySelector(
              '.ui-disclosure-arrow',
            )
            return {
              opacity: style.opacity,
              arrow: getComputedStyle(arrow).visibility,
              scale: style.scale,
            }
          })
        if (await section.evaluate((node) => node.open)) await summary.click()
        await page.mouse.move(0, 0)
        const normal = await appearance()
        assert.deepEqual(normal, {
          opacity: '0',
          arrow: 'visible',
          scale: 'none',
        })

        const revealed = { opacity: '1', arrow: 'hidden', scale: 'none' }
        await summary.hover()
        assert.deepEqual(await appearance(), revealed)
        assert.ok(await glyphUses('accent'), 'hover uses accent')
        await page.mouse.move(0, 0)
        await page.keyboard.press('Shift')
        await summary.focus()
        await expect(summary.and(page.locator(':focus-visible'))).toBeFocused()
        assert.deepEqual(await appearance(), revealed)
        assert.ok(await glyphUses('accent'), 'keyboard focus uses accent')

        await summary.click()
        await expect(section).toHaveAttribute('open', '')
        await page.mouse.move(0, 0)
        await summary.evaluate((node) => node.blur())
        await expect(summary).toHaveCSS('box-shadow', 'none')
        assert.deepEqual(await appearance(), {
          opacity: '1',
          arrow: 'hidden',
          scale: '0.9',
        })
        assert.ok(await glyphUses('primary'), 'open section uses primary')

        await summary.click()
        await expect(section).not.toHaveAttribute('open')
        await summary.evaluate((node) => node.blur())
        await page.mouse.move(0, 0)
        assert.deepEqual(await appearance(), normal)
      },
    )

    await recordExplorer(
      'Table and tabs respond inside the explorer',
      async () => {
        const table = page.getByRole('region', { name: 'Table' })
        await expect(
          table.getByRole('cell', { name: 'Sample record' }),
        ).toBeVisible()
        const notes = page.getByRole('tab', { name: 'Notes', exact: true })
        await notes.click()
        await expect(notes).toHaveAttribute('aria-selected', 'true')
      },
    )

    await recordExplorer(
      'Phone width keeps the page inside the viewport',
      async () => {
        await page.setViewportSize({ width: 390, height: 844 })
        await expect
          .poll(() =>
            page.evaluate(
              () =>
                document.documentElement.scrollWidth -
                document.documentElement.clientWidth,
            ),
          )
          .toBeLessThanOrEqual(0)
        assert.deepEqual(report.errors, [])
        assert.deepEqual(report.warnings, [])
      },
    )

    await record(
      'Clean inverted buttons keep a distinct face in both schemes',
      async () => {
        for (const mode of ['light', 'dark']) {
          await openVariants(page, explorerUrl, 'buttons', mode)
          const sample = page.locator(
            '[data-preset="clean"][data-variant="button/text/neutral/inverted/rest"] button',
          )
          const ghost = page.locator(
            '[data-preset="clean"][data-variant="button/text/neutral/ghost/rest"] button',
          )
          const filled = page.locator(
            '[data-preset="clean"][data-variant="button/text/neutral/filled/rest"] button',
          )
          const fill = (button) =>
            button.evaluate((node) => getComputedStyle(node).backgroundColor)
          const face = await fill(sample)
          assert.notEqual(face, await fill(ghost), mode)
          assert.notEqual(face, await fill(filled), mode)
          for (const primary of ['yellow', 'violet']) {
            const primaryButton = page.locator(
              '[data-preset="clean"][data-variant="button/text/primary/inverted/rest"] button',
            )
            await primaryButton.evaluate((node, color) => {
              node.closest('.ui-theme').setAttribute('data-ui-primary', color)
            }, primary)
            assert.equal(await fill(primaryButton), face, `${mode} ${primary}`)
          }
        }
      },
    )

    await record(
      'Variants show neutral keyboard focus and distinct role hues',
      async () => {
        await page.setViewportSize({ width: 1600, height: 1000 })
        for (const mode of ['light', 'dark']) {
          await openVariants(page, explorerUrl, 'buttons', mode)

          const samples = await page.evaluate((reviewPresetIds) => {
            // Canvas normalizes both rgb() and modern CSS color forms to sRGB.
            const canvas = document.createElement('canvas')
            canvas.width = canvas.height = 1
            const pixel = canvas.getContext('2d', { willReadFrequently: true })
            function channels(color) {
              pixel.clearRect(0, 0, 1, 1)
              pixel.fillStyle = color
              pixel.fillRect(0, 0, 1, 1)
              return [...pixel.getImageData(0, 0, 1, 1).data]
            }
            function paint(preset, role, state) {
              return getComputedStyle(
                document.querySelector(
                  `[data-preset="${preset}"][data-variant="button/text/${role}/filled/${state}"] button`,
                ),
              )
            }
            return reviewPresetIds.map((preset) => ({
              preset,
              roles: ['primary', 'secondary', 'accent'].map((role) => {
                const focus = paint(preset, role, 'focus')
                const rest = paint(preset, role, 'rest')
                const disabled = paint(preset, role, 'disabled')
                const surface = rest.getPropertyValue('--ui-surface')
                return {
                  role,
                  ring: channels(focus.outlineColor),
                  ringVisible:
                    focus.outlineStyle !== 'none' &&
                    parseFloat(focus.outlineWidth) > 0,
                  fill: channels(rest.backgroundColor),
                  surface: channels(surface),
                  disabledFill: channels(disabled.backgroundColor),
                  disabledBorder: channels(disabled.borderTopColor),
                  disabledText: channels(disabled.color),
                  expectedDisabledFill: channels(
                    disabled.getPropertyValue('--ui-disabled-fill'),
                  ),
                  expectedDisabledText: channels(
                    disabled.getPropertyValue('--ui-disabled-fill-text'),
                  ),
                }
              }),
            }))
          }, reviewPresetIds)

          for (const { preset, roles } of samples) {
            const hues = []
            for (const sample of roles) {
              const { role, ring, ringVisible, fill, surface } = sample
              const [red, green, blue, alpha] = ring
              const detail = `${preset} ${mode} ${role}`
              assert.ok(ringVisible && alpha > 0, `${detail} ring is visible`)
              assert.ok(
                red === green && green === blue,
                `${detail} ring is neutral: ${ring}`,
              )
              const [r, g, b, opacity] = fill
              assert.ok(
                opacity > 0 && Math.max(r, g, b) > Math.min(r, g, b),
                `${detail} fill has a hue: ${fill}`,
              )
              assert.deepEqual(
                sample.disabledFill,
                sample.expectedDisabledFill,
                `${detail} disabled fill`,
              )
              assert.deepEqual(
                sample.disabledBorder,
                sample.expectedDisabledFill,
                `${detail} disabled border`,
              )
              assert.deepEqual(
                sample.disabledText,
                sample.expectedDisabledText,
                `${detail} disabled text`,
              )
              if (mode === 'dark') {
                const max = Math.max(r, g, b) / 255
                const min = Math.min(r, g, b) / 255
                const lightness = (max + min) / 2
                const saturation =
                  (max - min) / (1 - Math.abs(2 * lightness - 1))
                assert.ok(
                  saturation > 0.5 && lightness < 0.85,
                  `${detail} is a saturated midtone: ${fill}`,
                )
                const luminance = (color) => {
                  const [r, g, b] = color.map((value) => {
                    const channel = value / 255
                    return channel <= 0.04045
                      ? channel / 12.92
                      : ((channel + 0.055) / 1.055) ** 2.4
                  })
                  return 0.2126 * r + 0.7152 * g + 0.0722 * b
                }
                // The ratio is symmetric, so a fill darker than its surface
                // also reports a low ratio and does not fail the run.
                const [lighter, darker] = [
                  luminance(fill),
                  luminance(surface),
                ].sort((a, b) => b - a)
                const contrast = (lighter + 0.05) / (darker + 0.05)
                assert.ok(
                  Number.isFinite(contrast),
                  `${detail} contrast is ${contrast}`,
                )
                if (contrast < 3)
                  reportContrast({
                    case: 'Variants show neutral keyboard focus and distinct role hues',
                    pair: `${detail} fill on surface`,
                    ratio: contrast,
                    target: 3,
                  })
              }
              const hue = Math.atan2(Math.sqrt(3) * (g - b), 2 * r - g - b)
              for (const other of hues) {
                const distance = Math.acos(Math.cos(hue - other))
                assert.ok(
                  distance > Math.PI / 6,
                  `${detail} hue is distinct: ${JSON.stringify(roles)}`,
                )
              }
              hues.push(hue)
            }
          }
        }
      },
    )

    await record(
      'Variants keep native field scrollbars inside their frames',
      async () => {
        for (const mode of ['light', 'dark']) {
          await openVariants(page, explorerUrl, 'inputs', mode)
          for (const preset of reviewPresetIds) {
            const detail = `${preset} ${mode}`
            const select = page.locator(
              `[data-preset="${preset}"][data-variant="native-select/multiple/rest"] select`,
            )
            const measure = (control) =>
              control.evaluate((node) => {
                const style = getComputedStyle(node)
                const frame = getComputedStyle(node.parentElement)
                const bounds = node.parentElement.getBoundingClientRect()
                const inner = node.getBoundingClientRect()
                const scrollbarWidth = node.offsetWidth - node.clientWidth
                const radius = parseFloat(frame.borderTopRightRadius)
                const usedRadius = Math.min(
                  radius,
                  bounds.width / 2,
                  bounds.height / 2,
                )
                const border = parseFloat(frame.borderRightWidth)
                // Chromium uses a classic scrollbar here. Test all corners of the
                // track, including the two furthest into the outer corner curves.
                const inside = [
                  [inner.right, inner.top],
                  [inner.right, inner.bottom],
                  [inner.right - scrollbarWidth, inner.top],
                  [inner.right - scrollbarWidth, inner.bottom],
                ].every(([x, y]) => {
                  const left = x - bounds.left
                  const right = bounds.right - x
                  const top = y - bounds.top
                  const bottom = bounds.bottom - y
                  const dx = Math.max(0, usedRadius - Math.min(left, right))
                  const dy = Math.max(0, usedRadius - Math.min(top, bottom))
                  return (
                    Math.min(left, right, top, bottom) > border &&
                    Math.hypot(dx, dy) <=
                      Math.max(0, usedRadius - border) + 0.01
                  )
                })
                const muted = document.createElement('span')
                muted.style.color = 'var(--ui-muted-text)'
                node.parentElement.append(muted)
                const scrollbarColor = `${getComputedStyle(muted).color} rgba(0, 0, 0, 0)`
                muted.remove()
                return {
                  radius,
                  overflow: style.overflowY,
                  thin: style.scrollbarWidth === 'thin',
                  muted: style.scrollbarColor === scrollbarColor,
                  scrolls: node.scrollHeight > node.clientHeight,
                  scrollbarWidth,
                  inside,
                }
              })
            const initial = await measure(select)
            const { radius } = initial
            assert.equal(radius === 0, preset !== 'vanilla', detail)
            assert.deepEqual(
              initial,
              {
                radius,
                overflow: 'auto',
                thin: true,
                muted: true,
                scrolls: false,
                scrollbarWidth: 0,
                inside: true,
              },
              detail,
            )
            await select.evaluate((node) => {
              for (let i = 0; i < 8; i++) node.add(new Option(`Team ${i + 4}`))
            })
            await expect
              .poll(() => measure(select), { message: detail })
              .toMatchObject({
                radius,
                overflow: 'auto',
                thin: true,
                muted: true,
                scrolls: true,
                inside: true,
              })
            assert.ok((await measure(select)).scrollbarWidth > 0, detail)

            const notes = page.locator(
              `[data-preset="${preset}"][data-variant="textarea/default/rest"] textarea`,
            )
            assert.equal((await measure(notes)).scrollbarWidth, 0, detail)
            await notes.evaluate((node) => {
              node.value = 'A long note\n'.repeat(12)
            })
            const multiline = await measure(notes)
            assert.ok(
              multiline.inside &&
                multiline.muted &&
                multiline.thin &&
                multiline.radius === radius &&
                multiline.scrollbarWidth > 0,
              detail,
            )
          }
        }
      },
    )

    await record(
      'Variants center one line of value text in every input kind',
      async () => {
        const kinds = [
          'input/text',
          'number-input/default',
          'native-select/single',
          'select/single',
          'combobox/single',
          'date-picker/default',
          'time-picker/clock',
          'date-time-picker/clock',
          'input-group/default',
          'field-value/boolean',
        ]
        report.textCentering = {}
        for (const mode of ['light', 'dark']) {
          await openVariants(page, explorerUrl, 'inputs', mode)
          const start = performance.now()
          const offsets = await measureTextCentering(page)
          report.textCentering[mode] = {
            durationMs: Math.round(performance.now() - start),
            frames: offsets.length,
            maxOffset: Math.max(
              0,
              ...offsets.map(({ offset }) => Math.abs(offset)),
            ),
          }
          for (const kind of kinds)
            for (const preset of reviewPresetIds)
              assert.ok(
                offsets.some(
                  (entry) => entry.kind === kind && entry.preset === preset,
                ),
                `${kind} ${preset} ${mode} was measured`,
              )
          // The ink center is within 1px of the box center.
          assert.deepEqual(
            offsets.filter(({ offset }) => Math.abs(offset) > 1),
            [],
            mode,
          )
        }
      },
    )

    await record(
      'Variants give row fields one height, one border, and end-aligned numbers',
      async () => {
        for (const mode of ['light', 'dark']) {
          await openVariants(page, explorerUrl, 'inputs', mode)
          const metrics = await measureFieldFrames(page)
          for (const kind of rowFieldKinds)
            for (const preset of reviewPresetIds)
              assert.ok(
                metrics.some(
                  (entry) => entry.kind === kind && entry.preset === preset,
                ),
                `${kind} ${preset} ${mode} was measured`,
              )
          assert.deepEqual(fieldFrameProblems(metrics), [], mode)
        }
      },
    )

    await record(
      'Sketchy date ranges use invalid field decoration',
      async () => {
        for (const mode of ['light', 'dark']) {
          await openVariants(page, explorerUrl, 'inputs', mode)
          const trigger = page.locator(
            '[data-preset="default"][data-variant="date-range-picker/default/invalid"] button[aria-haspopup]',
          )
          await expect(trigger).toHaveAttribute('aria-invalid', 'true')
          const getPaint = () =>
            trigger.evaluate((node) => {
              const frame = node.closest('.ui-date-range-picker')
              const layer = getComputedStyle(frame, '::before')
              const style = getComputedStyle(node)
              const sample = document.createElement('span')
              frame.append(sample)
              // Paint each color, so rgb() and color(srgb) forms compare equal.
              const canvas = new OffscreenCanvas(1, 1)
              const context = canvas.getContext('2d', {
                willReadFrequently: true,
              })
              function pixel(value) {
                context.clearRect(0, 0, 1, 1)
                context.fillStyle = value
                context.fillRect(0, 0, 1, 1)
                return [...context.getImageData(0, 0, 1, 1).data].join()
              }
              function color(value) {
                sample.style.color = value
                return pixel(getComputedStyle(sample).color)
              }
              const error = color('var(--ui-error)')
              const errorToken = style.getPropertyValue('--ui-error').trim()
              const edge = color(
                'color-mix(in srgb, var(--ui-error) var(--ui-decoration-border-opacity), transparent)',
              )
              sample.remove()
              return {
                visible:
                  layer.content !== 'none' &&
                  layer.display !== 'none' &&
                  Number(layer.opacity) > 0,
                redDots:
                  layer.backgroundImage.includes('radial-gradient') &&
                  layer.getPropertyValue('--_ui-dots').trim() === errorToken,
                face: color(style.borderTopColor),
                backing: color(layer.borderTopColor),
                error,
                edge,
              }
            })
          await expect.poll(getPaint, { message: mode }).toMatchObject({
            visible: true,
            redDots: true,
          })
          const paint = await getPaint()
          assert.equal(paint.face, paint.error, mode)
          assert.equal(paint.backing, paint.edge, mode)
        }
      },
    )

    await record(
      'Sketchy controls share the button decoration on hover and focus',
      async () => {
        // Every interactive control shows the accent ring and dots, tilted
        // and in the same layer as a button, on hover and on keyboard focus.
        const targets = {
          buttons: [
            ['button', 'button/text/default/outline', '.ui-button'],
            ['tab', 'tabs/horizontal', '[role="tab"][aria-selected="false"]'],
            ['link', 'breadcrumbs/default', '.ui-breadcrumbs-link[href]'],
          ],
          inputs: [
            ['input', 'input/text', '[data-ui-control-surface]'],
            ['number', 'number-input/default', '[data-ui-control-surface]'],
            ['textarea', 'textarea/default', '[data-ui-control-surface]'],
            ['select', 'select/single', '.popup-trigger'],
            ['combobox', 'combobox/single', '[data-ui-control-surface]'],
            ['date', 'date-picker/default', '[data-ui-control-surface]'],
          ],
        }
        const read = (node) => {
          const layer = getComputedStyle(node, '::before')
          return {
            usesAccent:
              layer.getPropertyValue('--_ui-dots').trim() ===
              layer.getPropertyValue('--ui-accent').trim(),
            border: layer.borderTopColor,
            dots: layer.backgroundImage.match(
              /color\([^)]*\)|rgba?\([^)]*\)/,
            )?.[0],
            tilted: layer.transform !== 'none',
            layer: layer.zIndex,
            opacity: layer.opacity,
          }
        }
        for (const mode of ['light', 'dark']) {
          const seen = []
          for (const [group, list] of Object.entries(targets)) {
            await openVariants(page, explorerUrl, group, mode)
            for (const [kind, row, selector] of list) {
              const node = page
                .locator(
                  `[data-preset="default"][data-variant="${row}/rest"] ${selector}`,
                )
                .first()
              await page.mouse.move(0, 0)
              await node.hover()
              await page.waitForTimeout(100)
              const hover = await node.evaluate(read)
              await page.mouse.move(0, 0)
              await page.keyboard.press('Shift')
              await node.evaluate((element) => {
                const target = element.matches(
                  'input, textarea, button, a[href], [tabindex]',
                )
                  ? element
                  : element.querySelector('input, textarea, button')
                target.focus()
              })
              await page.waitForTimeout(100)
              const focus = await node.evaluate(read)
              await node.evaluate((element) =>
                element.ownerDocument.activeElement?.blur(),
              )
              seen.push({ kind, hover, focus })
            }
          }
          const [button] = seen
          assert.equal(button.hover.opacity, '1', `${mode} button hover`)
          assert.ok(button.hover.tilted, `${mode} button tilt`)
          assert.ok(button.hover.usesAccent, `${mode} button accent`)
          for (const { kind, hover, focus } of seen)
            for (const [state, paint] of [
              ['hover', hover],
              ['focus', focus],
            ])
              assert.deepEqual(
                paint,
                button.hover,
                `${mode} Sketchy ${kind} ${state} matches the button hover`,
              )
        }
      },
    )

    await record(
      'Sketchy selected and pressed controls share the primary ring',
      async () => {
        const selectedTargets = {
          buttons: [
            ['button/text/default/outline/pressed', '.ui-button'],
            ['tabs/horizontal/selected', '[role="tab"][aria-selected="true"]'],
            ['toggle/outline/checked', '[aria-pressed="true"]'],
            [
              'toggle-group/single/horizontal/selected',
              '[aria-pressed="true"]',
            ],
            ['sidebar-group/items/selected', 'a[aria-current="page"]'],
            [
              'dropdown-menu/items/checked',
              '[role="menuitemcheckbox"][aria-checked="true"]',
            ],
            [
              'dropdown-menu/items/selected',
              '[role="menuitemradio"][aria-checked="true"]',
            ],
          ],
          inputs: [
            [
              'select/single-items/selected',
              '[role="option"][aria-selected="true"]',
            ],
            [
              'combobox/multiple-items/selected',
              '[role="option"][aria-selected="true"]',
            ],
            ['checkbox/default/checked', '.ui-check-control[data-checked]'],
          ],
        }
        const usesRing = (node, role) =>
          node.evaluate((element, role) => {
            const ring = getComputedStyle(element, '::before')
            return (
              ring.getPropertyValue('--_ui-dots').trim() ===
              ring.getPropertyValue(`--ui-${role}`).trim()
            )
          }, role)
        for (const mode of ['light', 'dark']) {
          for (const [group, cases] of Object.entries(selectedTargets)) {
            await openVariants(page, explorerUrl, group, mode)
            for (const [variant, selector] of cases) {
              const node = page
                .locator(
                  `[data-preset="default"][data-variant="${variant}"] ${selector}`,
                )
                .first()
              const message = `${mode} ${variant}`
              await expect(node).toHaveCSS('opacity', '1', { pseudo: 'before' })
              assert.ok(await usesRing(node, 'primary'), message)
              if (variant === 'tabs/horizontal/selected') {
                await node.hover()
                assert.ok(await usesRing(node, 'accent'), `${message} hover`)
                await page.mouse.move(0, 0)
                await page.keyboard.press('Shift')
                await node.focus()
                await expect(
                  node.and(page.locator(':focus-visible')),
                ).toBeFocused()
                assert.ok(await usesRing(node, 'accent'), `${message} focus`)
                await node.evaluate((element) => element.blur())
              }
            }
          }
        }
      },
    )

    await record('Variants use the gallery backing geometry', async () => {
      await page.setViewportSize({ width: 1600, height: 1000 })
      // The gallery allows up to 4.75 degrees before size reduction.
      const maxAngle = 4.75
      // Field rings tilt like action backings.
      const targets = {
        buttons: [
          ['button/text/default/outline', '.ui-button'],
          ['button/text/neutral/outline', '.ui-button'],
          ['button/text/primary/outline', '.ui-button'],
        ],
        icons: [
          ['button/icon/default/outline', '.ui-icon-button'],
          ['button/icon/neutral/outline', '.ui-icon-button'],
          ['button/icon/primary/outline', '.ui-icon-button'],
        ],
        inputs: [
          ['input/text', '[data-ui-control-surface]'],
          ['number-input/default', '[data-ui-control-surface]'],
          ['textarea/default', '[data-ui-control-surface]'],
        ],
      }
      const restingTarget = (preset, [row, selector]) =>
        page.locator(
          `[data-preset="${preset}"][data-variant="${row}/rest"] ${selector}`,
        )
      const readBacking = (node) => {
        const { content, transform } = getComputedStyle(node, '::before')
        const matrix = new DOMMatrix(
          transform === 'none' ? undefined : transform,
        )
        // The second column gives the planar rotation independently of taper.
        const angle = Math.atan2(-matrix.m21, matrix.m22) * (180 / Math.PI)
        return { content, transform, angle }
      }
      for (const mode of ['light', 'dark']) {
        const angles = []
        const hoveredAngles = []
        const firstAngleIndices = []
        for (const [group, groupTargets] of Object.entries(targets)) {
          await page.mouse.move(0, 0)
          await openVariants(page, explorerUrl, group, mode)
          await page.evaluate(() => document.fonts.ready)
          firstAngleIndices.push(angles.length)
          for (const target of groupTargets) {
            const { content, transform, angle } = await restingTarget(
              'default',
              target,
            ).evaluate(readBacking)
            const detail = `${mode} Sketchy ${target[0]}: ${transform} (${angle}deg)`
            assert.equal(content, '""', detail)
            assert.ok(
              Math.abs(angle) > 0 && Math.abs(angle) <= maxAngle,
              detail,
            )
            angles.push(angle)
            for (const preset of reviewPresetIds.filter(
              (preset) => preset !== 'default',
            )) {
              const backing = await restingTarget(preset, target).evaluate(
                readBacking,
              )
              assert.equal(
                backing.content,
                'none',
                `${mode} ${preset} ${target[0]}`,
              )
              assert.equal(
                backing.transform,
                'none',
                `${mode} ${preset} ${target[0]}`,
              )
            }
          }
          const node = restingTarget('default', groupTargets[0])
          await node.hover()
          hoveredAngles.push((await node.evaluate(readBacking)).angle)
        }
        assert.ok(new Set(angles).size > 1, `${mode} Sketchy resting angles`)
        assert.notDeepEqual(
          hoveredAngles,
          firstAngleIndices.map((index) => angles[index]),
          `${mode} Sketchy samples on hover`,
        )
      }
    })

    await record('Variants share visible state changes by role', async () => {
      await page.setViewportSize({ width: 1600, height: 1000 })
      const modes = await measureVariants(page, explorerUrl)
      if (process.env.THEME_AUDIT_OUTPUT)
        await writeVariantAudit(
          process.env.THEME_AUDIT_OUTPUT,
          'matrix-after',
          modes,
          execFileSync('git', ['describe', '--always', '--dirty'], {
            encoding: 'utf8',
          }).trim(),
        )
      report.variantStateExceptions = stateExceptions.map(
        ({ name, reason }) => ({ name, reason }),
      )
      report.variantStatePaintExceptions = statePaintExceptions
      const groups = variantStateGroups(modes, stateExceptions)
      // A state can rest entirely on named exceptions, such as the one
      // expanded tree row in Clean. It then has no group to compare.
      const measured = variantStateGroups(modes)
      const skipped = []
      const problems = []
      for (const mode of Object.keys(modes)) {
        for (const preset of reviewPresetIds) {
          for (const [role, states] of Object.entries(roleStates)) {
            const group = (state) =>
              groups.get(`${mode}/${preset}/${role}/${state}`)
            for (const state of states) {
              const changes = group(state)
              const key = `${mode}/${preset}/${role}/${state}`
              if (!changes && measured.has(key)) {
                skipped.push(key)
                continue
              }
              const exceptions = statePaintByProfile.get(key)
              if (!matchesVariantState(changes, exceptions))
                problems.push({
                  mode,
                  preset,
                  role,
                  state,
                  deltas: changes ? Object.fromEntries(changes) : {},
                })
            }
            for (const [first, second] of [
              ['hover', 'focus'],
              ['hover', 'selected'],
              ['focus', 'selected'],
            ]) {
              // Menu and listbox entries use the same highlight for hover and
              // keyboard navigation. Focus remains on the list or its trigger.
              if (role === 'choices' && first === 'hover' && second === 'focus')
                continue
              for (const [paint, controls] of group(first) ?? []) {
                const secondControls = new Set(group(second)?.get(paint))
                const shared = controls.filter((control) => {
                  // A compact sidebar action uses the same glyph glow in Laser
                  // or row fill in Clean when hovered or current. Keyboard
                  // focus draws a separate ring.
                  const compactGlow =
                    ['laser', 'clean'].includes(preset) &&
                    role === 'actions' &&
                    first === 'hover' &&
                    second === 'selected' &&
                    /^sidebar-group\/(expand|flyout) \(ui-button /.test(control)
                  return secondControls.has(control) && !compactGlow
                })
                if (shared.length)
                  problems.push({
                    mode,
                    preset,
                    role,
                    statesWithSamePaint: [first, second],
                    controls: shared,
                  })
              }
            }
            // A held press can change paint. It must leave the action in place.
            for (const [paint, controls] of group('pressed') ?? [])
              if (
                Object.keys(JSON.parse(paint)).some((key) =>
                  ['transform', 'scale', 'rotate', 'translate'].includes(key),
                )
              )
                problems.push({
                  mode,
                  preset,
                  role,
                  state: 'pressed',
                  controls,
                })
          }
        }
      }
      report.variantStateProblems = problems
      // Only the expanded Clean tree row may remove a whole state. The tree
      // specimen case checks its toggle.
      report.variantStateSkipped = skipped
      assert.deepEqual(skipped.toSorted(), [
        'dark/clean/choices/open',
        'light/clean/choices/open',
      ])
      assert.equal(
        problems.length,
        0,
        'See variantStateProblems in the browser report',
      )
    })

    await record('The Clean tree toggle shows the expanded state', async () => {
      // Clean rows have no open ring, so the variant state case excepts the
      // expanded tree row. Its toggle must still draw the state.
      for (const mode of ['light', 'dark']) {
        await openVariants(page, explorerUrl, 'actions', mode)
        const toggles = await page.evaluate(() =>
          Array.from(
            document.querySelectorAll(
              '[data-variant-row="tree/items"] [data-preset="clean"]:is([data-variant-state="rest"], [data-variant-state="open"])',
            ),
            (cell) => {
              const item = cell.querySelector('.ui-tree-item')
              const path = item.querySelector('.ui-tree-toggle svg path')
              const style = getComputedStyle(path)
              const box = path.getBBox()
              return {
                state: cell.dataset.variantState,
                expanded: item.getAttribute('aria-expanded'),
                shape: `${path.getAttribute('d')} ${box.width}x${box.height}`,
                visible:
                  style.visibility === 'visible' &&
                  style.opacity === '1' &&
                  !/rgba\(.*, 0\)$/.test(style.stroke),
              }
            },
          ),
        )
        const rest = toggles.find(({ state }) => state === 'rest')
        const open = toggles.find(({ state }) => state === 'open')
        assert.equal(rest?.expanded, 'false', mode)
        assert.equal(open?.expanded, 'true', mode)
        assert.ok(rest.visible && open.visible, `${mode} toggle visible`)
        assert.notEqual(open.shape, rest.shape, `${mode} toggle shape`)
      }
    })

    await record('Sketchy keeps the error backing when hovered', async () => {
      for (const { group, mode } of variantPages()) {
        await openVariants(page, explorerUrl, group, mode)
        await page.mouse.move(0, 0)
        const problems = await page.evaluate(() => {
          const failures = []
          // Paint each color, so rgb() and color(srgb) forms compare equal.
          const context = new OffscreenCanvas(1, 1).getContext('2d', {
            willReadFrequently: true,
          })
          const pixel = (value) => {
            context.clearRect(0, 0, 1, 1)
            context.fillStyle = value
            context.fillRect(0, 0, 1, 1)
            return [...context.getImageData(0, 0, 1, 1).data].join()
          }
          for (const cell of document.querySelectorAll(
            '[data-preset="default"][data-variant-state="invalid"]',
          )) {
            const targets = cell.querySelectorAll(
              '[data-ui-control-surface]:not(:has(> .ui-slider-thumb)), .ui-slider-thumb, .ui-toggle-group .ui-button, .ui-file-actions > .ui-button',
            )
            if (!targets.length)
              failures.push(`${cell.dataset.variant}: no backing targets`)
            for (const target of targets) {
              const action = target.matches(
                '.ui-button:not([data-ui-control-surface])',
              )
              const probe = document.createElement('span')
              target.append(probe)
              // The decoration layer resolves its own dot color. The theme's
              // canvas pattern is already resolved and keeps the canvas color.
              probe.style.color =
                'color-mix(in srgb, var(--ui-invalid-decoration-color) var(--ui-decoration-dot-opacity, 50%), transparent)'
              const dots = getComputedStyle(probe).color
              probe.style.color = action
                ? 'var(--ui-invalid-decoration-color)'
                : 'color-mix(in srgb, var(--ui-invalid-decoration-color) var(--ui-decoration-border-opacity, 100%), transparent)'
              const border = getComputedStyle(probe).color
              for (const state of ['invalid', 'invalid and hovered']) {
                const backing = getComputedStyle(target, '::before')
                if (
                  backing.opacity !== '1' ||
                  backing.display === 'none' ||
                  !backing.backgroundImage.startsWith('radial-gradient(') ||
                  !backing.backgroundImage.includes(dots) ||
                  pixel(backing.borderTopColor) !== pixel(border)
                )
                  failures.push(
                    `${cell.dataset.variant}: ${target.className} is ${state} (dots ${backing.backgroundImage}, border ${backing.borderTopColor}, opacity ${backing.opacity})`,
                  )
                for (
                  let node = target;
                  node !== cell;
                  node = node.parentElement
                )
                  node.toggleAttribute('data-force-hover', state === 'invalid')
              }
              probe.remove()
            }
          }
          return failures
        })
        assert.deepEqual(problems, [], `${group}/${mode}`)
      }
    })

    await record(
      'Variants draw one focus ring on the visible frame',
      async () => {
        const problems = []
        for (const { group, mode } of variantPages()) {
          await openVariants(page, explorerUrl, group, mode, { allFocus: true })
          await page.mouse.move(0, 0)
          const result = await page.evaluate(() => {
            const compound =
              '.ui-input-affix, .ui-input-group, .filter-input, .choice-control'
            const nativeFrame =
              '.ui-control-frame:has(> :is(.ui-input, .ui-textarea, .ui-native-select, .choice-input))'
            const focusAttributes = [
              'data-force-focus-visible',
              'data-force-focus',
              'data-force-focus-within',
            ]
            const body = document.querySelector('.variants-grid > tbody')
            const rows = [...body.children].filter((row) =>
              row.dataset.variantStates.split(' ').includes('focus'),
            )
            const failures = []
            let targetsChecked = 0
            function readRings(nodes) {
              return nodes.map((node) => {
                const style = getComputedStyle(node)
                const outline =
                  style.outlineStyle !== 'none' &&
                  parseFloat(style.outlineWidth) > 0 &&
                  style.outlineColor !== 'rgba(0, 0, 0, 0)'
                    ? style.outline
                    : null
                const shadows = style.boxShadow
                  .split(/,(?![^()]*\))/)
                  .map((layer) => layer.trim())
                  .filter(
                    (layer) =>
                      layer !== 'none' && !layer.startsWith('rgba(0, 0, 0, 0)'),
                  )
                return { outline, shadows }
              })
            }
            for (const row of rows) {
              body.replaceChildren(row)
              for (const cell of row.querySelectorAll(
                '[data-variant-state="focus"]',
              )) {
                const targets = [
                  ...cell.querySelectorAll('[data-force-focus-visible]'),
                ]
                const descendants = [...cell.querySelectorAll('*')]
                for (const node of descendants)
                  for (const attribute of focusAttributes)
                    node.removeAttribute(attribute)
                const nodes = descendants.filter(
                  (node) =>
                    node.checkVisibility({
                      visibilityProperty: true,
                      opacityProperty: true,
                    }) &&
                    node.getBoundingClientRect().width > 2 &&
                    node.getBoundingClientRect().height > 2,
                )
                const resting = readRings(nodes)
                for (const target of targets) {
                  if (!target.checkVisibility({ visibilityProperty: true }))
                    continue
                  const ancestors = []
                  for (
                    let node = target;
                    node !== cell;
                    node = node.parentElement
                  )
                    ancestors.push(node)
                  target.setAttribute('data-force-focus-visible', '')
                  target.setAttribute('data-force-focus', '')
                  for (const node of ancestors)
                    node.setAttribute('data-force-focus-within', '')

                  const visibleFrame =
                    ancestors.findLast((node) => node.matches(compound)) ??
                    target.closest(nativeFrame) ??
                    (target.matches(
                      '.ui-file-picker, .ui-file-actions > button',
                    )
                      ? target.closest('.ui-file-input')
                      : null) ??
                    (target.matches('.ui-tree-toggle') &&
                    target
                      .closest('[data-ui-tokens]')
                      ?.hasAttribute('data-ui-decoration')
                      ? target.closest('.ui-tree-item')
                      : null) ??
                    target
                      .closest('.ui-toggle, .ui-radio-item')
                      ?.querySelector(
                        '.ui-check-control, .ui-radio-control, .ui-switch-control',
                      )
                  const expected = visibleFrame ?? target
                  const frame = getComputedStyle(expected)
                  const radius = frame.borderRadius
                  const groupParts = expected.matches(
                    '.ui-input-group:not(.ui-input-affix)',
                  )
                    ? [...expected.children].filter((part) =>
                        part.checkVisibility({ visibilityProperty: true }),
                      )
                    : []
                  const groupCornersMatch =
                    groupParts.length < 2 ||
                    (frame.borderStartStartRadius ===
                      getComputedStyle(groupParts[0]).borderStartStartRadius &&
                      frame.borderStartEndRadius ===
                        getComputedStyle(groupParts.at(-1))
                          .borderStartEndRadius)
                  // The option highlight follows the field's active
                  // descendant. Only the field owns keyboard focus.
                  const activeChoice = target.getAttribute(
                    'aria-activedescendant',
                  )
                  const rings = readRings(nodes).flatMap(
                    ({ outline, shadows }, index) =>
                      (outline && outline !== resting[index].outline) ||
                      ((!activeChoice || nodes[index].id !== activeChoice) &&
                        shadows.some(
                          (shadow) => !resting[index].shadows.includes(shadow),
                        ))
                        ? [nodes[index]]
                        : [],
                  )
                  targetsChecked++
                  if (
                    rings.length > 1 ||
                    (visibleFrame && rings[0] !== visibleFrame) ||
                    !groupCornersMatch ||
                    rings.some(
                      (node) => getComputedStyle(node).borderRadius !== radius,
                    )
                  )
                    failures.push({
                      preset: cell.dataset.preset,
                      cell: cell.dataset.variant,
                      target: target.className || target.localName,
                      expected: expected.className || expected.localName,
                      radius,
                      groupCornersMatch,
                      rings: rings.map((node) => ({
                        node: node.className || node.localName,
                        radius: getComputedStyle(node).borderRadius,
                      })),
                    })
                  for (const node of ancestors)
                    for (const attribute of focusAttributes)
                      node.removeAttribute(attribute)
                }
              }
            }
            return { targetsChecked, failures }
          })
          assert.ok(result.targetsChecked > 0, `${group}/${mode} focus targets`)
          problems.push(
            ...result.failures.map((failure) => ({ group, mode, ...failure })),
          )
        }
        report.variantFocusProblems = problems
        assert.deepEqual(
          problems.slice(0, 8),
          [],
          `${problems.length} focus problems`,
        )
      },
    )

    await record('Variants forced paint matches native input', async () => {
      report.variantParity = await checkVariantParity(page, explorerUrl)
      assert.equal(
        report.variantParity.problems.length,
        0,
        `Forced paint in ${report.variantParity.comparisons} native comparisons`,
      )
    })

    await record(
      'Variants compare every specimen in light and dark',
      async () => {
        const screenshots = new URL(
          '../../test-results/theme-cleanup/variants/',
          import.meta.url,
        )
        const presets = reviewPresetIds
        const requiredControls = {
          buttons: [
            'accordion',
            'breadcrumbs',
            'button',
            'collapsible',
            'collapsible-section',
            'command',
            'command-palette',
            'context-menu',
            'dropdown-menu',
            'sidebar-context-switcher',
            'sidebar-group',
            'tabs',
            'toggle',
            'toggle-group',
            'tree',
          ],
          inputs: [
            'calendar',
            'checkbox',
            'color-picker',
            'combobox',
            'date-picker',
            'date-range-picker',
            'date-time-picker',
            'field',
            'field-group',
            'field-set',
            'field-value',
            'file-input',
            'input',
            'input-group',
            'native-select',
            'number-input',
            'radio-group',
            'range-calendar',
            'range-slider',
            'select',
            'select-field',
            'slider',
            'switch',
            'textarea',
            'time-picker',
          ],
          icons: ['drag-handle', 'icon', 'icon-button', 'table-pagination'],
          surfaces: [
            'alert-dialog',
            'badge',
            'card',
            'dashboard-panel',
            'dialog',
            'drag-preview',
            'drop-indicator',
            'empty-state',
            'entry-panel',
            'inline-alert',
            'kanban-column',
            'kanban-item',
            'popover',
            'progress',
            'resizable',
            'separator',
            'sheet',
            'skeleton',
            'spinner',
            'status-tile',
            'table',
            'toast',
            'tooltip',
            'value-display',
          ],
        }
        const popupSelectors = {
          'select-field/popup': '[role="listbox"]',
          'select/single-popup': '[role="listbox"]',
          'select/multiple-popup': '[role="listbox"]',
          'combobox/single-popup': '[role="listbox"]',
          'combobox/multiple-popup': '[role="listbox"]',
          'date-picker/popup': '.ui-date-popup',
          'date-range-picker/popup': '.ui-date-popup',
          'date-time-picker/clock-popup': '.ui-date-popup',
          'time-picker/columns-popup': '.ui-time-popup',
          'time-picker/clock-popup': '.ui-time-popup',
          'color-picker/popup': '.ui-color-popup',
          'popover/surface': '.ui-popover',
          'tooltip/content': '.ui-tooltip',
          'dropdown-menu/content': '[role="menu"]',
          'context-menu/content': '[role="menu"]',
          'dialog/surface': '.ui-dialog-content',
          'sheet/surface': '.ui-sheet',
        }

        const ready = page.locator('[data-variants-ready]')
        const presetHeaders = page.locator('.variants-preset > .ui-theme')
        const headers = page
          .locator('.variants-grid > thead')
          .getByRole('columnheader', {
            name: new RegExp(`^(${presetLabels.join('|')})$`),
          })
        async function capture(name) {
          const path = fileURLToPath(new URL(`${name}.png`, screenshots))
          await page.screenshot({
            path,
            fullPage: true,
            animations: 'disabled',
            timeout: 90_000,
          })
          return path
        }

        async function checkLayout(width, mode) {
          await page.setViewportSize({ width, height: 1000 })
          const geometry = await page.evaluate(
            ({ presets, mode }) => {
              const viewport = document.documentElement.clientWidth
              const documentWidth = document.documentElement.scrollWidth
              const inside = (inner, outer) =>
                outer &&
                inner.width > 0 &&
                inner.left >= outer.left - 0.5 &&
                inner.right <= outer.right + 0.5
              const viewportBounds = { left: 0, right: viewport }
              const columns = [...document.querySelectorAll('.variants-column')]
              const headers = [
                ...document.querySelectorAll(
                  '.variants-preset[scope="col"] h2',
                ),
              ]
              const problems = []
              if (documentWidth !== viewport)
                problems.push(
                  `Document is ${documentWidth}px wide in a ${viewport}px viewport`,
                )
              const bounds = columns.map((column) =>
                column.getBoundingClientRect(),
              )
              if (bounds.length !== presets.length)
                return { problems: [`Found ${bounds.length} preset columns`] }
              const label = document.querySelector('.variants-labels')
              if (label.getBoundingClientRect().width * 2 >= bounds[0].width)
                problems.push('Row labels take up too much space')
              for (const [index, rect] of bounds.entries()) {
                if (!inside(rect, viewportBounds))
                  problems.push(
                    `Column ${index + 1} runs from ${rect.left}px to ${rect.right}px`,
                  )
                if (Math.abs(rect.width - bounds[0].width) > 0.5)
                  problems.push(`Column ${index + 1} is a different width`)
              }
              for (const [index, header] of headers.entries()) {
                const text = document.createRange()
                text.selectNodeContents(header)
                const rect = header.closest('th').getBoundingClientRect()
                const name = text.getBoundingClientRect()
                if (
                  !inside(rect, viewportBounds) ||
                  !inside(name, rect) ||
                  name.top < 0 ||
                  name.bottom > innerHeight ||
                  Math.abs(rect.left - bounds[index].left) > 0.5 ||
                  Math.abs(rect.right - bounds[index].right) > 0.5
                )
                  problems.push(
                    `${header.textContent.trim()} header is outside its column or viewport`,
                  )
              }
              const scrollers = []
              for (const cell of document.querySelectorAll('.variant-states')) {
                const td = cell.parentElement.getBoundingClientRect()
                const rect = cell.getBoundingClientRect()
                const samples = [...cell.querySelectorAll('.variant-sample')]
                const { preset, variant } = samples[0].dataset
                const index = presets.indexOf(preset)
                if (!inside(td, bounds[index]) || !inside(rect, td))
                  problems.push(
                    `${preset}/${variant}: cell is outside its column`,
                  )
                if (
                  cell.dataset.uiPreset !== preset ||
                  cell.dataset.uiMode !== mode
                )
                  problems.push(
                    `${preset}/${variant}: cell has the wrong appearance`,
                  )
                for (const sample of samples)
                  if (!inside(sample.getBoundingClientRect(), rect))
                    problems.push(
                      `${preset}/${sample.dataset.variant}: state slot is outside its cell`,
                    )
                if (cell.scrollWidth > cell.clientWidth) {
                  const row = variant.slice(0, variant.lastIndexOf('/'))
                  scrollers.push({ preset, row })
                  cell.scrollLeft = cell.scrollWidth - cell.clientWidth
                  if (
                    cell.scrollLeft <= 0 ||
                    getComputedStyle(cell).overflowX !== 'auto'
                  )
                    problems.push(
                      `${preset}/${row}: overflowing cell cannot scroll sideways`,
                    )
                  cell.scrollLeft = 0
                }
              }
              return { problems, scrollers }
            },
            { presets, mode },
          )
          assert.deepEqual(
            geometry.problems.slice(0, 15),
            [],
            `${mode} ${width}px layout`,
          )
          await expect(headers).toHaveText(presetLabels)
          await page.evaluate(() => window.scrollTo(0, 1000))
          assert.equal(await page.evaluate(() => window.scrollY), 1000)
          const headerRow = page.locator('.variants-grid > thead')
          assert.equal((await headerRow.boundingBox()).y, 0)
          for (const header of await headers.all())
            await expect(header).toBeInViewport({ ratio: 1 })
          await page.evaluate(() => window.scrollTo(0, 0))
          return geometry.scrollers
        }

        await page.setViewportSize({ width: 1600, height: 1000 })
        await loadPage(page, explorerUrl)
        await page.getByRole('link', { name: 'Variants', exact: true }).click()
        await expect(ready).toHaveCount(1, { timeout: 45_000 })
        await expect(
          page.getByRole('link', { name: 'Theme explorer', exact: true }),
        ).toHaveAttribute('href', './')
        await page.mouse.move(0, 0)
        const navigation = page.getByRole('navigation', {
          name: 'Variant groups',
        })
        await expect(
          navigation.getByRole('link', { name: 'Buttons' }),
        ).toHaveAttribute('aria-current', 'page')
        const toggle = page.getByRole('button', {
          name: 'Dark mode',
          exact: true,
        })
        await toggle.click()
        await expect(toggle).toHaveAttribute('aria-pressed', 'true')
        await expect(page).toHaveURL(/mode=dark/)
        await navigation.getByRole('link', { name: 'Icons' }).click()
        await expect(ready).toHaveCount(1, { timeout: 45_000 })
        await expect(page).toHaveURL(/variants=icons/)
        await expect(
          page.locator('.variants-preset > [data-ui-mode=dark]'),
        ).toHaveCount(reviewPresetIds.length)

        await mkdir(screenshots, { recursive: true })
        for (const { group, mode } of variantPages()) {
          await openVariants(page, explorerUrl, group, mode)
          await page.mouse.move(0, 0)
          await page.evaluate(() => document.fonts.ready)
          const layout = {}
          for (const width of [1280, 1600]) {
            layout[width] = { scrollers: await checkLayout(width, mode) }
            if (width === 1280 && mode === 'light')
              layout[width].path = await capture(`${group}-light-1280`)
          }
          assert.deepEqual(
            await presetHeaders.evaluateAll((nodes) =>
              nodes.map((node) => node.dataset.uiPreset),
            ),
            presets,
          )
          for (const heading of await presetHeaders.all())
            await expect(heading).toHaveAttribute('data-ui-mode', mode)

          const result = await page.evaluate(
            ({ presets, popupSelectors }) => {
              const rows = [...document.querySelectorAll('[data-variant-row]')]
              const cells = [...document.querySelectorAll('.variant-sample')]
              const problems = []
              const visible = (node) => {
                if (!node?.checkVisibility({ visibilityProperty: true }))
                  return false
                const rect = node.getBoundingClientRect()
                return rect.width > 0 && rect.height > 0
              }
              const controls = new Set()
              let expectedCells = 0
              for (const row of rows) {
                const id = row.dataset.variantRow
                const states = row.dataset.variantStates.split(' ')
                const samples = new Map(
                  [...row.querySelectorAll('.variant-sample')].map((sample) => [
                    `${sample.dataset.preset}/${sample.dataset.variant}`,
                    sample,
                  ]),
                )
                if (id.startsWith('button/icon/')) controls.add('icon-button')
                else if (id === 'table/pagination')
                  controls.add('table-pagination')
                else controls.add(id.split('/')[0])
                expectedCells += states.length * presets.length
                const top = row.getBoundingClientRect().top
                for (const state of states) {
                  const name = `${id}/${state}`
                  for (const preset of presets) {
                    const cell = samples.get(`${preset}/${name}`)
                    const content = cell?.querySelector('.variant-content')
                    if (!visible(content)) {
                      problems.push(`${preset}/${name}: missing or hidden`)
                      continue
                    }
                    const live = cell
                      .closest('td')
                      .querySelector('.variant-live')
                      ?.getBoundingClientRect()
                    if (
                      Math.abs(
                        cell.parentElement.getBoundingClientRect().top -
                          (live?.bottom ?? top),
                      ) > 0.5 ||
                      (live && Math.abs(live.top - top) > 0.5)
                    )
                      problems.push(`${preset}/${name}: row misaligned`)
                    const forced = {
                      hover: '[data-force-hover]',
                      focus: '[data-force-focus-visible]',
                      pressed: '[data-force-active]',
                    }[state]
                    if (forced && !cell.querySelector(forced))
                      problems.push(`${preset}/${name}: state target missing`)
                    const selector = state === 'open' && popupSelectors[id]
                    if (selector && !visible(cell.querySelector(selector)))
                      problems.push(
                        `${preset}/${name}: open content missing from cell`,
                      )
                  }
                }
              }
              if (expectedCells !== cells.length)
                problems.push(
                  `Expected ${expectedCells} samples, found ${cells.length}`,
                )
              return {
                problems,
                controls: [...controls].sort(),
                rows: rows.length,
                cells: cells.length,
              }
            },
            { presets, popupSelectors },
          )
          assert.deepEqual(
            result.problems.slice(0, 15),
            [],
            `${group}/${mode}: ${result.problems.length} problems`,
          )
          assert.deepEqual(result.controls, requiredControls[group], group)

          if (group === 'buttons') {
            const appearance = (preset, state) =>
              page
                .locator(
                  `.variant-sample[data-preset="${preset}"][data-variant="button/text/primary/outline/${state}"] .ui-button`,
                )
                .evaluate((button) => {
                  const style = getComputedStyle(button)
                  const backing = getComputedStyle(button, '::before')
                  return [
                    style.backgroundColor,
                    style.color,
                    style.borderColor,
                    style.boxShadow,
                    backing.opacity,
                  ]
                })
            for (const preset of presets) {
              const outlineColor = (tone) =>
                page
                  .locator(
                    `[data-preset="${preset}"][data-variant="button/text/${tone}/outline/rest"] .ui-button`,
                  )
                  .evaluate((node) => getComputedStyle(node).color)
              assert.equal(
                await outlineColor('default'),
                await outlineColor('neutral'),
                `${preset} ${mode} neutral default outline foreground`,
              )
              assert.notDeepEqual(
                await appearance(preset, 'hover'),
                await appearance(preset, 'rest'),
                `${preset} ${mode} forced hover`,
              )
              assert.deepEqual(
                await appearance(preset, 'pressed'),
                await appearance(preset, 'rest'),
                `${preset} ${mode} forced pressed matches rest`,
              )
            }

            const insetStrength = await page
              .locator(
                '[data-preset="laser"][data-variant="button/text/primary/outline/hover"] .ui-button',
              )
              .evaluate((button) => {
                const style = getComputedStyle(button)
                const inset = style.boxShadow
                  .split(/,(?![^()]*\))/)
                  .find((layer) => layer.includes('inset'))
                const alpha = inset?.match(/\/\s*([\d.]+)\)/)?.[1]
                const opacity = style.getPropertyValue(
                  '--ui-laser-glow-opacity',
                )
                return Number(alpha) / (parseFloat(opacity) / 100)
              })
            // The inset originally used 60% of the shared glow opacity.
            assert.ok(
              Math.abs(insetStrength - 0.6 / 2) < 0.000001,
              `Laser ${mode} inset opacity should be half its original strength, got ${insetStrength}`,
            )
          }
          assert.deepEqual(report.errors, [])
          assert.deepEqual(report.warnings, [])
          report.variants ??= {}
          report.variants[mode] ??= {}
          report.variants[mode][group] = {
            path: await capture(`${group}-${mode}`),
            rows: result.rows,
            cells: result.cells,
            layout,
          }
        }
      },
    )
    if (casePattern && !report.cases.length)
      throw new Error(`No theme explorer cases matched ${casePattern.source}`)
  } catch (error) {
    report.failure = errorText(error)
    report.failureDetails = errorDetails(error)
  } finally {
    const failed = await finalizeReport({
      report,
      output: artifacts.reportPath,
      cleanup: [
        { name: 'page', close: () => page?.context().close() },
        { name: 'diagnostic listeners', close: () => detach?.() },
        { name: 'browser', close: () => browser?.close() },
        { name: 'preview server', close: () => closeServer?.() },
      ],
    })
    if (failed) process.exitCode = 1
  }
})
