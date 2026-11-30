import { reviewGantt } from '../shared/controls/gantt-review.mjs'
import { reviewDragBoard } from '../shared/controls/drag-board-review.mjs'
import {
  attachDiagnostics,
  errorDetails,
  errorText,
  finalizeReport,
  launchBrowser,
  loadPage,
  selectGroups,
  startStaticServer,
  withCleanup,
} from '../shared/browser/runner.mjs'
import { buildHydrationPair } from '../shared/browser/hydration-build.mjs'
import { reviewCompoundFields } from '../shared/controls/compound-field-review.mjs'
import { reviewContexts } from '../shared/controls/context-review.mjs'
import { reviewPagination } from '../shared/controls/pagination-review.mjs'
import { reviewTheme } from '../shared/appearance/theme-review.mjs'
import { reviewButtonLinks } from '../shared/controls/button-link-review.mjs'
import { reviewFiles } from '../shared/controls/file-review.mjs'
import { reviewResizable } from '../shared/controls/resizable-review.mjs'
import { reviewAccordion } from '../shared/controls/accordion-review.mjs'
import { reviewBreadcrumbs } from '../shared/controls/breadcrumb-review.mjs'
import { reviewTabs } from '../shared/controls/tabs-review.mjs'
import { reviewNumber } from '../shared/controls/number-review.mjs'
import { reviewCollapsible } from '../shared/controls/collapsible-review.mjs'
import {
  reviewStructuredClasses,
  reviewDynamicIds,
  reviewChoiceMetadata,
  initialClassTokens,
} from '../shared/controls/class-review.mjs'
import { reviewCssProvenance } from '../shared/controls/css-review.mjs'
import {
  choiceControl,
  selectValue,
} from '../shared/controls/select-review.mjs'
import assert from 'node:assert/strict'
import { readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { chromium, expect } from '@playwright/test'
import { withArtifactRun } from '../../scripts/artifacts.mjs'

const calendarSelector =
  '#event-calendar-hydration :is([id], [data-date], [data-event-id], [data-slot="event-calendar-more-trigger"])'
const calendarMatrixSelector =
  '[data-calendar-matrix] :is([data-slot="event-calendar-root"], [data-slot="event-calendar-date-header"], [data-slot="event-calendar-time-slot"], [data-slot="event-calendar-now-indicator"], [data-event-id], [id])'
const calendarSnapshot = `<script>
  window.serverCalendarMatrix = [...document.querySelectorAll('${calendarMatrixSelector}')].map(node => [
    node, node.id, node.getAttribute('aria-label'), node.getAttribute('data-slot-instant')
  ]);
  window.serverCalendarNodes = [...document.querySelectorAll('${calendarSelector}')];
  window.serverCalendarValues = window.serverCalendarNodes.map(node => [
    node.id, node.getAttribute('data-date'), node.getAttribute('data-event-id'), node.getAttribute('aria-label')
  ]);
  window.serverSheetHandle = document.querySelector('#adopt-sheet-content [data-slot="sheet-handle"]');
  window.serverAttachmentList = document.querySelector('[data-slot="attachment-list"]');
  window.serverCropImage = document.querySelector('[data-slot="image-crop"] img');
  window.serverLog = document.querySelector('[data-slot="log-viewport"]');
  window.serverLogFirstRow = window.serverLog.querySelector('[data-slot="log-viewport-row"]');
  window.serverMarkdownEditor = document.querySelector('#adopt-markdown-editor pre');
  window.serverMarkdownEditorValue = document.querySelector('#adopt-markdown-editor input[name="notes"]');
  window.serverMarkdownEditorHadRich = Boolean(document.querySelector('#adopt-markdown-editor [contenteditable]'));
  window.serverMarkdown = [...document.querySelectorAll('#adopt-markdown :is(h1, a, input, table)')];
  const edit = document.querySelector('#calendar-edit-hydration [data-event-id="server-edit"][tabindex="0"]');
  window.serverCalendarEditFace = edit;
  for (const code of ['Space', 'ArrowRight', 'Space'])
    edit.dispatchEvent(new KeyboardEvent('keydown', {
      bubbles: true, cancelable: true, code, key: code === 'Space' ? ' ' : code,
    }));
  window.serverCalendarEditInert =
    document.querySelector('#calendar-edit-hydration output').textContent === '0' &&
    !document.querySelector('#calendar-edit-hydration [data-calendar-preview]');
</script>`

async function reviewMarkdownEditorHydration(page) {
  const form = page.getByRole('form', { name: 'Hydrated editor form' })
  const rich = form.getByRole('textbox', { name: 'Review notes' })
  await expect(rich).toHaveAttribute('contenteditable', 'true')
  assert.deepEqual(
    await form.evaluate((node) => ({
      text: window.serverMarkdownEditor?.textContent,
      mountedOnServer: window.serverMarkdownEditorHadRich,
      keptFormValue:
        node.querySelector('input[name="notes"]') ===
        window.serverMarkdownEditorValue,
    })),
    { text: 'Draft', mountedOnServer: false, keptFormValue: true },
  )
  await rich.press('End')
  await page.keyboard.type(' note')
  await expect(form.locator('input[name="notes"]')).toHaveValue('Draft note')
  await form.evaluate((node) => node.reset())
  await expect(rich).toHaveText('Draft')
}

async function reviewMarkdownHydration(page) {
  const view = page.getByRole('region', { name: 'Hydrated agenda' })
  const sameNodes = () =>
    view.evaluate((node) => {
      const nodes = [...node.querySelectorAll('h1, a, input, table')]
      return (
        nodes.length === 4 &&
        nodes.every((child, index) => child === window.serverMarkdown[index])
      )
    })
  assert.equal(await sameNodes(), true)
  const checkbox = view.getByRole('checkbox', { name: 'Read the agenda' })
  await expect(checkbox).not.toBeChecked()
  await checkbox.press('Space')
  await expect(checkbox).toBeChecked()
  assert.equal(await sameNodes(), true)
  await expect(view.getByRole('link', { name: 'Jump' })).toHaveAttribute(
    'href',
    '#' +
      (await view.getByRole('heading', { name: 'Agenda' }).getAttribute('id')),
  )
}

async function reviewEventCalendar(page) {
  const same = await page.evaluate((selector) => {
    const current = [...document.querySelectorAll(selector)]
    return (
      current.length === window.serverCalendarNodes.length &&
      current.every(
        (node, index) =>
          window.serverCalendarNodes[index] === node &&
          JSON.stringify([
            node.id,
            node.getAttribute('data-date'),
            node.getAttribute('data-event-id'),
            node.getAttribute('aria-label'),
          ]) === JSON.stringify(window.serverCalendarValues[index]),
      )
    )
  }, calendarSelector)
  assert.ok(
    same,
    'EventCalendar adopts its dates, events, overflow counts and IDs',
  )
  assert.ok(
    await page.evaluate((selector) => {
      const current = [...document.querySelectorAll(selector)]
      return (
        current.length === window.serverCalendarMatrix.length &&
        window.serverCalendarMatrix.every(
          ([node, id, label, instant], index) =>
            current[index] === node &&
            node.id === id &&
            node.getAttribute('aria-label') === label &&
            node.getAttribute('data-slot-instant') === instant,
        )
      )
    }, calendarMatrixSelector),
    'All four views in UTC, New York and Lord Howe adopt the server nodes',
  )
  for (const [zone, daySlots, weekSlots] of [
    ['UTC', 48, 336],
    ['America/New_York', 50, 338],
    ['Australia/Lord_Howe', 47, 335],
  ]) {
    for (const view of ['month', 'week', 'day', 'agenda']) {
      const calendar = page.getByRole('region', {
        name: `${zone} ${view}`,
        exact: true,
      })
      await expect(calendar).toHaveAttribute('data-view', view)
      await expect(
        calendar.locator('[data-event-id="matrix"]:visible'),
      ).toHaveCount(1)
      if (view === 'week' || view === 'day') {
        await expect(
          calendar.locator('[data-slot="event-calendar-time-slot"]'),
        ).toHaveCount(view === 'week' ? weekSlots : daySlots)
        await expect(
          calendar.locator('[data-slot="event-calendar-now-indicator"]'),
        ).toHaveCount(1)
      }
      if (view === 'agenda')
        await expect(calendar.getByRole('listitem')).toHaveCount(1)
    }
  }
  const calendar = page.getByRole('region', { name: 'Hydrated schedule' })
  await expect(calendar.getByRole('grid')).toHaveAccessibleName('November 2026')
  await expect(calendar.locator('[aria-current="date"]')).toHaveAttribute(
    'data-date',
    '2026-11-11',
  )
  const count = page.locator('#event-calendar-range-count')
  await expect(count).toHaveText('1')
  const more = calendar.getByRole('button', {
    name: /2 more events on Thursday, November 12/,
  })
  await more.click()
  const dialog = page.getByRole('dialog', {
    name: 'Thursday, November 12, 2026',
  })
  await expect(dialog.getByRole('listitem')).toHaveCount(3)
  await page.keyboard.press('Escape')
  await expect(more).toBeFocused()
  await calendar.getByRole('button', { name: 'Next month' }).click()
  await expect(calendar.getByRole('grid')).toHaveAccessibleName('December 2026')
  await expect(count).toHaveText('2')
  assert.ok(
    await page.evaluate(
      () =>
        window.serverCalendarEditInert &&
        window.serverCalendarEditFace ===
          document.querySelector(
            '#calendar-edit-hydration [data-event-id="server-edit"][tabindex="0"]',
          ),
    ),
  )
  const edit = page.getByRole('region', { name: 'Hydrated scheduling' })
  const requests = page.locator('#calendar-edit-hydration output')
  await expect(requests).toHaveText('0')
  const move = edit.locator('[data-event-id="server-edit"][tabindex="0"]')
  await expect(
    edit.getByRole('button', { name: 'Resize start Server edit' }),
  ).toBeEnabled()
  await move.press('Space')
  await page.keyboard.press('ArrowRight')
  await expect(edit.locator('[data-calendar-preview]')).toHaveCount(2)
  await page.keyboard.press('Space')
  await expect(requests).toHaveText('1')
  await expect(edit.locator('[data-calendar-preview]')).toHaveCount(0)
}

async function reviewSheet(page, report) {
  const trigger = page.getByRole('button', { name: 'Open sheet to resize' })
  await trigger.press('Enter')
  const sheet = page.getByRole('dialog', { name: 'Hydrated record sheet' })
  const handle = sheet.getByRole('button', { name: 'Resize sheet' })
  await expect(sheet).toHaveAttribute('data-sheet-snap', '0.4')
  assert.ok(await handle.evaluate((node) => node === window.serverSheetHandle))
  await handle.press('ArrowUp')
  await expect(sheet).toHaveAttribute('data-sheet-snap', '1')
  await handle.press('Space')
  await expect(sheet).toHaveAttribute('data-sheet-snap', '0.4')
  await handle.press('Escape')
  await expect(sheet).toBeHidden()
  await expect(trigger).toBeFocused()
  report.assertions.push(
    'Hydrated Sheet adopts its server handle, changes snap and returns focus',
  )
}

await withArtifactRun(
  { suite: 'hydration', hydration: true },
  async (artifacts) => {
    const assets = fileURLToPath(
      new URL(
        process.env.BENCH_DISTRIBUTION ? '.dist-package/' : '.dist/',
        import.meta.url,
      ),
    )
    const report = {
      errors: [],
      warnings: [],
      serverWarnings: [],
      assertions: [],
    }
    let browser, server, detachDiagnostics
    const output = artifacts.reportPath
    try {
      report.groups = selectGroups({ 'shared-hydration': true })
      buildHydrationPair('examples/hydration/vite.config.ts')
      const { render } = await import(
        process.env.BENCH_DISTRIBUTION
          ? './.dist-server-package/server.js'
          : './.dist-server/server.js'
      )
      const originalWarn = console.warn
      let markup
      try {
        console.warn = (...args) => {
          report.serverWarnings.push(args.map(String).join(' '))
          originalWarn(...args)
        }
        markup = await render()
      } finally {
        console.warn = originalWarn
      }
      assert.deepEqual(report.serverWarnings, [])
      assert.match(markup, /Ada/)
      const template = await readFile(assets + 'index.html', 'utf8')
      assert.ok(
        template.includes('<!--ssr-->'),
        'Built HTML must retain the server markup placeholder',
      )
      assert.match(markup, /<a[^>]*id="button-link-outline"[^>]*>/)
      assert.match(markup, /href="#button-link-destination"/)
      assert.match(markup, /data-variant="filled"/)
      assert.match(markup, /data-tone="primary"/)
      const triggerMarkup = markup.match(
        /<button\b[^>]*\bid="adopt-trigger"[^>]*>/,
      )?.[0]
      assert.ok(triggerMarkup)
      assert.match(triggerMarkup, /data-variant="filled"/)
      assert.match(triggerMarkup, /data-tone="primary"/)
      assert.doesNotMatch(triggerMarkup, /\s(?:variant|tone)=/)
      const classMarkup = markup.match(
        /<div\b[^>]*\bid="class-root"[^>]*>/,
      )?.[0]
      assert.ok(classMarkup, 'Render the shared class fixture on the server')
      for (const token of [...initialClassTokens, 'ui-card'])
        assert.ok(classMarkup.includes(token))
      assert.doesNotMatch(
        classMarkup,
        /\[object Object\]|undefined|true|false|caller-off/,
      )
      const html = template.replace('<!--ssr-->', markup + calendarSnapshot)
      // Capture the original nodes before the deferred module attaches the client.
      await writeFile(
        assets + 'index.html',
        html.replace(
          '</body>',
          '<script>window.serverRangeDayNodes = [...document.querySelectorAll("#adopt-calendar-range [data-date]")]; window.serverRangePicker = document.getElementById("adopt-range-picker"); window.serverToggleNodes = [...document.querySelectorAll("#adopt-toggles button")]; window.serverSliderNodes = [...document.querySelectorAll("#adopt-sliders [role=slider]")]; window.serverContextMenuRegion = document.getElementById("adopt-context-menu"); window.serverCommandNodes = [...document.querySelectorAll("#command-hydration-review input, #command-hydration-review [role=listbox], #command-hydration-review [role=option], #command-hydration-review button")]; window.serverCommandRelations = [...document.querySelectorAll("#command-hydration-review input")].map(node => [node.id, node.getAttribute("aria-controls"), node.getAttribute("aria-activedescendant")]); window.serverGanttNodes = [...document.querySelectorAll("#gantt-review .ui-gantt, #gantt-review .ui-gantt-axis, #gantt-review [data-interval]")]; window.serverDragNodes = [...document.querySelectorAll("#drag-board-review [data-drag-adopt], #drag-board-review button, #drag-board-review input")]; window.serverDisplayMessageNodes = [...document.querySelectorAll("#display-messages-review [role=img], #display-messages-review [role=group], #display-messages-review [role=region], #display-messages-review [role=status], #display-messages-review button")]; window.serverCompoundNodes = [...document.querySelectorAll("#compound-field-review input, #compound-field-review [id^=compound-], #compound-field-review label")]; window.serverContextTrigger = document.querySelector(".ui-sidebar-context-trigger"); window.serverPaginationButtons = [...document.querySelectorAll("#paged-records .table-pagination button")]; window.serverSidebarIcon = document.querySelector("#sidebar-review .ui-section-icon svg"); window.serverSidebarTextSummary = document.querySelector("#sidebar-review [data-text-only] summary"); window.serverMatchingInput = document.querySelector("#adopt-matching input[role=combobox]"); window.serverGlyphNodes = [...document.querySelectorAll("#adopt-entry-actions svg, #adopt-entry-actions svg path, #adopt-entry-actions svg circle")]; window.serverEntryNodes = [...document.querySelectorAll("#adopt-entry-panel, #adopt-entry-input, #adopt-entry-actions")]; window.serverThemeNodes = [...document.querySelectorAll("#theme-consumer, #theme-name, #theme-mode, #theme-preset, #nested-theme, #nested-theme-action, #vanilla-theme, #vanilla-theme-draft, #vanilla-theme-trigger, #vanilla-nested-default, #vanilla-nested-draft, #vanilla-nested-trigger, #container-dashboard, #container-host")]; window.serverButtonLink = document.getElementById("button-link-outline"); window.serverNodes = [document.querySelector("#name"), document.querySelector("#rename"), document.querySelector("#adopt-name"), document.querySelector("#adopt-check-input"), document.querySelector("#adopt-table tbody td"), document.querySelector("#adopt-trigger"), document.querySelector("#adopt-layout-header"), document.querySelector("#adopt-layout-draft"), document.querySelector("#adopt-table .table-workspace"), document.querySelector("#adopt-table .table-workspace-controls"), ...document.querySelectorAll("#adopt-filters select, #adopt-filters input"), ...document.querySelectorAll("#adopt-extra-filters input, #adopt-extra-filters select, #adopt-extra-filters [aria-haspopup=listbox]"), ...document.querySelectorAll("#adopt-value-formats [aria-haspopup=listbox]"), ...document.querySelectorAll("#adopt-table .table-filter-actions button, #adopt-table .column-filters input")]; window.serverFileNodes = [...document.querySelectorAll("[data-file-review] input, [data-file-review] button, [data-file-review] .ui-file-input")]; window.serverResizableNodes = [...document.querySelectorAll("[data-resizable-review] .ui-resizable, [data-resizable-review] .ui-resize-handle, [data-resizable-review] input, [data-resizable-review] .table-workspace-controls, [data-resizable-review] .table-workspace-results")]; window.serverAccordionNodes = [...document.querySelectorAll("[data-accordion-review] details, [data-accordion-review] summary, [data-accordion-review] input")]; window.serverBreadcrumbNodes = [...document.querySelectorAll("#breadcrumb-review, #breadcrumb-review a, #breadcrumb-review [aria-current]")]; window.serverTabNodes = [...document.querySelectorAll("[data-tabs-review] [role=tab], [data-tabs-review] [role=tabpanel], [data-tabs-review] input")]; window.serverClassNodes = [...document.querySelectorAll("[data-class-base]")]; window.serverNumberNodes = [...document.querySelectorAll("#number-review input")]; window.serverDisclosureNodes = [...document.querySelectorAll("[data-collapsible-review] details, [data-collapsible-review] summary, [data-collapsible-review] input")];</script></body>',
        ),
      )
      if (!process.env.BENCH_URL)
        server = await startStaticServer({
          assets,
          onServerError: (error) => {
            report.serverErrors ??= []
            report.serverErrors.push(error)
          },
        })
      browser = await launchBrowser({ chromium })
      report.browser = browser.version()
      const calendarOnly = process.env.BENCH_CASE_PATTERN === 'event-calendar'
      const markdownOnly = process.env.BENCH_CASE_PATTERN === 'markdown'
      const page = await browser.newPage(
        calendarOnly ? { timezoneId: 'Asia/Tokyo' } : undefined,
      )
      detachDiagnostics = attachDiagnostics(page, report)
      if (markdownOnly) {
        await page.addInitScript(() => {
          window.markdownWindowErrors = []
          window.addEventListener(
            'error',
            (event) => {
              if (event instanceof ErrorEvent)
                window.markdownWindowErrors.push(event.message)
            },
            true,
          )
        })
      }
      let onAttachError
      await withCleanup(async () => {
        const failed = new Promise((_, reject) => {
          onAttachError = reject
          page.once('pageerror', onAttachError)
        })
        await Promise.race([
          loadPage(page, process.env.BENCH_URL ?? server.url, {
            ready: () => page.waitForSelector('html[data-hydrated="true"]'),
          }),
          failed,
        ])
      }, [
        {
          name: 'attachment error listener',
          close: () => {
            if (onAttachError) page.off('pageerror', onAttachError)
          },
        },
      ])
      if (markdownOnly) {
        await reviewMarkdownHydration(page)
        await reviewMarkdownEditorHydration(page)
        report.diagnostics = await page.evaluate(() => {
          window.hydrationFixture.dispose()
          return window.hydrationFixture.diagnostics()
        })
        await expect(page.locator('#app')).toBeEmpty()
        assert.deepEqual(
          await page.evaluate(() => window.markdownWindowErrors),
          [],
        )
        assert.deepEqual(report.diagnostics, [])
        assert.deepEqual(report.errors, [])
        assert.deepEqual(report.warnings, [])
        report.assertions.push(
          'Markdown adopts the viewer and mounts the editor after hydration',
        )
        return
      }
      await reviewSheet(page, report)
      if (process.env.BENCH_CASE_PATTERN === 'sheet') {
        assert.deepEqual(report.errors, [])
        assert.deepEqual(report.warnings, [])
        return
      }
      await reviewEventCalendar(page)
      if (!calendarOnly) await reviewMarkdownHydration(page)
      const log = page.getByRole('log', { name: 'Hydrated message history' })
      await expect(log).toHaveText('First messageSecond message')
      assert.ok(
        await log.evaluate(
          (node) =>
            node === window.serverLog &&
            node.querySelector('[data-slot="log-viewport-row"]') ===
              window.serverLogFirstRow,
        ),
      )
      const attachments = page.getByRole('group', {
        name: 'Hydrated attachments',
      })
      const crop = page.getByRole('img', { name: 'A drawing of a cat' })
      assert.ok(
        await attachments.evaluate(
          (node) => node === window.serverAttachmentList,
        ),
      )
      assert.ok(await crop.evaluate((node) => node === window.serverCropImage))
      await page.getByRole('group', { name: 'Crop area' }).press('ArrowRight')
      await expect(
        page.locator('[data-slot="image-crop-dimensions"]'),
      ).toHaveText('90 × 90 pixels at 21, 20')
      report.assertions.push(
        'EventCalendar adopts its server nodes and keeps range and overflow focus behavior',
        'The calendar event stays inert before hydration and requests edits after attachment',
        'LogViewport adopts its scroll container and rendered rows',
        'AttachmentList and ImageCrop adopt their server elements and restore crop interaction',
      )
      if (calendarOnly) {
        assert.deepEqual(report.errors, [])
        assert.deepEqual(report.warnings, [])
        return
      }
      assert.equal(
        await page.evaluate(
          () =>
            window.serverDragNodes.length > 5 &&
            window.serverDragNodes.every(
              (node, index) =>
                node.isConnected &&
                node ===
                  document.querySelectorAll(
                    '#drag-board-review [data-drag-adopt], #drag-board-review button, #drag-board-review input',
                  )[index],
            ),
        ),
        true,
        'Drag and board controls adopt server DOM',
      )
      assert.equal(
        await page.evaluate(
          () =>
            window.serverGanttNodes.length === 3 &&
            window.serverGanttNodes.every(
              (node, index) =>
                node.isConnected &&
                node ===
                  document.querySelectorAll(
                    '#gantt-review .ui-gantt, #gantt-review .ui-gantt-axis, #gantt-review [data-interval]',
                  )[index],
            ),
        ),
        true,
        'Gantt adopts its server frame, time axis and interval bar',
      )
      const commands = page.locator('#command-hydration-review')
      const commandInput = commands.getByRole('combobox', {
        name: 'Hydrated commands',
      })
      assert.equal(
        await page.evaluate(() =>
          window.serverCommandNodes.every((node) => node.isConnected),
        ),
        true,
      )
      assert.deepEqual(
        await commands
          .locator('input')
          .evaluateAll((nodes) =>
            nodes.map((node) => [
              node.id,
              node.getAttribute('aria-controls'),
              node.getAttribute('aria-activedescendant'),
            ]),
          ),
        await page.evaluate(() => window.serverCommandRelations),
      )
      await commandInput.fill('create')
      await expect(
        commands.getByRole('option', {
          name: 'Create hydrated record',
          exact: true,
        }),
      ).toBeVisible()
      await expect(commands.getByRole('option')).toHaveCount(1)
      const activeCommand = await commandInput.getAttribute(
        'aria-activedescendant',
      )
      assert.ok(activeCommand)
      assert.equal(
        await commandInput.evaluate((node) => {
          const active = document.getElementById(
            node.getAttribute('aria-activedescendant'),
          )
          return (
            active?.getAttribute('role') === 'option' &&
            active.getAttribute('aria-selected') === 'true'
          )
        }),
        true,
      )
      await commandInput.press('Enter')
      await expect(page.locator('#command-hydration-selection')).toHaveText(
        'create',
      )
      assert.equal(
        await page.evaluate(
          () => window.hydrationFixture.lifecycle.commandSelections,
        ),
        1,
      )
      const commandTrigger = commands.getByRole('button', {
        name: 'Open hydrated commands',
      })
      await commandTrigger.focus()
      await page.keyboard.press('Control+k')
      const commandDialog = page.getByRole('dialog', {
        name: 'Hydrated command palette',
      })
      await expect(commandDialog).toBeVisible()
      const paletteInput = commandDialog.getByRole('combobox', {
        name: 'Palette commands',
      })
      await expect(paletteInput).toBeFocused()
      assert.equal(
        await page.evaluate(
          () => window.hydrationFixture.lifecycle.commandOpenRequests,
        ),
        1,
      )
      await paletteInput.fill('report')
      await expect(
        commandDialog.getByRole('option', {
          name: 'Open hydrated report',
          exact: true,
        }),
      ).toBeVisible()
      await paletteInput.press('Enter')
      await expect(commandDialog).not.toBeVisible()
      await expect(commandTrigger).toBeFocused()
      assert.equal(
        await page.evaluate(
          () => window.hydrationFixture.lifecycle.commandSelections,
        ),
        2,
      )
      assert.equal(
        await page.evaluate(
          () => window.hydrationFixture.lifecycle.commandOpenRequests,
        ),
        2,
      )
      await commandTrigger.click()
      await expect(commandDialog).toBeVisible()
      await expect(paletteInput).toBeFocused()
      await paletteInput.press('Escape')
      await expect(commandDialog).not.toBeVisible()
      await expect(commandTrigger).toBeFocused()
      assert.equal(
        await page.evaluate(
          () => window.hydrationFixture.lifecycle.commandOpenRequests,
        ),
        4,
      )
      report.assertions.push(
        'Command hydrates existing input/results with stable ARIA IDs; palette shortcut and actions run once, close, and restore focus',
      )

      const contextRegion = page.getByRole('group', {
        name: 'Hydrated record',
        exact: true,
      })
      assert.equal(
        await contextRegion.evaluate(
          (node) => node === window.serverContextMenuRegion,
        ),
        true,
      )
      await contextRegion.click({ button: 'right' })
      await page
        .getByRole('menuitem', { name: 'Inspect hydrated record', exact: true })
        .click()
      await expect(page.locator('#adopt-context-actions')).toHaveText('1')
      await expect(contextRegion).toBeFocused()
      await page.keyboard.press('Shift+F10')
      await expect(
        page.getByRole('menu', {
          name: 'Hydrated record',
          exact: true,
        }),
      ).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(contextRegion).toBeFocused()
      await expect(page.locator('#adopt-context-actions')).toHaveText('1')
      report.assertions.push(
        'Context menus adopt the server region, dispatch each action once, and restore keyboard focus',
      )

      const sliderThumbs = page.locator('#adopt-sliders [role=slider]')
      assert.equal(
        await sliderThumbs.evaluateAll(
          (nodes) =>
            nodes.length === 3 &&
            nodes.every(
              (node, index) => node === window.serverSliderNodes[index],
            ),
        ),
        true,
      )
      await page
        .getByRole('slider', { name: 'Hydrated volume', exact: true })
        .press('ArrowRight')
      await expect(
        page.getByRole('slider', { name: 'Hydrated volume', exact: true }),
      ).toHaveAttribute('aria-valuenow', '31')
      await expect(page.locator('#adopt-slider-requests')).toHaveText('1')
      await page
        .getByRole('slider', { name: 'Hydrated range Minimum', exact: true })
        .press('End')
      await expect(
        page.getByRole('slider', {
          name: 'Hydrated range Maximum',
          exact: true,
        }),
      ).toHaveAttribute('aria-valuemin', '80')
      await expect(page.locator('#adopt-slider-requests')).toHaveText('2')
      report.assertions.push(
        'Sliders adopt server thumbs, preserve field names and request accepted values once',
      )

      const toggleButtons = page.locator('#adopt-toggles button')
      assert.equal(
        await toggleButtons.evaluateAll(
          (nodes) =>
            nodes.length === 3 &&
            nodes.every(
              (node, index) => node === window.serverToggleNodes[index],
            ),
        ),
        true,
      )
      await page
        .getByRole('button', { name: 'Hydrated pin', exact: true })
        .press('Space')
      await expect(
        page.getByRole('button', { name: 'Hydrated pin', exact: true }),
      ).toHaveAttribute('aria-pressed', 'true')
      await expect(page.locator('#adopt-toggle-requests')).toHaveText('1')
      const hydratedViews = page.getByRole('group', {
        name: 'Hydrated view',
        exact: true,
      })
      await hydratedViews
        .getByRole('button', { name: 'List', exact: true })
        .press('ArrowRight')
      await expect(
        hydratedViews.getByRole('button', { name: 'Board', exact: true }),
      ).toBeFocused()
      await hydratedViews
        .getByRole('button', { name: 'Board', exact: true })
        .press('Enter')
      await expect(
        hydratedViews.getByRole('button', { name: 'Board', exact: true }),
      ).toHaveAttribute('aria-pressed', 'true')
      await expect(page.locator('#adopt-toggle-requests')).toHaveText('2')
      report.assertions.push(
        'Toggles adopt server buttons, keep roving focus and emit accepted changes once',
      )

      const rangeDays = page.locator('#adopt-calendar-range [data-date]')
      assert.equal(
        await rangeDays.evaluateAll(
          (nodes) =>
            nodes.length > 0 &&
            nodes.every(
              (node, index) => node === window.serverRangeDayNodes[index],
            ),
        ),
        true,
      )
      await page
        .locator('#adopt-calendar-range [data-date="2026-01-10"]')
        .click()
      await expect(
        page.locator('#adopt-calendar-range [aria-selected="true"]'),
      ).toHaveCount(6)
      await expect(page.locator('#adopt-range-requests')).toHaveText('1')
      const rangePicker = page.getByRole('button', {
        name: /^Hydrated booking/,
      })
      assert.equal(
        await rangePicker.evaluate((node) => node === window.serverRangePicker),
        true,
      )
      await rangePicker.click()
      const rangeDialog = page.getByRole('dialog', {
        name: 'Hydrated booking calendar',
        exact: true,
      })
      await rangeDialog.locator('[data-date="2026-01-15"]').click()
      await expect(rangeDialog).toBeVisible()
      await rangeDialog.locator('[data-date="2026-01-20"]').click()
      await expect(rangeDialog).toHaveCount(0)
      await expect(rangePicker).toBeFocused()
      await expect(page.locator('#adopt-range-requests')).toHaveText('3')
      assert.deepEqual(
        await page
          .locator('#adopt-range-form')
          .evaluate((node) => new FormData(node).getAll('window')),
        ['2026-01-15', '2026-01-20'],
      )
      report.assertions.push(
        'Calendar ranges adopt server days and picker trigger, request each endpoint once and restore focus after acceptance',
      )

      await reviewGantt(page)
      report.assertions.push(
        'Gantt retains server bars, accepts controlled selection and keyboard edits, and cancels gestures on disposal',
      )
      await reviewDragBoard(page)
      report.assertions.push(
        'Drag scopes and controlled board adopt SSR nodes and accept hydrated menu requests; keyboard cancellation keeps the accepted order',
      )
      assert.equal(
        await page.evaluate(
          () =>
            window.serverPaginationButtons.length >= 3 &&
            window.serverPaginationButtons.every((node) => node.isConnected),
        ),
        true,
        'Pagination adopts server-rendered controls',
      )
      assert.equal(
        await page.evaluate(
          () =>
            window.serverCompoundNodes.length > 5 &&
            window.serverCompoundNodes.every(
              (node, index) =>
                node.isConnected &&
                node ===
                  document.querySelectorAll(
                    '#compound-field-review input, #compound-field-review [id^=compound-], #compound-field-review label',
                  )[index],
            ),
        ),
        true,
        'Compound fields adopt their server targets and labels',
      )
      await reviewCompoundFields(page)
      report.assertions.push(
        'Compound fields inherit state, retain SSR targets, preserve named values and release native handlers',
      )
      assert.match(markup, /Desconocido/)
      assert.match(markup, /Cerrar aviso/)
      assert.equal(
        await page.evaluate(
          () =>
            window.serverDisplayMessageNodes.length === 6 &&
            window.serverDisplayMessageNodes.every(
              (node, index) =>
                node ===
                document.querySelectorAll(
                  '#display-messages-review [role=img], #display-messages-review [role=group], #display-messages-review [role=region], #display-messages-review [role=status], #display-messages-review button',
                )[index],
            ),
        ),
        true,
      )
      const messages = page.locator('#display-messages-review')
      await messages
        .getByRole('button', { name: 'Translate display messages' })
        .click()
      await expect(messages.getByRole('img', { name: 'Oui' })).toBeVisible()
      await expect(
        messages.getByRole('group', { name: 'Caller label' }),
      ).toContainText('InconnuVide')
      await messages.getByRole('button', { name: 'Fermer avis' }).focus()
      await page.keyboard.press('Escape')
      await expect(messages.getByRole('status')).toHaveCount(0)
      report.assertions.push(
        'Display messages preserve server nodes and localized dismissal after hydration',
      )
      await reviewPagination(page, 'hydration')
      report.assertions.push(
        'Hydrated pagination retains controls and accepted application pages',
      )
      assert.equal(
        await page.evaluate(
          () =>
            Boolean(
              window.serverSidebarIcon && window.serverSidebarTextSummary,
            ) &&
            window.serverSidebarIcon ===
              document.querySelector('#sidebar-review .ui-section-icon svg') &&
            window.serverSidebarTextSummary ===
              document.querySelector(
                '#sidebar-review [data-text-only] summary',
              ),
        ),
        true,
        'Sidebar groups hydrate their original icon and text-only summary',
      )
      assert.equal(
        await page.evaluate(
          () =>
            window.serverEntryNodes.length === 3 &&
            window.serverEntryNodes.every(
              (node) => node === document.getElementById(node.id),
            ),
        ),
        true,
      )
      assert.equal(
        await page.evaluate(() => {
          const nodes = [
            ...document.querySelectorAll(
              '#adopt-entry-actions svg, #adopt-entry-actions svg path, #adopt-entry-actions svg circle',
            ),
          ]
          return (
            nodes.length === 3 &&
            nodes.every(
              (node, index) =>
                node === window.serverGlyphNodes[index] &&
                node.namespaceURI === 'http://www.w3.org/2000/svg',
            )
          )
        }),
        true,
        'Expanded icons retain original SVG geometry during hydration',
      )
      await page
        .getByLabel('Entry draft', { exact: true })
        .fill('Preserved entry')
      await expect(page.getByLabel('Entry draft', { exact: true })).toHaveValue(
        'Preserved entry',
      )
      report.assertions.push(
        'EntryPanel preserves server nodes and editable content during hydration',
      )
      assert.equal(
        await page.evaluate(
          () =>
            Boolean(window.serverMatchingInput) &&
            window.serverMatchingInput ===
              document.querySelector('#adopt-matching input[role=combobox]'),
        ),
        true,
      )
      await page.locator('#adopt-matching input[role=combobox]').fill('gm')
      const matchingListId = await page
        .locator('#adopt-matching input[role=combobox]')
        .getAttribute('aria-controls')
      assert.ok(matchingListId)
      await expect(
        page.locator(`[id="${matchingListId}"]`).getByRole('option'),
      ).toHaveText(['Green Meadow', 'Gamma', 'Gamma Ray'])
      await page.locator('#adopt-matching input[role=combobox]').press('Escape')
      report.assertions.push(
        'Hydrated fuzzy combobox retains its input and ranks typed matches',
      )
      report.cssProvenance = await reviewCssProvenance(
        page,
        process.env.BENCH_URL ?? server.url,
      )
      assert.equal(
        await page.evaluate(() =>
          window.serverDisclosureNodes.every(
            (node, index) =>
              node ===
              document.querySelectorAll(
                '[data-collapsible-review] details, [data-collapsible-review] summary, [data-collapsible-review] input',
              )[index],
          ),
        ),
        true,
      )
      assert.equal(
        await page.evaluate(() =>
          window.serverNumberNodes.every(
            (node, index) =>
              node === document.querySelectorAll('#number-review input')[index],
          ),
        ),
        true,
      )
      assert.equal(
        await page.evaluate(
          () =>
            window.serverTabNodes.length > 0 &&
            window.serverTabNodes.every(
              (node, index) =>
                node ===
                document.querySelectorAll(
                  '[data-tabs-review] [role=tab], [data-tabs-review] [role=tabpanel], [data-tabs-review] input',
                )[index],
            ),
        ),
        true,
      )
      assert.equal(
        await page.evaluate(
          () =>
            window.serverBreadcrumbNodes.length === 3 &&
            window.serverBreadcrumbNodes.every(
              (node, index) =>
                node ===
                document.querySelectorAll(
                  '#breadcrumb-review, #breadcrumb-review a, #breadcrumb-review [aria-current]',
                )[index],
            ),
        ),
        true,
      )
      assert.equal(
        await page.evaluate(
          () =>
            window.serverAccordionNodes.length > 0 &&
            window.serverAccordionNodes.every(
              (node, index) =>
                node ===
                document.querySelectorAll(
                  '[data-accordion-review] details, [data-accordion-review] summary, [data-accordion-review] input',
                )[index],
            ),
        ),
        true,
      )
      assert.equal(
        await page.evaluate(
          () =>
            window.serverResizableNodes.length > 0 &&
            window.serverResizableNodes.every(
              (node, index) =>
                node ===
                document.querySelectorAll(
                  '[data-resizable-review] .ui-resizable, [data-resizable-review] .ui-resize-handle, [data-resizable-review] input, [data-resizable-review] .table-workspace-controls, [data-resizable-review] .table-workspace-results',
                )[index],
            ),
        ),
        true,
      )
      assert.equal(
        await page.evaluate(
          () =>
            window.serverFileNodes.length > 0 &&
            window.serverFileNodes.every(
              (node, index) =>
                node ===
                document.querySelectorAll(
                  '[data-file-review] input, [data-file-review] button, [data-file-review] .ui-file-input',
                )[index],
            ),
        ),
        true,
      )
      assert.equal(
        await page.evaluate(
          () =>
            window.serverButtonLink ===
            document.getElementById('button-link-outline'),
        ),
        true,
      )
      assert.equal(
        await page.evaluate(
          () =>
            window.serverContextTrigger ===
            document.querySelector('.ui-sidebar-context-trigger'),
        ),
        true,
      )
      await reviewContexts(page)
      report.assertions.push(
        'Context selection, parent requests, menu replacement and compact focus survive hydration',
      )
      await reviewButtonLinks(page)
      report.assertions.push(
        'Button links retain server nodes, shared appearance and native navigation',
      )
      await reviewFiles(page, 'hydration')
      report.assertions.push(
        'File selection retains server fields and attaches native picker, drop, validity and reset behavior',
      )
      await reviewResizable(page, 'hydration')
      report.assertions.push(
        'Resizable retains server panes, fields and table nodes across pointer/keyboard sizing and responsive layouts',
      )
      await reviewAccordion(page, 'hydration')
      report.assertions.push(
        'Accordion retains server nodes, drafts, grouped selection and native keyboard behavior',
      )
      await reviewBreadcrumbs(page, 'hydration')
      report.assertions.push(
        'Breadcrumbs preserves navigation, links and current-page nodes during hydration',
      )
      await reviewTabs(page, 'hydration')
      report.assertions.push(
        'Tabs preserves server nodes, labels, selection, keyboard and panel lifetimes',
      )
      await reviewNumber(page, 'hydration')
      report.assertions.push(
        'NumberInput preserves server nodes, finite canonical values, native validity, incomplete drafts and controlled echoes',
      )
      await reviewCollapsible(page, 'hydration')
      report.assertions.push(
        'Collapsible preserves server nodes, keyboard control, focus and retained drafts without callback echoes',
      )
      await reviewStructuredClasses(
        page,
        (value) =>
          page.evaluate(
            (value) => window.hydrationFixture.classes.configure(value),
            value,
          ),
        (enabled, nested) =>
          page.evaluate(
            ({ enabled, nested }) =>
              window.hydrationFixture.classes.configureMap(enabled, nested),
            { enabled, nested },
          ),
      )
      await reviewDynamicIds(page, (suffix) =>
        page.evaluate(
          (suffix) => window.hydrationFixture.classes.configureIds(suffix),
          suffix,
        ),
      )
      assert.equal(
        await page.evaluate(() =>
          window.serverClassNodes.every(
            (node, index) =>
              node === document.querySelectorAll('[data-class-base]')[index],
          ),
        ),
        true,
      )
      await reviewChoiceMetadata(page, (next) =>
        page.evaluate(
          (next) => window.hydrationFixture.classes.configureMetadata(next),
          next,
        ),
      )
      report.assertions.push(
        'Structured classes survive server rendering, hydration and reactive changes without replacing server nodes',
      )
      await expect(page.locator('#adopt-trigger')).toHaveAttribute(
        'data-variant',
        'filled',
      )
      await expect(page.locator('#adopt-trigger')).toHaveAttribute(
        'data-tone',
        'primary',
      )
      await reviewTheme(page, { hydrated: true })
      report.assertions.push(
        'Public Theme retains server nodes, inherits sizing, owns portals and updates mode',
      )
      const sidebarDraft = await page.locator('#sidebar-draft').elementHandle()
      await page.locator('#sidebar-destination').focus()
      await page
        .locator('#sidebar-review .ui-dashboard-divider-toggle')
        .evaluate((node) => node.click())
      const sidebarIcon = page
        .locator('#sidebar-review')
        .getByRole('button', { name: 'Fixture pages', exact: true })
      await expect(sidebarIcon).toBeFocused()
      await sidebarIcon.press('Enter')
      await expect(page.locator('.ui-sidebar-flyout')).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(sidebarIcon).toBeFocused()
      assert.equal(
        await sidebarDraft.evaluate(
          (node) => node === document.getElementById('sidebar-draft'),
        ),
        true,
      )
      const textSidebar = page
        .locator('#sidebar-review')
        .getByRole('button', { name: 'Collections', exact: true })
      await expect(textSidebar).toHaveText('C')
      await textSidebar.press('Enter')
      await page.locator('.ui-sidebar-flyout summary').click()
      await expect(
        page
          .locator('.ui-sidebar-flyout')
          .getByRole('link', { name: 'Saved report' }),
      ).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(textSidebar).toBeFocused()
      report.assertions.push(
        'Sidebar groups attach icon and popup behavior while retaining the content owner',
      )
      await page.setViewportSize({ width: 390, height: 800 })
      const navigationToggle = page
        .locator('#adopt-layout-header')
        .locator('..')
        .getByRole('button', {
          name: 'Navigation',
          exact: true,
        })
      await navigationToggle.press('Enter')
      await page
        .getByRole('navigation', { name: 'Primary navigation', exact: true })
        .getByRole('textbox', { name: 'Navigation draft', exact: true })
        .fill('Hydrated draft')
      await page.keyboard.press('Escape')
      await expect(navigationToggle).toBeFocused()
      const controlsToggle = page.locator('#adopt-table').getByRole('button', {
        name: 'Table controls',
        exact: true,
      })
      await controlsToggle.press('Enter')
      const controlsClose = page.locator('#adopt-table').getByRole('button', {
        name: 'Close table controls',
        exact: true,
      })
      await expect(controlsClose).toBeVisible()
      await controlsClose.focus()
      await page.keyboard.press('Escape')
      await expect(controlsToggle).toBeFocused()
      report.assertions.push(
        'Table controls retain their server nodes and attach drawer keyboard behavior',
      )
      await page.setViewportSize({ width: 1280, height: 900 })
      const desktopControls = page.locator('#adopt-table').getByRole('button', {
        name: 'Table controls',
        exact: true,
      })
      const controlsPane = page.locator(
        '#adopt-table .table-workspace-controls',
      )
      await expect(desktopControls).toHaveAttribute('aria-expanded', 'true')
      await desktopControls.press('Enter')
      await expect(controlsPane).toBeHidden()
      await expect(desktopControls).toBeFocused()
      await desktopControls.press('Space')
      await expect(controlsPane).toBeVisible()
      report.assertions.push(
        'The hydrated desktop controls collapse and reopen without replacing server nodes',
      )
      assert.equal(
        await page.locator('#adopt-layout-draft').inputValue(),
        'Hydrated draft',
      )
      report.assertions.push(
        'Dashboard header and navigation retain server nodes and attach keyboard behavior across narrow and desktop layouts',
      )
      assert.equal(await page.locator('#name').textContent(), 'Ada')
      assert.equal(
        await page.evaluate(() =>
          window.serverNodes.every(
            (node) =>
              node !== null &&
              node.isConnected &&
              document.getElementById('app').contains(node),
          ),
        ),
        true,
      )
      report.assertions.push(
        'Client attachment preserves native cell and button nodes and initial values',
      )
      await expect(
        page
          .locator('#adopt-formatted-boolean')
          .getByRole('img', { name: 'No', exact: true }),
      ).toHaveCount(1)
      await selectValue(
        choiceControl(page, { name: 'Hydrated boolean format', exact: true }),
        'boolean-text',
      )
      await selectValue(
        choiceControl(page, { name: 'Hydrated date format', exact: true }),
        'date-long',
      )
      await selectValue(
        choiceControl(page, { name: 'Hydrated number format', exact: true }),
        'number-decimal',
      )
      const pendingName = page
        .locator('#adopt-table')
        .getByRole('textbox', { name: 'Name', exact: true })
      const applyTable = page.locator('#adopt-table').getByRole('button', {
        name: 'Refresh results',
        exact: true,
      })
      await pendingName.fill('pending')
      await expect(page.locator('#applied-table-filters')).toHaveText('')
      assert.equal(
        await page.evaluate(
          () => window.hydrationFixture.lifecycle.applyChanges,
        ),
        0,
      )
      await applyTable.press('Enter')
      await expect(page.locator('#applied-table-filters')).toHaveText('pending')
      await expect(applyTable).toBeEnabled()
      assert.equal(
        await page.evaluate(
          () => window.hydrationFixture.lifecycle.applyChanges,
        ),
        1,
      )
      await applyTable.press('Enter')
      assert.equal(
        await page.evaluate(
          () => window.hydrationFixture.lifecycle.applyChanges,
        ),
        2,
      )
      await expect(page.locator('#applied-table-filters')).toHaveText('pending')
      report.assertions.push(
        'Hydrated server-owned filters remain pending until one Apply callback accepts their criteria',
      )
      await expect(page.locator('#adopt-formatted-boolean')).toHaveText('No')
      await expect(page.locator('#adopt-formatted-date')).toHaveText(
        'February 29, 2024',
      )
      await expect(page.locator('#adopt-formatted-number')).toHaveText('0.00')
      assert.equal(
        await page.evaluate(
          () => window.hydrationFixture.lifecycle.formatChanges,
        ),
        3,
      )
      report.assertions.push(
        'Formatting preserves server controls and applies display choices after hydration',
      )
      const booleanFilter = page.getByRole('checkbox', {
        name: 'Active filter',
        exact: true,
      })
      const dateStart = page.getByLabel('Created start', { exact: true })
      const dateEnd = page.getByLabel('Created end', { exact: true })
      await expect(booleanFilter).toHaveAttribute('aria-checked', 'false')
      await expect(dateStart).toHaveValue('2026-01-01')
      await expect(dateEnd).toHaveValue('2026-01-02')
      await booleanFilter.press('Space')
      await booleanFilter.press('Space')
      await booleanFilter.press('Space')
      await booleanFilter.press('Space')
      await dateStart.fill('2026-01-02')
      await page
        .getByRole('button', { name: 'Clear created end', exact: true })
        .click()
      await expect(dateEnd).toBeFocused()
      await expect(page.locator('#filter-values')).toHaveText('|2026-01-02|')
      assert.equal(
        await page.evaluate(
          () => window.hydrationFixture.lifecycle.filterChanges,
        ),
        6,
      )
      report.assertions.push(
        'Boolean and date filters preserve server controls and attach one listener per interaction',
      )
      const textMatch = page.getByRole('textbox', {
        name: 'Hydrated text',
        exact: true,
      })
      const statusMatch = page
        .getByRole('button', {
          name: /^Hydrated status(?:\s|$)/,
        })
        .and(page.locator(':not([data-ui-text="system"])'))
      const minimum = page.getByRole('textbox', {
        name: 'Hydrated amount minimum',
        exact: true,
      })
      await expect(textMatch).toHaveValue('Ada')
      await expect(statusMatch).toHaveText('Open')
      await expect(minimum).toHaveValue('0')
      await textMatch.fill('Grace')
      await minimum.fill('-3.25')
      await statusMatch.click()
      await page.getByRole('option', { name: 'Closed', exact: true }).click()
      await page.keyboard.press('Escape')
      await expect(statusMatch).toBeFocused()
      const values = JSON.parse(
        await page.locator('#extra-filter-values').textContent(),
      )
      assert.deepEqual(values, [
        { operator: 'contains', value: 'Grace' },
        { operator: 'in', values: ['Open', 'Closed'] },
        { operator: 'between', min: -3.25, max: 12.5 },
      ])
      assert.equal(
        await page.evaluate(
          () => window.hydrationFixture.lifecycle.filterChanges,
        ),
        9,
      )
      report.assertions.push(
        'Text, multiple choices, and numeric filters retain server controls and apply each change once',
      )
      await expect(page.locator('#rename')).toHaveAttribute(
        'data-variant',
        'filled',
      )
      await expect(page.locator('#rename')).toHaveAttribute(
        'data-tone',
        'primary',
      )
      await page.locator('#rename').click()
      await expect(page.locator('#rename')).toHaveAttribute(
        'data-tone',
        'neutral',
      )
      await expect(page.locator('#rename')).toHaveAttribute(
        'data-variant',
        'inverted',
      )
      await page.waitForFunction(
        () => document.getElementById('name').textContent === 'Grace',
      )
      assert.equal(
        await page.evaluate(() =>
          window.serverNodes.every(
            (node) =>
              node !== null &&
              node.isConnected &&
              document.getElementById('app').contains(node),
          ),
        ),
        true,
      )
      report.assertions.push('Hydrated event updates existing native cells')
      const nameInput = page.locator('#adopt-name').and(
        page.getByRole('textbox', {
          name: 'Record name',
          exact: true,
        }),
      )
      const checkbox = page.getByRole('checkbox', {
        name: 'Include record',
        exact: true,
      })
      const table = page.locator('#adopt-table tbody')
      await expect(nameInput).toHaveValue('Grace')
      await expect(checkbox).toBeChecked()
      await expect(table).toContainText('Grace')
      assert.equal(
        await nameInput.getAttribute('aria-describedby'),
        'adopt-help',
      )
      await page.evaluate(() =>
        window.hydrationFixture.configure({
          name: 'Parent update',
          checked: false,
        }),
      )
      await expect(nameInput).toHaveValue('Parent update')
      await expect(checkbox).not.toBeChecked()
      await expect(table).toContainText('Parent update')
      await nameInput.fill('Keyboard value')
      await checkbox.focus()
      await page.keyboard.press('Space')
      await expect(checkbox).toBeChecked()
      await expect(table).toContainText('Keyboard value')
      assert.equal(
        await page.evaluate(() => window.hydrationFixture.lifecycle.changes),
        2,
      )
      await page
        .getByRole('button', { name: 'View record', exact: true })
        .focus()
      await page.keyboard.press('Enter')
      const dialog = page.getByRole('dialog', {
        name: 'Record preview',
        exact: true,
      })
      await expect(dialog).toBeVisible()
      await expect(dialog).toContainText('Keyboard value')
      await expect(page.locator('#adopt-trigger')).toHaveAttribute(
        'data-variant',
        'inverted',
      )
      await expect(
        dialog.getByRole('button', { name: 'Dismiss', exact: true }),
      ).toHaveAttribute('data-variant', 'ghost')
      await expect(
        dialog.getByRole('button', { name: 'Dismiss', exact: true }),
      ).toHaveAttribute('data-tone', 'primary')
      await page.keyboard.press('Escape')
      await expect(dialog).not.toBeVisible()
      await expect(
        page.getByRole('button', { name: 'View record', exact: true }),
      ).toBeFocused()
      assert.equal(
        await page.evaluate(() =>
          window.serverNodes.every((node) => node?.isConnected),
        ),
        true,
      )
      report.assertions.push(
        'Public fields, checkbox and Table retain server nodes, accept parent updates, and attach one listener per interaction',
      )
      report.assertions.push(
        'Hydrated dialog opens from Enter, closes from Escape, and restores trigger focus',
      )
      await pendingName.fill('discarded pending criteria')
      await expect(applyTable).toBeEnabled()
      await page
        .getByRole('button', { name: 'View record', exact: true })
        .click()
      await expect(dialog).toBeVisible()

      const cleanup = await page.evaluate(async () => {
        const fixture = window.hydrationFixture
        const filesBefore = fixture.lifecycle.files.read()
        const resizableBefore = fixture.lifecycle.resizable.read()
        const accordionBefore = fixture.lifecycle.accordion.read()
        const numberBefore = fixture.lifecycle.number.read()
        const disclosureBefore = fixture.lifecycle.collapsible.read()
        const commandsBefore = [
          fixture.lifecycle.commandSelections,
          fixture.lifecycle.commandOpenRequests,
        ]
        fixture.dispose()
        document.dispatchEvent(
          new KeyboardEvent('keydown', {
            key: 'k',
            ctrlKey: true,
            bubbles: true,
            cancelable: true,
          }),
        )
        for (const node of window.serverCommandNodes) {
          node.click()
          node.dispatchEvent(
            new KeyboardEvent('keydown', {
              key: 'Enter',
              bubbles: true,
              cancelable: true,
            }),
          )
        }
        for (const node of window.serverFileNodes) {
          if (node.tagName === 'BUTTON' && node.type === 'button') node.click()
          node.dispatchEvent(new Event('change', { bubbles: true }))
        }
        for (const node of window.serverResizableNodes) {
          node.dispatchEvent(
            new KeyboardEvent('keydown', { key: 'End', bubbles: true }),
          )
          node.dispatchEvent(
            new PointerEvent('pointermove', {
              pointerId: 1,
              clientX: 500,
              buttons: 1,
              bubbles: true,
            }),
          )
        }
        window.dispatchEvent(new Event('blur'))
        for (const node of window.serverAccordionNodes) {
          node.click()
          node.dispatchEvent(new Event('toggle'))
          node.dispatchEvent(
            new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }),
          )
        }
        for (const node of window.serverNumberNodes) {
          node.value = '88'
          node.dispatchEvent(new InputEvent('input', { bubbles: true }))
          node.dispatchEvent(new FocusEvent('blur'))
          node.dispatchEvent(
            new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
          )
        }
        for (const node of window.serverDisclosureNodes) {
          node.click()
          node.dispatchEvent(new Event('toggle'))
        }
        const reads = fixture.lifecycle.reads
        const changes = fixture.lifecycle.changes
        const filterChanges = fixture.lifecycle.filterChanges
        const formatChanges = fixture.lifecycle.formatChanges
        const applyChanges = fixture.lifecycle.applyChanges
        fixture.lifecycle.rename('After disposal')
        window.serverNodes[1].click()
        window.serverNodes[2].value = 'Detached input'
        window.serverNodes[2].dispatchEvent(
          new Event('input', { bubbles: true }),
        )
        window.serverNodes[3].click()
        window.serverNodes[5].click()
        window.serverNodes[10].value = 'true'
        window.serverNodes[10].dispatchEvent(
          new Event('change', { bubbles: true }),
        )
        window.serverNodes[11].value = '2026-02-01'
        window.serverNodes[11].dispatchEvent(
          new Event('input', { bubbles: true }),
        )
        window.serverNodes[23].click()
        window.serverNodes[24].value = 'detached draft'
        window.serverNodes[24].dispatchEvent(
          new Event('input', { bubbles: true }),
        )
        for (const node of window.serverNodes.slice(20))
          node.dispatchEvent(new Event('change', { bubbles: true }))
        for (const node of window.serverNodes.slice(13))
          node.dispatchEvent(new Event('input', { bubbles: true }))
        await new Promise((done) =>
          requestAnimationFrame(() => requestAnimationFrame(done)),
        )
        return {
          commandsBefore,
          commandsAfter: [
            fixture.lifecycle.commandSelections,
            fixture.lifecycle.commandOpenRequests,
          ],
          filesBefore,
          filesAfter: fixture.lifecycle.files.read(),
          resizableBefore,
          resizableAfter: fixture.lifecycle.resizable.read(),
          accordionBefore,
          accordionAfter: fixture.lifecycle.accordion.read(),
          numberBefore,
          numberAfter: fixture.lifecycle.number.read(),
          disclosureBefore,
          disclosureAfter: fixture.lifecycle.collapsible.read(),
          cleanups: fixture.lifecycle.cleanups,
          reads,
          afterReads: fixture.lifecycle.reads,
          filterChanges,
          afterFilterChanges: fixture.lifecycle.filterChanges,
          formatChanges,
          afterFormatChanges: fixture.lifecycle.formatChanges,
          applyChanges,
          afterApplyChanges: fixture.lifecycle.applyChanges,
          changes,
          afterChanges: fixture.lifecycle.changes,
          portals: document.querySelectorAll('.ui-dialog-portal').length,
          blocked: document.querySelectorAll(
            '[inert], [aria-hidden="true"]:not(svg):not(path)',
          ).length,
          pointerEvents: document.body.style.pointerEvents,
          remainingNodes: document.querySelectorAll('#name, #rename').length,
          diagnostics: fixture.diagnostics(),
        }
      })
      assert.deepEqual(cleanup.commandsAfter, cleanup.commandsBefore)
      report.assertions.push(
        'Command disposal removes shortcut ownership and detached actions cannot run',
      )
      assert.deepEqual(cleanup.filesAfter, cleanup.filesBefore)
      assert.deepEqual(cleanup.resizableAfter, cleanup.resizableBefore)
      assert.deepEqual(
        cleanup.accordionAfter.requests,
        cleanup.accordionBefore.requests,
      )
      assert.deepEqual(
        cleanup.accordionAfter.multipleRequests,
        cleanup.accordionBefore.multipleRequests,
      )
      assert.equal(cleanup.accordionAfter.cleanups, 1)
      assert.deepEqual(cleanup.numberAfter, cleanup.numberBefore)
      assert.deepEqual(cleanup.disclosureAfter, cleanup.disclosureBefore)
      assert.equal(cleanup.cleanups, 1)
      assert.equal(cleanup.remainingNodes, 0)
      assert.equal(cleanup.afterReads, cleanup.reads)
      assert.equal(cleanup.afterChanges, cleanup.changes)
      assert.equal(cleanup.afterFilterChanges, cleanup.filterChanges)
      assert.equal(cleanup.afterFormatChanges, cleanup.formatChanges)
      assert.equal(cleanup.afterApplyChanges, cleanup.applyChanges)
      assert.equal(cleanup.portals, 0)
      assert.equal(cleanup.blocked, 0)
      assert.equal(cleanup.pointerEvents, '')
      assert.deepEqual(cleanup.diagnostics, [])
      report.diagnostics = cleanup.diagnostics
      report.assertions.push(
        'Hydrated scope disposal stops cell reads after state changes or detached clicks; host removes markup',
      )
      assert.deepEqual(report.errors, [])
      assert.deepEqual(report.warnings, [])
    } catch (error) {
      report.failure = errorText(error)
      report.failureDetails = errorDetails(error)
    } finally {
      const failed = await finalizeReport({
        report,
        output,
        cleanup: [
          { name: 'browser', close: () => browser?.close() },
          { name: 'diagnostic listeners', close: () => detachDiagnostics?.() },
          { name: 'static server', close: () => server?.close() },
        ],
      })
      if (failed) process.exitCode = 1
    }
  },
)
