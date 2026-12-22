import assert from 'node:assert/strict'
import { createServer as http } from 'node:http'
import { once } from 'node:events'
import { build, preview } from 'vite'
import { chromium, expect } from '@playwright/test'
import {
  loadPage,
  attachStrictDiagnostics,
  retryNetworkChangedCase,
} from '../browser/runner.mjs'
import catalog from './data/catalog.json' with { type: 'json' }
import operations from './data/operations.json' with { type: 'json' }
import mrp from './data/mrp.json' with { type: 'json' }
import scheduling from './data/scheduling.json' with { type: 'json' }

export const fixtures = { catalog, operations, mrp, scheduling }
function read(file, query, empty) {
  const data = fixtures[file]
  const key = file === 'scheduling' ? 'sched' : 'mrp'
  const run =
    query.get('run') ??
    data[key + '_planning_control']?.[0].authoritative_run_id
  return Object.fromEntries(
    Object.entries(data).map(([name, rows]) => [
      name,
      empty
        ? []
        : rows.filter(
            (row) => !(key + '_run_id' in row) || row[key + '_run_id'] === run,
          ),
    ]),
  )
}
export async function review(app, pages, actions) {
  const schedulingApp = app === 'scheduling'
  const port = schedulingApp ? 7833 : 7835
  const origin = 'http://127.0.0.1:' + port
  const calls = []
  const expectedFailures = []
  let empty = false
  let respond
  const api = http(async (req, res) => {
    const url = new URL(req.url, origin)
    const chunks = []
    for await (const chunk of req) chunks.push(chunk)
    const body = Buffer.concat(chunks).toString()
    const call = {
      path: req.url,
      type: req.headers['content-type'],
      method: req.method,
      body,
    }
    calls.push(call)
    const result = respond?.(call)
    if (result?.status >= 400) expectedFailures.push(result.status)
    const file = url.pathname.slice(5)
    const content =
      result?.data ??
      (Object.hasOwn(fixtures, file) ? read(file, url.searchParams, empty) : {})
    res.writeHead(result?.status ?? 200, {
      'content-type':
        typeof content === 'string' ? 'text/csv' : 'application/json',
    })
    res.end(typeof content === 'string' ? content : JSON.stringify(content))
  })
  const browser = await chromium.launch()
  try {
    api.listen(port + 1, '127.0.0.1')
    await once(api, 'listening')
    const focused = process.argv.includes('--actions')
    for (const live of focused ? [true] : [true, false]) {
      calls.length = 0
      empty = focused
      if (live) process.env.PLANNING_API = 'http://127.0.0.1:' + (port + 1)
      else delete process.env.PLANNING_API
      // Keep the development runtime but bundle the modules for repeated document loads.
      process.env.NODE_ENV = 'development'
      const config = {
        configFile: 'examples/' + app + '/vite.config.ts',
        build: { outDir: '.dist-dev', minify: false },
        logLevel: 'error',
      }
      await build(config)
      const server = await preview({
        ...config,
        preview: { host: '127.0.0.1', port, strictPort: true },
      })
      try {
        const page = await browser.newPage({
          viewport: { width: 1550, height: 920 },
        })
        page.setDefaultNavigationTimeout(45000)
        page.setDefaultTimeout(10000)
        const report = { errors: [], warnings: [] }
        await attachStrictDiagnostics(page, report)
        const diagnostics = []
        await page.exposeBinding('reportPlanningDiagnostic', (_, event) => {
          diagnostics.push(event.code)
        })
        page.on('pageerror', console.error)
        const button = (name, scope = page) =>
          scope.getByRole('button', { name, exact: true })
        const visit = (path, ready) =>
          retryNetworkChangedCase(app + ' ' + path, report, () =>
            loadPage(page, origin + path, { report, ready }),
          )
        const open = (path) =>
          visit(path, () => page.locator('main').waitFor({ timeout: 45000 }))
        async function lists() {
          await open('/')
          for (const name of pages) {
            await page
              .getByRole('navigation')
              .getByRole('link', { name, exact: true })
              .click()
            await expect(page.locator('main')).toHaveAccessibleName(name)
            if (!live)
              await expect(
                page.getByRole('button', {
                  name: /Run MRP|Run schedule|Generate demand|Load demo catalog|Add week|Upload CSV/,
                }),
              ).toHaveCount(0)
          }
        }
        if (!focused) {
          await lists()
          if (live)
            assert.deepEqual(
              [...new Set(calls.map((c) => c.path))].sort(),
              ['/api/catalog', '/api/operations', '/api/' + app].sort(),
            )
          const id = schedulingApp
            ? scheduling.sched_resource[0].id
            : mrp.mrp_firm_planned_order[0].id
          await open((schedulingApp ? '/resources/' : '/firm-orders/') + id)
          await expect(page.getByRole('tab', { name: 'Details' })).toBeVisible()
          await expect(page.locator('main')).toContainText(id)
        }
        if (live) {
          if (!focused) {
            const other = schedulingApp
              ? scheduling.sched_run[1]
              : mrp.mrp_run[0]
            if (!schedulingApp)
              await expect(page.locator('main')).toContainText(
                'Origin planned order',
              )
            await open('/runs/' + other.id)
            await page
              .getByRole('tab', {
                name: schedulingApp ? 'Orders' : 'Planned orders',
                exact: true,
              })
              .click()
            await expect(
              page.locator('main tr[data-row]').first(),
            ).toBeVisible()
            assert(
              calls.some((c) => c.path === '/api/' + app + '?run=' + other.id),
            )
            await open('/runs/00000000-0000-0000-0000-000000000000')
            await expect(page.locator('main')).toContainText('Page not found')
            respond = (call) =>
              call.path === '/api/catalog'
                ? { status: 503, data: { message: 'Catalog is offline.' } }
                : undefined
            await visit('/', () => page.getByRole('alert').waitFor())
            await expect(page.getByRole('alert')).toContainText(
              'Catalog is offline.',
            )
            respond = undefined
            await button('Retry').click()
            await expect(page.locator('main')).toBeVisible({ timeout: 45000 })
            empty = true
            await lists()
          }
          await actions?.({
            page,
            diagnostics,
            calls,
            button,
            open,
            service(fn) {
              respond = fn
            },
            populate() {
              empty = false
            },
          })
        } else assert.equal(calls.length, 0)
        assert.deepEqual(diagnostics, [])
        await page.close()
        assert.deepEqual(report.errors, [])
        // Chromium reports the deliberately rejected HTTP requests in its console.
        for (const status of expectedFailures.splice(0)) {
          const i = report.warnings.findIndex((w) =>
            w.startsWith(
              'Failed to load resource: the server responded with a status of ' +
                status +
                ' ',
            ),
          )
          if (i >= 0) report.warnings.splice(i, 1)
        }
        assert.deepEqual(report.warnings, [])
        console.log(app, live ? 'live' : 'saved', 'passed')
      } finally {
        await server.close()
      }
    }
  } finally {
    api.close()
    await browser.close()
  }
}
