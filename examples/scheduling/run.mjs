import { review, fixtures } from '../shared/planning/review.mjs'
import assert from 'node:assert/strict'
import { expect } from '@playwright/test'
import {
  choiceControl,
  selectValue,
} from '../shared/controls/select-review.mjs'
await review(
  'scheduling',
  [
    'Resource schedule',
    'Dispatch list',
    'Orders',
    'Exceptions',
    'Runs',
    'Load',
    'Resources',
    'Resource groups',
    'Shift calendars',
  ],
  async (context) => {
    await scheduleActions(context)
    await scheduleViews(context)
  },
)
async function scheduleActions({
  open,
  page,
  calls,
  button,
  service,
  populate,
}) {
  const dialog = page.getByRole('dialog')
  const run = button('Run schedule', dialog)
  await open('/')
  await button('Run schedule').click()
  await expect(dialog).toContainText('No published MRP run')
  await expect(run).toBeDisabled()
  populate()
  const id = fixtures.scheduling.sched_run[1].id
  let reject = true
  service(({ path }) => {
    if (path === '/api/scheduling/run')
      return reject
        ? {
            status: 422,
            data: {
              message: 'Check the inputs.',
              errors: [
                {
                  row: 0,
                  field: 'horizon_days',
                  message: 'Extend the horizon.',
                },
              ],
            },
          }
        : {
            data: {
              run_id: id,
              status: 'completed',
              counts: {
                orders: 100,
                operations: 200,
                bookings: 300,
                exceptions: 400,
                load_rows: 500,
              },
              warnings: ['Missing shift.', 'Check stock.'],
            },
          }
  })
  await open('/runs')
  await button('Run schedule').click()
  await expect(
    dialog.getByRole('textbox', { name: 'Snapshot time' }),
  ).toHaveValue('2026/12/08 05:00')
  const days = dialog.getByRole('spinbutton', { name: 'Horizon in days' })
  await expect(days).toHaveValue('90')
  await days.fill('95')
  await selectValue(choiceControl(dialog, { name: 'Capacity' }), 'infinite')
  const simulation = dialog.getByRole('checkbox', { name: 'Simulation' })
  await expect(simulation).toBeChecked()
  await expect(simulation).toBeDisabled()
  await selectValue(
    choiceControl(dialog, { name: 'Priority policy' }),
    'critical_ratio',
  )
  await run.click()
  await expect(dialog).toContainText('Check the inputs.')
  await expect(dialog).toContainText('Extend the horizon.')
  await expect(days).toHaveValue('95')
  reject = false
  await run.click()
  for (const msg of [
    'Status: Completed',
    '100',
    '200',
    '300',
    '400',
    '500',
    'Missing shift.',
    'Check stock.',
  ])
    await expect(dialog).toContainText(msg)
  const expected = {
    snapshot_at: fixtures.mrp.mrp_run[1].snapshot_at,
    horizon_days: 95,
    capacity_mode: 'infinite',
    material_mode: 'on',
    priority_policy: 'critical_ratio',
    fail_fast: false,
    simulation: true,
  }
  assert.deepEqual(
    calls
      .filter((c) => c.method === 'POST')
      .map((c) => [c.path, JSON.parse(c.body)]),
    Array(2).fill(['/api/scheduling/run', expected]),
  )
  await button('Open run').click()
  await expect(page).toHaveURL(new URL('/runs/' + id, page.url()).href, {
    timeout: 30000,
  })
  await expect(page.getByRole('tab', { name: 'Details' })).toBeVisible({
    timeout: 30000,
  })
}

async function scheduleViews({ page, open, service }) {
  const data = fixtures.scheduling
  const published = data.sched_planning_control[0].authoritative_run_id
  const load = data.sched_capacity_load.find(
    (r) => r.sched_run_id === published && r.load_s > 0,
  )
  const resources = Array.from({ length: 80 }, (_, i) => ({
    ...data.sched_resource[0],
    id: 'resource-' + i,
    code: 'Machine ' + i,
  }))
  service(({ path }) =>
    path === '/api/scheduling'
      ? {
          data: {
            ...data,
            sched_run: data.sched_run.map((r) =>
              r.id === published
                ? { ...r, snapshot_at: '2026-11-24T11:00:00Z' }
                : r,
            ),
            sched_resource: [...data.sched_resource, ...resources],
            sched_capacity_load: resources.map((r, i) => ({
              ...load,
              id: 'load-' + i,
              resource_id: r.id,
              load_s: i === 0 ? 0 : load.load_s,
            })),
          },
        }
      : undefined,
  )
  await open('/load')
  const chart = page.locator('.scheduling-load .ui-chart')
  await expect(chart.locator('svg').first()).toBeVisible()
  await expect
    .poll(() =>
      chart.evaluate(
        (node) =>
          node.parentElement.scrollHeight > node.parentElement.clientHeight,
      ),
    )
    .toBe(true)
  await expect(chart).toContainText('Machine 1')
  await expect(chart).not.toContainText('Machine 0')
  await open('/')
  await expect(page.locator('.ui-gantt-row').first()).toBeVisible()
  await expect(page.locator('[data-interval]').first()).toBeVisible()
}
