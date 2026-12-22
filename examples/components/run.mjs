import {
  loadPage,
  retryNetworkChangedCase,
  attachDiagnostics,
  captureDiagnostic,
  errorDetails,
  errorText,
  finalizeReport,
  launchBrowser,
  selectGroups,
  startStaticServer,
  withCleanup,
} from '../shared/browser/runner.mjs'
import { contextCases } from './gallery/context-cases.mjs'
import { matchingCases } from './gallery/matching-cases.mjs'
import { entryPanelCases } from './gallery/entry-panel-cases.mjs'
import { tableTitleCases } from './gallery/table-title-cases.mjs'
import { subtableCases } from './gallery/subtable-cases.mjs'
import { reviewTheme } from '../shared/appearance/theme-review.mjs'
import { galleryCases } from './gallery/gallery-cases.mjs'
import { localizedNumberCases } from './gallery/localized-number-cases.mjs'
import { localeCases } from './gallery/locale-cases.mjs'
import { sheetCases } from './gallery/sheet-cases.mjs'
import { attachmentCases } from './gallery/attachment-cases.mjs'
import { logViewportCases } from './gallery/log-viewport-cases.mjs'
import { markdownCases } from './gallery/markdown-cases.mjs'
import { markdownEditorCases } from './gallery/markdown-editor-cases.mjs'
import { oneTimeCodeCases } from './gallery/one-time-code-cases.mjs'
import { eventCalendarCases } from './gallery/event-calendar-cases.mjs'
import { avatarHoverCardCases } from './gallery/avatar-hover-card-cases.mjs'
import { fileCases } from './file-cases.mjs'
import { resizableCases } from './resizable-cases.mjs'
import { accordionCases } from './accordion-cases.mjs'
import { breadcrumbCases } from './breadcrumb-cases.mjs'
import { tabsCases } from './tabs-cases.mjs'
import { numberCases } from './number-cases.mjs'
import { collapsibleCases } from './collapsible-cases.mjs'
import { iconCases } from './icon-cases.mjs'
import { classCases } from './class-cases.mjs'
import { consistencyCases } from './consistency-cases.mjs'
import { sharedStyleCases } from './shared-style-cases.mjs'
import { overlayButtonCases } from './overlay-button-cases.mjs'
import assert from 'node:assert/strict'
import { consumerCases } from './consumer-cases.mjs'
import { displayCases } from './display-cases.mjs'
import { overlayCases } from './overlay-cases.mjs'
import { dialogCases } from './dialog-cases.mjs'
import { booleanCases } from './boolean-cases.mjs'
import { readFile, mkdir } from 'node:fs/promises'
import { createWriteStream } from 'node:fs'
import { pipeline } from 'node:stream/promises'
import { createGzip } from 'node:zlib'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { fileURLToPath } from 'node:url'
import { loadavg } from 'node:os'
import { chromium, expect } from '@playwright/test'
import { choiceCases } from './choice-cases.mjs'
import { fieldFrameCases } from './field-frame-cases.mjs'
import { nativeFieldCases } from './native-field-cases.mjs'
import { fieldConfigurationCases } from '../table-editing/field-configuration-cases.mjs'
import { editingCallbackCases } from '../table-editing/editing-callback-cases.mjs'
import { applicationRecordCases } from '../table-editing/application-record-cases.mjs'
import { withArtifactRun, artifactPath } from '../../scripts/artifacts.mjs'
import { browserSmokeCases } from './browser-smoke.mjs'
import { runGalleryStress } from './gallery/stress.mjs'

const smoke = process.argv.includes('--browser-smoke')
const gate = process.argv.includes('--gate')
const workload = !smoke && process.env.BENCH_WORKLOAD === '1'
const captureDiagnostics =
  smoke || workload || process.env.BENCH_DEVELOPMENT === '1'

if (process.argv.includes('--gallery-stress')) {
  await runGalleryStress()
  process.exit(process.exitCode)
}

const shardName = process.env.BENCH_SHARD
let shard
if (shardName) {
  const match = /^([1-9]\d*)\/([1-9]\d*)$/.exec(shardName)
  const index = Number(match?.[1])
  const count = Number(match?.[2])
  if (
    !Number.isSafeInteger(index) ||
    !Number.isSafeInteger(count) ||
    index > count
  )
    throw new Error('BENCH_SHARD must be i/N with 1 <= i <= N')
  shard = { index, count }
}

await withArtifactRun(
  { suite: 'components', hydration: process.argv.includes('--hydration') },
  async (artifacts) => {
    const directory = process.env.BENCH_DEVELOPMENT
      ? '.dist-dev'
      : process.env.BENCH_DISTRIBUTION
        ? '.dist-package'
        : '.dist'
    const assets = fileURLToPath(new URL(`${directory}/`, import.meta.url))
    const report = {
      directory,
      hostLoad: loadavg(),
      cases: [],
      failures: [],
      errors: [],
      warnings: [],
      timing: [],
    }
    if (shard) report.shard = shardName
    let browser, server
    const activeDiagnostics = new Set()
    const output = artifacts.reportPath
    try {
      report.groups = selectGroups({ components: true })
      const casePattern = process.env.BENCH_CASE_PATTERN
        ? new RegExp(process.env.BENCH_CASE_PATTERN)
        : undefined
      if (smoke) report.smoke = 'browser-smoke'
      if (captureDiagnostics) {
        report.diagnostics = []
        report.windowErrors = []
      }
      report.selected = []
      report.skipped = []
      let url = process.env.BENCH_URL
      if (!url && process.env.BENCH_SOURCE_SERVER === '1') {
        const { createServer } = await import('vite')
        server = await createServer({
          configFile: 'examples/components/vite.config.ts',
          cacheDir: `${artifacts.directory}/vite-cache`,
          server: { host: '127.0.0.1', port: 0 },
        })
        await server.listen()
        url = server.resolvedUrls.local[0]
      } else if (!url) {
        const modules = JSON.parse(
          await readFile(assets + 'modules.json', 'utf8'),
        )
        assert.ok(
          modules.some((id) =>
            id.includes(
              process.env.BENCH_DISTRIBUTION
                ? '/components/dist/table/Table.jsx'
                : '/components/src/table/Table.tsx',
            ),
          ),
          'fixture uses shared UI Table source',
        )
        assert.ok(
          !modules.some(
            (id) =>
              id.includes('/solid-table/bench/table/') &&
              /\/(Table[^/]*|ReadOnlyTable)\.tsx$/.test(id),
          ),
          'fixture has no duplicate Table source',
        )
        assert.ok(
          modules.some((id) =>
            id.includes(
              process.env.BENCH_DISTRIBUTION
                ? '/components/dist/vendor/kobalte/core/src/select/'
                : '/components/src/vendor/kobalte/core/src/select/',
            ),
          ),
        )
        assert.ok(
          !modules.some((id) =>
            /table-core|@tanstack\/store|solid-form|\.input\/kobalte|node_modules\/@kobalte\//.test(
              id,
            ),
          ),
        )
        const virtualModules = modules.filter((id) =>
          id.includes('virtual-core'),
        )
        assert.ok(
          virtualModules.length > 0,
          'fixture uses the owned virtual engine',
        )
        assert.ok(
          virtualModules.every(
            (id) =>
              !id.includes('/node_modules/') &&
              /\/components\/(?:src|dist)\/vendor\/virtual-core\//.test(id),
          ),
          'virtual rendering uses only owned source or distribution virtual-core modules',
        )
        for (const name of ['solid-js', '@solidjs/web', '@solidjs/signals']) {
          const roots = [
            ...new Set(
              modules
                .filter((id) => id.includes(`/node_modules/${name}/`))
                .map((id) => id.split(`/node_modules/${name}/`)[0]),
            ),
          ]
          assert.equal(roots.length, 1, `one ${name} runtime: ${roots}`)
        }
        report.moduleAudit = true
        server = await startStaticServer({
          assets,
          cacheBuiltAssets: gate,
          onServerError: (error) => {
            report.serverErrors ??= []
            report.serverErrors.push(error)
          },
        })
        url = server.url
      }
      url = url.replace(/\/$/, '')
      if (shard && server) report.serverUrl = url
      browser = await launchBrowser({
        chromium,
        launchOptions: { ignoreDefaultArgs: ['--hide-scrollbars'] },
      })
      report.browser = browser.version()
      report.browserEngine = browser.browserType().name()
      const viewport = { width: 1280, height: 900 }
      // Firefox applies its site activation to the browser context.
      const firefoxSmoke =
        smoke && report.browserEngine === 'firefox'
          ? await browser.newContext({ viewport })
          : undefined
      async function createPage(options) {
        const page =
          firefoxSmoke && !options
            ? await firefoxSmoke.newPage()
            : await browser.newPage({ viewport, ...options })
        page.setDefaultTimeout(7000)
        if (!smoke && report.browserEngine === 'chromium') {
          const accessibility = await page.context().newCDPSession(page)
          await accessibility.send('Accessibility.enable')
        }
        if (captureDiagnostics) {
          await page.exposeBinding(
            'reportSmokeSolidDiagnostic',
            ({ page }, event) =>
              report.diagnostics.push({ url: page.url(), ...event }),
          )
          await page.exposeBinding(
            'reportSmokeWindowError',
            (_source, error) => {
              report.windowErrors.push(error)
              report.errors.push(error.message)
            },
          )
          await page.addInitScript(() => {
            window.addEventListener(
              'error',
              (event) => {
                if (!(event instanceof ErrorEvent)) return
                void window.reportSmokeWindowError({
                  message: event.message,
                  filename: event.filename,
                })
              },
              true,
            )
          })
        }
        await page.addInitScript(() => {
          window.hiddenFocusViolations = []
          const setAttribute = Element.prototype.setAttribute
          Element.prototype.setAttribute = function (name, value) {
            if (
              name === 'aria-hidden' &&
              value === 'true' &&
              this.contains(document.activeElement)
            ) {
              window.hiddenFocusViolations.push({
                hidden: this.id || this.tagName,
                focused:
                  document.activeElement?.id ||
                  document.activeElement?.textContent,
              })
            }
            return setAttribute.call(this, name, value)
          }
        })
        const detach = attachDiagnostics(page, report, {
          console: ({ type, text }) => {
            if (!['warning', 'error'].includes(type)) return 'observe'
            if (!smoke && text.startsWith('[HOT_SCOPE_TIME]')) {
              report.timing.push(text)
              return 'observe'
            }
            return 'reject'
          },
        })
        const closeDiagnostics = () => {
          page.off('close', closeDiagnostics)
          detach()
          activeDiagnostics.delete(closeDiagnostics)
        }
        activeDiagnostics.add(closeDiagnostics)
        page.once('close', closeDiagnostics)
        return page
      }
      let sharedPage = await createPage()
      let usedSharedPage = false
      // Case groups share a reference across both phases of the suite.
      const page = new Proxy(sharedPage, {
        get(_target, property) {
          usedSharedPage = true
          const value = Reflect.get(sharedPage, property)
          return typeof value === 'function' && property !== 'constructor'
            ? value.bind(sharedPage)
            : value
        },
      })
      if (firefoxSmoke) {
        // Start with a user visit before the smoke list opens direct links.
        await loadPage(page, url + '/', {
          report,
          caseName: 'Activate gallery',
        })
        await page.getByRole('heading', { level: 1 }).first().click()
      }
      const reviewFocus = async (target) =>
        assert.deepEqual(
          await target.evaluate(() => window.hiddenFocusViolations ?? []),
          [],
          'focus never enters a newly hidden accessibility subtree',
        )
      async function reviewPage(work, options) {
        const target = await createPage(options)
        await withCleanup(async () => {
          try {
            await work(target, () => reviewFocus(target))
            await reviewFocus(target)
          } catch (error) {
            let timer
            const state = await captureDiagnostic(
              report,
              'independent gallery page',
              () =>
                Promise.race([
                  target.evaluate(() => ({
                    url: location.href,
                    readyState: document.readyState,
                    preview: Boolean(
                      document.querySelector('.gallery-preview'),
                    ),
                    host: document
                      .querySelector('.gallery-example-host')
                      ?.outerHTML.slice(0, 6000),
                  })),
                  new Promise((_, reject) => {
                    timer = setTimeout(
                      () => reject(new Error('Gallery diagnostic deadline')),
                      1000,
                    )
                  }),
                ]).finally(() => clearTimeout(timer)),
            )
            report.galleryPageFailures ??= []
            report.galleryPageFailures.push(state ?? { url: target.url() })
            throw error
          }
        }, [{ name: 'independent gallery page', close: () => target.close() }])
      }
      const call = (name, ...args) =>
        page.evaluate(
          ({ name, args }) => window.editingFixture[name](...args),
          {
            name,
            args,
          },
        )
      const read = () => call('read')
      const settle = (target = page) =>
        target.evaluate(
          () =>
            new Promise((resolve) =>
              requestAnimationFrame(() => requestAnimationFrame(resolve)),
            ),
        )
      const root = () => page.locator('[data-table-scope="root"]')
      const trigger = (id = 'R0001', within = root()) =>
        within.locator(`[data-editor="${id}/priority"]`)
      const edit = (id = 'R0001', within = root()) =>
        within.getByRole('button', { name: `Edit priority ${id}`, exact: true })
      const save = (id = 'R0001') =>
        root().getByRole('button', { name: `Save ${id}`, exact: true })
      const cancel = (id = 'R0001') =>
        root().getByRole('button', { name: `Cancel ${id}`, exact: true })
      const option = (name) =>
        page.getByRole('listbox').getByRole('option', { name, exact: true })
      const press = async (key) => {
        await page.keyboard.press(key)
        await settle()
      }
      const focused = (locator) =>
        locator.evaluate((node) => node === document.activeElement)
      async function openEditing(query = '') {
        await loadPage(page, `${url}?editing${query}`, {
          ready: () =>
            page.waitForFunction(() => Boolean(window.editingFixture)),
        })
      }
      async function start(size = 8, mode = 'row') {
        if (!(await page.evaluate(() => Boolean(window.editingFixture))))
          await openEditing()
        await call('start', size, mode)
        await page.waitForFunction(() => window.editingFixture.ready())
        await settle()
      }
      async function choose(name, id = 'R0001', within = root()) {
        await trigger(id, within).click()
        await option(name).click()
        await settle()
      }
      async function idle() {
        await page.waitForFunction(
          () =>
            !window.editingFixture.read().savingAll &&
            Object.values(window.editingFixture.read().drafts).every(
              (draft) => draft.status !== 'pending',
            ),
        )
        await settle()
      }
      let caseIndex = 0
      const eligible = new Set()
      async function record(name, work) {
        const index = caseIndex++
        if (
          (smoke
            ? !browserSmokeCases.includes(name)
            : process.env.BENCH_SCENARIOS === '0') ||
          (casePattern && !casePattern.test(name))
        ) {
          report.skipped.push(name)
          return
        }
        eligible.add(name)
        // Interleave registrations so long groups spread across the shards.
        if (shard && index % shard.count !== shard.index - 1) {
          report.skipped.push(name)
          return
        }
        report.selected.push(name)
        const warnings = report.warnings.length
        const errors = report.errors.length
        const diagnostics = report.diagnostics?.length
        const entryUrl = sharedPage.url()
        const entryViewport = sharedPage.viewportSize()
        usedSharedPage = false
        try {
          await retryNetworkChangedCase(name, report, async (retry) => {
            if (retry && usedSharedPage) {
              // Retained locators still belong to this page after navigation.
              await sharedPage.goto('about:blank')
              if (entryViewport) await sharedPage.setViewportSize(entryViewport)
              if (entryUrl !== 'about:blank')
                await loadPage(sharedPage, entryUrl)
            }
            // Independent cases create a fresh page through reviewPage.
            await work()
            await settle(sharedPage)
            await reviewFocus(sharedPage)
          })
          assert.deepEqual(report.errors.slice(errors), [])
          assert.deepEqual(report.warnings.slice(warnings), [])
          if (captureDiagnostics)
            assert.deepEqual(report.diagnostics.slice(diagnostics), [])
          report.cases.push(name)
          console.log(`PASS ${name}`)
        } catch (error) {
          report.failures.push({ name, error: String(error) })
          console.error(`FAIL ${name}: ${error}`)
          if (!process.env.BENCH_CONTINUE) throw error
        }
      }
      await contextCases({ page, url, record })
      await record(
        'theme: public defaults, nested layouts, fonts and portals',
        async () => {
          await loadPage(page, `${url}?theme=1`)
          await reviewTheme(page)
        },
      )
      await matchingCases({ page, url, record })
      await galleryCases({
        page,
        url,
        record,
        settle,
        reviewPage,
        representative: gate,
      })
      await eventCalendarCases({
        url,
        record,
        reviewPage,
        representative: gate,
      })
      await logViewportCases({ url, record, reviewPage })
      await markdownCases({ url, record, reviewPage })
      await markdownEditorCases({ url, record, reviewPage })
      await attachmentCases({ url, record, reviewPage })
      await localeCases({ url, record, reviewPage })
      await sheetCases({ url, record, reviewPage, representative: gate })
      await localizedNumberCases({ url, record, reviewPage })
      await oneTimeCodeCases({ url, record, reviewPage })
      await avatarHoverCardCases({ url, record, reviewPage })
      // Gallery documents and the following control fixtures own separate pages.
      await reviewFocus(page)
      await sharedPage.close()
      sharedPage = await createPage()
      await entryPanelCases({ page, url, record })
      await subtableCases({ page, url, record })
      await tableTitleCases({ page, url, record })
      await fileCases({ page, url, record, settle })
      await resizableCases({ page, url, record, settle })
      await accordionCases({ page, url, record, settle })
      await breadcrumbCases({ page, url, record, settle })
      await tabsCases({ page, url, record, settle })
      await numberCases({ page, url, record, settle })
      await collapsibleCases({ page, url, record, settle })
      await iconCases({ page, url, record, settle })
      await classCases({ page, url, record, settle })
      await consistencyCases({ page, url, record, settle })
      await sharedStyleCases({ page, url, record, settle })
      await consumerCases({ page, url, record, press, settle })
      await displayCases({ createPage, url, record })
      await overlayButtonCases({ page, url, record, settle })
      await overlayCases({ page, url, record, press, settle })
      await dialogCases({ page, url, record, press, settle })
      await booleanCases({ page, url, record, press, settle })
      await nativeFieldCases({ page, url, record, press, settle })
      await choiceCases({ page, url, record, press, settle })
      await fieldFrameCases({ page, url, record })
      await record(
        'popup inherits live scope themes without changing placement or size',
        async () => {
          await loadPage(page, `${url}?standalone=1`)
          await page.locator('.popup-trigger').click()
          const content = page.locator('.popup-content')
          const before = await content.boundingBox()

          assert.equal(
            await content.evaluate(
              (node) => !!node.closest('[data-ui-portal-root]'),
            ),
            true,
          )
          await page.evaluate(() => {
            document.querySelector('main').dataset.uiTheme = 'dark'
          })

          assert.deepEqual(await content.boundingBox(), before)
          await page.evaluate(() => {
            delete document.querySelector('main').dataset.uiTheme
          })
          await press('Escape')
        },
      )
      await record(
        'vendored Combobox opens, filters, and selects through owned input events',
        async () => {
          await loadPage(page, `${url}?combobox=1`)
          const input = page.getByRole('combobox', { name: 'Category' })
          await input.fill('Bet')
          await page.getByRole('option', { name: 'Beta', exact: true }).click()
          await settle()
          assert.equal(
            await page
              .getByRole('status', { name: 'Selected category' })
              .textContent(),
            'beta',
          )
          assert.equal(await input.inputValue(), 'Beta')
          await page.getByRole('button', { name: 'Show categories' }).click()
          await press('Escape')
          assert.equal(await page.getByRole('listbox').count(), 0)
          assert.equal(await input.inputValue(), 'Beta')
        },
      )
      await openEditing()
      await applicationRecordCases({
        page,
        call,
        read,
        record,
        settle,
        idle,
        popup: true,
      })
      await editingCallbackCases({
        page,
        call,
        read,
        record,
        settle,
        idle,
        popup: true,
      })
      await fieldConfigurationCases({
        page,
        call,
        read,
        record,
        settle,
        idle,
        popup: true,
      })
      await record(
        'standalone popup keeps scalar values separate from labels and permits empty selection',
        async () => {
          await loadPage(page, `${url}?standalone=1`)
          await page.locator('[data-editor]').click()
          await settle()
          await option('Low').click()
          assert.equal(
            (await page.evaluate(() => window.popupFixture.read())).value,
            'low',
          )
          await page.locator('[data-editor]').click()
          await settle()
          await option('No priority').click()
          assert.equal(
            (await page.evaluate(() => window.popupFixture.read())).value,
            '',
          )
          await page.evaluate(() =>
            window.popupFixture.configure({ value: 'high' }),
          )
          assert.equal(await page.locator('[data-editor]').innerText(), 'High')
        },
      )
      await record(
        'standalone keyboard navigation skips disabled options and Escape preserves the value',
        async () => {
          await loadPage(page, `${url}?standalone=1`)
          const control = page.locator('[data-editor]')
          await control.focus()
          await settle()
          await press('ArrowDown')
          await press('End')
          assert.equal(
            await page.evaluate(() =>
              document.activeElement?.getAttribute('data-key'),
            ),
            'high',
          )
          await press('Enter')
          assert.equal(
            (await page.evaluate(() => window.popupFixture.read())).value,
            'high',
          )
          await expect(control).toBeFocused()
          await control.press('ArrowDown')
          await settle()
          await press('Home')
          await press('Escape')
          assert.equal(
            (await page.evaluate(() => window.popupFixture.read())).value,
            'high',
          )
          await expect(control).toBeFocused()
          await page.evaluate(() =>
            window.popupFixture.configure({ disabled: true }),
          )
          assert.equal(await control.isDisabled(), true)
        },
      )
      await record(
        'standalone Tab and Shift Tab return to the trigger tab order',
        async () => {
          await loadPage(page, `${url}?standalone=1`)
          await page.locator('[data-editor]').click()
          await settle()
          await press('Tab')
          assert.equal(
            await focused(
              page.getByRole('button', { name: 'After popup', exact: true }),
            ),
            true,
          )
          await page.locator('[data-editor]').click()
          await settle()
          await press('Shift+Tab')
          assert.equal(
            await focused(
              page.getByRole('button', { name: 'Before popup', exact: true }),
            ),
            true,
          )
          assert.equal(await page.getByRole('listbox').count(), 0)
        },
      )
      await record(
        'standalone outside clicks retain the destination focus',
        async () => {
          await loadPage(page, `${url}?standalone=1`)
          await page.locator('[data-editor]').click()
          await settle()
          const after = page.getByRole('button', {
            name: 'After popup',
            exact: true,
          })
          await after.click()
          await settle()
          assert.equal(await focused(after), true)
          assert.equal(await page.getByRole('listbox').count(), 0)
        },
      )
      await record(
        'popup pointer selection preserves the row draft without saving or scrolling the document',
        async () => {
          await start()
          await call('remember', 'R0001')
          await edit().click()
          await trigger().scrollIntoViewIfNeeded()
          const top = await page.evaluate(() => scrollY)
          await trigger().click()
          await settle()
          assert.equal(await page.evaluate(() => scrollY), top)
          assert.equal((await read()).drafts.R0001.expanded, true)
          await option('High').click()
          await settle()
          const state = await read()
          assert.equal(state.drafts.R0001.priority, 'high')
          assert.equal(state.sample[0].priority, 'normal')
          assert.equal(state.drafts.R0001.expanded, true)
          assert.equal(state.counts.requests, 0)
          assert.equal(state.identity, true)
          await expect(trigger()).toBeFocused()
          await save().click()
          await idle()
          const saved = await read()
          assert.equal(saved.sample[0].priority, 'high')
          assert.equal(saved.sent.length, 1)
          assert.deepEqual(saved.sent[0].changes, { priority: 'high' })
        },
      )
      await record(
        'popup Enter chooses a draft and Escape closes only the popup',
        async () => {
          await start()
          await edit().click()
          await trigger().press('ArrowDown')
          await settle()
          await press('End')
          await press('Enter')
          assert.equal((await read()).drafts.R0001.priority, 'high')
          assert.equal((await read()).counts.requests, 0)
          await trigger().press('ArrowUp')
          await settle()
          await press('Home')
          await press('Escape')
          assert.equal((await read()).drafts.R0001.priority, 'high')
          await expect(trigger()).toBeFocused()
          await cancel().click()
          assert.equal((await read()).sample[0].priority, 'normal')
        },
      )
      await record(
        'popup Tab reaches row actions and Shift Tab returns to the previous cell',
        async () => {
          await start()
          await edit().click()
          await trigger().press('Enter')
          await settle()
          await press('Tab')
          assert.equal(await focused(save()), true)
          assert.equal((await read()).drafts.R0001.expanded, true)
          await trigger().press('Enter')
          await settle()
          await press('Shift+Tab')
          assert.equal(
            await focused(
              root().getByRole('textbox', { name: 'Note R0001', exact: true }),
            ),
            true,
          )
        },
      )
      await record(
        'popup typeahead selects an enabled choice without submitting the row',
        async () => {
          await start()
          await edit().click()
          await trigger().press('h')
          await settle()
          assert.equal((await read()).drafts.R0001.priority, 'high')
          assert.equal((await read()).counts.requests, 0)
          await trigger().click()
          await settle()
          await press('l')
          await press('Enter')
          assert.equal((await read()).drafts.R0001.priority, 'low')
        },
      )
      await record(
        'popup disabled choices reject pointer selection',
        async () => {
          await start()
          await edit().click()
          await trigger().click()
          await settle()
          await option('Unavailable').click({ force: true })
          assert.equal((await read()).drafts.R0001.priority, 'normal')
          assert.equal(await page.getByRole('listbox').count(), 1)
          await press('Escape')
        },
      )
      await record(
        'popup blank choices use the existing Zod validation and recover in place',
        async () => {
          await start()
          await edit().click()
          await choose('No priority')
          await save().click()
          await settle()
          assert.equal((await read()).drafts.R0001.status, 'invalid')
          assert.equal((await read()).counts.requests, 0)
          assert.equal(await trigger().getAttribute('aria-invalid'), 'true')
          assert.equal(await focused(trigger()), true)
          await choose('Low')
          await save().click()
          await idle()
          assert.equal((await read()).sample[0].priority, 'low')
        },
      )
      await record(
        'popup outside-row clicks collapse editors and retain the changed draft',
        async () => {
          await start()
          await edit().click()
          await choose('High')
          await trigger().click()
          await settle()
          // The priority list can cover the next row's priority cell.
          await root()
            .getByRole('button', { name: 'Edit name R0002', exact: true })
            .click()
          await settle()
          const state = await read()
          assert.equal(state.drafts.R0001.expanded, false)
          assert.equal(state.drafts.R0001.priority, 'high')
          assert.equal(state.drafts.R0002.expanded, true)
          assert.equal(
            await focused(
              root().getByRole('textbox', { name: 'Name R0002', exact: true }),
            ),
            true,
          )
          assert.equal(await page.getByRole('listbox').count(), 0)
        },
      )
      await record(
        'popup pending saves close the popup and do not steal later focus',
        async () => {
          await start()
          await call('fault', 'hold')
          await edit().click()
          await choose('High')
          await trigger().click()
          await settle()
          await call('saveTwice', 'R0001')
          await settle()
          assert.equal(await page.getByRole('listbox').count(), 0)
          assert.equal(await trigger().isDisabled(), true)
          assert.equal((await read()).counts.requests, 1)
          await edit('R0002').click()
          await call('release')
          await idle()
          assert.equal(await focused(trigger('R0002')), true)
          assert.equal((await read()).sample[0].priority, 'high')
        },
      )
      await record(
        'popup refused saves retain the choice and allow retry',
        async () => {
          await start()
          await call('fault', 'refuse')
          await edit().click()
          await choose('High')
          await save().click()
          await idle()
          assert.equal((await read()).drafts.R0001.status, 'refused')
          assert.equal((await read()).drafts.R0001.priority, 'high')
          await call('fault', 'ok')
          await save().click()
          await idle()
          assert.equal((await read()).sample[0].priority, 'high')
        },
      )
      await record(
        'popup conflict keeps server values and the local draft separate',
        async () => {
          await start()
          await edit().click()
          await choose('High')
          await call('patch', 'R0001', {
            priority: 'low',
            revision: '9007199254740994',
          })
          await save().click()
          await idle()
          assert.equal((await read()).drafts.R0001.status, 'conflict')
          assert.equal((await read()).sample[0].priority, 'low')
          assert.equal((await read()).drafts.R0001.priority, 'high')
        },
      )
      await record(
        'popup whole-table save commits collapsed drafts once',
        async () => {
          await start(8, 'table')
          await edit().click()
          await choose('High')
          await root()
            .getByRole('button', { name: 'After table', exact: true })
            .click()
          assert.equal((await read()).drafts.R0001.expanded, false)
          await root()
            .getByRole('button', { name: 'Save all', exact: true })
            .click()
          await idle()
          assert.equal((await read()).sample[0].priority, 'high')
          assert.equal((await read()).counts.requests, 1)
        },
      )
      await record(
        'popup editing prevents filter grouping layout and view changes',
        async () => {
          await start()
          await call('viewSaveAs', 'Base')
          await settle()
          await edit().click()
          await trigger().click()
          await settle()
          await call('filter', 'priority', 'high')
          await call('grouping', ['priority'])
          await call('visibility', 'priority', false)
          await call('sorting', [{ id: 'name', desc: true }])
          assert.deepEqual((await read()).filters, [])
          assert.deepEqual((await read()).grouping, [])
          assert.deepEqual((await read()).sorting, [])
          assert.ok((await read()).visibleColumns.includes('priority'))
          assert.equal(await page.getByRole('listbox').count(), 1)
          await press('Escape')
        },
      )
      await record(
        'popup sub-table edits save only their own collection under grouped parents',
        async () => {
          await start(8, 'table')
          await call('grouping', ['priority'])
          await call('expandGroups', true)
          await root().locator('[data-subtable-toggle="R0001"]').click()
          await page.waitForFunction(
            () => window.editingFixture.childStatus('R0001') === 'ready',
          )
          const child = page.locator('[data-subtable="R0001"]')
          await edit('R0001', child).click()
          await choose('Low', 'R0001', child)
          assert.equal(
            (await call('childRead', 'R0001')).model.drafts.R0001.expanded,
            true,
          )
          await child
            .getByRole('button', { name: 'Save all', exact: true })
            .click()
          await page.waitForFunction(
            () => !window.editingFixture.childRead('R0001').model.savingAll,
          )
          await settle()
          assert.equal(
            (await call('childRead', 'R0001')).model.sample[0].priority,
            'low',
          )
          assert.equal((await read()).counts.requests, 0)
          assert.equal(
            await page.locator('[data-group] [data-editor]').count(),
            0,
          )
        },
      )
      await record(
        'popup viewport placement remains inside a narrow screen',
        async () => {
          await start()
          await withCleanup(async () => {
            await page.setViewportSize({ width: 390, height: 844 })
            await edit().click()
            await trigger().click()
            await settle()
            await settle()
            const box = await page.locator('.popup-content').boundingBox()
            assert.ok(box.x >= 0 && box.x + box.width <= 391)
            assert.ok(box.y >= 0 && box.y + box.height <= 845)
            assert.equal(
              await page.evaluate(
                () => document.documentElement.scrollWidth <= innerWidth,
              ),
              true,
            )
          }, [
            {
              name: 'popup viewport',
              close: () => page.setViewportSize({ width: 1280, height: 900 }),
            },
          ])
        },
      )
      await record(
        'popup disposal removes open portals and aborts pending row saves',
        async () => {
          await start()
          await edit().click()
          await choose('High')
          await call('fault', 'hold')
          await call('saveTwice', 'R0001')
          await call('stop')
          await settle()
          assert.equal((await call('lastCounts')).aborted, 1)
          assert.equal(await page.locator('.popup-content').count(), 0)
          assert.equal(await page.locator('[data-table-scope]').count(), 0)
          await start()
          await edit().click()
          await trigger().click()
          await settle()
          await call('stop')
          await settle()
          assert.equal(await page.locator('.popup-content').count(), 0)
        },
      )
      if (casePattern && process.env.BENCH_SCENARIOS !== '0' && !eligible.size)
        throw new Error(
          `No component cases matched ${process.env.BENCH_CASE_PATTERN}`,
        )
      if (smoke && !casePattern) {
        const skipped = browserSmokeCases.filter((name) => !eligible.has(name))
        assert.deepEqual(
          skipped,
          [],
          'Every browser-smoke case must be registered',
        )
      }
      if (workload) {
        const cdp = await page.context().newCDPSession(page)
        await cdp.send('Performance.enable')
        async function heap(name) {
          await settle()
          await cdp.send('HeapProfiler.collectGarbage')
          const metrics = Object.fromEntries(
            (await cdp.send('Performance.getMetrics')).metrics.map((x) => [
              x.name,
              x.value,
            ]),
          )
          if (!process.env.BENCH_HEAPS) return { metrics }
          await mkdir(process.env.BENCH_HEAPS, { recursive: true })
          const path = await artifactPath(
            `heaps/${name}.heapsnapshot.gz`,
            `${process.env.BENCH_HEAPS}/${name}.heapsnapshot.gz`,
          )
          const compressed = createGzip()
          // Attach the rejection handler before Chrome starts sending chunks.
          let writeError
          const written = pipeline(compressed, createWriteStream(path)).catch(
            (error) => {
              writeError = error
            },
          )
          const append = ({ chunk }) => {
            if (!writeError) compressed.write(chunk)
          }
          cdp.on('HeapProfiler.addHeapSnapshotChunk', append)
          await withCleanup(async () => {
            await cdp.send('HeapProfiler.takeHeapSnapshot', {
              reportProgress: false,
            })
          }, [
            {
              name: 'heap snapshot stream',
              close: async () => {
                cdp.off('HeapProfiler.addHeapSnapshotChunk', append)
                compressed.end()
                await written
                if (writeError) throw writeError
              },
            },
          ])
          await artifactPath(
            `heaps/${name}.heapsnapshot.gz.summary.json`,
            path + '.summary.json',
          )
          await promisify(execFile)(process.execPath, [
            fileURLToPath(
              new URL('../../bench/inspect-heap.mjs', import.meta.url),
            ),
            path,
          ])
          const summary = JSON.parse(
            await readFile(path + '.summary.json', 'utf8'),
          )
          return {
            metrics,
            sharedScrollSignal: summary.categories
              .find((category) => category.key === 'Solid plain signals')
              ?.retainingPath.some((step) =>
                step.via?.includes('@solid-primitives/scroll:prevent-scroll'),
              ),
            counts: Object.fromEntries(
              summary.categories.map((x) => [x.key, x.count]),
            ),
          }
        }
        function assertDisposed(value) {
          if (!value.counts) return
          // The ownerless scroll registry survives disposal. The heap must
          // contain exactly its one signal and no remaining component graph.
          assert.equal(
            value.counts['Solid plain signals'],
            1,
            'only the shared scroll signal survives disposal',
          )
          assert.equal(
            value.sharedScrollSignal,
            true,
            'the surviving signal belongs to the shared scroll registry',
          )
          for (const [key, count] of Object.entries(value.counts)) {
            if (
              [
                'Solid plain signals',
                'JavaScript Maps',
                'V8 allocation templates',
              ].includes(key)
            )
              continue
            assert.equal(count, 0, `${key} disposed`)
          }
        }
        if (report.cases.length) {
          report.interactionsDisposed = await heap(
            'popup-interactions-disposed',
          )
          assertDisposed(report.interactionsDisposed)
        }
        await openEditing('&size=100')
        await page.waitForFunction(() => window.editingFixture.ready())
        await settle()
        await call('remember', 'R0001')
        const counts = (await read()).counts
        const cycles = []
        report.workload = { before: counts, cycles }
        for (let i = 1; i <= 200; i++) {
          await edit().click()
          await trigger().click()
          await settle()
          await option('High').click()
          await cancel().click()
          if ([10, 100, 200].includes(i))
            cycles.push({ cycle: i, ...(await heap(`popup-${i}`)) })
        }
        const after = await read()
        report.workload.after = after.counts
        assert.equal(after.identity, true)
        assert.equal(after.counts.views, counts.views)
        assert.equal(after.counts.cells, counts.cells)
        assert.equal(after.counts.requests, 0)
        if (cycles[0].counts) {
          for (const cycle of cycles) {
            assert.equal(cycle.counts['Data records'], 100)
            assert.equal(cycle.counts['Native row views'], 100)
            assert.equal(cycle.counts['Table cells'], 600)
            for (const key of [
              'Solid store targets',
              'Solid store property signals',
              'Solid owner scopes',
              'Solid computations and effects',
              'Solid dependency links',
              'Solid plain signals',
            ])
              assert.ok(
                cycle.counts[key] > 0,
                `${key} recognized in loaded heap`,
              )
          }
          const application = (value) =>
            Object.fromEntries(
              Object.entries(value).filter(
                ([key]) =>
                  !['JavaScript Maps', 'V8 allocation templates'].includes(key),
              ),
            )
          assert.deepEqual(
            application(cycles[0].counts),
            application(cycles[1].counts),
          )
          assert.deepEqual(
            application(cycles[0].counts),
            application(cycles[2].counts),
          )
        }
        await call('stop')
        const disposed = await heap('popup-disposed')
        report.workload.disposed = disposed
        assertDisposed(disposed)
      }
      assert.deepEqual(report.errors, [])
      assert.deepEqual(report.warnings, [])
      if (captureDiagnostics) assert.deepEqual(report.diagnostics, [])
      assert.deepEqual(report.failures, [])
    } catch (error) {
      report.failure = errorText(error)
      report.failureDetails = errorDetails(error)
      report.failurePages =
        browser?.contexts().flatMap((context) =>
          context.pages().map((page) => ({
            url: page.url(),
            closed: page.isClosed(),
            frames: page
              .frames()
              .map((frame) => ({ url: frame.url(), name: frame.name() })),
          })),
        ) ?? []
    } finally {
      const failed = await finalizeReport({
        report,
        output,
        cleanup: [
          // Closing the owned browser also releases its protocol sessions.
          // Detaching a target during an interrupted navigation can stall.
          { name: 'browser', close: () => browser?.close() },
          ...[...activeDiagnostics].map((detach, index) => ({
            name: `page diagnostics ${index + 1}`,
            close: detach,
          })),
          { name: 'static server', close: () => server?.close() },
        ],
      })
      if (failed) process.exitCode = 1
    }
  },
)
