import { review, fixtures } from '../shared/planning/review.mjs'
import assert from 'node:assert/strict'
import { expect } from '@playwright/test'
await review(
  'mrp',
  [
    'Planned orders',
    'Timeline',
    'Requirements',
    'Action messages',
    'Firm orders',
    'Runs',
    'Sales orders',
    'Forecasts',
    'Purchase orders',
    'Work orders',
    'Transfers',
    'Allocations',
    'Items',
    'Sources',
    'Bills of materials',
    'Calendars',
  ],
  async (context) => {
    if (!process.argv.includes('--forecast')) await demo(context)
    await forecast(context)
    if (process.argv.includes('--forecast')) return
    await mrpActions(context)
    await largePlan(context)
  },
)
async function largePlan({ page, open, service, diagnostics }) {
  const { mrp } = fixtures
  const published = mrp.mrp_planning_control[0].authoritative_run_id
  const order = mrp.mrp_planned_order.find((r) => r.mrp_run_id === published)
  const orders = Array.from({ length: 4500 }, (_, i) => ({
    ...order,
    id: order.id.slice(0, -8) + i.toString(16).padStart(8, '0'),
  }))
  service(({ path }) =>
    path === '/api/mrp'
      ? {
          data: {
            ...mrp,
            mrp_planned_order: [...mrp.mrp_planned_order, ...orders],
          },
        }
      : undefined,
  )
  await open('/')
  await expect(page.locator('main tr[data-row]').first()).toBeVisible()
  assert.equal(
    await page.evaluate(() => window.planningDiagnosticsActive),
    true,
  )
  assert.deepEqual(
    diagnostics.filter((code) =>
      ['HUGE_FAN_IN', 'HUGE_FAN_OUT'].includes(code),
    ),
    [],
  )
}

async function mrpActions({ page, open, service, populate, button, calls }) {
  calls.length = 0
  populate()
  const { mrp, operations } = fixtures
  const published = mrp.mrp_planning_control[0].authoritative_run_id
  const planned = mrp.mrp_planned_order.find(
    (o) => o.mrp_run_id === published && o.order_type === 'work',
  )
  const firm = mrp.mrp_firm_planned_order.find(
    (o) => o.status === 'firmed' && o.order_type === 'work',
  )
  const line = mrp.mrp_firm_planned_order_line.find(
    (l) => l.firm_planned_order_id === firm.id,
  )
  const work = operations.work_order[0]
  const result = {
    run_id: published,
    status: 'published',
    counts: {
      planned_orders: 5508,
      supplies: 456,
      requirements: 321,
      peggings: 246,
      actions: 789,
    },
    warnings: ['First warning.', 'Second warning.'],
  }
  const firmPath = '/api/mrp/planned-order/' + planned.id + '/firm'
  const convertPath = '/api/mrp/firm-planned-order/' + firm.id + '/convert'
  let conflict = true
  service(({ path }) => {
    if (path === '/api/mrp/run') return { data: result }
    if (path === firmPath)
      return conflict
        ? { status: 409, data: { message: 'Another run was published.' } }
        : { data: firm }
    if (path === convertPath)
      return {
        data: {
          order_type: 'work',
          order_id: work.id,
          availability_change: {
            frozen_date: '2026-12-01',
            operational_date: '2026-12-03',
          },
          fallback_assignments: [
            {
              line_number: line.line_number,
              firm_planned_order_line_id: line.id,
              operation_number: 12,
            },
          ],
        },
      }
  })
  await open('/')
  await button('Run MRP').click()
  const dialog = page.getByRole('dialog')
  const snapshot = dialog.getByRole('textbox', { name: 'Snapshot time' })
  await snapshot.fill('2026/12/08 05:00')
  await snapshot.press('Tab')
  await button('Run MRP', dialog).click()
  for (const msg of [
    'Status: Published',
    'Planned orders: 5,508',
    '456',
    '321',
    '246',
    '789',
    ...result.warnings,
  ])
    await expect(dialog).toContainText(msg)
  const posts = () =>
    calls
      .filter((c) => c.method === 'POST')
      .map((c) => [c.path, JSON.parse(c.body)])
  assert.deepEqual(posts(), [
    [
      '/api/mrp/run',
      {
        snapshot_at: '2026-12-08T11:00:00.000Z',
        horizon_days: 400,
        forecast_scenario: 'baseline',
        simulation: false,
      },
    ],
  ])
  await button('Open run').click()
  const details = async (path) => {
    await expect(page).toHaveURL(new URL(path, page.url()).href, {
      timeout: 30000,
    })
    await expect(page.getByRole('tab', { name: 'Details' })).toBeVisible({
      timeout: 30000,
    })
  }
  await details('/runs/' + published)
  await open('/planned-orders/' + planned.id)
  const confirm = page.getByRole('alertdialog')
  await button('Firm').click()
  await expect(confirm).toContainText(planned.release_date.replaceAll('-', '/'))
  await button('Firm', confirm).click()
  await expect(confirm).toContainText('Another run was published.')
  await expect(button('Reload page', confirm)).toBeVisible()
  conflict = false
  await button('Firm', confirm).click()
  await details('/firm-orders/' + firm.id)
  await button('Convert').click()
  await expect(confirm).toContainText(firm.available_date.replaceAll('-', '/'))
  await button('Convert', confirm).click()
  for (const msg of [
    'Order type: Work order',
    '2026/12/01',
    '2026/12/03',
    'operation 12',
  ])
    await expect(confirm).toContainText(msg)
  assert.deepEqual(posts().slice(1), [
    [firmPath, {}],
    [firmPath, {}],
    [convertPath, {}],
  ])
  await button('Open order').click()
  await details('/work-orders/' + work.id)
}
async function demo({ open, page, calls, button, service, populate }) {
  const catalog = { item: [{ number: 'Part A' }] }
  const demand = {
    sales_order: [
      { number: 'DEMO1', status: 'open' },
      { number: 'DEMO2', status: 'closed' },
    ],
    sales_order_line: [{ number: 'DEMO1-1' }],
    demand_forecast: [{}, {}],
  }
  service(({ path }) => {
    if (path === '/api/demo/catalog') return { data: catalog }
    if (path === '/api/demo/demand') return { data: demand }
    if (path === '/api/import') {
      populate()
      return { data: {} }
    }
  })
  await open('/items')
  await button('Load demo catalog').click()
  await expect(page.locator('main tr[data-row]').first()).toBeVisible({
    timeout: 30000,
  })
  assert.deepEqual(
    JSON.parse(calls.find((c) => c.path === '/api/import').body),
    catalog,
  )
  await open('/sales-orders')
  await button('Generate demand').click()
  const dialog = page.getByRole('dialog')
  const today = await page.evaluate(() =>
    new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Chicago' }).format(
      new Date(),
    ),
  )
  await dialog.getByRole('spinbutton', { name: 'Sales days' }).fill('181')
  await button('Preview', dialog).click()
  for (const msg of [
    'New or updated orders: 1',
    'Closed orders',
    'Lines',
    'Forecast rows',
  ])
    await expect(dialog).toContainText(msg)
  assert.deepEqual(
    JSON.parse(calls.find((c) => c.path === '/api/demo/demand').body),
    {
      site: 'WH01',
      start_date: today,
      sales_days: 181,
      orders: 50,
      lines_per_order: 1,
      items: 5,
      min_levels: 1,
      min_qty: 1,
      max_qty: 10,
      forecast_weeks: 12,
      forecast_percent: 100,
      scenario: 'baseline',
      prefix: 'DEMO',
      seed: 1,
    },
  )
  await button('Back', dialog).click()
  await expect(
    dialog.getByRole('spinbutton', { name: 'Sales days' }),
  ).toHaveValue('181')
  await button('Preview', dialog).click()
  await button('Load', dialog).click()
  await expect
    .poll(() => calls.filter((c) => c.path === '/api/import').length)
    .toBe(2)
  assert.deepEqual(
    JSON.parse(calls.filter((c) => c.path === '/api/import')[1].body),
    demand,
  )
  await expect(dialog).toHaveCount(0)
  await expect(page.locator('main tr[data-row]').first()).toBeVisible({
    timeout: 30000,
  })
}
async function forecast({ open, page, service, button, calls, populate }) {
  calls.length = 0
  populate()
  let reject = true
  const csv =
    'item,site_location,bucket_date,quantity,uom,scenario\nBRK-240,WH01,2026-12-18,45,ea,baseline\n'
  service(({ path, method }) => {
    if (path === '/api/catalog')
      return {
        data: {
          ...fixtures.catalog,
          location: fixtures.catalog.location.map((site) => ({
            ...site,
            name: null,
          })),
        },
      }
    if (path === '/api/import')
      return reject
        ? {
            status: 422,
            data: {
              message: 'Check quantities.',
              errors: [
                {
                  row: 0,
                  table: 'demand_forecast',
                  field: 'quantity',
                  message: 'First cell failed.',
                },
              ],
            },
          }
        : { data: {} }
    if (path.startsWith('/api/demand-forecast.csv'))
      return method === 'GET'
        ? { data: csv }
        : {
            status: 422,
            data: {
              message: 'Invalid forecast.',
              errors: [{ line: 2, field: 'item', message: 'Unknown part.' }],
            },
          }
  })
  await open('/forecasts')
  const main = page.locator('main')
  await expect(main).not.toContainText(' · null')
  async function action(name) {
    await button('Actions').click()
    await page.getByRole('menuitem', { name, exact: true }).click()
  }
  const header = main.locator('.table-workspace-header')
  await expect(header.locator('.table-workspace-title')).toBeVisible()
  assert(
    await header.evaluate(
      (h) =>
        h
          .querySelector('.table-workspace-header-actions')
          .getBoundingClientRect().right <=
        h.querySelector('.table-workspace-title').getBoundingClientRect().left,
    ),
  )
  const row = main.locator('tr[data-row]').filter({ hasText: 'BRK-240' })
  const first = row.locator('td[data-column="2026-12-18"]')
  const second = row.locator('td[data-column="2027-02-02"]')
  await expect(first).toHaveAttribute('data-column-alignment', 'right')
  await expect(
    main.locator('th[data-column-header="2026-12-18"]'),
  ).toHaveAttribute('data-column-alignment', 'right')
  await first.click()
  await page.keyboard.type('45')
  await page.keyboard.press('Enter')
  await expect(first).toHaveText('45')
  await second.click()
  await page.keyboard.press('Delete')
  await expect(second).toHaveText('0')
  await button('Undo').click()
  await expect(second).toHaveText('320')
  await button('Redo').click()
  await expect(second).toHaveText('0')
  await button('Save').click()
  await expect(main).toContainText('First cell failed.')
  await expect(first.locator('[aria-invalid=true]')).toBeVisible()
  await expect(first).toHaveText('45')
  await expect(second).toHaveText('0')
  const base = {
    item: 'BRK-240',
    site_location: 'WH01',
    uom: 'ea',
    demand_pool: 'COMMON',
    scenario: 'baseline',
  }
  const expected = {
    demand_forecast: [
      { ...base, bucket_date: '2026-12-18', quantity: '45' },
      { ...base, bucket_date: '2027-02-02', quantity: '0' },
    ],
  }
  assert.deepEqual(
    JSON.parse(calls.find((c) => c.path === '/api/import').body),
    expected,
  )
  const prompt = page.waitForEvent('dialog').then((d) => d.dismiss())
  await page.getByRole('link', { name: 'Items', exact: true }).click()
  await prompt
  await expect(first).toHaveText('45')
  reject = false
  await button('Save').click()
  await expect(main).toContainText('Run MRP to plan the new forecast.', {
    timeout: 30000,
  })
  const download = page.waitForEvent('download')
  await action('Download CSV')
  await download
  assert(
    calls.some(
      (c) => c.path === '/api/demand-forecast.csv?site=WH01&scenario=baseline',
    ),
  )
  await action('Upload CSV')
  const dialog = page.getByRole('dialog')
  await dialog.locator('input[type=file]').setInputFiles({
    name: 'forecast.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from(csv),
  })
  await button('Upload', dialog).click()
  await expect(dialog).toContainText('Line 2')
  await expect(dialog).toContainText('Unknown part.')
  const upload = calls.find(
    (c) => c.path === '/api/demand-forecast.csv' && c.method === 'POST',
  )
  assert.equal(upload.type, 'text/csv')
  assert.equal(upload.body, csv)
  service(({ path }) =>
    path === '/api/demand-forecast.csv' || path === '/api/import'
      ? { data: {} }
      : undefined,
  )
  await button('Upload', dialog).click()
  await expect(dialog).toHaveCount(0)
  await expect(main).toContainText('Run MRP to plan the new forecast.')
  await action('Add week')
  const day = dialog.getByRole('textbox', { name: 'Bucket date' })
  await day.fill('2027/03/01')
  await day.press('Tab')
  await button('Add week', dialog).click()
  await expect(main.locator('th[data-column="2027-03-01"]')).toBeVisible()
  await action('Add item')
  await dialog.getByRole('combobox').fill('FST-100')
  await page.getByRole('option', { name: /FST-100/ }).click()
  await button('Add item', dialog).click()
  const added = main.locator('tr[data-row]').filter({ hasText: 'FST-100' })
  await added.locator('td[data-column="2027-03-01"]').click()
  await page.keyboard.type('50')
  await page.keyboard.press('Enter')
  await action('New scenario')
  await dialog.getByRole('textbox', { name: 'Scenario name' }).fill('Trial')
  await button('Copy forecast', dialog).click()
  await button('Save').click()
  await expect
    .poll(() => calls.filter((c) => c.path === '/api/import').length)
    .toBe(3)
  const copy = JSON.parse(
    calls.filter((c) => c.path === '/api/import').at(-1).body,
  ).demand_forecast
  assert.equal(copy.length, 10)
  assert(copy.every((r) => r.scenario === 'Trial'))
  assert(copy.some((r) => r.item === 'FST-100' && r.quantity === '50'))
}
