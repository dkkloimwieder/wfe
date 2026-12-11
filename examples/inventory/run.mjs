import assert from 'node:assert/strict'
import { chromium, expect } from '@playwright/test'
import { attachStrictDiagnostics, loadPage } from '../shared/browser/runner.mjs'
import {
  choiceControl,
  selectValue,
} from '../shared/controls/select-review.mjs'
import {
  fieldHeights,
  fieldRowProblems,
} from '../shared/browser/field-rows.mjs'

const report = { errors: [], warnings: [], diagnostics: [] }
let browser
try {
  browser = await chromium.launch({ timeout: 8000 })
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    colorScheme: 'light',
  })
  page.setDefaultTimeout(5000)
  await attachStrictDiagnostics(page, report)
  await page.exposeBinding('reportInventoryDiagnostic', (_, event) => {
    report.diagnostics.push(event)
  })

  const button = (name, scope = page) =>
    scope.getByRole('button', { name, exact: true })
  const link = (name, scope = page) =>
    scope.getByRole('link', { name, exact: true })
  const option = (name) => page.getByRole('option', { name, exact: true })
  const rows = () => page.locator('main tr[data-row]')
  const column = (id) => page.locator(`main th[data-column-header="${id}"]`)
  const columns = page.locator('main th[data-column-header]')
  const filters = page.getByRole('region', { name: 'Column filters' })
  const preset = page.locator('.gallery-shell')
  const toolbar = page.locator('main .table-workspace-header')
  const header = page.locator('.ui-dashboard-header')
  const main = page.getByRole('main')
  const panel = main.getByRole('tabpanel')
  const tab = (name) => main.getByRole('tab', { name, exact: true })
  const sidebar = page.getByRole('navigation', { name: 'Inventory navigation' })
  const breadcrumbs = page.getByRole('navigation', {
    name: 'Inventory location',
  })
  const current = breadcrumbs.getByRole('heading', { level: 1 })
  const commands = [
    'Open inventory',
    'Adjust',
    'Move',
    'Status',
    'Split',
    'Merge',
  ]
  const recordCommands = ['Move', 'Status change', 'Adjust', 'Split', 'Merge']
  const recordActions = panel.getByRole('group', { name: 'Record actions' })
  // Record actions sit only in the Details tab. Open inventory sits only on
  // the Inventory list.
  async function expectNoCommands(scope) {
    for (const command of [...commands, ...recordCommands])
      await expect(button(command, scope)).toHaveCount(0)
  }
  const sheet = (name) =>
    page
      .getByRole('dialog', { name, exact: true })
      .and(
        page.locator(
          '[data-slot="sheet-content"][data-size="wide"][data-side="right"]',
        ),
      )
  const selectRow = (id) =>
    page.getByRole('checkbox', { name: `Select row ${id}` })
  async function expectWorkspace(tabName, title) {
    await expect(tab(tabName)).toHaveAttribute('aria-selected', 'true')
    await expect(
      main.locator(':scope > .ui-tabs > [role="tablist"]'),
    ).toBeVisible()
    await expect(panel).toHaveAttribute(
      'aria-labelledby',
      await tab(tabName).getAttribute('id'),
    )
    const workspace = panel.locator(':scope > .table-workspace')
    await expect(panel.getByRole('table')).toHaveCount(1)
    await expect(panel.getByRole('heading')).toHaveCount(0)
    await expect(workspace.locator('.table-workspace-title-face')).toHaveText(
      title,
    )
    await expect(
      main.locator('.ui-field-value, .record-properties, .ui-summary-list'),
    ).toHaveCount(0)
    await expect
      .poll(() =>
        workspace.evaluate((element) => {
          const bounds = element.getBoundingClientRect()
          const panel = element.parentElement.getBoundingClientRect()
          const main = element.closest('main').getBoundingClientRect()
          return (
            bounds.height > 0 &&
            Math.abs(bounds.left - main.left) <= 1 &&
            Math.abs(bounds.right - main.right) <= 1 &&
            Math.abs(bounds.top - panel.top) <= 1 &&
            Math.abs(bounds.bottom - main.bottom) <= 1
          )
        }),
      )
      .toBe(true)
  }
  async function expectDetails(values) {
    await expect(tab('Details')).toHaveAttribute('aria-selected', 'true')
    await expect(main.getByRole('table')).toHaveCount(0)
    await expect(panel.getByRole('textbox')).toHaveCount(0)
    for (const [label, value] of Object.entries(values)) {
      const fieldLabel = panel
        .getByText(label, { exact: true })
        .and(panel.locator('label'))
      await expect(
        fieldLabel.locator('xpath=following-sibling::output'),
      ).toHaveText(value)
    }
  }
  // The Sheet title names the posting form without a second heading.
  async function expectPostingForm(drawer, title) {
    await expect(
      drawer.getByRole('form', { name: title, exact: true }),
    ).toBeVisible()
    await expect(drawer.locator('form h2')).toHaveCount(0)
  }
  // Every required posting field shares one message anatomy and one timing.
  const required = {
    Reason: 'Select a reason.',
    'Business time': 'Enter a business time.',
  }
  const actionErrors = {
    Adjust: { 'Target quantity': 'Enter a target quantity.' },
    Move: { 'Destination location': 'Select a destination location.' },
    'Status change': {
      'Destination status': 'Select a destination status.',
    },
    Split: { 'Split quantity': 'Enter a split quantity.' },
    Merge: { 'Destination inventory': 'Select destination inventory.' },
    'Open inventory': {
      Item: 'Select an item.',
      Location: 'Select a location.',
      Quantity: 'Enter a quantity.',
    },
  }
  const fieldErrors = (drawer) =>
    drawer.locator('form').evaluate((form) => ({
      fields: Array.from(form.querySelectorAll('.ui-field[data-invalid]'))
        .filter((field) => !field.parentElement.closest('.ui-field'))
        .map((field) => {
          const label = field.querySelector('label, .ui-label')
          const control = field.querySelector(
            'input:not([type="hidden"]), button[aria-haspopup], [role="combobox"]',
          )
          const errors = Array.from(
            field.querySelectorAll('.ui-field-error:not([hidden])'),
          ).filter((error) => error.textContent)
          return {
            label: label?.textContent.trim(),
            message: errors.map((error) => error.textContent).join(' | '),
            // The message follows the control and names it through aria-describedby.
            placed:
              errors.length === 1 &&
              control?.getAttribute('aria-invalid') === 'true' &&
              (control.getAttribute('aria-describedby') ?? '')
                .split(' ')
                .includes(errors[0].id) &&
              Boolean(
                control.compareDocumentPosition(errors[0]) &
                Node.DOCUMENT_POSITION_FOLLOWING,
              ) &&
              // The message sits directly under the field frame, above any hint.
              (() => {
                const frame =
                  control.closest('[data-ui-control-surface]') ?? control
                const gap =
                  errors[0].getBoundingClientRect().top -
                  frame.getBoundingClientRect().bottom
                return gap >= 0 && gap <= 12
              })(),
          }
        }),
      alerts: form.querySelectorAll('[role="alert"], .ui-inline-alert').length,
      quantities: Array.from(
        form.querySelectorAll('[data-generator-field="quantity"] input'),
        (input) => input.value,
      ),
    }))
  async function expectNoErrors(drawer, title) {
    const opened = await fieldErrors(drawer)
    assert.deepEqual(opened.fields, [], `${title} shows no error on open`)
    assert.equal(opened.alerts, 0)
    assert.ok(
      opened.quantities.every((value) => value === ''),
      `${title} quantities start blank`,
    )
  }
  async function expectPostErrors(drawer, title) {
    await button('Post', drawer.locator('.ui-form-actions')).click()
    const expected = { ...required, ...actionErrors[title] }
    await expect
      .poll(async () => (await fieldErrors(drawer)).fields.length)
      .toBe(Object.keys(expected).length)
    const posted = await fieldErrors(drawer)
    assert.deepEqual(
      Object.fromEntries(
        posted.fields.map(({ label, message }) => [label, message]),
      ),
      expected,
      `${title} marks every required field after Post`,
    )
    assert.ok(
      posted.fields.every(({ placed }) => placed),
      `${title} places each error on its field`,
    )
    assert.equal(posted.alerts, 0, `${title} shows no form-level error`)
    await expect(choiceControl(drawer, { name: 'Reason' })).toBeFocused()
  }
  async function cancelPosting(command, title = command, scope = toolbar) {
    const trigger = button(command, scope)
    await trigger.click()
    const drawer = sheet(title)
    await expect(drawer).toBeVisible()
    await expect(choiceControl(drawer, { name: 'Reason' })).toBeFocused()
    await expectPostingForm(drawer, title)
    const footer = drawer.locator('.ui-form-actions')
    await expect(button('Post', footer)).toBeVisible()
    await expectNoErrors(drawer, title)
    await expectPostErrors(drawer, title)
    await button('Cancel', footer).click()
    await expect(drawer).toHaveCount(0)
    await expect(trigger).toBeFocused()
  }
  async function openTableControls() {
    const toggle = button('Table controls', toolbar)
    if ((await toggle.getAttribute('aria-expanded')) === 'false')
      await toggle.click()
  }
  async function chooseReference(label, query, choice) {
    const group = filters.getByRole('group', { name: label, exact: true })
    const input = group.getByRole('combobox', { name: label, exact: true })
    // Pane controls can finish loading after the pane opens.
    await expect(input).toBeVisible()
    await input.fill(query)
    await option(choice).click()
    await input.press('Escape')
  }

  const deferredModules = []
  page.on('request', (request) => {
    const path = new URL(request.url()).pathname
    if (/^\/(?:App|Records|Operator|PostingSheet)\.tsx$/.test(path))
      deferredModules.push(path)
  })
  const appRequest = Promise.withResolvers()
  await page.route(
    '**/App.tsx*',
    async (request) => {
      await appRequest.promise
      await request.continue()
    },
    { times: 1 },
  )
  await loadPage(page, 'http://127.0.0.1:7810/', {
    report,
    ready: () => expect(button('Sign in to demo')).toBeVisible(),
  })
  assert.deepEqual(deferredModules, [])
  await button('Sign in to demo').click()
  await expect(current).toHaveText('Inventory')
  await expect(link('Inventory', sidebar)).toBeVisible()
  await expect(
    main.getByText('Loading inventory', { exact: true }),
  ).toBeVisible()
  assert.deepEqual(deferredModules, ['/App.tsx'])
  appRequest.resolve()
  await expect(link('Open INV-1001')).toBeVisible()
  assert.deepEqual(deferredModules, ['/App.tsx'])
  await expect(page).toHaveTitle('Inventory')
  await expect(current).toHaveText('Inventory')
  await expect(main).toHaveAccessibleName('Inventory')
  await expect(toolbar.locator('.table-workspace-title-face')).toHaveText(
    'Inventory',
  )
  await expect(preset).toHaveAttribute('data-ui-preset', 'clean')
  await expect(columns).toHaveCount(25)
  await expect(column('quantity')).toHaveAttribute(
    'data-column-alignment',
    'right',
  )
  await expect(rows()).toHaveCount(10)
  await button('Next page').click()
  await expect(rows().first()).toContainText('INV-1011')
  await button('Previous page').click()
  await expect(button('Table controls', toolbar)).toHaveAttribute(
    'aria-expanded',
    'false',
  )
  for (const command of commands) {
    await expect(button(command, toolbar)).toBeVisible()
    await expect(button(command, header)).toHaveCount(0)
    if (command !== 'Open inventory')
      await expect(button(command, toolbar)).toHaveAttribute(
        'aria-disabled',
        'true',
      )
  }
  await button('Adjust', toolbar).focus()
  await expect(page.getByRole('tooltip')).toHaveText('Select at least one row.')
  await button('Adjust', toolbar).press('Enter')
  await expect(page.getByRole('dialog')).toHaveCount(0)

  await selectRow('INV-1001').press('Space')
  await selectRow('INV-1002').press('Space')
  await expect(button('Split', toolbar)).toBeDisabled()
  const postingRequest = Promise.withResolvers()
  await page.route(
    '**/PostingSheet.tsx*',
    async (request) => {
      await postingRequest.promise
      await request.continue()
    },
    { times: 1 },
  )
  const mergeTrigger = button('Merge', toolbar)
  await mergeTrigger.click()
  const mergeDrawer = sheet('Merge')
  await expect(mergeDrawer.getByText('Loading posting form')).toBeVisible()
  const loadingBounds = await mergeDrawer.boundingBox()
  await page.keyboard.press('Escape')
  await expect(mergeTrigger).toBeFocused()
  await mergeTrigger.click()
  await expect(mergeDrawer.getByText('Loading posting form')).toBeVisible()
  postingRequest.resolve()
  await expect(choiceControl(mergeDrawer, { name: 'Reason' })).toBeFocused()
  assert.deepEqual(await mergeDrawer.boundingBox(), loadingBounds)
  await page.keyboard.press('Escape')
  await expect(mergeTrigger).toBeFocused()
  await cancelPosting('Merge')
  await button('Clear selection', toolbar).click()

  const sortInventory = button('Sort by Inventory number')
  await sortInventory.click()
  await sortInventory.click()
  await expect(rows().first()).toContainText('INV-1028')
  await openTableControls()
  await chooseReference('Facility', 'WH02', 'WH02 · South warehouse')
  await expect(rows().first()).toContainText('INV-1028')
  await button('Refresh results').click()
  await expect(rows().first()).toContainText('INV-1027')
  await chooseReference(
    'Item name',
    'Mounting bracket',
    'BRK-240 · Mounting bracket',
  )
  await button('Refresh results').click()
  await expect(rows().first()).toContainText('Mounting bracket')
  await button('Remove BRK-240 · Mounting bracket').click()
  const search = page.getByRole('searchbox', { name: 'Search all columns' })
  await search.fill('Mounting brack')
  await button('Refresh results').click()
  await expect(rows().first()).toContainText('Mounting bracket')
  await chooseReference('Inventory number', 'INV-1001', 'INV-1001')
  await button('Refresh results').click()
  await expect(
    page.getByText('No inventory matches these filters.'),
  ).toBeVisible()
  await button('Remove INV-1001').click()
  await chooseReference('Inventory number', 'inv-1004', 'INV-1004')
  await button('Refresh results').click()
  await expect(rows()).toHaveCount(1)
  await expect(link('Open INV-1004')).toBeVisible()
  await expect(
    page.getByRole('button', { name: /Actions for row/ }),
  ).toHaveCount(0)
  await selectRow('INV-1004').press('Space')
  await expect(button('Adjust', toolbar)).toBeEnabled()
  console.log(
    'PASS Inventory paging, server sorting and filtering, and visible selection actions',
  )

  await link('Open INV-1004').click()
  await expect(page).toHaveURL(/\/inventory\/INV-1004$/)
  await expect(breadcrumbs.getByRole('listitem')).toHaveText([
    'Ridgeway Manufacturing',
    '/Warehouse inventory',
    '/Inventory',
    '/INV-1004',
  ])
  await expect(current).toBeFocused()
  await expect(header.getByRole('heading')).toHaveCount(1)
  await expect(
    main.getByRole('tablist', { name: 'Inventory record sections' }),
  ).toBeVisible()
  await expect(main.getByRole('tab')).toHaveText([
    'Details',
    'History',
    'Trace',
  ])
  await expectWorkspace('History', 'Inventory changes')
  await expect(columns).toHaveCount(47)
  await expect(button('Sort by Cursor')).toBeEnabled()
  await tab('Details').click()
  await expectDetails({
    'Item number': 'BRK-240',
    'Item name': 'Mounting bracket',
    Revision: 'A',
    Facility: 'WH02',
    Location: 'A01',
    Quantity: '116',
    Unit: 'ea',
    Type: 'Owned',
    Status: 'On hold',
    'Row version': '1',
  })
  await expect(recordActions.getByRole('button')).toHaveText(recordCommands)
  await expectNoCommands(header)
  const identity = panel.getByRole('group', { name: 'Identity', exact: true })
  const actionsBox = await recordActions.boundingBox()
  const identityBox = await identity.boundingBox()
  if (
    !actionsBox ||
    !identityBox ||
    actionsBox.y + actionsBox.height > identityBox.y
  )
    throw new Error('Record actions must sit above the Identity section')
  for (const command of ['Adjust', 'Move', 'Status change', 'Split'])
    await cancelPosting(command, command, recordActions)
  await tab('Details').press('ArrowRight')
  await expect(tab('History')).toBeFocused()
  await expectWorkspace('History', 'Inventory changes')
  await expectNoCommands(toolbar)
  await expectNoCommands(header)
  await link('Open TX-1001').click()
  await expect(current).toHaveText('Transaction TX-1001')
  await expect(current).toBeFocused()
  await expect(main.getByRole('tab')).toHaveText(['Details', 'Effects'])
  await expectWorkspace('Effects', 'Inventory effects')
  await expectNoCommands(toolbar)
  await expectNoCommands(header)
  await tab('Details').click()
  await expectDetails({
    Action: 'Open inventory',
    'Business time': /2026/,
    'Recorded time': /2026/,
    Reason: 'Opening balance',
    Memo: 'Warehouse count.',
  })
  await tab('Effects').click()
  await expectWorkspace('Effects', 'Inventory effects')
  await expect(columns).toHaveCount(46)
  await expect(column('quantityDelta')).toHaveAttribute(
    'data-column-alignment',
    'right',
  )
  await openTableControls()
  await button('Sort by Inventory number').click()
  await expect(rows().first()).toContainText('INV-1001')
  // Line number is a number range. Its editor opens in a popover.
  const lineTrigger = filters
    .locator('.table-filter', {
      has: page.getByText('Line number', { exact: true }),
    })
    .locator('[data-table-filter-editor]')
  const lineEditor = page.getByRole('dialog', { name: 'Line number' })
  async function filterLines(minimum, maximum) {
    await lineTrigger.click()
    await expect(lineEditor).toBeVisible()
    await lineEditor
      .getByRole('textbox', { name: 'Line number minimum' })
      .fill(minimum)
    const last = lineEditor.getByRole('textbox', {
      name: 'Line number maximum',
    })
    await last.fill(maximum)
    await last.press('Escape')
    await expect(lineEditor).toBeHidden()
    await expect(lineTrigger).toBeFocused()
    await expect(lineTrigger).toHaveText(`${minimum} – ${maximum}`)
    await button('Refresh results', toolbar).click()
  }
  await filterLines('27', '27')
  await expect(rows()).toHaveCount(1)
  await filterLines('9000', '9999')
  await expect(page.getByText('No effects match these filters.')).toBeVisible()
  await button('Clear Line number filter', filters).click()
  await expect(lineTrigger).toHaveText('Any')
  await button('Refresh results', toolbar).click()
  await expect(rows()).toHaveCount(27)
  await page.getByText('Display columns', { exact: true }).click()
  const changeColumn = page
    .getByRole('group', { name: 'Visible columns' })
    .getByText('Change', { exact: true })
  await changeColumn.click()
  await expect(button('Sort by Change')).toHaveCount(0)
  await changeColumn.click()
  await expect(button('Sort by Change')).toBeVisible()
  const moveTransaction = button('Move Transaction number column')
  await moveTransaction.press('Home')
  await expect(columns.first()).toHaveAttribute(
    'data-column-header',
    'transaction',
  )
  await moveTransaction.press('ArrowRight')
  await expect(columns.first()).toHaveAttribute(
    'data-column-header',
    'inventory',
  )
  await page
    .getByRole('searchbox', { name: 'Search all columns' })
    .fill('INV-1004')
  await button('Refresh results', toolbar).click()
  await expect(rows()).toHaveCount(1)
  await expect(rows().first()).toContainText('INV-1004')
  await page.getByRole('searchbox', { name: 'Search all columns' }).clear()
  await button('Refresh results', toolbar).click()
  await link('Open INV-1001', page.getByRole('main')).click()
  await expectWorkspace('History', 'Inventory changes')
  const openTrace = tab('Trace')
  await openTrace.click()
  await expect(openTrace).toBeFocused()
  await expectWorkspace('Trace', 'Related inventory effects')
  await expect(columns).toHaveCount(48)
  await expectNoCommands(toolbar)
  await expectNoCommands(header)
  await expect(button('Sort by Business time')).toBeEnabled()
  // Trace runs before the controls pane first loads its criteria.
  const traceStatus = toolbar.getByRole('status')
  await button('Trace inventory', toolbar).click()
  await expect(traceStatus).toHaveText(
    'No related records backward within 12 steps. Showing INV-1001 only.',
  )
  await expect(button('Trace inventory', toolbar)).toBeFocused()
  // Trace criteria are in the table controls pane.
  await openTableControls()
  const traceForm = main.getByRole('form', { name: 'Trace inventory' })
  const direction = choiceControl(traceForm, { name: 'Direction' })
  await expect(
    traceForm.getByRole('spinbutton', { name: 'Depth' }),
  ).toBeVisible()
  await selectValue(direction, 'Forward')
  await button('Trace inventory', toolbar).click()
  await expect(link('Open INV-1002')).toBeVisible()
  const related = rows().filter({ has: link('Open INV-1002') })
  await expect(related.locator('td[data-column="direction"]')).toHaveText(
    'Forward',
  )
  await expect(related.locator('td[data-column="depth"]')).toHaveText('1')
  await expect(traceStatus).toHaveText(
    'Found 1 related record forward within 12 steps.',
  )
  await selectValue(direction, 'Between records')
  const otherRecord = traceForm.getByRole('textbox', {
    name: 'Other inventory number',
  })
  await otherRecord.fill('INV-9999')
  await button('Trace inventory', toolbar).click()
  await expect(
    main
      .getByRole('status')
      .filter({ hasText: 'The other inventory number was not found.' }),
  ).toBeVisible()
  await otherRecord.fill('INV-1002')
  await button('Trace inventory', toolbar).click()
  await expect(link('Open INV-1002')).toBeVisible()
  console.log(
    'PASS Record and transaction tabs, full workspaces, posting drawers, table controls, and trace',
  )

  await link('Inventory', breadcrumbs).click()
  await button('Open inventory', toolbar).click()
  const posting = sheet('Open inventory')
  await expect(posting).toHaveAccessibleDescription(
    'Enter one inventory record per line.',
  )
  await expectPostingForm(posting, 'Open inventory')
  await expectNoErrors(posting, 'Open inventory')
  // Leaving a required field shows only that field's error.
  await choiceControl(posting, { name: 'Reason' }).press('Tab')
  await expect
    .poll(async () =>
      (await fieldErrors(posting)).fields.map(({ label }) => label),
    )
    .toEqual(['Reason'])
  await expectPostErrors(posting, 'Open inventory')
  await selectValue(choiceControl(posting, { name: 'Reason' }), 'Cycle count')
  const businessTime = posting.getByRole('textbox', {
    name: 'Business time',
    exact: true,
  })
  await businessTime.fill('2026-12-10 09:30')
  await businessTime.press('Tab')
  const picker = (name) => posting.getByRole('combobox', { name, exact: true })
  await picker('Item').fill('RS')
  await expect(page.getByText('Type 3 or more characters')).toBeVisible()
  await picker('Item').fill('RSN')
  await option('RSN-300 · Nylon resin').click()
  await picker('Location').fill('B01')
  await option('B01 · WH01').click()
  await posting
    .getByRole('textbox', { name: 'Quantity', exact: true })
    .fill('12.125')
  await posting.getByRole('tab', { name: 'Preview' }).click()
  const preview = posting.getByRole('tabpanel', { name: 'Preview' })
  await expect(preview.getByRole('cell', { name: '12.125 kg' })).toBeVisible()
  await expect(preview.getByRole('columnheader')).toHaveCount(6)
  await expect(preview.getByRole('button')).toHaveCount(0)
  await posting.getByRole('tab', { name: 'Edit' }).click()
  await button('Post', posting).click()
  await expect(posting).toHaveCount(0)
  await expect(
    page.locator('.ui-toast').getByText('TX-1003 posted'),
  ).toBeVisible()
  await expect(button('Open inventory', toolbar)).toBeFocused()
  const opened = rows().filter({ has: link('Open INV-1029') })
  await expect(opened.locator('td[data-column="quantity"]')).toHaveText(
    '12.125',
  )
  await expect(opened.locator('td[data-column="unit"]')).toHaveText('kg')
  console.log(
    'PASS Open inventory with reference search, decimal quantity, preview, and result',
  )

  await expect(link('Inventory', sidebar)).toBeVisible()
  await expect(link('Transactions', sidebar)).toBeVisible()
  await button('Collapse sidebar').click()
  await expect(button('Expand sidebar')).toBeVisible()
  await button('Expand sidebar').click()
  await expect(link('Inventory', sidebar)).toBeVisible()
  await link('Transactions', sidebar).click()
  await expect(current).toHaveText('Transactions')
  await expect(current).toBeFocused()
  await expect(columns).toHaveCount(14)
  await expect(button('Sort by Transaction number')).toBeEnabled()
  await expect(rows().first().locator('td[data-column="user"]')).toHaveText(
    'Morgan Lee',
  )
  await openTableControls()
  await expect(
    page.getByRole('searchbox', { name: 'Search all columns' }),
  ).toBeVisible()
  await link('Inventory', sidebar).click()
  await page.setViewportSize({ width: 320, height: 720 })
  await expect(button('Menu', header)).toBeVisible()
  const headerFits = () =>
    header.evaluate((element) => {
      const header = element.getBoundingClientRect()
      const items = element.querySelectorAll('.ui-breadcrumbs-item')
      const fontSizes = new Set()
      for (const item of items) {
        fontSizes.add(getComputedStyle(item.lastElementChild).fontSize)
        const bounds = item.getBoundingClientRect()
        if (
          bounds.left < header.left ||
          bounds.right > header.right ||
          bounds.top < header.top ||
          bounds.bottom > header.bottom
        )
          return false
      }
      return (
        fontSizes.size === 1 && element.scrollHeight === element.clientHeight
      )
    })
  await expect.poll(headerFits).toBe(true)
  await link('Open INV-1001').click()
  await expect(current).toHaveText('INV-1001')
  await expect.poll(headerFits).toBe(true)
  await expectWorkspace('History', 'Inventory changes')
  await tab('Trace').click()
  await expectWorkspace('Trace', 'Related inventory effects')
  await expect(button('Trace inventory', toolbar)).toBeVisible()
  await button('Menu', header).click()
  await expect(link('Inventory', sidebar)).toBeVisible()
  await link('Inventory', sidebar).click()
  await expect(current).toBeFocused()
  await page.setViewportSize({ width: 1440, height: 900 })
  await button('Appearance', header).click()
  for (const theme of ['default', 'vanilla', 'laser', 'clean']) {
    await selectValue(choiceControl(page, { name: 'Theme' }), theme)
    await expect(preset).toHaveAttribute('data-ui-preset', theme)
    await expect(link('Open INV-1029')).toBeVisible()
    // Fields on one row share one height and border, and numbers align at the end.
    await button('Table controls', toolbar).click()
    await expect(filters).toBeVisible()
    assert.deepEqual(await fieldRowProblems(filters), [], `${theme} filters`)
    await button('Table controls', toolbar).click()
    await expect(filters).toBeHidden()
    const select = selectRow('INV-1001')
    await select.press('Space')
    await expect(select).toBeChecked()
    await button('Adjust', toolbar).click()
    const adjust = sheet('Adjust')
    await adjust.locator('form').waitFor()
    assert.deepEqual(await fieldRowProblems(adjust), [], `${theme} Adjust`)
    await button('Post', adjust).click()
    assert.ok(
      (await fieldErrors(adjust)).fields.every(({ placed }) => placed),
      `${theme} Adjust errors sit under their fields`,
    )
    await button('Cancel', adjust.locator('.ui-form-actions')).click()
    await expect(adjust).toHaveCount(0)
    await select.press('Space')
    await expect(select).not.toBeChecked()
  }
  await button('View as Morgan Lee').click()
  await page.getByRole('menuitemradio', { name: /Restricted viewer/ }).click()
  await expect(
    page.getByText('You do not have access to inventory.'),
  ).toBeVisible()
  await expect(sidebar.getByRole('link')).toHaveCount(0)
  assert.equal(
    await page.evaluate(() => window.inventoryDiagnosticsActive),
    true,
  )
  const phone = await browser.newPage({ viewport: { width: 390, height: 844 } })
  await attachStrictDiagnostics(phone, report)
  await phone.exposeBinding('reportInventoryDiagnostic', (_, event) => {
    report.diagnostics.push(event)
  })
  await phone.route(
    '**/Operator.tsx*',
    async (request) => {
      await request.fulfill({
        contentType: 'text/javascript',
        body: 'throw new Error("Simulated operator module failure")',
      })
    },
    { times: 1 },
  )
  await loadPage(phone, 'http://127.0.0.1:7810/operator/adjust', { report })
  await button('Sign in to demo', phone).click()
  await expect(phone.getByText('Could not load Adjust.')).toBeVisible()
  await button('Retry', phone).click()
  const scan = phone.getByRole('textbox', { name: 'Inventory number' })
  await expect(scan).toBeFocused()
  await expect(phone).toHaveURL(/\/operator\/adjust$/)
  await scan.fill('INV-1001')
  await scan.press('Enter')
  await expect(phone.getByLabel('Inventory summary')).toBeVisible()
  await expect(button('Post', phone)).toBeInViewport()
  // Every operator field uses the one larger operator size.
  assert.deepEqual(
    [...new Set(await fieldHeights(phone.getByRole('main')))],
    [44],
  )
  assert.equal(
    await phone.evaluate(() => document.documentElement.scrollWidth),
    390,
  )
  await button('Menu', phone).click()
  await link(
    'Move',
    phone.getByRole('navigation', {
      name: 'Inventory navigation',
    }),
  ).click()
  await expect(scan).toBeFocused()
  await expect(phone).toHaveURL(/\/operator\/move$/)
  // An unknown number is an error on the scan field, not a notification.
  await scan.fill('ZZZ-404')
  await scan.press('Enter')
  await expect(scan).toHaveAttribute('aria-invalid', 'true')
  await expect(
    phone.getByText('Inventory number ZZZ-404 not found.'),
  ).toBeVisible()
  await expect(phone.locator('.ui-toast')).toHaveCount(0)
  await loadPage(phone, 'http://127.0.0.1:7810/inventory/INV-1001', { report })
  await expect(
    phone.getByRole('tablist', { name: 'Inventory record sections' }),
  ).toBeVisible()
  await expect(button('Sign in to demo', phone)).toHaveCount(0)
  await loadPage(phone, 'http://127.0.0.1:7810/transaction/TX-1001', { report })
  await expect(
    phone.getByRole('heading', { name: 'Transaction TX-1001' }),
  ).toBeVisible()
  await expect(phone.getByRole('tab', { name: 'Effects' })).toBeVisible()

  const gallery = await browser.newPage()
  await attachStrictDiagnostics(gallery, report)
  await loadPage(gallery, 'http://127.0.0.1:7792/?gallery=dialogs', { report })
  const galleryTrigger = button('Open dialog', gallery)
  await galleryTrigger.click()
  await expect(
    gallery.getByRole('dialog', { name: 'Record information' }),
  ).toBeVisible()
  await gallery.keyboard.press('Escape')
  await expect(galleryTrigger).toBeFocused()

  assert.deepEqual(report.errors, [])
  assert.deepEqual(report.warnings, [])
  assert.deepEqual(report.diagnostics, [])
  console.log(
    'PASS All four presets, sidebar collapse, no access, and browser diagnostics',
  )
} catch (error) {
  const diagnostics = [
    ...report.errors,
    ...report.warnings,
    ...report.diagnostics,
  ]
  if (diagnostics.length) console.error('Browser diagnostics', diagnostics)
  throw error
} finally {
  await browser?.close()
}
