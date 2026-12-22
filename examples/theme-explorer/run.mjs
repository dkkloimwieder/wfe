import { reviewPresetIds } from '../shared/appearance/theme-preset-cases.ts'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createServer, preview } from 'vite'
import { chromium, expect } from '@playwright/test'
import { choiceControl } from '../shared/controls/select-review.mjs'
import {
  loadPage,
  attachDiagnostics,
  createRecorder,
  errorDetails,
  errorText,
  findPreview,
  finalizeReport,
  launchBrowser,
  selectGroups,
} from '../shared/browser/runner.mjs'
import { withArtifactRun } from '../../scripts/artifacts.mjs'
import { openVariants, variantPages } from './variant-browser.mjs'
import {
  fieldFrameProblems,
  measureFieldFrames,
  rowFieldKinds,
} from './field-metrics.mjs'
import { checkVariantTargets } from './variant-parity.mjs'

const presetLabels = reviewPresetIds.map((preset) =>
  preset === 'default'
    ? 'Sketchy'
    : preset === 'vanilla-alt'
      ? 'Vanilla Alt'
      : preset === 'clean-alt'
        ? 'Clean Alt'
        : preset === 'clean-ui'
          ? 'Clean UI'
          : preset[0].toUpperCase() + preset.slice(1),
)
const gate = process.argv.includes('--gate')

await withArtifactRun({ suite: 'theme-explorer' }, async (artifacts) => {
  const report = { cases: [], errors: [], warnings: [] }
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
        if (casePattern || !report.cases.length) await loadPage(page, editorUrl)
        await work()
      })
    }
    // Revalidate modules only for the interactive editor. The variants
    // repeatedly load large pages and use the same bundle for all cases.
    const editorUrl = gate
      ? ((await findPreview('http://127.0.0.1:7899', 'Theme explorer')) ??
        explorerUrl)
      : explorerUrl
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
        const mismatches = await page.evaluate(() => {
          const style = getComputedStyle(document.querySelector('.ui-theme'))
          return [...document.querySelectorAll('[data-token]')].flatMap(
            (field) => {
              const name = field.getAttribute('data-token')
              const shown = field.querySelector('input').value
              // Single-line inputs strip CR and LF from their value.
              const actual = style
                .getPropertyValue(name)
                .trim()
                .replace(/[\r\n]/g, '')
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
        const exported = await css.inputValue()
        const freshThemes = await root.evaluate((source, exported) => {
          const preset = source.getAttribute('data-ui-preset')
          const otherPreset = preset === 'laser' ? 'default' : 'laser'
          const scopes = [preset, otherPreset].map((value) => {
            const theme = document.createElement('div')
            theme.className = 'ui-theme'
            theme.setAttribute('data-ui', '')
            theme.setAttribute('data-ui-tokens', '')
            theme.setAttribute('data-ui-preset', value)
            const probe = document.createElement('button')
            probe.style.borderRadius = 'var(--ui-radius)'
            theme.append(probe)
            document.body.append(theme)
            return { theme, probe }
          })
          const read = () =>
            scopes.map(({ theme, probe }) => ({
              token: getComputedStyle(theme)
                .getPropertyValue('--ui-radius')
                .trim(),
              radius: getComputedStyle(probe).borderTopLeftRadius,
            }))
          const style = document.createElement('style')
          try {
            const before = read()
            style.textContent = exported
            document.head.append(style)
            return { before, after: read() }
          } finally {
            style.remove()
            for (const { theme } of scopes) theme.remove()
          }
        }, exported)
        assert.notEqual(freshThemes.before[0].radius, '7px')
        assert.deepEqual(freshThemes.after, [
          { token: '7px', radius: '7px' },
          freshThemes.before[1],
        ])
        await page
          .getByRole('button', { name: 'Copy changes as CSS', exact: true })
          .click()
        await expect
          .poll(() => page.evaluate(() => navigator.clipboard.readText()))
          .toBe(exported)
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
        const laserGlow = token('--ui-laser-glow-width')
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
        await token('--ui-gap').locator('input').fill('11px')
        await expect.poll(() => rootValue('--ui-gap')).toBe('11px')
        await choose('Preset', 'Sketchy')
        await expect(root).toHaveAttribute('data-ui-preset', 'default')
        await expect.poll(() => rootValue('--ui-gap')).toBe('13px')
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

    await recordExplorer('Controls stay disabled across presets', async () => {
      for (const preset of presetLabels) {
        await choose('Preset', preset)
        const field = token('--ui-radius')
        const reset = field.getByRole('button', { name: 'Reset --ui-radius' })
        await expect(reset).toBeDisabled()
        const sections = page.getByRole('tablist', {
          name: 'Record sections',
          exact: true,
        })
        await expect(
          sections.getByRole('tab', { name: 'Unavailable', exact: true }),
        ).toBeDisabled()
      }
      await choose('Preset', 'Sketchy')
    })

    await recordExplorer(
      'The token rail has cards and the table filter pane stays flush',
      async () => {
        for (const preset of presetLabels) {
          await choose('Preset', preset)
          for (const selector of [
            '.ui-dashboard-navigation-body',
            '.table-workspace-controls-body',
          ]) {
            const { gaps, inset, sidebarGap } = await page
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
                  inset: [
                    parseFloat(getComputedStyle(rail).paddingInlineStart),
                    parseFloat(getComputedStyle(rail).paddingInlineEnd),
                    parseFloat(getComputedStyle(rail).paddingBlockStart),
                  ],
                  sidebarGap: parseFloat(
                    getComputedStyle(rail).getPropertyValue(
                      '--_ui-sidebar-gap',
                    ),
                  ),
                }
              })
            const detail = `${preset} ${selector} ${JSON.stringify(gaps)}`
            assert.ok(gaps.length > 2, detail)
            const expected =
              selector === '.ui-dashboard-navigation-body' ? sidebarGap : 0
            assert.ok(
              gaps.every(
                ([left, right, gap], index) =>
                  Math.abs(left - inset[0]) < 0.5 &&
                  Math.abs(right - inset[1]) < 0.5 &&
                  Math.abs(gap - (index ? expected : inset[2])) < 0.5,
              ),
              detail,
            )
          }
        }
        await choose('Preset', 'Sketchy')
      },
    )

    await recordExplorer(
      'Table band decoration leaves its controls reachable',
      async () => {
        for (const preset of presetLabels) {
          await choose('Preset', preset)
          await page.mouse.move(0, 0)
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
          const report = await page.evaluate(() => {
            const problems = []
            const header = document.querySelector('.table-workspace-header')
            header.scrollIntoView({ block: 'nearest' })
            const headers = [...header.querySelectorAll('.ui-button')]
            for (const node of headers) {
              const layer = getComputedStyle(node, '::before')
              if (layer.content === 'none' || layer.position !== 'absolute')
                continue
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
            return { headers: headers.length, problems }
          })
          assert.ok(report.headers > 0, preset)
          assert.deepEqual(report.problems, [], preset)
          if (preset === 'Sketchy') {
            const toggle = page.getByRole('button', { name: 'Table controls' })
            await toggle.hover()
            await toggle.focus()
            await page.keyboard.press('Shift')
            await expect(toggle).toBeFocused()
            await expect(
              toggle.and(page.locator(':focus-visible')),
            ).toBeVisible()
            await expect
              .poll(() =>
                toggle.evaluate((node) => {
                  const ring = getComputedStyle(node, '::before')
                  return (
                    ring.content !== 'none' &&
                    ring.visibility === 'visible' &&
                    Number(ring.opacity) > 0 &&
                    ring.borderTopStyle !== 'none' &&
                    parseFloat(ring.borderTopWidth) > 0
                  )
                }),
              )
              .toBe(true)
          }
        }
        await choose('Preset', 'Sketchy')
      },
    )

    await recordExplorer(
      'Sketchy sections accept keyboard focus and toggle open',
      async () => {
        await choose('Preset', 'Sketchy')
        const section = page
          .getByRole('navigation', { name: 'Theme tokens' })
          .locator(':scope > .ui-section')
          .first()
        const summary = section.locator('summary')
        if (await section.evaluate((node) => node.open)) await summary.click()
        await page.mouse.move(0, 0)
        await page.keyboard.press('Shift')
        await summary.focus()
        await expect(summary.and(page.locator(':focus-visible'))).toBeFocused()

        await summary.click()
        await expect(section).toHaveAttribute('open', '')
        await summary.click()
        await expect(section).not.toHaveAttribute('open')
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
                return {
                  radius,
                  overflow: style.overflowY,
                  scrolls: node.scrollHeight > node.clientHeight,
                  scrollbarWidth,
                  inside,
                }
              })
            const initial = await measure(select)
            const { radius } = initial
            assert.deepEqual(
              initial,
              {
                radius,
                overflow: 'auto',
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
                multiline.radius === radius &&
                multiline.scrollbarWidth > 0,
              detail,
            )
          }
        }
      },
    )

    await record('Variants give row fields one height', async () => {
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
    })

    await record(
      'Variants keep focus decoration on the visible frame',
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
                  const sketchy = cell.dataset.preset === 'default'
                  const laser = expected
                    .closest('[data-ui-tokens]')
                    ?.hasAttribute('data-ui-glow-outline')
                  const outlines = readRings(nodes).filter(
                    ({ outline }) => outline,
                  )
                  if (
                    (!sketchy && outlines.length > 0) ||
                    (!sketchy && !laser && rings.length > 0) ||
                    rings.length > 1 ||
                    ((sketchy || laser) &&
                      visibleFrame &&
                      rings[0] !== visibleFrame) ||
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

    await record(
      'Variants controls accept pointer and keyboard focus',
      async () => {
        report.variantTargets = await checkVariantTargets(page, explorerUrl, {
          representative: gate,
        })
        assert.ok(report.variantTargets > 0)
      },
    )

    await record(
      'Variants keep controls and popups contained in light and dark',
      async () => {
        const presets = reviewPresetIds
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

        for (const { group, mode } of variantPages()) {
          await openVariants(page, explorerUrl, group, mode)
          await page.mouse.move(0, 0)
          await page.evaluate(() => document.fonts.ready)
          const layout = {}
          for (const width of [1280, 1600]) {
            layout[width] = { scrollers: await checkLayout(width, mode) }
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
          assert.deepEqual(report.errors, [])
          assert.deepEqual(report.warnings, [])
          report.variants ??= {}
          report.variants[mode] ??= {}
          report.variants[mode][group] = {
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
