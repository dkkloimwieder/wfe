import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { chromium, expect } from '@playwright/test'
import {
  attachStrictDiagnostics,
  loadPage,
  openSourcePreview,
} from '../shared/browser/runner.mjs'
import {
  choiceControl,
  expectValue,
  selectValue,
} from '../shared/controls/select-review.mjs'
import { chooseSidebarAction } from '../shared/browser/record-review.mjs'
import { operatorPages } from './routes.ts'

const title = 'Inventory | WAMN Industries'
const desktop = { width: 1440, height: 900 }
const phone = { width: 390, height: 844 }
const report = { errors: [], warnings: [], diagnostics: [] }

async function inventoryPage(browser) {
  const page = await browser.newPage({
    viewport: desktop,
    colorScheme: 'light',
  })
  page.setDefaultTimeout(5000)
  await attachStrictDiagnostics(page, report)
  await page.exposeBinding('reportInventoryDiagnostic', (_, event) => {
    report.diagnostics.push(event)
  })
  return page
}

function inventoryCases(page, baseUrl) {
  const url = (path) => new URL(path, baseUrl).href
  async function signIn(path = '/inventory') {
    await loadPage(page, url(path), { report })
    await expect(page).toHaveTitle(title)
    await button('Sign in to demo').click()
  }
  const button = (name, scope = page) =>
    scope.getByRole('button', { name, exact: true })
  const link = (name, scope = page) =>
    scope.getByRole('link', { name, exact: true })
  const option = (name) => page.getByRole('option', { name, exact: true })
  const rows = () => page.locator('main tr[data-row]')
  const columns = page.locator('main th[data-column-header]')
  const filters = page.getByRole('region', { name: 'Column filters' })
  const search = page.getByRole('searchbox', { name: 'Search all columns' })
  const preset = page.locator('.gallery-shell')
  const toolbar = page.locator('main .table-workspace-header')
  const header = page.locator('.ui-dashboard-header')
  const main = page.getByRole('main')
  const panel = main.getByRole('tabpanel')
  const tab = (name) => main.getByRole('tab', { name, exact: true })
  const sidebar = page.getByRole('navigation', { name: 'Inventory navigation' })
  const current = header.getByRole('heading', { level: 1 })
  const accountMenu = (account) =>
    button(`Account menu for ${account}`, sidebar)
  const recordCommands = ['Move', 'Status change', 'Adjust', 'Split', 'Merge']

  const recordActions = main.locator('.ui-tabs-end')
  const actionsMenu = (owner = page) =>
    owner.getByRole('menu', { name: 'Actions', exact: true })
  const postingItem = (command, owner = page) =>
    actionsMenu(owner).getByRole('menuitem', { name: command, exact: true })
  async function openPosting(command, scope = toolbar, owner = page) {
    const trigger = button('Actions', scope)
    await trigger.click()
    await postingItem(command, owner).click()
    return trigger
  }
  async function expectNoCommands(scope) {
    await expect(button('Actions', scope)).toHaveCount(0)
  }

  const sheet = (name) => page.getByRole('dialog', { name, exact: true })
  const selectRow = (id) =>
    page.getByRole('checkbox', { name: `Select row ${id}` })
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
  const postingField = (drawer, name) =>
    drawer.getByRole('textbox', { name, exact: true })
  async function fillPostingHeader(drawer) {
    await selectValue(choiceControl(drawer, { name: 'Reason' }), 'Cycle count')
    const date = postingField(drawer, 'Transaction date')
    await date.fill('2026-12-10 09:30')
    await date.press('Tab')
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

  async function expectWorkspace(name, title) {
    await expect(tab(name)).toHaveAttribute('aria-selected', 'true')
    await expect(panel.getByRole('table')).toBeVisible()
    await expect(panel.locator('.table-workspace-title-face')).toHaveText(title)
  }
  async function selectReference(scope, name, query, value) {
    const input = scope.getByRole('combobox', { name, exact: true })
    await input.fill(query)
    await option(value).click()
    await expect(input).toHaveValue(value)
  }
  const choice = (scope, name, value) =>
    selectValue(choiceControl(scope, { name }), value)
  const postAction = (scope, name) => button(name, scope).first()
  const previewTable = (scope) =>
    scope.getByRole('table', { name: 'Posting preview' })
  async function review(scope) {
    await expect(button('Post', scope)).toHaveCount(0)
    await postAction(scope, 'Preview').click()
    await expect(previewTable(scope)).toBeVisible()
    await expect(postAction(scope, 'Edit')).toBeFocused()
    await expect(postAction(scope, 'Post')).toBeEnabled()
    await expect(
      previewTable(scope).getByRole('columnheader', { name: /before|after/i }),
    ).toHaveCount(0)
  }
  async function edit(scope) {
    await postAction(scope, 'Edit').click()
    await expect(choiceControl(scope, { name: 'Reason' })).toBeFocused()
    await expect(postAction(scope, 'Preview')).toBeEnabled()
  }
  async function cancelPosting(command, name = command, scope = toolbar) {
    const trigger = await openPosting(command, scope)
    const drawer = sheet(name)
    await expect(choiceControl(drawer, { name: 'Reason' })).toBeFocused()
    await expect(postAction(drawer, 'Preview')).toBeEnabled()
    await button('Cancel', drawer).click()
    await expect(drawer).toBeHidden()
    await expect(trigger).toBeFocused()
  }
  async function tables() {
    await loadPage(page, url('/inventory'), { report, waitUntil: 'commit' })
    await expect(page).toHaveTitle(title)
    await expect(button('Sign in to demo')).toBeVisible()
    const appRequest = Promise.withResolvers()
    await page.route(
      '**/App.tsx*',
      async (route) => {
        await appRequest.promise
        await route.continue()
      },
      { times: 1 },
    )
    try {
      await button('Sign in to demo').click()
      await expect(
        main.getByText('Loading inventory', { exact: true }),
      ).toBeVisible()
    } finally {
      appRequest.resolve()
    }
    await expect(link('Open INV-1001')).toBeVisible()
    await expect(preset).toHaveAttribute('data-ui-preset', 'clean-alt')
    await expect(columns).toHaveCount(25)
    await expect(rows()).toHaveCount(73)
    const pager = main.getByRole('navigation', { name: 'Table pages' })
    const pageSize = choiceControl(pager, { name: 'Page size', exact: true })
    await expectValue(pageSize, '1000')
    await expect(pager.getByRole('status')).toHaveText('Page 1 of 1')
    await expect(button('Next page', pager)).toBeDisabled()
    await expect(button('Previous page', pager)).toBeDisabled()
    await selectValue(pageSize, '5000')
    await expectValue(pageSize, '5000')
    await expect(rows()).toHaveCount(73)
    await selectValue(pageSize, '1000')
    await expectValue(pageSize, '1000')
    await expect(button('Table controls', toolbar)).toHaveAttribute(
      'aria-expanded',
      'false',
    )
    await expectNoCommands(header)
    const actions = button('Actions', toolbar)
    await expect(actions).toBeVisible()

    await selectRow('INV-1001').press('Space')
    await selectRow('INV-1002').press('Space')
    await actions.press('Enter')
    await expect(postingItem('Split')).toBeDisabled()
    await expect(postingItem('Split')).toHaveAccessibleDescription(
      'Select one row to split.',
    )
    await page.keyboard.press('Escape')
    await expect(actions).toBeFocused()
    const postingRequest = Promise.withResolvers()
    await page.route(
      '**/PostingSheet.tsx*',
      async (request) => {
        await postingRequest.promise
        await request.continue()
      },
      { times: 1 },
    )
    await openPosting('Merge')
    const mergeDrawer = sheet('Merge')
    await expect(mergeDrawer.getByText('Loading posting form')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(actions).toBeFocused()
    await openPosting('Merge')
    await expect(mergeDrawer.getByText('Loading posting form')).toBeVisible()
    postingRequest.resolve()
    await expect(choiceControl(mergeDrawer, { name: 'Reason' })).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(actions).toBeFocused()
    await cancelPosting('Merge')
    await button('Clear selection', toolbar).click()

    const sortInventory = button('Sort by Inventory number')
    // Trace fixtures add nonnumeric inventory numbers in both warehouses.
    const rowIds = () =>
      rows().evaluateAll((nodes) => nodes.map((node) => node.dataset.row))
    const initialIds = await rowIds()
    const southIds = await rows().evaluateAll((nodes) =>
      nodes
        .filter(
          (node) =>
            node.querySelector('td[data-column="facility"]')?.textContent ===
            'WH02',
        )
        .map((node) => node.dataset.row),
    )
    const descending = (ids) =>
      [...ids].sort((left, right) => right.localeCompare(left))
    await sortInventory.click()
    await sortInventory.click()
    await expect.poll(rowIds).toEqual(descending(initialIds))
    await openTableControls()
    await expect(search).toBeInViewport({ ratio: 1 })
    await chooseReference('Facility', 'WH02', 'WH02 · South warehouse')
    await expect.poll(rowIds).toEqual(descending(initialIds))
    await button('Refresh results').click()
    assert.ok(southIds.length > 0 && southIds.length < initialIds.length)
    await expect.poll(rowIds).toEqual(descending(southIds))
    await chooseReference(
      'Item name',
      'Mounting bracket',
      'BRK-240 · Mounting bracket',
    )
    await button('Refresh results').click()
    await expect(rows().first()).toContainText('Mounting bracket')
    await button('Remove BRK-240 · Mounting bracket').click()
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
    await actions.press('Enter')
    await expect(postingItem('Adjust')).toBeEnabled()
    await page.keyboard.press('Escape')
    console.log(
      'PASS Inventory paging, server sorting and filtering, and visible selection actions',
    )
  }
  async function records() {
    await signIn('/inventory/INV-1004')
    await expect(
      main.getByRole('tablist', { name: 'Inventory record sections' }),
    ).toBeVisible()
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
    await expectNoCommands(header)
    await expect(
      panel.getByRole('group', { name: 'Identity', exact: true }),
    ).toBeVisible()
    await button('Actions', recordActions).press('Enter')
    await expect(actionsMenu().getByRole('menuitem')).toHaveCount(
      recordCommands.length,
    )
    for (const command of recordCommands)
      await expect(postingItem(command)).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(button('Actions', recordActions)).toBeFocused()
    for (const command of recordCommands.filter(
      (command) => command !== 'Merge',
    ))
      await cancelPosting(command, command, recordActions)
    const recordMerge = await openPosting('Merge', recordActions)
    const recordMergeSheet = sheet('Merge')
    await expect(
      recordMergeSheet.getByRole('form', { name: 'Merge' }),
    ).toBeVisible()
    await expect(
      choiceControl(recordMergeSheet, { name: 'Inventory to add' }),
    ).toBeVisible()
    await button('Cancel', recordMergeSheet).click()
    await expect(recordMergeSheet).toHaveCount(0)
    await expect(recordMerge).toBeFocused()
    await tab('Details').press('ArrowRight')
    await expect(tab('History')).toBeFocused()
    await expectWorkspace('History', 'Inventory changes')
    await expectNoCommands(toolbar)
    await expectNoCommands(header)
    await link('Open TX-1001').click()
    await expect(current).toHaveText('Transaction TX-1001')
    await expect(current).toBeFocused()
    const breadcrumb = header.getByRole('navigation', {
      name: 'Inventory location',
    })
    await expect(breadcrumb.locator('li > :not([aria-hidden])')).toHaveText([
      'WAMN Industries',
      'Warehouse inventory',
      'Transactions',
      'Transaction TX-1001',
    ])
    await expect(breadcrumb.locator('button, [aria-haspopup]')).toHaveCount(0)
    await expect(link('Transactions', breadcrumb)).toHaveAttribute(
      'href',
      '/transactions',
    )
    await expect(tab('Details')).toHaveAttribute('aria-selected', 'true')
    await expectNoCommands(toolbar)
    await expectNoCommands(header)
    await expectDetails({
      Action: 'Open inventory',
      'Transaction date/time': /2026/,
      'Recorded date/time': /2026/,
      Reason: 'Opening balance',
      Memo: 'Warehouse count.',
    })
    await tab('Effects').click()
    await expectWorkspace('Effects', 'Inventory effects')
    await expect(columns).toHaveCount(46)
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
    await expect(
      page.getByText('No effects match these filters.'),
    ).toBeVisible()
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
    await search.fill('INV-1004')
    await button('Refresh results', toolbar).click()
    await expect(rows()).toHaveCount(1)
    await expect(rows().first()).toContainText('INV-1004')
    await search.clear()
    await button('Refresh results', toolbar).click()
    await link('Open INV-1001', page.getByRole('main')).click()
    await expect(tab('Details')).toHaveAttribute('aria-selected', 'true')
    const openTrace = tab('Trace')
    await openTrace.click()
    await expect(openTrace).toBeFocused()
    await expectWorkspace('Trace', 'Trace transactions')
    await expect(columns).toHaveCount(6)
    await expect(rows()).toHaveCount(2)
    const traceDetail = main.locator('tr[data-child-row]')
    await button('Expand TX-1001').click()
    await expect(traceDetail).toContainText('INV-1001')
    await expect(traceDetail).not.toContainText('INV-1003')
    await button('Collapse TX-1001').click()
    const expand = button('Expand TX-1002')
    await expect(expand).toHaveAttribute('aria-expanded', 'false')
    await expand.click()
    await expect(traceDetail).toContainText('Transaction date/time')
    await expect(traceDetail).toContainText('INV-1001')
    await expect(traceDetail).toContainText('INV-1002')
    await expect(traceDetail).toContainText('100 → 80')
    await expect(traceDetail).toContainText('0 → 20')
    await button('Collapse TX-1002').click()
    await expectNoCommands(toolbar)
    await expectNoCommands(header)
    await expect(button('Sort by Transaction date/time')).toBeEnabled()
    const traceDirections = toolbar.getByRole('group', {
      name: 'Trace direction',
    })
    await expect(button('All', traceDirections)).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    await expect(link('Open TX-1001')).toBeVisible()
    await expect(link('Open TX-1002')).toBeVisible()
    await button('Backward', traceDirections).click()
    await expect(
      main
        .getByRole('status')
        .filter({ hasText: 'No additional records found.' }),
    ).toBeVisible()
    await expect(rows()).toHaveCount(2)
    await button('Expand TX-1002').click()
    await expect(traceDetail).toContainText('INV-1001')
    await expect(traceDetail).not.toContainText('INV-1002')
    await button('Collapse TX-1002').click()
    await button('Forward', traceDirections).click()
    await expect(rows()).toHaveCount(2)
    await button('Expand TX-1002').click()
    await expect(traceDetail).toContainText('INV-1002')
    await button('Collapse TX-1002').click()
    // Trace criteria are in the table controls pane.
    await openTableControls()
    const traceForm = main.getByRole('form', { name: 'Trace inventory' })
    const direction = choiceControl(traceForm, { name: 'Direction' })
    await expect(
      traceForm.getByRole('spinbutton', { name: 'Depth' }),
    ).toBeVisible()
    await selectValue(direction, 'Between records')
    const otherRecord = traceForm.getByRole('textbox', {
      name: 'Other inventory number',
    })
    await otherRecord.fill('INV-9999')
    await button('Trace inventory', traceForm).click()
    await expect(
      main
        .getByRole('status')
        .filter({ hasText: 'The other inventory number was not found.' }),
    ).toBeVisible()
    await otherRecord.fill('INV-1002')
    await button('Trace inventory', traceForm).click()
    await expect(link('Open TX-1002')).toBeVisible()
  }

  async function openInventory(host) {
    const inDrawer = host === 'drawer'
    const entryMode = host !== 'page'
    await signIn(
      inDrawer
        ? '/'
        : host === 'variant'
          ? '/open-inventory-variant'
          : '/open-inventory',
    )
    const trigger = inDrawer ? await openPosting('Open inventory') : undefined
    const scope = inDrawer ? sheet('Open inventory') : main
    const form = scope.getByRole('form', { name: 'Open inventory' })
    const rows = form.locator('[data-generator-row]')
    const add = button('Add line', form)
    await expect(rows).toHaveCount(entryMode ? 0 : 1)
    await postAction(scope, 'Preview').click()
    await expect(
      form.getByText('Select a reason.', { exact: true }),
    ).toBeVisible()
    await expect(button('Post', scope)).toHaveCount(0)
    await fillPostingHeader(form)
    const line = entryMode
      ? form.locator('[data-generator-entry-row]')
      : rows.first()
    async function fillLine(line) {
      await selectReference(line, 'Item', 'RSN', 'RSN-300 · Nylon resin')
      await selectReference(line, 'Location', 'B01', 'B01 · WH01')
      await postingField(line, 'Quantity').fill('12.125')
    }
    await fillLine(line)
    if (entryMode) {
      await add.click()
      await expect(rows).toHaveCount(1)
      await expect(
        line.getByRole('combobox', { name: 'Item', exact: true }),
      ).toBeFocused()
      await fillLine(line)
    }
    await add.click()
    await expect(rows).toHaveCount(2)
    await button('Remove line', rows.last()).click()
    await expect(rows).toHaveCount(1)
    await review(scope)
    const table = previewTable(scope)
    await expect(table.getByRole('row').last()).toContainText(
      'RSN-300 · Nylon resin',
    )
    await expect(
      table.getByRole('cell', { name: '12.125', exact: true }),
    ).toBeVisible()
    await edit(scope)
    await expect(postingField(rows.first(), 'Quantity')).toHaveValue('12.125')
    await postingField(rows.first(), 'Quantity').fill('13.25')
    await review(scope)
    await expect(
      table.getByRole('cell', { name: '13.25', exact: true }),
    ).toBeVisible()
    await postAction(scope, 'Post').click()
    if (inDrawer) {
      await expect(scope).toBeHidden()
      await expect(trigger).toBeFocused()
      await expect(
        page
          .locator('.ui-toast')
          .getByText('TX-1003 posted', { exact: true })
          .first(),
      ).toBeVisible()
      await button('Sort by Inventory number').click()
      await button('Sort by Inventory number').click()
      const newest = rowsForInventory('INV-1029')
      await expect(newest).toContainText('13.25')
    } else {
      await expect(page).toHaveURL(/\/transaction\/TX-1003$/)
      await expect(tab('Details')).toHaveAttribute('aria-selected', 'true')
      await tab('Effects').click()
      await expect(link('Open INV-1029')).toBeVisible()
    }
  }
  const rowsForInventory = (id) => rows().filter({ has: link(`Open ${id}`) })

  async function postingCommand(command) {
    await page.setViewportSize(phone)
    await signIn()
    await selectRow('INV-1001').press('Space')
    if (command === 'Merge') await selectRow('INV-1002').press('Space')
    await openPosting(command)
    const scope = sheet(command === 'Status' ? 'Status change' : command)
    await fillPostingHeader(scope)
    const values = {
      Adjust: ['Target quantity', '75', '78'],
      Status: ['Destination status', 'On hold', 'Damaged'],
      Move: ['Destination location', 'A02', 'B01'],
      Split: ['Split quantity', '5', '6'],
      Merge: ['Destination inventory', 'INV-1002', 'INV-1001'],
    }
    const [label, first, second] = values[command]
    if (command === 'Split')
      await selectReference(scope, 'Target location', 'A02', 'A02 · WH01')
    for (const value of [first, second]) {
      if (command === 'Adjust' || command === 'Split')
        await postingField(scope, label).fill(value)
      else if (command === 'Move')
        await selectReference(scope, label, value, `${value} · WH01`)
      else await choice(scope, label, value)
      await review(scope)
      const table = previewTable(scope)
      await expect(
        table.getByRole('columnheader', { name: label, exact: true }),
      ).toBeVisible()
      await expect(
        table
          .getByRole('cell', {
            name: command === 'Move' ? `${value} · WH01` : value,
            exact: true,
          })
          .first(),
      ).toBeVisible()
      if (value === first) await edit(scope)
    }
    if (command === 'Adjust') {
      await postAction(scope, 'Post').click()
      await expect(
        rowsForInventory('INV-1001').locator('td[data-column="quantity"]'),
      ).toHaveText('78')
    } else await button('Cancel', scope).click()
    await expect(scope).toBeHidden()
    await expect(button('Actions', toolbar)).toBeFocused()
  }

  async function operator({ href, label, command }) {
    await page.setViewportSize(phone)
    await signIn(href)
    const area = main.getByRole('group', { name: label, exact: true }).first()
    const scan = postingField(area, 'Inventory number')
    await expect(scan).toBeFocused()
    await scan.fill('ZZZ-404')
    await scan.press('Enter')
    await expect(scan).toHaveAttribute('aria-invalid', 'true')
    await expect(area.getByRole('alert')).toHaveText(
      'Inventory number ZZZ-404 not found.',
    )
    await scan.fill('inv-1001')
    await scan.press('Enter')
    await expect(
      area.getByRole('group', { name: 'Inventory summary' }),
    ).toBeVisible()
    const post = button('Post', area)
    const amount = postingField(
      area,
      command === 'Split' ? 'Quantity to split off' : 'New quantity',
    )
    if (command === 'Split') await amount.fill('80')
    if (command === 'Adjust') await amount.fill('79')
    await post.press('Space')
    await expect(area.getByRole('alert')).toBeVisible()
    if (command === 'Move') {
      await choiceControl(area, { name: 'Target location' }).click()
      await option('A02 · WH01').click()
    }
    if (command === 'Status') await choice(area, 'New status', 'On hold')
    if (command === 'Adjust' || command === 'Status')
      await choice(area, 'Reason', 'Cycle count')
    if (command === 'Split') await amount.fill('1')
    if (command === 'Merge') {
      const add = postingField(area, 'Add inventory')
      await add.fill('INV-1001')
      await add.press('Enter')
      await expect(
        area.getByText('This inventory number is already on the list.'),
      ).toBeVisible()
      await add.fill('INV-1002')
      await add.press('Enter')
      await button('Remove INV-1002', area).click()
      await expect(add).toBeFocused()
      await add.fill('INV-1002')
      await add.press('Enter')
    }
    await post.press('Space')
    await expect(
      area.getByText('TX-1003 posted', { exact: true }),
    ).toBeVisible()
    await expect(scan).toBeFocused()
    await expect(scan).toBeEmpty()
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    )
  }
  async function postingPreviewRows() {
    await signIn()
    const drawer = sheet('Status change')
    const preview = previewTable(drawer)
    const previewRows = preview.locator('tr[data-row]')
    const viewport = drawer.getByRole('region', {
      name: 'Posting preview results',
    })
    const pager = drawer.getByRole('navigation', { name: 'Table pages' })
    async function openStatusPreview() {
      await openPosting('Status')
      await fillPostingHeader(drawer)
      await choice(drawer, 'Destination status', 'On hold')
      await review(drawer)
    }
    async function expectNoOverflow(region) {
      await expect
        .poll(() =>
          region.evaluate(
            (node) =>
              node.scrollHeight <= node.clientHeight &&
              node.scrollWidth <= node.clientWidth,
          ),
        )
        .toBe(true)
    }

    await selectRow('INV-1001').press('Space')
    await openStatusPreview()
    await expect(previewRows).toHaveCount(1)
    await expect(pager).toHaveCount(0)
    await expectNoOverflow(viewport)
    await expectNoOverflow(drawer.locator('.ui-form-layout-scroll'))
    await button('Cancel', drawer).click()
    await expect(drawer).toBeHidden()
    await button('Clear selection', toolbar).click()

    // Tables show 1,000 rows per page by default, so every record fits on one page.
    await expect.poll(() => rows().count()).toBeGreaterThan(25)
    const total = await rows().count()
    await main
      .getByRole('checkbox', { name: 'Select rows on this page' })
      .press('Space')
    const last = await rows()
      .last()
      .getByRole('link', { name: /Open INV-/ })
      .innerText()
    await openStatusPreview()
    await expect(previewRows).toHaveCount(total)
    await expect(pager).toHaveCount(0)
    await expectNoOverflow(viewport)
    const lastCell = preview.getByRole('cell', { name: last, exact: true })
    await lastCell.scrollIntoViewIfNeeded()
    await expect(lastCell).toBeInViewport()
    await expect(postAction(drawer, 'Edit')).toBeInViewport()
    await button('Cancel', drawer).click()
    await expect(button('Actions', toolbar)).toBeFocused()
  }

  async function dateKeyboard() {
    await signIn('/open-inventory')
    const input = postingField(main, 'Transaction date')
    await input.fill('2026-12-14 09:30')
    await input.press('Alt+ArrowDown')
    const picker = page.getByRole('dialog', {
      name: 'Transaction date',
      exact: true,
    })
    const original = button('Monday, December 14, 2026', picker)
    const chosen = button('Tuesday, December 15, 2026', picker)
    await expect(original).toBeFocused()
    await original.press('ArrowRight')
    await expect(chosen).toBeFocused()
    await chosen.press('Enter')
    await expect(picker.getByRole('slider')).toBeFocused()
    await button('Change date, Tuesday, December 15, 2026', picker).press(
      'Space',
    )
    await expect(chosen).toBeFocused()
    await button('Cancel', picker).click()
    await expect(input).toHaveValue('2026-12-14 09:30')
  }
  async function navigation() {
    await signIn()
    await expect(link('Inventory', sidebar)).toHaveAttribute(
      'aria-current',
      'page',
    )
    await button('Collapse sidebar').press('Enter')
    await button('Inventory', sidebar).press('Enter')
    await link('Transactions', page.locator('.ui-sidebar-flyout')).click()
    await expect(current).toHaveText('Transactions')
    await expect(current).toBeFocused()
    await expect(rows().first().locator('td[data-column="user"]')).toHaveText(
      'D K',
    )
    await button('Expand sidebar').click()
    await link('Inventory', sidebar).click()
    await chooseSidebarAction(page, 'Appearance')
    await choice(page, 'Theme', 'vanilla-alt')
    await expect(preset).toHaveAttribute('data-ui-preset', 'vanilla-alt')
    await choice(page, 'Theme', 'clean-alt')
    await button('Dark surfaces').click()
    await expect(preset).toHaveAttribute('data-ui-mode', 'dark')
    await chooseSidebarAction(page, 'Appearance')
    const operator = 'D K · Warehouse operator'
    const supervisor = 'D K · Supervisor'
    await accountMenu(operator).press('Enter')
    await expect(
      page.getByRole('menuitemradio', { name: operator, checked: true }),
    ).toBeVisible()
    await page.getByRole('menuitemradio', { name: supervisor }).click()
    await expect(accountMenu(supervisor)).toBeFocused()
    await expect(
      page.getByText('You do not have access to inventory.'),
    ).toBeVisible()
    await expect(sidebar.getByRole('link')).toHaveCount(0)
    await accountMenu(supervisor).press('Enter')
    await page.getByRole('menuitemradio', { name: operator }).click()
    await expect(link('Open INV-1001')).toBeVisible()
  }
  async function retryOperator() {
    await page.route(
      '**/Operator.tsx*',
      (route) =>
        route.fulfill({
          contentType: 'text/javascript',
          body: 'throw new Error("Simulated operator module failure")',
        }),
      { times: 1 },
    )
    await signIn('/operator/adjust')
    await expect(page.getByText('Could not load Adjust.')).toBeVisible()
    await button('Retry').click()
    await expect(postingField(main, 'Inventory number')).toBeFocused()
  }
  return {
    tables,
    records,
    navigation,
    'retry operator': retryOperator,
    'posting preview rows': postingPreviewRows,
    'posting date keyboard': dateKeyboard,
    ...Object.fromEntries(
      ['drawer', 'page', 'variant'].map((host) => [
        `posting open ${host}`,
        () => openInventory(host),
      ]),
    ),
    ...Object.fromEntries(
      operatorPages.map((info) => [
        `posting ${info.command}`,
        () => postingCommand(info.command),
      ]),
    ),
    ...Object.fromEntries(
      operatorPages.map((info) => [
        `operator ${info.command}`,
        () => operator(info),
      ]),
    ),
  }
}

const filter = process.argv.includes('--variant-only')
  ? '^posting open variant$'
  : process.argv.includes('--posting-only')
    ? '^posting '
    : process.argv.includes('--navigation-only')
      ? '^navigation$'
      : process.env.BENCH_CASE_PATTERN
const selected = filter ? new RegExp(filter) : undefined
let browser, server
try {
  server = await openSourcePreview({
    configFile: fileURLToPath(new URL('./vite.config.ts', import.meta.url)),
    url: process.env.INVENTORY_URL || 'http://127.0.0.1:7810',
    title,
  })
  browser = await chromium.launch({
    timeout: 8000,
    ignoreDefaultArgs: ['--hide-scrollbars'],
  })
  const failures = []
  let count = 0
  const firstPage = await inventoryPage(browser)
  for (const name of Object.keys(inventoryCases(firstPage, server.url))) {
    if (selected && !selected.test(name)) continue
    count++
    const page = count === 1 ? firstPage : await inventoryPage(browser)
    const diagnosticsStart = [
      report.errors.length,
      report.warnings.length,
      report.diagnostics.length,
    ]
    try {
      await inventoryCases(page, server.url)[name]()
      assert.equal(
        await page.evaluate(() => window.inventoryDiagnosticsActive),
        true,
      )
    } catch (error) {
      failures.push(name)
      console.error('FAIL', name, error)
    } finally {
      await page.close()
    }
    const diagnostics = [
      report.errors,
      report.warnings,
      report.diagnostics,
    ].flatMap((entries, i) => entries.slice(diagnosticsStart[i]))
    if (diagnostics.length) {
      failures.push(name)
      console.error('FAIL', name, 'browser diagnostics', diagnostics)
    }
    if (!failures.includes(name)) console.log('PASS', name)
  }
  assert.ok(count, 'No inventory cases selected')
  assert.deepEqual(failures, [])
} finally {
  try {
    await browser?.close()
  } finally {
    await server?.close?.()
  }
}
