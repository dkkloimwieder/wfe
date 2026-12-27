import assert from 'node:assert/strict'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium, expect } from '@playwright/test'
import {
  attachStrictDiagnostics,
  errorDetails,
  loadPage,
  openSourcePreview,
} from '../shared/browser/runner.mjs'
import {
  choiceControl,
  selectValue,
} from '../shared/controls/select-review.mjs'

process.env.NODE_ENV = 'development'

const mes = '/environments/prod/projects/mes'
const cases = {
  async 'Organization filters and connection record'({
    go,
    page,
    main,
    choice,
    heading,
  }) {
    await go('/')
    const environment = choice('Environment')
    const project = choice('Project')
    const connection = main.getByRole('link', { name: 'Open connection' })
    await expect(connection).toBeVisible()
    await selectValue(environment, 'dev')
    await selectValue(project, 'tracker')
    await expect(project).toContainText('tracker')
    await expect(connection).toHaveCount(0)
    await selectValue(environment, 'staging')
    await expect(project).toContainText('All projects')
    await selectValue(environment, 'prod')
    await selectValue(project, 'mes')
    await connection.click()
    await expect(page).toHaveURL(mes + '/connections/sap-gateway')
    await expect(heading).toHaveText('sap-gateway')
    await page.goBack()
    await expect(heading).toHaveText('Overview')
    await expect(environment).toContainText('prod')
    await expect(project).toContainText('mes')
    await expect(connection).toBeVisible()
  },

  async 'Project admin access'({ go, page, nav, main, heading }) {
    await go('/')
    await page.getByRole('button', { name: /^Account menu/ }).click()
    await page.getByRole('menuitemradio', { name: 'Project admin' }).click()
    await expect(page).toHaveURL('/environments')
    const places = nav.getByRole('link', { name: / \/ / })
    await expect(places).toHaveText(['prod / erp', 'dev / mes'])
    await go('/overview')
    await expect(page).toHaveURL('/environments')
    await expect(heading).toHaveText('My projects')
    await expect(main.getByRole('link')).toHaveText([
      'Open prod / erp',
      'Open dev / mes',
    ])
    await expect(choiceControl(main, { name: 'Environment' })).toHaveCount(0)
    await go(mes + '/sql')
    await expect(main).toContainText('Your role does not include this page.')
    await expect(main.getByRole('button', { name: 'Run' })).toHaveCount(0)
    await expect(places).toHaveText(['prod / erp', 'dev / mes'])
  },

  async 'Unknown environment and misplaced project'({ go, main }) {
    await go('/environments/none')
    await expect(main).toContainText('This environment does not exist.')
    await go('/environments/staging/projects/tracker')
    await expect(main).toContainText('does not contain this project')
  },

  async 'SQL pages, full export and write refusal'({
    go,
    main,
    page,
    choice,
    button,
  }) {
    await go(mes + '/sql')
    await selectValue(choice('Example'), 'cut')
    await button('Run').click()
    await expect(main).toContainText('Rows 1 to 1,000')
    await expect(
      main.getByText('4500100', { exact: true }).first(),
    ).toBeVisible()
    await main.getByRole('button', { name: /next/i }).click()
    await expect(main).toContainText('Rows 1,001 to 2,000')
    await expect(
      main.getByText('4501100', { exact: true }).first(),
    ).toBeVisible()
    const [download] = await Promise.all([
      page.waitForEvent('download', { timeout: 20000 }),
      button('Export all to CSV').click(),
    ])
    const csv = await readFile(await download.path(), 'utf8')
    const [header, ...rows] = csv.trimEnd().split(/\r?\n/)
    assert.equal(header, 'id,work_order_id,quantity,recorded_at')
    assert.equal(rows.length, 24000)
    assert.match(rows[0], /^4500100,/)
    assert.match(rows.at(-1), /^4524099,/)
    await selectValue(choice('Example'), 'write')
    await button('Run').click()
    await expect(main.getByRole('alert')).toContainText('read-only')
  },

  async 'Log entry, separate trace and retained filters'({
    go,
    main,
    choice,
    page,
    heading,
  }) {
    await go(mes + '/logs')
    const range = choice('Time range')
    const level = choice('Level')
    await selectValue(range, '24h')
    await selectValue(level, 'warn')
    const message = main.getByRole('link', { name: /log entry/ }).first()
    const path = await message.getAttribute('href')
    const trace = path.split('/').at(-1).split('-')[0]
    await message.click()
    await expect(page).toHaveURL(path)
    await expect(heading).toHaveText('Log entry')
    await page.goBack()
    await expect(level).toContainText('Warnings and errors')
    await expect(range).toContainText('Last 24 hours')
    await main
      .getByRole('link', { name: 'Open trace ' + trace })
      .first()
      .click()
    await expect(page).toHaveURL(mes + '/traces/' + trace)
    await expect(heading).toHaveText('Trace ' + trace.slice(-8))
    await page.goBack()
    await expect(level).toContainText('Warnings and errors')
    await expect(range).toContainText('Last 24 hours')
  },

  async 'Project permissions and production deployment'({
    go,
    page,
    main,
    nav,
    button,
  }) {
    await go('/environments/dev/projects/mes/roles')
    const grant = main.getByRole('checkbox', {
      name: 'operator: Read work orders',
    })
    const visit = (name) => nav.getByRole('link', { name, exact: true }).click()
    await expect(grant).toBeChecked()
    await grant.press('Space')
    await button('Save changes (1)').click()
    await expect(button('Save changes')).toBeDisabled()
    await visit('Members')
    await visit('Roles')
    await expect(grant).not.toBeChecked()
    await page.getByRole('link', { name: 'WAMN Industries' }).click()
    await visit('dev')
    await visit('erp')
    await visit('Roles')
    await expect(
      main.getByRole('checkbox', { name: 'operator: View inventory' }),
    ).toBeChecked()
    await page.getByRole('link', { name: 'WAMN Industries' }).click()
    await visit('prod')
    await visit('mes')
    await visit('Roles')
    await expect(page).toHaveURL(mes + '/roles')
    await expect(grant).toBeChecked()

    await visit('Operations')
    const operations = main.getByRole('link', { name: /^Open op-/ })
    await expect(operations.first()).toBeVisible()
    const before = await operations.allTextContents()
    await visit('Releases')
    await button('Deploy release').click()
    const digest = main.getByRole('textbox', { name: 'Package digest' })
    await digest.fill('sha256:abc')
    await button('Review deployment').click()
    await expect(main).toContainText('64 hexadecimal characters')
    await digest.fill('sha256:' + 'a'.repeat(64))
    await button('Review deployment').click()
    const dialog = page.getByRole('alertdialog')
    const deploy = dialog.getByRole('button', { name: 'Deploy', exact: true })
    const confirmation = dialog.getByRole('textbox')
    await expect(deploy).toBeDisabled()
    await confirmation.fill('Production')
    await expect(deploy).toBeDisabled()
    await confirmation.fill('production ')
    await expect(deploy).toBeDisabled()
    await confirmation.fill('production')
    await deploy.click()
    await expect(page).toHaveURL(mes + '/operations')
    const newest = operations.first()
    await expect(newest).toBeVisible()
    assert.ok(!before.includes(await newest.innerText()))
    const row = main
      .getByRole('row')
      .filter({ has: page.getByRole('link', { name: /^Open op-/ }) })
      .first()
    await expect(row).toContainText('Deploy')
    await expect(row).toContainText('production')
  },
}

const report = { mode: 'development', cases: [], errors: [], warnings: [] }
const server = await openSourcePreview({
  configFile: fileURLToPath(new URL('./vite.config.ts', import.meta.url)),
  url: process.env.PLATFORM_CONSOLE_URL || 'http://127.0.0.1:7920',
  title: 'Platform console',
})
let browser
try {
  browser = await chromium.launch({ timeout: 8000 })
  for (const [name, run] of Object.entries(cases)) {
    const page = await browser.newPage({
      baseURL: server.url,
      viewport: { width: 1440, height: 900 },
    })
    try {
      page.setDefaultTimeout(8000)
      page.setDefaultNavigationTimeout(40000)
      await attachStrictDiagnostics(page, report)
      const main = page.getByRole('main')
      await run({
        page,
        main,
        nav: page.getByRole('navigation', { name: 'Console navigation' }),
        heading: page.getByRole('heading', { level: 1 }),
        button: (name) => main.getByRole('button', { name, exact: true }),
        choice: (name) => choiceControl(main, { name }),
        go: (path) => loadPage(page, path, { report, caseName: name }),
      })
    } catch (error) {
      console.error(name, page.url(), report.errors, report.warnings)
      throw error
    } finally {
      await page.close()
    }
    assert.deepEqual([...report.errors, ...report.warnings], [], name)
    report.cases.push(name)
    console.log('PASS', name)
  }
} catch (error) {
  report.failure = errorDetails(error)
  throw error
} finally {
  try {
    await browser?.close()
  } finally {
    try {
      await server.close?.()
    } finally {
      const output = process.env.BENCH_OUTPUT
      if (output) {
        await mkdir(dirname(output), { recursive: true })
        await writeFile(output, JSON.stringify(report, null, 2) + '\n')
      }
    }
  }
}
