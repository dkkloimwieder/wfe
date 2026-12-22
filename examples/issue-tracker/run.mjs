import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdir, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium, expect } from '@playwright/test'
import {
  attachDiagnostics,
  errorDetails,
  loadPage,
  openSourcePreview,
  strictDiagnosticPolicy,
} from '../shared/browser/runner.mjs'

import {
  cancelRemove,
  chooseSavedView,
  chooseSidebarAction,
  expectRecordLayout,
  expectRecordRows,
  expectSheetCloseFocus,
} from '../shared/browser/record-review.mjs'
import {
  choiceControl,
  selectValue,
} from '../shared/controls/select-review.mjs'
import { reviewPresetIds } from '../shared/appearance/theme-preset-cases.ts'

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
  server = await openSourcePreview({
    configFile: fileURLToPath(new URL('./vite.config.ts', import.meta.url)),
    url: process.env.TRACKER_URL || 'http://127.0.0.1:7808',
    title: 'Issue tracker',
  })
  browser = await chromium.launch({ timeout: 8000 })
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    colorScheme: 'dark',
  })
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

  const button = (name, scope = page) =>
    scope.getByRole('button', { name, exact: true })
  const link = (name, scope = page) =>
    scope.getByRole('link', { name, exact: true })
  const menu = (name) => page.getByRole('menuitem', { name, exact: true })
  const radio = (name) => page.getByRole('menuitemradio', { name, exact: true })
  const rows = () => page.locator('main tr[data-row]')
  const issue = (title) => rows().filter({ has: link(`Open ${title}`) })
  const preset = (name) =>
    chooseSavedView(
      page.locator('main .table-workspace').first(),
      `${name.toUpperCase()} System view`,
    )
  const choose = async (scope, label, value) => {
    await button(label, scope).click()
    await expect(radio(value)).toBeVisible()
    await expect(radio(value)).toHaveAttribute('aria-checked', 'false')
    await radio(value).click()
    await expect(button(label, scope)).toContainText(value)
  }
  const check = (name) => {
    assert.deepEqual(report.diagnostics, [], 'Solid development diagnostics')
    assert.deepEqual(report.warnings, [], 'Browser console diagnostics')
    assert.deepEqual(report.errors, [], 'Page or window errors')
    report.cases.push(name)
    console.log(`PASS ${name}`)
  }
  const { url } = server
  await loadPage(page, url, {
    report,
    timeout: 12000,
    ready: () =>
      expect(link('Open Inventory operations')).toBeVisible({ timeout: 12000 }),
  })
  assert.equal(await page.evaluate(() => window.trackerDiagnosticsActive), true)
  await expect(rows()).toHaveCount(3)
  await expect(rows().locator('[data-column="assignee"] button')).toHaveText(
    Array(3).fill(/Alex Chen/),
  )
  await button('Account menu for Alex Chen').click()
  await page
    .getByRole('menuitemradio', { name: 'Jordan Lee', exact: true })
    .click()
  await expect(rows()).toHaveCount(2)
  await expect(rows().locator('[data-column="assignee"] button')).toHaveText(
    Array(2).fill(/Jordan Lee/),
  )
  await button('Table controls').click()
  await button('Clear filters').click()
  await expect(rows()).toHaveCount(8)
  await expect(
    page.getByRole('switch', { name: 'Include closed' }),
  ).toBeChecked()
  await button('Table controls').click()
  await preset('Blocked')
  await expect(rows()).toHaveCount(3)
  await preset('All open')
  await expect(rows()).toHaveCount(8)
  check('Issues opens with the current user filter and supports saved views')

  await choose(issue('Inventory operations'), 'Priority', 'Urgent')
  await issue('Inventory operations')
    .locator('[data-column="title"]')
    .click({ button: 'right' })
  await menu('Open').click()
  const peek = page.getByRole('dialog', {
    name: 'Inventory operations',
    exact: true,
  })
  await expect(peek).toBeVisible()
  await expectSheetCloseFocus(page, peek)
  await expect(peek.getByRole('tablist')).toHaveCount(0)
  const detail = page.locator('.record-layout')
  const issueLayout = (placement) => ({
    placement,
    regions: [
      'Description',
      'Acceptance criteria',
      'Sub-issues',
      'Dependencies',
      'Attachments',
      'Comments',
    ],
    dateControls: [
      'Scheduled start',
      'Scheduled end',
      'Actual start',
      'Actual end',
    ],
  })
  const layouts = [
    [1440, 'right'],
    [390, 'above'],
  ]
  for (const [width, placement] of layouts) {
    await page.setViewportSize({ width, height: 900 })
    await expectRecordLayout(
      peek.locator('.record-layout'),
      issueLayout(placement),
    )
    await expectRecordRows(peek.locator('.record-layout'))
  }
  await page.setViewportSize({ width: 1440, height: 900 })
  const narrowDrawer = await page.addStyleTag({
    content: '.tracker-sheet { max-inline-size: 40rem }',
  })
  await expectRecordLayout(peek.locator('.record-layout'), issueLayout('above'))
  await narrowDrawer.evaluate((style) => style.remove())
  await button('More', peek).click()
  await menu('Commands').click()
  const commands = page.getByRole('dialog', { name: 'Issue commands' })
  await expect(commands).toBeVisible()
  await commands
    .getByRole('option', { name: 'Status: Review', exact: true })
    .click()
  await expect(button('Status', peek)).toContainText('Review')
  await button('More', peek).click()
  await menu('Open page').click()
  await expect(peek).toHaveCount(0)
  await expect(page).toHaveURL(/\/issues\/[^/?]+$/)
  await expect(
    page.getByRole('main').getByText('ISS000001', { exact: true }),
  ).toHaveCount(1)
  // A record page shows its trail, as the inventory record does.
  const trail = page.getByRole('navigation', { name: 'Tracker location' })
  await expect(
    trail.getByRole('link', { name: 'Issues', exact: true }),
  ).toBeVisible()
  await expect(
    trail.getByRole('heading', { name: 'ISS000001', exact: true }),
  ).toBeVisible()
  for (const [width, placement] of layouts) {
    await page.setViewportSize({ width, height: 900 })
    await expectRecordLayout(detail, issueLayout(placement))
  }
  await page.setViewportSize({ width: 1440, height: 900 })
  const properties = page.getByRole('region', { name: 'Properties' })
  await expect(button('Scheduled start', properties)).toHaveText('Not set')
  await button('Scheduled start', properties).click()
  await expect(page.getByRole('grid', { name: /.+/ })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('grid')).toHaveCount(0)
  await button('App', properties).click()
  await expect(
    page.getByRole('textbox', { name: 'App', exact: true }),
  ).toHaveValue('inventory')
  await page.keyboard.press('Escape')
  await choose(properties, 'Assignee', 'Sam Rivera')
  await button('Edit title').click()
  const titleForm = page.getByRole('form', { name: 'Edit title' })
  await expect(titleForm.getByRole('textbox', { name: 'Title' })).toBeFocused()
  await button('Cancel', titleForm).click()
  const description = page.getByRole('region', {
    name: 'Description',
    exact: true,
  })
  await expect(description.locator('.ui-markdown-view > p')).toHaveCount(2)
  await description.locator('.ui-markdown-view > p').first().click()
  await expect(
    page.getByRole('form', { name: 'Edit description' }),
  ).toBeVisible()
  await button(
    'Cancel',
    page.getByRole('form', { name: 'Edit description' }),
  ).click()
  await expect(
    page.getByRole('region', { name: 'Acceptance criteria' }),
  ).toBeVisible()
  await expect(page.getByRole('tablist')).toHaveCount(0)
  check('Table, peek and page property changes save immediately')

  await chooseSidebarAction(page, 'Appearance')
  const themePicker = choiceControl(page, { name: 'Theme', exact: true })
  for (const id of [
    ...reviewPresetIds.filter((id) => id !== 'clean-alt'),
    'clean-alt',
  ]) {
    await selectValue(themePicker, id)
    await expect(page.locator('.tracker-theme')).toHaveAttribute(
      'data-ui-preset',
      id,
    )
    await expectRecordLayout(detail, issueLayout('right'))
    await expectRecordRows(detail)
  }
  await chooseSidebarAction(page, 'Appearance')
  check('Attribute values and badges use the correct borders in every preset')

  await button('More', detail).click()
  await expect(menu('Open page')).toHaveCount(0)
  await menu('View activity').click()
  await expect(page).toHaveURL(/\/activity\?issue=/)
  await expect(rows()).toHaveCount(4)
  await expect(rows().locator('[data-column="field"]')).toHaveText([
    'Assignee',
    'Status',
    'Priority',
    'Created',
  ])
  await expect(rows().first().locator('[data-column="oldValue"]')).toHaveText(
    'Alex Chen',
  )
  await expect(rows().first().locator('[data-column="newValue"]')).toHaveText(
    'Sam Rivera',
  )
  await expect(rows().first().locator('[data-column="person"]')).toHaveText(
    'Jordan Lee',
  )
  await rows()
    .first()
    .getByRole('link', { name: 'Open Inventory operations' })
    .click()
  await expect(peek).toBeVisible()
  await button('Close', peek).click()
  await expect(peek).toHaveCount(0)
  await link('Issues').click()
  await preset('All open')
  await page
    .getByRole('checkbox', { name: 'Select ISS000002', exact: true })
    .press('Space')
  await page
    .getByRole('checkbox', { name: 'Select ISS000004', exact: true })
    .press('Space')
  await button('Commands').click()
  const selectedCommands = page.getByRole('dialog', {
    name: 'Selected issue commands',
    exact: true,
  })
  await selectedCommands
    .getByRole('combobox', { name: 'Find an action' })
    .fill('Assign: Sam Rivera')
  await selectedCommands
    .getByRole('option', { name: 'Assign: Sam Rivera', exact: true })
    .click()
  await expect(selectedCommands).toBeHidden()
  await expect(button('Assignee', issue('Open inventory'))).toContainText(
    'Sam Rivera',
  )
  await expect(
    button('Assignee', issue('Establish schema and seeds')),
  ).toContainText('Sam Rivera')
  check(
    'Activity links to the issue peek and bulk assignment updates both rows',
  )

  await button('New issue').click()
  const creation = page.getByRole('dialog', { name: 'New issue', exact: true })
  const title = creation.getByRole('textbox', { name: 'Title', exact: true })
  // An empty title shows no error on open. After the user leaves the field
  // or submits, it shows the field error, not the native browser bubble.
  await expect(title).not.toHaveAttribute('aria-invalid', 'true')
  await creation.getByRole('switch', { name: 'Create more' }).press('Space')
  await button('Create issue', creation).click()
  await expect(title).toHaveAttribute('aria-invalid', 'true')
  await expect(title).toBeFocused()
  await expect(
    creation.getByText('Enter a title.', { exact: true }),
  ).toBeVisible()
  assert.equal(
    await creation.locator('form').evaluate((form) => form.noValidate),
    true,
  )
  for (const name of ['First quick issue', 'Second quick issue']) {
    await title.fill(name)
    await button('Create issue', creation).click()
    await expect(creation.locator('p[role="status"]')).toHaveText(
      `Created ${name}.`,
    )
    await expect(title).toBeEmpty()
  }
  await button('Cancel', creation).click()
  await link('Activity').click()
  await expect(
    rows()
      .locator('[data-column="newValue"]')
      .filter({ hasText: /quick issue/ }),
  ).toHaveText(['Second quick issue', 'First quick issue'])
  await expect(
    rows().locator('[data-column="field"]').filter({ hasText: 'Assignee' }),
  ).toHaveCount(3)
  check('Create more keeps the dialog open and Activity shows both creations')

  await link('Issues').click()
  await preset('All open')
  await button('Status', issue('Second quick issue')).click()
  await radio('Ready').click()
  await expect(issue('Second quick issue').getByRole('alert')).toContainText(
    'This status requires a description and acceptance criteria.',
  )
  await expect(button('Status', issue('Second quick issue'))).toContainText(
    'Backlog',
  )
  check(
    'A refused change leaves the value and shows the store message beside it',
  )
  await link('Board').click()
  const card = page.locator('[data-issue="ISS000001"]')
  await card.click()
  await expect(peek).toBeVisible()
  const dependencies = peek.getByRole('region', {
    name: 'Dependencies',
    exact: true,
  })
  await button('Add dependency', dependencies).click()
  await menu('Add blocker').click()
  await dependencies
    .getByRole('combobox', { name: 'Blocker' })
    .fill('Establish schema')
  await page.getByRole('option', { name: /Establish schema and seeds/ }).click()
  await button('Add dependency', dependencies).last().click()
  await button('Blocked by options', dependencies).click()
  await expect(menu('View in Issues')).toBeVisible()
  await expect(menu('View on board')).toBeVisible()
  await page.keyboard.press('Escape')
  const blocker = dependencies
    .getByRole('listitem')
    .filter({ hasText: 'Establish schema and seeds' })
  await peek.getByRole('heading', { name: 'Dependencies', exact: true }).click()
  const removeBlocker = button(
    'Remove dependency for Establish schema and seeds',
    blocker,
  )
  await expect(removeBlocker).toHaveCSS('opacity', '0')
  await blocker.hover()
  await expect(removeBlocker).toHaveCSS('opacity', '1')
  await expectRecordRows(peek.locator('.record-layout'))
  await cancelRemove(page, removeBlocker, blocker)
  await removeBlocker.click()
  await button('Remove', page.getByRole('alertdialog')).click()
  await expect(blocker).toHaveCount(0)

  await button('Add attachment', peek).click()
  await menu('Upload').click()
  await peek.locator('input[type="file"]').setInputFiles({
    name: 'notes.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('Board notes'),
  })
  await button('Attach files', peek).click()
  const attachments = peek.getByRole('list', { name: 'Issue attachments' })
  await expect(link('Open Identity and master data', attachments)).toBeVisible()
  const download = link('Download notes.txt', attachments)
  await expect(download).toBeVisible()
  await download.hover()
  const remove = button('Remove notes.txt', attachments)
  await expect(remove).toHaveCSS('opacity', '1')
  await expectRecordRows(peek.locator('.record-layout'))
  await cancelRemove(page, remove, download)
  await remove.click()
  await button('Remove', page.getByRole('alertdialog')).click()
  await expect(download).toHaveCount(0)
  const documentLink = link('Open Identity and master data', attachments)
  await cancelRemove(
    page,
    button('Unlink Identity and master data', attachments),
    documentLink,
  )
  const child = link('Open Adjust inventory', peek)
  await cancelRemove(
    page,
    button('Remove sub-issue Adjust inventory', peek),
    child,
  )
  await child.click()
  const adjustment = page.getByRole('dialog', {
    name: 'Adjust inventory',
    exact: true,
  })
  const blockedIssue = link('Open Inventory MVP', adjustment)
  await cancelRemove(
    page,
    button('Remove dependency for Inventory MVP', adjustment),
    blockedIssue,
  )
  await expectRecordRows(adjustment.locator('.record-layout'))
  await button('Close', adjustment).click()
  await expect(peek).toBeVisible()
  await button('Add comment', peek).click()
  await expect(button('Post comment', peek)).toBeVisible()
  await button('Close', peek).click()
  await expect(peek).toHaveCount(0)
  await link('Documents').click()
  await link('Open Identity and master data').click()
  const documentPeek = page.getByRole('dialog', {
    name: 'Identity and master data',
    exact: true,
  })
  await button('More', documentPeek).click()
  await menu('Open page').click()
  await page.setViewportSize({ width: 390, height: 820 })
  await expectRecordLayout(detail, {
    regions: ['Document body', 'Linked issues'],
  })
  check(
    'Board peek adds and removes related records and the document page stays in one column',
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
      await server?.close?.()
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
