import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdir, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium, expect } from '@playwright/test'
import { createServer } from 'vite'
import {
  attachDiagnostics,
  errorDetails,
  loadPage,
  strictDiagnosticPolicy,
} from '../shared/browser/runner.mjs'

// The coverage inventory registers this live runner for development.
process.env.NODE_ENV = 'development'

const report = {
  mode: 'development',
  cases: [],
  diagnostics: [],
  errors: [],
  warnings: [],
}
let server
let browser
try {
  execFileSync(
    process.execPath,
    [
      '--conditions=browser',
      '--test',
      fileURLToPath(new URL('./store.test.mjs', import.meta.url)),
    ],
    { stdio: 'inherit' },
  )
  report.cases.push('Consecutive tracker commands')
  server = await createServer({
    configFile: fileURLToPath(new URL('./vite.config.ts', import.meta.url)),
    server: { port: 0 },
  })
  await server.listen()
  browser = await chromium.launch({ timeout: 8000 })
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
  page.setDefaultTimeout(3500)
  attachDiagnostics(page, report, strictDiagnosticPolicy)
  await page.exposeBinding('reportTrackerDiagnostic', (_, diagnostic) => {
    report.diagnostics.push(diagnostic)
  })
  await page.exposeBinding('reportTrackerWindowError', (_, message) => {
    report.errors.push(message)
  })
  await page.addInitScript(() => {
    window.addEventListener(
      'error',
      (event) => {
        void window.reportTrackerWindowError(
          event.message ||
            event.target?.src ||
            event.target?.href ||
            'Window error',
        )
      },
      true,
    )
  })

  const button = (name) => page.getByRole('button', { name, exact: true })
  const rows = () => page.locator('main tr[data-row]')
  const menu = (name) => page.getByRole('menuitem', { name, exact: true })
  const preset = async (name) => {
    await page.getByRole('button', { name: /^Saved view / }).click()
    await page.getByRole('option', { name, exact: true }).click()
  }
  const check = (name) => {
    assert.deepEqual(report.diagnostics, [], 'Solid development diagnostics')
    assert.deepEqual(report.warnings, [], 'Browser console diagnostics')
    assert.deepEqual(report.errors, [], 'Page or window errors')
    report.cases.push(name)
    console.log(`PASS ${name}`)
  }

  await loadPage(
    page,
    `http://127.0.0.1:${server.httpServer.address().port}/`,
    {
      report,
      timeout: 12000,
      ready: () =>
        expect(button('Open Inventory operations')).toBeVisible({
          timeout: 12000,
        }),
    },
  )
  assert.equal(await page.evaluate(() => window.trackerDiagnosticsActive), true)
  await expect(rows()).toHaveCount(8)
  await preset('Blocked')
  await expect(rows()).toHaveCount(3)
  await expect(button('Open Implement adjustment')).toBeVisible()
  await expect(button('Open Inventory operations')).toHaveCount(0)
  const search = page.getByRole('searchbox', { name: 'Search issues' })
  await button('Table controls').click()
  await search.fill('ISS000005')
  await expect(rows()).toHaveCount(1)
  await button('Clear search').click()
  await expect(search).toHaveValue('')
  await expect(rows()).toHaveCount(3)
  await button('Table controls').click()
  check(
    'Issues shows the Inventory seed records and the Blocked preset filters them',
  )

  await preset('All')
  await rows().first().locator('td[data-column="title"]').click()
  await page.keyboard.press('Shift+ArrowDown')
  await expect(page.locator('main td[data-cell-selection]')).toHaveCount(2)
  const copied = await page.evaluate(() => {
    const clipboardData = new DataTransfer()
    document.activeElement.dispatchEvent(
      new ClipboardEvent('copy', {
        bubbles: true,
        cancelable: true,
        clipboardData,
      }),
    )
    return clipboardData.getData('text/plain')
  })
  assert.match(copied, /Inventory operations\r?\nOpen inventory/)
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await button('Open Inventory operations').click()
  const detail = page.getByRole('dialog', { name: 'Inventory operations' })
  await expect(detail).toBeVisible()
  await expect(detail.getByRole('tab')).toHaveText([
    'Description',
    'Acceptance',
    'Children',
    'Dependencies',
    'Documents',
    'Files',
    'Comments',
  ])
  await detail.getByRole('tab', { name: 'Acceptance' }).click()
  await expect(
    detail.getByRole('heading', { name: 'Issue summary' }),
  ).toBeVisible()
  await expect(detail.getByRole('definition').first()).toContainText(
    'Alex Chen',
  )
  await button('Close').click()
  await expect(detail).toHaveCount(0)
  check(
    'Cells select and copy a range, and the record button opens the detail sheet',
  )

  await page.getByRole('link', { name: 'Board', exact: true }).click()
  const boardWorkspace = page.getByRole('region', { name: 'Issue board' })
  const boardToggle = boardWorkspace.getByRole('button', {
    name: 'Table controls',
  })
  const boardFilters = boardWorkspace.getByRole('complementary', {
    name: 'Table controls',
  })
  const lanes = boardWorkspace.getByRole('group', { name: 'Issues by status' })
  await expect(boardFilters).toBeVisible()
  const paneBox = await boardFilters.boundingBox()
  const lanesBox = await lanes.boundingBox()
  assert.ok(paneBox && lanesBox)
  assert.ok(paneBox.x + paneBox.width <= lanesBox.x)
  assert.equal(paneBox.y, lanesBox.y)
  await boardToggle.click()
  await expect(boardToggle).toHaveAttribute('aria-expanded', 'false')
  await expect(boardFilters).toBeHidden()
  await boardToggle.click()
  await expect(boardToggle).toHaveAttribute('aria-expanded', 'true')
  await expect(boardFilters).toBeVisible()
  const filterNames = ['Status', 'Type', 'Priority', 'Assignee', 'App', 'Order']
  const selects = boardFilters.locator('[data-slot="select-trigger"]')
  await expect(selects).toHaveCount(filterNames.length)
  for (const name of filterNames) {
    const select = selects.and(boardFilters.locator(`[aria-label="${name}"]`))
    const id = await select.getAttribute('id')
    assert.ok(id)
    const label = boardFilters.locator(`label[for="${id}"]`)
    await expect(label).toHaveText(name)
    await expect(label).toBeVisible()
    await expect(label).toBeInViewport({ ratio: 1 })
  }
  check(
    'Board filters open on the left, collapse, and reopen with visible labels',
  )

  const card = page.locator('[data-status="backlog"] [data-issue="ISS000007"]')
  await card.focus()
  await page.keyboard.press('Space')
  await expect(card).toHaveAttribute('data-dragging', '')
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('Space')
  await expect(
    page.getByText(
      'This status requires a description and acceptance criteria.',
    ),
  ).toBeVisible()
  await expect(card).toBeVisible()
  await expect(card).not.toHaveAttribute('data-dragging', '')
  await expect(
    page.locator('[data-status="ready"] [data-issue="ISS000007"]'),
  ).toHaveCount(0)
  check(
    'Board refuses a move with missing content and returns the card to Backlog',
  )

  await page.getByRole('link', { name: 'Issues', exact: true }).click()
  await preset('Ready to start')
  await expect(rows()).toHaveCount(0)
  await preset('All')
  await button('Open Establish schema and seeds').click()
  await button('Issue actions').click()
  await menu('Add blocker').click()
  await page
    .getByRole('combobox', { name: 'Blocker', exact: true })
    .fill('Implement adjustment')
  await page.getByRole('option', { name: /Implement adjustment/ }).click()
  await button('Add blocker').click()
  await expect(
    page.getByText('This dependency would create a cycle.'),
  ).toBeVisible()
  const dependencies = page.getByRole('tabpanel', { name: 'Dependencies' })
  await expect(dependencies.getByText('No dependencies')).toBeVisible()
  check('Adding the reverse dependency is refused as a cycle')

  await button('Issue actions').click()
  await menu('Change status').press('ArrowRight')
  await menu('Done').click()
  await expect(
    page.getByRole('dialog').getByText('Done', { exact: true }),
  ).toBeVisible()
  await button('Close').click()
  await preset('Ready to start')
  await expect(rows()).toHaveCount(1)
  await expect(button('Open Implement adjustment')).toBeVisible()
  check('Completing the blocker admits Implement adjustment to Ready to start')

  await button('Open Implement adjustment').click()
  await page.getByRole('tab', { name: 'Dependencies' }).click()
  await page.getByRole('button', { name: 'View in Issues' }).first().click()
  await expect(rows()).toHaveCount(1)
  await expect(button('Open Establish schema and seeds')).toBeVisible()
  await button('View actions').click()
  await menu('Save as').click()
  await page
    .getByRole('textbox', { name: 'View name' })
    .fill('Adjustment blockers')
  await page
    .getByRole('dialog', { name: 'Save as' })
    .getByRole('button', { name: 'Save as' })
    .click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.getByRole('link', { name: 'Issues', exact: true }).click()
  await expect(rows()).toHaveCount(7)
  await preset('Adjustment blockers')
  await expect(rows()).toHaveCount(1)
  await expect(button('Open Establish schema and seeds')).toBeVisible()
  if (!(await search.isVisible())) await button('Table controls').click()
  const includeClosed = page.getByRole('switch', { name: 'Include closed' })
  await expect(includeClosed).toBeChecked()
  await includeClosed.press('Space')
  await expect(includeClosed).not.toBeChecked()
  await expect(rows()).toHaveCount(0)
  check(
    'Saved dependency views restore their filter and let users exclude closed issues',
  )

  await preset('All')
  await button('Open Inventory operations').click()
  await detail.getByRole('tab', { name: 'Comments' }).click()
  await button('Add comment').click()
  const addImages = detail
    .getByRole('toolbar', { name: 'Markdown formatting' })
    .getByRole('button', { name: 'Add images', exact: true })
  await expect(addImages).toBeEnabled({ timeout: 15000 })
  const [chooser] = await Promise.all([
    page.waitForEvent('filechooser'),
    addImages.click(),
  ])
  await chooser.setFiles({
    name: 'inventory.png',
    mimeType: 'image/png',
    buffer: Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl2YVsAAAAASUVORK5CYII=',
      'base64',
    ),
  })
  await button('Post comment').click()
  const image = detail.getByRole('img', { name: 'inventory.png' })
  await expect(image).toBeVisible()
  await expect.poll(() => image.evaluate((node) => node.naturalWidth)).toBe(1)
  await detail.getByRole('tab', { name: 'Files' }).click()
  await expect(
    detail.getByRole('link', { name: 'Download inventory.png' }),
  ).toBeVisible()
  check(
    'Markdown uploads insert an image and save it with the issue attachments',
  )
} catch (error) {
  report.failure = errorDetails(error)
  const events = [...report.diagnostics, ...report.errors, ...report.warnings]
  if (events.length) console.error('Browser diagnostics', events)
  throw error
} finally {
  try {
    await browser?.close()
  } finally {
    try {
      await server?.close()
    } finally {
      if (process.env.BENCH_OUTPUT) {
        await mkdir(dirname(process.env.BENCH_OUTPUT), { recursive: true })
        await writeFile(
          process.env.BENCH_OUTPUT,
          JSON.stringify(report, null, 2) + '\n',
        )
      }
    }
  }
}
