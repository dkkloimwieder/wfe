import assert from 'node:assert/strict'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect } from '@playwright/test'
import { withArtifactRun } from '../../scripts/artifacts.mjs'
import {
  attachStrictDiagnostics,
  createRecorder,
  errorDetails,
  errorText,
  finalizeReport,
  launchBrowser,
  loadPage,
  selectGroups,
  startStaticServer,
} from '../shared/browser/runner.mjs'
import { choiceControl } from '../shared/controls/select-review.mjs'

await withArtifactRun({ suite: 'starter' }, async (artifacts) => {
  const suffix = process.env.BENCH_DEVELOPMENT
    ? '-dev'
    : process.env.BENCH_DISTRIBUTION
      ? '-package'
      : ''
  const report = { cases: [], errors: [], warnings: [] }
  const runCase = createRecorder(report)
  const pattern = new RegExp(process.env.BENCH_CASE_PATTERN ?? '')
  const record = (name, run) => pattern.test(name) && runCase(name, run)
  let server
  let browser
  let detach
  try {
    report.groups = selectGroups({ starter: true })
    const liveUrl = process.env.BENCH_URL
    if (!liveUrl) {
      server = await startStaticServer({
        assets: fileURLToPath(new URL(`.dist${suffix}/`, import.meta.url)),
      })
    }
    const base = new URL(liveUrl ?? server.url)
    browser = await launchBrowser()
    const page = await browser.newPage({
      viewport: { width: 1240, height: 900 },
    })
    detach = await attachStrictDiagnostics(page, report)
    const open = (search = '') => loadPage(page, new URL(search, base).href)
    const project = '?screen=project&bindings=project'
    const theme = page.locator('.ui-theme')
    const projectName = page.getByRole('textbox', { name: 'Project name' })
    const status = page.getByLabel('Project status')

    await record(
      'the starter loads the editable page and shares gallery appearance',
      async () => {
        await open()
        await expect(
          page.getByRole('heading', { name: 'Solid starter' }),
        ).toBeVisible()
        await page
          .getByRole('textbox', { name: 'Project title' })
          .fill('Draft project')
        await page.getByRole('button', { name: 'Save draft' }).click()
        await expect(page.getByLabel('Draft title')).toHaveText('Draft project')
        await expect(
          page.getByRole('region', { name: 'Agent console' }),
        ).toHaveCount(0)

        const appearance = page.getByRole('button', { name: 'Appearance' })
        const settings = page.getByRole('region', {
          name: 'Appearance settings',
        })
        const picker = choiceControl(settings, { name: 'Theme', exact: true })
        await expect(appearance).toHaveAttribute('aria-expanded', 'false')
        await expect(settings).toBeHidden()
        for (const width of [1280, 390]) {
          await page.setViewportSize({
            width,
            height: width === 390 ? 860 : 900,
          })
          for (const [preset, label] of [
            ['default', 'Sketchy'],
            ['vanilla', 'Vanilla'],
            ['laser', 'Laser'],
          ]) {
            for (const mode of ['dark', 'light']) {
              await open(project + '&agent=1')
              await appearance.click()
              await expect(settings).toBeVisible()
              await expect(appearance).toHaveAttribute('aria-expanded', 'true')
              await picker.click()
              await page
                .getByRole('option', { name: label, exact: true })
                .click()
              await settings
                .getByRole('button', { name: `${mode} surfaces` })
                .click()
              await expect(theme).toHaveAttribute('data-ui-preset', preset)
              await expect(theme).toHaveAttribute('data-ui-mode', mode)
              const screenshots = process.env.STARTER_SCREENSHOTS
              const capture = (name) =>
                screenshots &&
                page.screenshot({
                  path: join(
                    screenshots,
                    `starter-${preset}-${mode}-${width}-${name}.png`,
                  ),
                  animations: 'disabled',
                })
              await capture('appearance')
              await appearance.click()
              await expect(settings).toBeHidden()
              await expect(
                page.getByRole('heading', { name: 'Project profile' }),
              ).toBeVisible()
              await capture('project')
              await open('?screen=invalid&bindings=project')
              const alert = page.getByRole('alert')
              await expect(alert.locator('li')).toHaveCount(1)
              await expect(alert).toHaveClass(/ui-inline-alert/)
              await expect(alert).toHaveAttribute('data-tone', 'error')
              assert.ok(
                await page.evaluate(
                  () => document.documentElement.scrollWidth <= innerWidth,
                ),
              )
              await capture('invalid')
            }
          }
        }
        await open()
        await page.getByRole('link', { name: 'JSON preview' }).click()
        await expect(theme).toHaveAttribute('data-ui-preset', 'laser')
        await expect(theme).toHaveAttribute('data-ui-mode', 'light')
      },
    )

    await record(
      'a local JSON screen saves and resets via named bindings',
      async () => {
        await open(project)
        await expect(
          page.getByRole('heading', { name: 'Project profile' }),
        ).toBeVisible()
        await expect(
          page.getByRole('region', { name: 'Agent console' }),
        ).toHaveCount(0)
        await page.getByRole('button', { name: 'Save project' }).click()
        await expect(page.getByText('Enter a value.')).toBeVisible()
        await projectName.fill('North')
        await page.getByRole('button', { name: 'Save project' }).click()
        await expect(status).toHaveText('Saved North.')
        await page.getByRole('button', { name: 'Cancel' }).click()
        await expect(projectName).toHaveValue('')
        await expect(status).toHaveText('Draft reset.')
      },
    )

    await record(
      'the invalid local screen reports the error and mounts no form',
      async () => {
        await open('?screen=invalid&bindings=project&agent=1')
        const alert = page.getByRole('alert')
        await expect(alert).toContainText('This screen could not be displayed.')
        await expect(alert.getByRole('listitem')).toContainText(
          '/form/actions/0/binding [missing_binding]',
        )
        await expect(page.locator('form')).toHaveCount(0)
        await expect(
          page.getByRole('button', { name: 'Save project' }),
        ).toHaveCount(0)
        await expect(page.getByLabel('Live snapshot')).toHaveValue(
          /"targets": \[\]/,
        )
      },
    )

    await record(
      'the preview refuses URL paths and unknown catalog names',
      async () => {
        const external = []
        await page.route('**/*', (route) => {
          const url = new URL(route.request().url())
          if (url.origin === base.origin) return route.continue()
          external.push(url.href)
          return route.abort()
        })
        for (const search of [
          '?screen=..%2Fproject&bindings=project',
          '?screen=https%3A%2F%2Fexample.invalid%2Fproject.json&bindings=project',
          '?screen=project&bindings=absent',
        ]) {
          await open(search)
          await expect(page.getByRole('alert')).toContainText(
            'Screen file or binding catalog is unavailable.',
          )
          await expect(page.locator('form')).toHaveCount(0)
        }
        assert.deepEqual(external, [])
        await page.unroute('**/*')
      },
    )

    await record(
      'the console is optional and operates the form at phone width',
      async () => {
        await page.setViewportSize({ width: 390, height: 860 })
        await open(project)
        await projectName.fill('Before the console')
        await page.getByRole('button', { name: 'Show agent console' }).click()
        await expect(projectName).toHaveValue('Before the console')
        await expect(page).toHaveURL(/agent=1/)
        const panel = page.getByRole('region', { name: 'Agent console' })
        await expect(panel).toBeVisible()
        await panel.getByRole('button', { name: 'Query' }).click()
        await expect(panel.getByLabel('Outcome')).toHaveValue(
          /form\/project\/field\/name/,
        )
        await panel.getByLabel('Target ID').fill('form/project/field/name')
        await panel.getByLabel('Argument (JSON)').fill('"From the console"')
        await panel.getByRole('button', { name: 'Act' }).click()
        await expect(projectName).toHaveValue('From the console')
        await expect(panel.getByLabel('Outcome')).toHaveValue(
          /"status": "accepted"/,
        )
        assert.ok(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        )
        await page.getByRole('button', { name: 'Hide agent console' }).click()
        await expect(panel).toHaveCount(0)
        await expect(projectName).toHaveValue('From the console')
      },
    )
    await record('recipe: form', async () => {
      await open('?recipe=form')
      const title = page.getByRole('textbox', { name: 'Project title' })
      const save = page.getByRole('button', { name: 'Save project' })
      const accepted = page.getByLabel('Saved title')
      await save.click()
      await expect(title).toHaveAttribute('aria-invalid', 'true')
      await expect(page.getByText('Enter a title.')).toBeVisible()
      await title.fill('North')
      await expect(title).toHaveValue('North')
      await title.fill('Reserved')
      await expect(title).toHaveValue('North')
      await expect(page.getByText('That title is reserved.')).toBeVisible()
      await title.fill('Offline')
      await save.click()
      await expect(page.getByRole('button', { name: 'Saving…' })).toBeDisabled()
      await expect(page.getByRole('alert')).toHaveText(
        'Save failed. Edit the title and retry.',
      )
      await expect(accepted).toBeEmpty()
      await title.fill('North')
      await save.click()
      await expect(accepted).toHaveText('North')
    })

    await record('recipe: table-detail', async () => {
      await page.setViewportSize({ width: 1280, height: 900 })
      await open('?recipe=table-detail')
      const records = page.getByRole('region', { name: 'Project records' })
      const title = records.locator('.table-workspace-title-text')
      await expect(title).toHaveText('Projects')
      const table = records.locator('.table-workspace')
      const bounds = await table.boundingBox()
      const content = await records.boundingBox()
      const viewport = page.viewportSize()
      assert.ok(bounds && content && viewport)
      assert.ok(
        Math.abs(bounds.y - content.y) <= 1 &&
          Math.abs(bounds.y + bounds.height - viewport.height) <= 1,
        'The table fills the content area',
      )
      const action = page.getByRole('button', { name: 'View South details' })
      await action.click()
      const sheet = page.getByRole('dialog', { name: 'South' })
      await expect(sheet).toHaveAttribute('data-size', 'wide')
      await expect(sheet.getByText('Owner: Lin')).toBeVisible()
      await sheet.getByRole('button', { name: 'Close' }).click()
      await expect(sheet).toBeHidden()
      await expect(action).toBeFocused()
    })
    assert.ok(report.cases.length, 'No starter cases matched')
  } catch (error) {
    report.failure = errorText(error)
    report.failureDetails = errorDetails(error)
  } finally {
    const failed = await finalizeReport({
      report,
      output: artifacts.reportPath,
      cleanup: [
        { name: 'page diagnostics', close: () => detach?.() },
        { name: 'browser', close: () => browser?.close() },
        { name: 'static server', close: () => server?.close() },
      ],
    })
    if (failed) process.exitCode = 1
  }
})
