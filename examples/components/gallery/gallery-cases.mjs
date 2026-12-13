import {
  reviewPresetIds,
  reviewPresetSchemes,
} from '../../shared/appearance/theme-preset-cases.ts'
import { loadPage } from '../../shared/browser/runner.mjs'
import {
  cancelRemove,
  chooseSavedView,
  expectRecordLayout,
  expectRecordRows,
  expectSheetCloseFocus,
} from '../../shared/browser/record-review.mjs'
import { treeCases } from './tree-cases.mjs'
import { diagramCases } from './diagram-cases.mjs'
import { focusContextCases } from '../../shared/charts/focus-context-cases.mjs'
import { financialCases } from './financial-cases.mjs'
import { reviewChartDescriptions } from '../../shared/charts/description-review.mjs'
import { statisticsCases } from './statistics-cases.mjs'
import {
  galleryCommandCases,
  galleryCommandLinkCases,
} from './command-cases.mjs'
import { galleryThemeCases } from './theme-cases.mjs'
import { rangeCalendarCases } from './range-calendar-cases.mjs'
import { galleryChartCases } from './chart-cases.mjs'
import { reviewFocusContext } from '../../shared/charts/focus-context-review.mjs'
import { timeSeriesCases } from './time-series-cases.mjs'
import { toggleCases } from './toggle-cases.mjs'
import { sliderCases } from './slider-cases.mjs'
import { contextMenuCases } from './context-menu-cases.mjs'
import { galleryGanttCases } from './gantt-cases.mjs'
import { galleryDragCases } from './drag-cases.mjs'
import { decorationGeometryCases } from './decoration-geometry-cases.mjs'
import { iconCases } from './icon-cases.mjs'
import { inputDecorationCases } from './input-decoration-cases.mjs'
import { galleryActionCases } from './action-cases.mjs'
import { galleryTimeCases } from './time-cases.mjs'
import { galleryFormCases } from './form-cases.mjs'
import { galleryLoadingCases } from './loading-cases.mjs'
import { tableLoadMoreCases } from './table-load-more-cases.mjs'
import {
  choiceControl,
  selectValue,
} from '../../shared/controls/select-review.mjs'
import assert from 'node:assert/strict'
import { expect } from '@playwright/test'
const catalog = [
  ['blocks-tenant-admin', 'Tenant administration'],
  ['blocks-records', 'Records workspace'],
  ['blocks-dashboard', 'Platform dashboard'],
  ['blocks-tenant-admin-sidebar', 'Tenant administration (sidebar)'],
  ['blocks-records-sidebar', 'Records workspace (sidebar)'],
  ['blocks-dashboard-sidebar', 'Platform dashboard (sidebar)'],
  ['blocks-tenant-settings', 'Tenant settings'],
  ['blocks-billing', 'Billing and usage'],
  ['blocks-app-catalog', 'Application catalog'],
  ['blocks-user-detail', 'User access'],
  ['blocks-create-tenant', 'Create tenant'],
  ['blocks-integrations', 'Integrations and webhooks'],
  ['blocks-issue-tracker', 'Issue tracker'],
  ['blocks-admin-app', 'Admin application'],
  ['blocks-user-app', 'User application'],
  ['blocks-user-home', 'Member home'],
  ['blocks-user-support', 'Customer support portal'],
  ['blocks-user-account', 'Account'],
  ['blocks-user-preferences', 'Preferences'],
  ['blocks-user-notifications', 'Notifications inbox'],
  ['blocks-user-invitation', 'Invitation and onboarding'],
  ['tree', 'Tree'],
  ['workflow', 'Workflow diagrams'],
  ['erd', 'Entity relationships'],
  ['chart-financial', 'Financial and comparison charts'],
  ['chart-statistics', 'Statistical charts'],
  ['chart-descriptions', 'Chart descriptions'],
  ['chart-focus-context', 'Time-series navigation'],
  ['chart-time-series', 'Time-series charts'],
  ['chart-layers', 'Layered charts'],
  ['chart-data', 'Chart transforms'],
  ['chart-polar', 'Polar charts'],
  ['calendar-ranges', 'Calendar ranges'],
  ['toggles', 'Toggles and groups'],
  ['one-time-code', 'One-time-code input'],
  ['sliders', 'Sliders and ranges'],
  ['context-menu', 'Context menus'],
  ['themes', 'Theme boundaries'],
  ['gantt', 'Gantt'],
  ['event-calendar', 'Event calendar'],
  ['drag-and-drop', 'Drag and drop'],
  ['kanban', 'Issue board'],
  ['decoration-geometry', 'Decoration geometry'],
  ['icons', 'Icons'],
  ['input-decoration', 'Input decoration'],
  ['form-actions', 'Form actions'],
  ['repeated-fields', 'Decimal and repeated fields'],
  ['column-controls', 'Column controls and row actions'],
  ['subtables', 'Sub-tables'],
  ['everything', 'Everything form'],
  ['fields', 'Fields'],
  ['buttons', 'Buttons'],
  ['choices', 'Select and combobox'],
  ['reference-select', 'Reference select'],
  ['booleans', 'Checkbox, switch and radio'],
  ['numbers', 'Numbers'],
  ['locale-direction', 'Locale and direction'],
  ['dates', 'Date, time and datetime'],
  ['files', 'File selection'],
  ['attachments', 'Attachment previews'],
  ['image-crop', 'Image crop'],
  ['colors', 'Color picker'],
  ['tabs', 'Tabs'],
  ['breadcrumbs', 'Breadcrumbs'],
  ['step-list', 'Steps'],
  ['sidebar-links', 'Sidebar links'],
  ['contexts', 'Context switcher'],
  ['commands', 'Commands and search'],
  ['collapsible', 'Collapsible'],
  ['accordion', 'Accordion'],
  ['resizable', 'Resizable panes'],
  ['entry', 'Entry panel'],
  ['dashboard-layout', 'Dashboard layout'],
  ['overlays', 'Popover, menu and tooltip'],
  ['dialogs', 'Dialogs and confirmations'],
  ['display', 'Display and status'],
  ['toast-provider', 'Toast notifications'],
  ['avatar', 'Avatar'],
  ['hover-card', 'Hover card'],
  ['meter', 'Usage meter'],
  ['log-viewport', 'Message and log viewport'],
  ['markdown', 'Markdown viewer'],
  ['markdown-editor', 'Markdown editor'],
  ['summary-list', 'Summary list'],
  ['display-table', 'Display-only table'],
  ['table', 'Table'],
  ['table-many-columns', 'Table with many columns'],
  ['pagination', 'Pagination and header actions'],
  ['table-load-more', 'Load more rows on scroll'],
]

const applicationBlocks = new Set([
  'blocks-admin-app',
  'blocks-user-app',
  'blocks-user-home',
  'blocks-user-support',
  'blocks-user-account',
  'blocks-user-preferences',
  'blocks-user-notifications',
  'blocks-user-invitation',
])

async function openCatalogGroups(navigation) {
  await expect(navigation).toBeVisible()
  for (const section of await navigation.locator('details').all()) {
    if (!(await section.evaluate((node) => node.open)))
      await section.locator('summary').click()
  }
}

async function reviewContainedExample(target, url, id, scheme) {
  await target.setViewportSize({ width: 1280, height: 900 })
  await loadPage(target, `${url}?gallery=${id}&scheme=${scheme}`, {
    ready: () =>
      expect(
        target.locator('.gallery-example-host .gallery-preview'),
      ).toBeVisible(),
  })
  await expectContainedExample(target, id)
}

async function expectContainedExample(target, id) {
  await expect(target.getByRole('main')).toHaveCount(1)
  const localDensity = [
    'blocks-user-preferences',
    'blocks-admin-app',
    'blocks-user-app',
  ].includes(id)
  // Count the example scopes along with the gallery theme.
  const cleanReview =
    id === 'themes' &&
    (await target.locator('.gallery-shell').getAttribute('data-ui-preset')) ===
      'clean'
  const themeOwners =
    id === 'themes'
      ? cleanReview
        ? 10
        : 8
      : id === 'decoration-geometry' || localDensity
        ? 2
        : 1
  await expect(target.locator('[data-ui-theme-owner]')).toHaveCount(themeOwners)
  if (localDensity)
    await expect(
      target.locator('.gallery-preview [data-ui-theme-owner]'),
    ).toHaveCount(1)
  await expect(target.locator('iframe')).toHaveCount(0)
  assert.equal(
    await target.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
    true,
  )
}

export async function galleryCases({
  page,
  url,
  record,
  settle,
  reviewPage,
  representative,
}) {
  await record('gallery: scroll bodies contain focused field outlines', () =>
    reviewPage(async (target) => {
      for (const preset of reviewPresetIds) {
        await loadPage(
          target,
          `${url}?gallery=dialogs&preset=${preset}&scheme=2`,
        )
        // Exercise the scrollport gutter with zero inset and real overflow.
        // Keep space between the field ring and the next control.
        await target.addStyleTag({
          content: `.ui-dialog-content[role='dialog'] {
            --ui-layout-inset: 0px;
            --ui-region-gap: 0px;
            row-gap: var(--ui-gap, 8px);
            max-height: 240px;
          }`,
        })
        for (const kind of ['dialog', 'sheet']) {
          await target
            .getByRole('button', { name: `Edit in ${kind}` })
            .press('Enter')
          const overlay = target.getByRole('dialog', {
            name: 'Contact details',
          })
          for (const name of ['Contact email', 'Contact notes']) {
            const input = overlay.getByRole('textbox', { name })
            await input.focus()
            await input.evaluate((node) =>
              node.closest('[data-ui-control-surface]').scrollIntoView({
                block: 'nearest',
              }),
            )
            if (preset === 'default') {
              const { x, y, width, height } = await input.boundingBox()
              await target.mouse.move(x + width / 2, y + height / 2)
            }
            await expect(input).toBeFocused()
            await expect
              .poll(
                () =>
                  input.evaluate((node) => {
                    const frame = node.closest('[data-ui-control-surface]')
                    const body = node.closest('.ui-dialog-content')
                    const number = (value) => parseFloat(value)
                    const outline = getComputedStyle(frame)
                    const visible = body.getBoundingClientRect()
                    const left = visible.left + body.clientLeft
                    const top = visible.top + body.clientTop
                    const box = frame.getBoundingClientRect()
                    const room = [
                      box.left - left,
                      box.top - top,
                      left + body.clientWidth - box.right,
                      top + body.clientHeight - box.bottom,
                    ]
                    const outset =
                      number(outline.outlineWidth) +
                      number(outline.outlineOffset)
                    return {
                      scrolls: body.scrollHeight > body.clientHeight,
                      focusFits:
                        outline.outlineStyle !== 'none' &&
                        room.every((space) => space + 0.5 >= outset),
                    }
                  }),
                { message: `${preset} ${kind} ${name}` },
              )
              .toEqual({ scrolls: true, focusFits: true })
          }
          await target.keyboard.press('Escape')
          await expect(overlay).toBeHidden()
        }
      }
    }),
  )
  await record(
    'gallery: Clean defaults to Blue and keeps an explicit primary',
    () =>
      reviewPage(async (page) => {
        const shell = page.locator('.gallery-shell')
        await loadPage(page, `${url}?gallery=fields&preset=clean&scheme=0`)
        await expect(shell).toHaveAttribute('data-ui-mode', 'monochrome')
        await expect(shell).not.toHaveAttribute('data-ui-primary', /./)
        const usesTextColor = () =>
          shell.evaluate((node) => {
            const style = getComputedStyle(node)
            return (
              style.getPropertyValue('--ui-primary') ===
              style.getPropertyValue('--ui-text')
            )
          })
        await expect.poll(usesTextColor).toBe(true)
        const openAppearance = () =>
          page.getByRole('button', { name: 'Appearance', exact: true }).click()
        const directLink = async () => {
          const href = await page
            .getByRole('link', { name: 'Direct link' })
            .getAttribute('href')
          assert.ok(href)
          return new URL(href, url)
        }
        await openAppearance()
        const blue = page.getByRole('button', {
          name: 'Blue primary',
          exact: true,
        })
        await expect(blue).toHaveAttribute('aria-pressed', 'true')
        expect((await directLink()).searchParams.has('primary')).toBe(false)

        await blue.click()
        await expect(shell).toHaveAttribute('data-ui-primary', 'blue')
        const directBlue = await directLink()
        expect(directBlue.searchParams.get('primary')).toBe('1')
        await loadPage(page, directBlue.href)
        await expect(shell).toHaveAttribute('data-ui-mode', 'monochrome')
        await expect(shell).toHaveAttribute('data-ui-primary', 'blue')
        await expect.poll(usesTextColor).toBe(false)
        await openAppearance()
        await expect(blue).toHaveAttribute('aria-pressed', 'true')

        const neutral = page.getByRole('button', {
          name: 'Neutral primary',
          exact: true,
        })
        await neutral.click()
        await expect(shell).toHaveAttribute('data-ui-primary', 'neutral')
        await loadPage(page, (await directLink()).href)
        await expect(shell).toHaveAttribute('data-ui-primary', 'neutral')
        await openAppearance()
        await expect(neutral).toHaveAttribute('aria-pressed', 'true')
      }),
  )
  await record('gallery: loading status clears when the preview is ready', () =>
    reviewPage(async (page) => {
      const previews = /\/ComponentPreviews(?:\.tsx|-[^/]+\.js)(?:\?.*)?$/
      for (const preset of ['default', 'clean']) {
        let release
        const wait = new Promise((resolve) => {
          release = resolve
        })
        const hold = async (route) => {
          await wait
          await route.continue()
        }
        await page.route(previews, hold)
        try {
          await loadPage(page, `${url}?gallery=fields&preset=${preset}`, {
            waitUntil: 'domcontentloaded',
          })
          const caption = page.getByRole('status', { name: 'Example loading' })
          await expect(caption).toBeVisible()
          release()
          await expect(caption).toHaveCount(0)
        } finally {
          release()
          await page.unroute(previews, hold)
        }
      }
    }),
  )
  await treeCases({ url, record, reviewPage })
  await diagramCases({ url, record, reviewPage })
  for (const { preset, scheme } of reviewPresetSchemes)
    await record(`gallery: linked time range ${preset} ${scheme}`, () =>
      reviewPage(async (page) => {
        await page.setViewportSize({
          width: scheme === 2 ? 390 : 1280,
          height: 1000,
        })
        await loadPage(
          page,
          `${url}?gallery=chart-focus-context&preset=${preset}&scheme=${scheme}`,
        )
        await reviewFocusContext(page)
      }),
    )
  for (const { preset, scheme } of reviewPresetSchemes)
    await record(`gallery: chart descriptions ${preset} ${scheme}`, () =>
      reviewPage(async (page) => {
        await page.setViewportSize({
          width: scheme === 2 ? 390 : 1280,
          height: 1000,
        })
        await loadPage(
          page,
          `${url}?gallery=chart-descriptions&preset=${preset}&scheme=${scheme}`,
        )
        await reviewChartDescriptions(page)
      }),
    )
  await focusContextCases({ url, record, reviewPage })
  await financialCases({ url, record, reviewPage })
  await statisticsCases({ url, record, reviewPage })
  await timeSeriesCases({ url, record, reviewPage })
  await galleryChartCases({ url, record, reviewPage })
  await rangeCalendarCases({ url, record, reviewPage })
  await toggleCases({ url, record, reviewPage })
  await sliderCases({ url, record, reviewPage })
  await contextMenuCases({ page, url, record })
  await galleryNavigationFocusCases({ page, url, record })
  await galleryThemeCases({ page, url, record, reviewPage })
  await decorationGeometryCases({ page, url, record })
  await record(
    'gallery: Sketchy selected tabs keep their hit targets and keyboard focus',
    async () => {
      for (const scheme of [1, 2]) {
        await loadPage(
          page,
          `${url}?gallery=tabs&preset=default&scheme=${scheme}`,
        )
        const list = page.getByRole('tablist', { name: 'Record sections' })
        const tab = list.getByRole('tab', { name: 'Details', selected: true })
        const neighbor = list.getByRole('tab', { name: 'Unavailable' })
        await expect(tab).toBeVisible()
        await page.mouse.move(0, 0)
        await tab.hover()
        await page.evaluate(() => document.fonts.ready)
        // The outline has a cutout over the selected face. Check that the
        // raised decoration leaves both the selected and adjacent hit targets.
        for (const action of [tab, neighbor]) {
          await expect
            .poll(() =>
              action.evaluate((node) => {
                const { left, right, top, height } =
                  node.getBoundingClientRect()
                return [left + 2, (left + right) / 2, right - 2].every((x) =>
                  node.contains(document.elementFromPoint(x, top + height / 2)),
                )
              }),
            )
            .toBe(true)
        }
        await page.mouse.move(0, 0)
        await page.keyboard.press('Tab')
        await tab.focus()
        await expect(tab.and(page.locator(':focus-visible'))).toBeFocused()
      }
    },
  )
  await iconCases({ page, url, record })
  await inputDecorationCases({ page, url, record })
  await galleryActionCases({ page, url, record })
  await galleryDragCases({ page, url, record })
  await galleryGanttCases({ page, url, record })
  await record(
    'gallery: pagination and header actions remain application-owned',
    async () => {
      await loadPage(page, `${url}?gallery=pagination`)
      const host = page.locator('#paged-records')
      await expect(host.locator('tr[data-row]')).toHaveCount(3)
      await expect(
        host.locator('.table-workspace-summary > [role=status]'),
      ).toHaveText('3/8')
      await expect(
        page.getByText('Mock actions. No requests are sent.', { exact: true }),
      ).toHaveCount(0)
      await host
        .getByRole('button', { name: 'Create record', exact: true })
        .click()
      await expect(
        page.getByText('Create requested by the application mock.', {
          exact: true,
        }),
      ).toBeVisible()
      await host
        .getByRole('button', { name: 'Invite member', exact: true })
        .click()
      await expect(
        page.getByText('Invite requested by the application mock.', {
          exact: true,
        }),
      ).toBeVisible()
      await host.getByRole('button', { name: 'Next page', exact: true }).click()
      await expect(host.locator('tr[data-row]').first()).toHaveText('Record 4')
      await host
        .getByRole('button', { name: 'Previous page', exact: true })
        .click()
      await expect(host.locator('tr[data-row]').first()).toHaveText('Record 1')
    },
  )

  await sidebarCases({ page, url, record })
  await appearanceCases({ page, url, record })
  await galleryLoadingCases({ page, url, record })
  await galleryFormCases({ page, url, record })
  await tableLoadMoreCases({ page, url, record })
  await galleryTimeCases({ page, url, record, reviewPage, representative })
  await galleryCommandCases({ page, url, record })
  await galleryCommandLinkCases({ url, record, reviewPage })
  const preview = () => page.locator('.gallery-example-host')
  const ready = async () => {
    await expect(preview().locator('.gallery-preview')).toBeVisible()
    const navigation = page.getByRole('navigation', {
      name: 'Component catalog',
    })
    if (await navigation.isVisible()) await openCatalogGroups(navigation)
  }
  const name = () =>
    preview().getByRole('textbox', { name: 'Name', exact: true })
  await record('gallery: Sheet opens on every side at both sizes', async () => {
    await page.setViewportSize({ width: 1280, height: 900 })
    await loadPage(page, `${url}?gallery=dialogs`)
    const options = preview().getByRole('group', { name: 'Sheet options' })
    const sideControl = choiceControl(options, { name: /\bSide\b/ })
    const sizeControl = choiceControl(options, { name: /\bSize\b/ })
    for (const side of ['left', 'right', 'top', 'bottom']) {
      await selectValue(sideControl, side)
      for (const size of ['default', 'wide']) {
        await selectValue(sizeControl, size)
        const wide = size === 'wide'
        const trigger = preview().getByRole('button', {
          name: wide ? 'Open wide sheet' : 'Open sheet',
          exact: true,
        })
        await trigger.click()
        const sheet = page.getByRole('dialog', {
          name: wide ? 'Wide sheet' : 'Sheet',
          exact: true,
        })
        await expect(sheet).toBeVisible()
        await expect(sheet).toHaveAttribute('data-side', side)
        if (wide) await expect(sheet).toHaveAttribute('data-size', 'wide')
        else await expect(sheet).not.toHaveAttribute('data-size', /./)
        await page.keyboard.press('Escape')
        await expect(sheet).toBeHidden()
        await expect(trigger).toBeFocused()
      }
    }
  })
  await record(
    'gallery: table cell ranges copy in displayed order',
    async () => {
      const table = preview().getByRole('table', {
        name: 'Records',
        exact: true,
      })
      await loadPage(page, `${url}?gallery=table`, {
        ready: () => expect(table).toBeVisible({ timeout: 15_000 }),
      })
      await page
        .context()
        .grantPermissions(['clipboard-read', 'clipboard-write'], {
          origin: new URL(page.url()).origin,
        })
      const selectAndCopy = async (expected) => {
        const rows = table.locator('tr[data-row]')
        await rows.first().locator('td[data-column="id"]').click()
        await rows
          .last()
          .locator('td[data-column="status"]')
          .click({ modifiers: ['Shift'] })
        await expect(table.locator('td[data-cell-selection]')).toHaveCount(6)
        await page.keyboard.press('Control+c')
        assert.equal(
          await page.evaluate(() => navigator.clipboard.readText()),
          expected,
        )
      }
      await selectAndCopy('1\tSample record\tOpen\n2\tSecond record\tClosed')
      await table
        .getByRole('button', { name: 'Sort by Name', exact: true })
        .click()
      await table
        .getByRole('button', { name: 'Sort by Name', exact: true })
        .click()
      await expect(table.locator('tr[data-row]').first()).toHaveAttribute(
        'data-row',
        '2',
      )
      await selectAndCopy('2\tSecond record\tClosed\n1\tSample record\tOpen')
    },
  )
  await record(
    'gallery: table search is visible before a long list of column filters',
    async () => {
      await page.setViewportSize({ width: 1280, height: 900 })
      const toggle = preview().getByRole('button', { name: 'Table controls' })
      for (const preset of reviewPresetIds) {
        await loadPage(
          page,
          `${url}?gallery=table-many-columns&preset=${preset}`,
          { ready: () => expect(toggle).toBeVisible({ timeout: 15_000 }) },
        )
        await toggle.click()

        const search = preview().getByRole('searchbox', {
          name: 'Search all columns',
        })
        const lastFilter = preview()
          .getByRole('region', { name: 'Column filters' })
          .getByRole('textbox', { name: 'Unit', exact: true })
        await expect(search).toBeInViewport({ ratio: 1 })
        await expect(lastFilter).toBeVisible()
        await expect(lastFilter).not.toBeInViewport()

        const rows = preview().locator('tr[data-row]')
        await expect(rows).toHaveCount(2)
        await search.fill('REF-002')
        await expect(rows).toHaveCount(2)
        await preview().getByRole('button', { name: 'Refresh results' }).click()
        await expect(rows).toHaveCount(1)
        await expect(rows.first()).toHaveAttribute('data-row', '2')
        await lastFilter.scrollIntoViewIfNeeded()
        await expect(lastFilter).toBeInViewport({ ratio: 1 })
      }
    },
  )
  await record(
    'gallery: all examples remain contained in one accessible document across modes',
    () =>
      reviewPage(async (target, assertFocus) => {
        await target.setViewportSize({ width: 1280, height: 900 })
        const navigation = target.getByRole('navigation', {
          name: 'Component catalog',
        })
        const host = target.locator('.gallery-example-host')
        const preview = host.locator('.gallery-preview')
        for (const scheme of [1, 2]) {
          await loadPage(target, `${url}?gallery=fields&scheme=${scheme}`, {
            ready: () => expect(preview).toBeVisible(),
          })
          await openCatalogGroups(navigation)
          const destinations = new Map(
            await navigation.locator('a[href]').evaluateAll((links) =>
              links.map((link) => {
                const href = new URL(link.href)
                return [
                  link.textContent.trim(),
                  href.origin === location.origin &&
                  href.pathname === location.pathname
                    ? href.searchParams.get('gallery')
                    : href.href,
                ]
              }),
            ),
          )
          for (const [index, [id, label]] of catalog.entries()) {
            assert.equal(destinations.get(label), id, label)
            if (representative && (index % 2) + 1 !== scheme) continue
            const link = navigation.getByRole('link', {
              name: label,
              exact: true,
            })
            await link.click()
            await expect(target).toHaveURL(
              (route) => route.searchParams.get('gallery') === id,
            )
            await expect(host).toHaveAttribute('aria-label', `${label} preview`)
            await expect(preview).toBeVisible()
            await expect(link).toHaveAttribute('aria-current', 'page')
            if (!applicationBlocks.has(id))
              await expectContainedExample(target, id)
            await assertFocus()
          }
        }
      }),
  )
  for (const id of applicationBlocks) {
    await record(`gallery: ${id} stays contained across modes`, async () => {
      for (const scheme of [1, 2]) {
        await reviewPage(async (target) => {
          await reviewContainedExample(target, url, id, scheme)
          await expect(
            target.locator('.gallery-preview .blocks-page'),
          ).toBeVisible()
        })
      }
    })
  }
  await record('gallery: issue tracker page, peek and activity', () =>
    reviewPage(async (target) => {
      const button = (name, scope = target) =>
        scope.getByRole('button', { name, exact: true })
      const link = (name, scope = target) =>
        scope.getByRole('link', { name, exact: true })
      const choose = async (scope, label, value) => {
        await button(label, scope).click()
        await target.getByRole('menuitem', { name: value, exact: true }).click()
        await expect(button(label, scope)).toContainText(value)
      }
      const menu = (name) => target.getByRole('menuitem', { name, exact: true })
      const more = async (name, scope = target) => {
        await button('More', scope).click()
        await menu(name).click()
      }
      const rowLink = link('Open TKT-1150')
      const drawer = target.getByRole('dialog', {
        name: 'Invoice export stops before download',
      })
      const ticketLayout = (placement) => ({
        placement,
        regions: [
          'Description',
          'Acceptance criteria',
          'Attachments',
          'Comments',
        ],
        dateLabels: ['Created', 'First response', 'SLA due'],
      })
      const layouts = [
        [1440, 'right'],
        [390, 'above'],
      ]

      for (const preset of reviewPresetIds) {
        await target.setViewportSize({ width: 1440, height: 900 })
        await loadPage(
          target,
          `${url}?gallery=blocks-issue-tracker&preset=${preset}&scheme=2`,
        )
        const queue = target.getByRole('region', { name: 'Ticket queue' })
        const assignees = queue.locator('tbody [data-column="assignee"] button')
        await expect(assignees.first()).toContainText('Alex Morgan')
        await rowLink.click()
        await expectSheetCloseFocus(target, drawer)
        await expect(drawer.getByRole('tablist')).toHaveCount(0)
        for (const [width, placement] of layouts) {
          await target.setViewportSize({ width, height: 900 })
          await expectRecordLayout(
            drawer.locator('.record-layout'),
            ticketLayout(placement),
          )
          await expectRecordRows(drawer.locator('.record-layout'))
        }
        await more('Open page', drawer)
        await expect(drawer).toHaveCount(0)
        const layout = target.locator('.record-layout')
        await expect(
          target.getByText('TKT-1150 · Invoice export stops before download', {
            exact: true,
          }),
        ).toHaveCount(0)

        for (const [width, placement] of layouts) {
          await target.setViewportSize({ width, height: 900 })
          await expectRecordLayout(layout, ticketLayout(placement))
          await expectRecordRows(layout)
        }
        await target.setViewportSize({ width: 1440, height: 900 })
        await button('Back to Tickets').click()
        await expect(rowLink).toBeVisible()
      }

      const queue = target.getByRole('region', { name: 'Ticket queue' })
      const assignees = queue.locator('tbody [data-column="assignee"] button')
      await target
        .getByRole('button', { name: /^Change current user:/ })
        .click()
      await button('Person Jamie Rivera').click()
      await expect(assignees.first()).toContainText('Jamie Rivera')
      await expect(
        assignees.filter({ hasNotText: 'Jamie Rivera' }),
      ).toHaveCount(0)
      await chooseSavedView(queue, 'ALL OPEN System view')
      const rows = queue.locator('tbody tr[data-row]')
      const row = rows.filter({ has: rowLink })
      await choose(row, 'Priority', 'Urgent')
      await rowLink.click()
      await choose(drawer, 'Status', 'Pending customer')
      await more('Open page', drawer)
      await choose(
        target.getByRole('region', { name: 'Properties' }),
        'Assignee',
        'Robin Ellis',
      )
      await more('View activity')
      const history = target.getByRole('region', { name: 'Activity' })
      await expect(history.locator('tbody [data-column="field"]')).toHaveText([
        'Assignee',
        'Status',
        'Priority',
        'Created',
      ])
      await expect(
        history.locator('tbody [data-column="person"]').first(),
      ).toHaveText('Jamie Rivera')
      await link('Open TKT-1150', history).first().click()
      await expect(drawer).toBeVisible()
      await button('Close', drawer).click()
      await link('Tickets').click()
      await chooseSavedView(queue, 'ALL OPEN System view')
      await rows.nth(0).getByRole('checkbox').press('Space')
      await rows.nth(1).getByRole('checkbox').press('Space')
      await button('Assign', queue).click()
      await target
        .getByRole('menuitem', { name: 'Jamie Rivera', exact: true })
        .click()
      await expect(assignees.nth(0)).toContainText('Jamie Rivera')
      await expect(assignees.nth(1)).toContainText('Jamie Rivera')

      await button('New issue').click()
      const creation = target.getByRole('dialog', { name: 'New issue' })
      const title = creation.getByRole('textbox', {
        name: 'Title',
        exact: true,
      })
      await creation.getByRole('switch', { name: 'Create more' }).press('Space')
      for (const name of ['One new ticket', 'Two new tickets']) {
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
        history
          .locator('tbody [data-column="newValue"]')
          .filter({ hasText: /new ticket/ }),
      ).toHaveText(['Two new tickets', 'One new ticket'])
      await expect(
        history
          .locator('tbody [data-column="field"]')
          .filter({ hasText: 'Assignee' }),
      ).toHaveCount(3)
    }),
  )
  await record(
    'gallery: issue tracker Activity link in the Admin application',
    () =>
      reviewPage(async (target) => {
        await loadPage(
          target,
          `${url}?gallery=blocks-admin-app&ticket=TKT-1150&ticketView=page#support-tickets`,
        )
        const more = target.getByRole('button', { name: 'More', exact: true })
        await more.click()
        await target
          .getByRole('menuitem', { name: 'View activity', exact: true })
          .click()
        await expect(target).toHaveURL(
          /ticketActivity=TKT-1150#support-activity$/,
        )
        const activity = target.getByRole('region', {
          name: 'Activity',
          exact: true,
        })
        await expect(activity.locator('tbody tr[data-row]')).toHaveCount(1)
        await target.goBack()
        await expect(more).toBeVisible()
      }),
  )
  await record(
    'gallery: blocks short tables keep their title and scroll inside',
    async () => {
      async function reviewShortTable(
        scope,
        title,
        rem,
        expectOverflow = false,
      ) {
        const workspace = scope.getByRole('region', {
          name: title,
          exact: true,
        })
        const heading = workspace.locator(
          ':scope > .table-workspace-header .table-workspace-title-text',
        )
        await expect(heading).toHaveText(title)
        await expect(heading).toBeVisible()
        await expect(workspace.locator('thead th').first()).toBeAttached()
        const size = await workspace.evaluate(
          (element, rem) => ({
            actual: element.getBoundingClientRect().height,
            bound:
              rem *
              parseFloat(getComputedStyle(document.documentElement).fontSize),
          }),
          rem,
        )
        assert.ok(
          size.actual > 0 && size.actual <= size.bound,
          `${title} height ${size.actual}px exceeds ${size.bound}px`,
        )
        const scroll = await workspace
          .locator('.table-scroll')
          .evaluate((body) => {
            const before = body.scrollTop
            body.scrollTop = body.scrollHeight
            const after = body.scrollTop
            body.scrollTop = before
            return {
              overflow: body.scrollHeight > body.clientHeight,
              scrolled: after > 0,
              overflowY: getComputedStyle(body).overflowY,
            }
          })
        if (expectOverflow)
          assert.ok(scroll.overflow, `${title} rows must overflow`)
        if (scroll.overflow)
          assert.ok(
            scroll.scrolled && ['auto', 'scroll'].includes(scroll.overflowY),
            `${title} body must scroll`,
          )
      }

      for (const preset of reviewPresetIds) {
        for (const viewport of ['full', 'phone']) {
          for (const admin of [false, true]) {
            await reviewPage(async (target) => {
              await target.setViewportSize(
                viewport === 'phone'
                  ? { width: 390, height: 820 }
                  : { width: 1440, height: 900 },
              )
              const settings = `preset=${preset}&viewport=${viewport}`
              const tickets = admin
                ? 'blocks-admin-app'
                : 'blocks-issue-tracker'
              await loadPage(
                target,
                `${url}?gallery=${tickets}&${settings}&ticket=TKT-1150&ticketView=page${admin ? '#support-tickets' : ''}`,
              )
              const editor = target.locator('.record-layout')
              await editor.getByText('Logs', { exact: true }).click()
              await reviewShortTable(editor, 'Ticket logs', 12, true)
              const panel = editor.getByRole('region', {
                name: 'Attachments',
                exact: true,
              })
              const attachments = panel.getByRole('list', {
                name: 'Ticket attachments',
              })
              await expectRecordRows(editor)
              await attachments
                .getByRole('button', { name: 'request-log.txt', exact: true })
                .click()
              const fileDetails = target.getByRole('dialog', {
                name: 'request-log.txt',
              })
              await expect(
                fileDetails.getByText('text/plain', { exact: true }),
              ).toBeVisible()
              await target.keyboard.press('Escape')
              await expect(fileDetails).toHaveCount(0)
              await panel
                .getByRole('button', { name: 'Add attachment', exact: true })
                .click()
              await panel.locator('input[type="file"]').setInputFiles(
                Array.from({ length: 10 }, (_, index) => ({
                  name: `log-${index}.txt`,
                  mimeType: 'text/plain',
                  buffer: Buffer.from('Test attachment'),
                })),
              )
              await panel
                .getByRole('button', { name: 'Add internal attachments' })
                .click()
              await expect(attachments.getByRole('listitem')).toHaveCount(12)
              await expectRecordRows(editor)
              const remove = panel.getByRole('button', {
                name: 'Remove log-0.txt',
                exact: true,
              })
              await remove.locator('xpath=ancestor::li').hover()
              await expect(remove).toHaveCSS('opacity', '1')
              const file = attachments.getByRole('button', {
                name: 'log-0.txt',
                exact: true,
              })
              await cancelRemove(target, remove, file)
              await remove.click()
              await target
                .getByRole('alertdialog')
                .getByRole('button', { name: 'Remove', exact: true })
                .click()
              await expect(remove).toHaveCount(0)

              const dashboard = admin ? 'blocks-admin-app' : 'blocks-dashboard'
              await loadPage(target, `${url}?gallery=${dashboard}&${settings}`)
              const app = target.locator(
                '.gallery-preview .blocks-page[data-ui-responsive-ready]',
              )
              if (admin) {
                const nav = app.locator(':scope > .ui-dashboard-navigation')
                const toggle = app.locator(
                  ':scope > .ui-dashboard-header > .ui-dashboard-toggle',
                )
                await expect(app).toBeVisible()
                if (await toggle.isVisible()) await toggle.click()
                const link = nav.getByRole('link', {
                  name: 'Platform dashboard',
                  exact: true,
                  includeHidden: true,
                })
                const group = link.locator('xpath=ancestor::details')
                if (!(await group.evaluate((details) => details.open)))
                  await group.locator(':scope > summary').click()
                await link.click()
              }
              const main = app.locator(':scope > .ui-dashboard-main')
              await reviewShortTable(
                main,
                'Tenants needing attention',
                20,
                !admin,
              )
              await reviewShortTable(main, 'Recent deployments', 20, true)
            })
          }
        }
      }
    },
  )
  await record(
    'gallery: blocks-admin-app returns focus to its tablet navigation toggle',
    () =>
      reviewPage(async (target) => {
        await target.setViewportSize({ width: 820, height: 1180 })
        await target.emulateMedia({ forcedColors: 'active' })
        const app = target.locator('.gallery-preview .blocks-page')
        const toggle = app.getByRole('button', { name: 'Admin navigation' })
        const navigation = app.getByRole('navigation', {
          name: 'Admin navigation',
        })
        const header = app.locator(':scope > .ui-dashboard-header')
        const breadcrumbs = header.getByRole('navigation', {
          name: 'Admin location',
        })
        const account = header.getByRole('button', {
          name: /^Account menu for /,
        })
        await loadPage(
          target,
          `${url}?gallery=blocks-admin-app&viewport=tablet`,
          { ready: () => expect(account).toBeVisible({ timeout: 15_000 }) },
        )
        await expect(
          breadcrumbs.locator('button, [aria-haspopup]'),
        ).toHaveCount(0)
        await expect(
          breadcrumbs.locator('li > :not([aria-hidden])'),
        ).toHaveText(['Northwind', 'Admin application', 'Members'])
        await expect(header.getByRole('button').last()).toHaveAccessibleName(
          'Account menu for Jo Miller · Platform administrator',
        )
        await account.press('Enter')
        await target
          .getByRole('menuitemradio', { name: 'Contoso', exact: true })
          .click()
        await expect(breadcrumbs.getByRole('listitem').first()).toHaveText(
          'Contoso',
        )
        await expect(account).toBeFocused()
        await toggle.press('Enter')
        await navigation.getByRole('link').first().focus()
        await target.keyboard.press('Escape')
        await expect(navigation).toBeHidden()
        await expect(toggle).toBeFocused()
        await account.press('Enter')
        await target
          .getByRole('menuitemradio', { name: 'Customer', exact: true })
          .click()
        await expect(account).toHaveAccessibleName(
          'Account menu for Jo Miller · Customer',
        )
        await expect(account).toBeFocused()
        await account.press('Enter')
        await expect(
          target
            .getByRole('menuitemradio', { name: 'Customer', checked: true })
            .locator('[data-slot="dropdown-menu-item-indicator"] svg'),
        ).toBeVisible()
        await target.keyboard.press('Escape')
        await expect(account).toBeFocused()
      }),
  )
  await record(
    'gallery: blocks-user-app routes sections and opens ticket detail',
    () =>
      reviewPage(async (target) => {
        await target.setViewportSize({ width: 1440, height: 900 })
        await loadPage(target, `${url}?gallery=blocks-user-app`)
        const app = target.locator('.gallery-preview .blocks-page')
        const header = app.locator(':scope > .ui-dashboard-header')
        const heading = header.getByRole('heading', { level: 2 })
        const navigation = app.getByRole('navigation', {
          name: 'User navigation',
        })
        await expect(heading).toHaveText('Applications')
        await expect(
          header.getByRole('button', { name: /View as/ }),
        ).toHaveCount(0)
        for (const [name, hash] of [
          ['My tickets', 'support-my-tickets'],
          ['Notifications inbox', 'notifications-notifications-inbox'],
          ['Profile', 'account-profile'],
          ['Appearance', 'preferences-appearance'],
        ]) {
          const link = navigation.getByRole('link', { name, exact: true })
          await link.click()
          await expect(link).toHaveAttribute('aria-current', 'page')
          await expect(heading).toHaveText(name)
          await expect(target).toHaveURL(new RegExp('#' + hash + '$'))
          if (name === 'My tickets') {
            await expect(
              header.getByRole('button', { name: 'New ticket' }),
            ).toBeVisible()
            const ticket = app
              .getByRole('button', { name: /^Open TKT-/ })
              .first()
            await ticket.click()
            const sheet = target.getByRole('dialog')
            await expect(sheet).toHaveAttribute('data-size', 'wide')
            await sheet
              .getByRole('button', { name: 'Close ticket detail' })
              .click()
            await expect(sheet).toBeHidden()
            await expect(ticket).toBeFocused()
          }
        }
        await expect(
          target.getByRole('link', { name: 'Direct link' }),
        ).toHaveAttribute('href', /#preferences-appearance$/)
        await loadPage(target)
        await expect(heading).toHaveText('Appearance')
        await target.goBack()
        await expect(heading).toHaveText('Profile')
        await navigation.getByRole('link', { name: 'Recent activity' }).click()
        await expect(heading).toHaveText('Recent activity')
      }),
  )
  await record(
    'gallery: platform shell has breadcrumbs, an empty footer and collapsible catalog sections',
    async () => {
      await page.setViewportSize({ width: 1280, height: 900 })
      await loadPage(page, `${url}?gallery=fields`)
      await expect(preview().locator('.gallery-preview')).toBeVisible()
      const navigation = page.getByRole('navigation', {
        name: 'Component catalog',
      })
      const forms = navigation
        .locator('details')
        .filter({ has: page.locator('summary', { hasText: /^Forms$/ }) })
      const components = navigation
        .locator('details')
        .filter({ has: page.locator('summary', { hasText: /^Components$/ }) })
      await expect(navigation.locator('details[open]')).toHaveCount(1)
      await expect(forms).toHaveAttribute('open', '')
      await expect(page.locator('.ui-dashboard-footer')).toBeEmpty()
      await expect(page.locator('.ui-dashboard-footer')).toBeVisible()
      assert.equal(
        await navigation
          .getByRole('button', { name: 'Appearance', exact: true })
          .count(),
        0,
      )
      await name().fill('Retained section draft')
      const previewHost = await page
        .locator('.gallery-example-host')
        .elementHandle()
      await forms.locator('summary').focus()
      await page.keyboard.press('Enter')
      await expect(forms).not.toHaveAttribute('open')
      await expect(
        navigation.getByRole('link', { name: 'Fields', exact: true }),
      ).toBeHidden()
      await expect(name()).toHaveValue('Retained section draft')
      assert.equal(
        await previewHost.evaluate(
          (node) => node === document.querySelector('.gallery-example-host'),
        ),
        true,
      )
      await components.locator('summary').click()
      await navigation
        .getByRole('link', { name: 'Buttons', exact: true })
        .click()
      await expect(page).toHaveURL(/[?&]gallery=buttons(?:&|$)/)
      await page.goBack()
      await expect(forms).toHaveAttribute('open', '')
      await expect(
        page.getByRole('heading', { name: 'Fields', exact: true }),
      ).toBeFocused()
      const boundaries = await page.evaluate(() => {
        const box = (selector) =>
          document.querySelector(selector).getBoundingClientRect()
        const header = box('.ui-dashboard-header'),
          navigation = box('.ui-dashboard-navigation'),
          toolbar = box('.gallery-toolbar'),
          stage = box('.gallery-stage'),
          footer = box('.ui-dashboard-footer')
        return [
          toolbar.top - header.bottom,
          stage.top - toolbar.bottom,
          stage.left - navigation.right,
          footer.top - stage.bottom,
        ]
      })
      for (const gap of boundaries)
        assert.ok(Math.abs(gap) <= 1, `Unexpected gallery pane gap: ${gap}`)
      const footer = await page.locator('.ui-dashboard-footer').boundingBox()
      assert.ok(Math.abs(footer.y + footer.height - 900) <= 1)
      await expect(preview().locator('.gallery-preview')).toBeVisible()
      await page.setViewportSize({ width: 390, height: 844 })
      assert.equal(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth + 1,
        ),
        true,
      )
      await page
        .getByRole('button', { name: 'Components', exact: true })
        .click()
      await page.keyboard.press('Escape')
      await expect(
        page.getByRole('button', { name: 'Components', exact: true }),
      ).toBeFocused()
    },
  )
  await record(
    'gallery: every example is reachable through native links and browser history',
    async () => {
      const navigation = page.getByRole('navigation', {
        name: 'Component catalog',
      })
      const catalogLink = (name) =>
        navigation
          .getByRole('link', { name, exact: true })
          .and(navigation.locator('a[href]'))
      await page.setViewportSize({ width: 1280, height: 900 })
      await loadPage(page, `${url}?gallery=fields`)
      await ready()
      await expect(catalogLink('Fields')).toHaveAttribute(
        'aria-current',
        'page',
      )
      const historyLength = await page.evaluate(() => history.length)
      const originalHost = await page
        .locator('.gallery-example-host')
        .elementHandle()
      await page.evaluate(() => {
        window.galleryObserveModifiedClick = (event) => {
          window.galleryModifiedClick = {
            control: event.ctrlKey,
            button: event.button,
            prevented: event.defaultPrevented,
            href: event.target.closest('a')?.href,
          }
          // Observe after the gallery handler, then contain browser transport.
          event.preventDefault()
        }
        document.addEventListener('click', window.galleryObserveModifiedClick)
      })
      try {
        await catalogLink('Buttons').click({ modifiers: ['Control'] })
      } finally {
        await page.evaluate(() =>
          document.removeEventListener(
            'click',
            window.galleryObserveModifiedClick,
          ),
        )
      }
      const observed = await page.evaluate(() => window.galleryModifiedClick)
      const destination = new URL(observed.href)
      assert.deepEqual(
        { ...observed, href: undefined },
        {
          control: true,
          button: 0,
          prevented: false,
          href: undefined,
        },
      )
      assert.equal(new URL(page.url()).searchParams.get('gallery'), 'fields')
      assert.equal(await page.evaluate(() => history.length), historyLength)
      assert.equal(
        await originalHost.evaluate(
          (node) => node === document.querySelector('.gallery-example-host'),
        ),
        true,
      )
      assert.equal(destination.origin, new URL(page.url()).origin)
      assert.equal(destination.searchParams.get('gallery'), 'buttons')
      const tab = await page.context().browser().newPage()
      const diagnostics = []
      tab.on('pageerror', (error) => diagnostics.push(String(error)))
      tab.on('console', (message) => {
        if (
          ['warning', 'error'].includes(message.type()) &&
          !message.text().startsWith('[HOT_SCOPE_TIME]')
        )
          diagnostics.push(message.text())
      })
      try {
        await loadPage(tab, destination.href)
        await expect(
          tab
            .locator('.gallery-example-host')
            .getByRole('group', { name: 'primary buttons', exact: true }),
        ).toBeVisible()
        assert.deepEqual(diagnostics, [])
      } finally {
        await tab.close()
      }
      for (const [id, label] of [catalog[0], ...catalog.slice(-2)]) {
        const link = catalogLink(label)
        await link.click()
        await expect(page.locator('.gallery-example-host')).toHaveAttribute(
          'aria-label',
          `${label} preview`,
        )
        await expect(preview().locator('.gallery-preview')).toBeVisible()
        await expect(link).toHaveAttribute('aria-current', 'page')
        await expect(page).toHaveURL(
          (route) => route.searchParams.get('gallery') === id,
        )
      }
      for (const [navigate, [id, label]] of [
        [() => page.goBack(), catalog.at(-2)],
        [() => page.goForward(), catalog.at(-1)],
      ]) {
        await navigate()
        await ready()
        assert.equal(new URL(page.url()).searchParams.get('gallery'), id)
        await expect(catalogLink(label)).toHaveAttribute('aria-current', 'page')
        await expect(page.locator('.gallery-example-host')).toHaveAttribute(
          'aria-label',
          `${label} preview`,
        )
        await expect(preview().getByRole('table')).toBeVisible()
      }
      await loadPage(
        page,
        `${url}?gallery=fields&state=readonly&viewport=phone&scheme=2`,
      )
      await expect(name()).toHaveAttribute('readonly', '')
      assert.equal(
        await preview()
          .locator('.gallery-preview')
          .evaluate((node) => node.getBoundingClientRect().width),
        320,
      )
      await loadPage(page, `${url}?galleryPreview=fields`)
      await expect(
        page.getByRole('textbox', { name: 'Name', exact: true }),
      ).toHaveValue('Sample record')

      assert.equal(await page.locator('.gallery-shell').count(), 0)
      await loadPage(page, `${url}?galleryPreview=booleans&state=disabled`)
      await expect(
        page.getByRole('checkbox', { name: 'Include details', exact: true }),
      ).toBeDisabled()
    },
  )
  await record(
    'gallery: recipes interact and reused examples receive semantic state changes',
    async () => {
      await page.setViewportSize({ width: 1280, height: 900 })
      await loadPage(page, `${url}?gallery=fields`)
      await ready()
      await preview()
        .getByRole('button', { name: /^Status / })
        .click()
      await page.getByRole('option', { name: 'Closed', exact: true }).click()
      await expect(
        preview().getByRole('button', { name: /^Status / }),
      ).toContainText('Closed')
      await page
        .getByRole('link', { name: 'Date, time and datetime', exact: true })
        .click()
      await ready()
      await preview()
        .getByRole('button', { name: 'Open Date calendar', exact: true })
        .click()
      await expect(page.getByRole('grid')).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(page.getByRole('grid')).not.toBeVisible()
      await page
        .getByRole('link', { name: 'Dialogs and confirmations', exact: true })
        .click()
      await ready()
      await preview()
        .getByRole('button', { name: 'Open dialog', exact: true })
        .click()
      await expect(
        page.getByRole('dialog', { name: 'Record information' }),
      ).toBeVisible()
      await page.getByRole('button', { name: 'Dismiss', exact: true }).click()
      await expect(page.getByRole('dialog')).not.toBeVisible()
      for (const action of ['Cancel', 'Confirm']) {
        await preview()
          .getByRole('button', { name: 'Open confirmation', exact: true })
          .click()
        await expect(
          page.getByRole('alertdialog', { name: 'Confirm action' }),
        ).toBeVisible()
        await page.getByRole('button', { name: action, exact: true }).click()
        await expect(page.getByRole('alertdialog')).not.toBeVisible()
      }
      await page.getByRole('link', { name: 'Table', exact: true }).click()
      await ready()
      await preview()
        .getByRole('button', { name: 'Sort by Name', exact: true })
        .click()
      await expect(preview().locator('th[data-column="name"]')).toHaveAttribute(
        'aria-sort',
        'ascending',
      )
      const controls = preview().getByRole('button', {
        name: 'Table controls',
        exact: true,
      })
      await expect(controls).toHaveAttribute('aria-expanded', 'false')
      await controls.click()
      await expect(controls).toHaveAttribute('aria-expanded', 'true')
      await page
        .getByRole('link', { name: 'Checkbox, switch and radio', exact: true })
        .click()
      await ready()
      const check = preview().getByRole('checkbox', {
        name: 'Include details',
        exact: true,
      })
      const state = (value) =>
        page
          .getByRole('group', { name: 'Example state' })
          .getByRole('button', { name: value, exact: true })
          .click()
      await state('disabled')
      await expect(check).toBeDisabled()
      await state('readonly')
      await expect(check).toBeEnabled()
      const before = await check.isChecked()
      await preview().locator('[data-control="checkbox"]').click()
      assert.equal(await check.isChecked(), before)
      await state('invalid')
      await expect(check).toHaveAttribute('aria-invalid', 'true')
      await state('normal')
      await preview().locator('[data-control="checkbox"]').click()
      assert.equal(await check.isChecked(), !before)
      await page
        .getByRole('link', { name: 'Select and combobox', exact: true })
        .click()
      await ready()
      const select = preview().getByRole('button', {
        name: /Selected category/,
      })
      await state('disabled')
      await expect(select).toBeDisabled()
      await state('normal')
      await select.click()
      await page.getByRole('option', { name: 'Gamma', exact: true }).click()
      await expect(select).toContainText('Gamma')
    },
  )
  await record(
    'gallery: appearance, content widths and semantic states preserve drafts and nodes',
    async () => {
      await loadPage(page, `${url}?gallery=fields`)
      await ready()
      const draft = name()
      await draft.fill('Retained gallery draft')
      const retained = await draft.elementHandle()
      const previewHost = await page
        .locator('.gallery-example-host')
        .elementHandle()
      for (const state of ['disabled', 'readonly', 'invalid', 'normal']) {
        await page
          .getByRole('group', { name: 'Example state' })
          .getByRole('button', { name: state, exact: true })
          .click()
        if (state === 'disabled') await expect(draft).toBeDisabled()
        if (state === 'readonly')
          await expect(draft).toHaveAttribute('readonly', '')
        if (state === 'invalid')
          await expect(draft).toHaveAttribute('aria-invalid', 'true')
        if (state === 'normal') await expect(draft).toBeEditable()
      }
      await page
        .getByRole('button', { name: 'Appearance', exact: true })
        .click()
      await page
        .getByRole('button', { name: 'Dark surfaces', exact: true })
        .click()

      await page
        .getByRole('button', { name: 'Violet primary', exact: true })
        .click()
      await page
        .getByRole('button', { name: 'Content Surface 3', exact: true })
        .click()
      await expect(draft).toHaveValue('Retained gallery draft')
      assert.equal(
        await retained.evaluate(
          (node) => node === document.querySelector('.gallery-preview input'),
        ),
        true,
      )
      assert.equal(
        await previewHost.evaluate(
          (node) => node === document.querySelector('.gallery-example-host'),
        ),
        true,
      )
      await page
        .getByRole('button', { name: '320px panel', exact: true })
        .click()
      await expect
        .poll(() =>
          preview()
            .locator('.gallery-preview')
            .evaluate((node) => node.getBoundingClientRect().width),
        )
        .toBe(320)
      await page.goBack()
      await expect
        .poll(() =>
          preview()
            .locator('.gallery-preview')
            .evaluate((node) => node.getBoundingClientRect().width),
        )
        .toBeGreaterThan(320)
      await expect(draft).toHaveValue('Retained gallery draft')
      await page.goForward()
      await expect
        .poll(() =>
          preview()
            .locator('.gallery-preview')
            .evaluate((node) => node.getBoundingClientRect().width),
        )
        .toBe(320)
      const direct = await page
        .getByRole('link', { name: 'Direct link', exact: true })
        .getAttribute('href')
      assert.equal(new URL(direct, page.url()).searchParams.get('primary'), '4')
      await page
        .getByRole('button', { name: 'Appearance', exact: true })
        .click()
      await page.setViewportSize({ width: 320, height: 844 })
      await settle()
      assert.equal(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        true,
      )
      assert.equal(
        await preview()
          .locator('.gallery-preview')
          .evaluate((node) => node.getBoundingClientRect().width),
        320,
      )
      assert.equal(
        await page
          .locator('.gallery-stage')
          .evaluate(
            (node) => node.scrollWidth === Math.max(node.clientWidth, 320),
          ),
        true,
      )
      await page
        .getByRole('button', { name: 'Components', exact: true })
        .click()
      await page
        .getByRole('link', { name: 'File selection', exact: true })
        .click()
      await ready()
      await expect(
        page.getByRole('navigation', { name: 'Component catalog' }),
      ).not.toBeVisible()
      await expect(
        page.getByRole('heading', { name: 'File selection', exact: true }),
      ).toBeFocused()
      await page
        .getByRole('button', { name: 'Components', exact: true })
        .click()
      await page.keyboard.press('Escape')
      await expect(
        page.getByRole('button', { name: 'Components', exact: true }),
      ).toBeFocused()
      await page.setViewportSize({ width: 1280, height: 900 })
    },
  )
  await record(
    'gallery: direct examples and history have one listener owner',
    async () => {
      await page.addInitScript(() => {
        const listeners = { message: new Set(), popstate: new Set() }
        const add = window.addEventListener,
          remove = window.removeEventListener
        window.addEventListener = function (type, listener, ...rest) {
          listeners[type]?.add(listener)
          return add.call(this, type, listener, ...rest)
        }
        window.removeEventListener = function (type, listener, ...rest) {
          listeners[type]?.delete(listener)
          return remove.call(this, type, listener, ...rest)
        }
        window.galleryListenerCounts = () => ({
          message: listeners.message.size,
          popstate: listeners.popstate.size,
        })
      })
      await loadPage(page, `${url}?gallery=fields`)
      await ready()
      const counts = await page.evaluate(() => window.galleryListenerCounts())
      const retired = await name().elementHandle()
      for (const label of ['Select and combobox', 'Fields', 'Tabs', 'Fields']) {
        await page.getByRole('link', { name: label, exact: true }).click()
        await ready()
        await expect(page.locator('iframe')).toHaveCount(0)
        assert.equal(page.frames().length, 1)
      }
      assert.equal(await retired.evaluate((node) => node.isConnected), false)
      assert.deepEqual(
        await page.evaluate(() => window.galleryListenerCounts()),
        counts,
      )
      const disposed = await page.evaluate(() => {
        window.galleryFixture.stop()
        window.dispatchEvent(new Event('popstate'))
        return window.galleryListenerCounts()
      })
      assert.deepEqual(disposed, {
        message: counts.message,
        popstate: counts.popstate - 1,
      })
      await expect(page.locator('.gallery-example-host')).toHaveCount(0)
    },
  )
}

export async function galleryNavigationFocusCases({ page, url, record }) {
  for (const preset of reviewPresetIds) {
    await record(
      `gallery: ${preset} navigation restores heading focus without stealing later focus`,
      async () => {
        await page.setViewportSize({ width: 1280, height: 900 })
        await loadPage(page, `${url}?gallery=fields&preset=${preset}`)
        const everything = page.getByRole('link', {
          name: 'Everything form',
          exact: true,
        })
        await everything.click()
        await expect(
          page
            .locator('.ui-dashboard-header')
            .getByRole('heading', { name: 'Everything form', exact: true }),
        ).toBeFocused()
        await page.goBack()
        await expect(
          page
            .locator('.ui-dashboard-header')
            .getByRole('heading', { name: 'Fields', exact: true }),
        ).toBeFocused()
        await everything.evaluate((node) => node.click())
        const kept = await page.evaluate(async () => {
          await new Promise(requestAnimationFrame)
          const input = document.querySelector(
            '.gallery-example-host input:not([disabled])',
          )
          if (!(input instanceof HTMLInputElement))
            throw new Error('Expected a form input')
          input.focus()
          await new Promise(requestAnimationFrame)
          return document.activeElement === input
        })
        assert.equal(kept, true)
        await page.setViewportSize({ width: 390, height: 844 })
        await loadPage(page, `${url}?gallery=fields&preset=${preset}`)
        await page
          .getByRole('button', { name: 'Components', exact: true })
          .click()
        await page
          .getByRole('link', { name: 'Everything form', exact: true })
          .click()
        await expect(
          page.getByRole('navigation', { name: 'Component catalog' }),
        ).not.toBeVisible()
        await expect(
          page
            .locator('.ui-dashboard-header')
            .getByRole('heading', { name: 'Everything form', exact: true }),
        ).toBeFocused()
      },
    )
  }
}

async function appearanceCases({ page, url, record }) {
  await record(
    'gallery: decoration controls preserve drafts and history',
    async () => {
      // Earlier cases can fill Chromium's 50-entry history. Keep this case on
      // the instrumented page, with room to observe each committed entry.
      const session = await page.context().newCDPSession(page)
      try {
        await session.send('Page.resetNavigationHistory')
      } finally {
        await session.detach()
      }
      await page.setViewportSize({ width: 1280, height: 900 })
      await loadPage(page, `${url}?gallery=fields&preset=default`)
      const preview = page.locator('.gallery-example-host')
      const name = preview.getByRole('textbox', { name: 'Name', exact: true })
      await name.fill('Retained draft')
      await page
        .getByRole('button', { name: 'Appearance', exact: true })
        .click()
      const appearance = page.getByRole('region', { name: 'Appearance review' })
      const colorGroups = appearance.getByRole('group', {
        name: /^(Primary colors|Secondary colors|Accent colors|Neutral surfaces)$/,
      })
      await expect(colorGroups).toHaveCount(4)
      assert.deepEqual(
        await colorGroups.evaluateAll((nodes) =>
          nodes.map((node) => node.getAttribute('aria-label')),
        ),
        [
          'Primary colors',
          'Secondary colors',
          'Accent colors',
          'Neutral surfaces',
        ],
      )
      for (const name of [
        'Blue primary',
        'Dark blue secondary',
        'Yellow accent',
      ])
        await expect(
          appearance.getByRole('button', { name, exact: true }),
        ).toHaveAttribute('aria-pressed', 'true')

      const tones = appearance.getByRole('group', {
        name: 'Button tone',
        exact: true,
      })
      for (const tone of ['neutral', 'secondary', 'accent', 'primary']) {
        await tones.getByRole('button', { name: tone, exact: true }).click()
        await expect(
          appearance
            .getByRole('group', { name: 'Button variants', exact: true })
            .getByRole('button', { name: 'filled', exact: true }),
        ).toHaveAttribute('data-tone', tone)
      }

      await appearance
        .getByRole('group', { name: 'Decorative border color', exact: true })
        .getByRole('button', { name: 'accent', exact: true })
        .click()
      await expect(page.locator('.gallery-shell')).toHaveAttribute(
        'data-ui-border-color',
        'accent',
      )
      const dots = appearance.getByRole('group', {
        name: 'Dot color',
        exact: true,
      })
      await dots.getByRole('button', { name: 'accent', exact: true }).click()
      await expect(page.locator('.gallery-shell')).toHaveAttribute(
        'data-ui-dot-color',
        'accent',
      )
      await page
        .getByRole('button', { name: 'Orange secondary', exact: true })
        .click()
      await page
        .getByRole('group', { name: 'Dot color', exact: true })
        .getByRole('button', { name: 'secondary', exact: true })
        .click()
      const slider = page.getByRole('slider', { name: /Dot opacity/ })
      const before = await page.evaluate(() => ({
        length: history.length,
        url: location.href,
      }))
      await slider.evaluate((node) => {
        for (const value of ['40', '50', '65']) {
          node.value = value
          node.dispatchEvent(new Event('input', { bubbles: true }))
        }
      })
      await expect(slider).toHaveValue('65')
      assert.deepEqual(
        await page.evaluate(() => ({
          length: history.length,
          url: location.href,
        })),
        before,
      )
      await slider.dispatchEvent('change')
      await expect(page).toHaveURL(/dots=65/)
      assert.equal(await page.evaluate(() => history.length), before.length + 1)
      await expect(name).toHaveValue('Retained draft')
      await page.goBack()
      await expect(slider).toHaveValue('50')
      await expect(name).toHaveValue('Retained draft')
      await page.goForward()
      await expect(slider).toHaveValue('65')
      await page
        .getByRole('slider', { name: /Dots inside buttons/ })
        .press('Home')

      await loadPage(page)
    },
  )
}

async function sidebarCases({ page, url, record }) {
  await record(
    'gallery: sidebar edges and sections use uniform spacing',
    async () => {
      await page.setViewportSize({ width: 1280, height: 900 })
      for (const preset of reviewPresetIds) {
        await loadPage(page, `${url}?gallery=fields&preset=${preset}`)
        await page.locator('.gallery-example-host').waitFor()
        const spacing = await page
          .locator('.ui-dashboard-navigation')
          .first()
          .evaluate((rail) => {
            const frame = rail.getBoundingClientRect()
            const left = frame.left + rail.clientLeft
            const right = left + rail.clientWidth
            let previousBottom = frame.top + rail.clientTop - rail.scrollTop
            const style = getComputedStyle(rail)
            const expected = Number.parseFloat(
              style.getPropertyValue('--_ui-sidebar-gap'),
            )
            const gaps = [
              ...rail.querySelectorAll(
                ':scope > .ui-sidebar-group > .ui-section',
              ),
            ].map((section) => {
              const box = section.getBoundingClientRect()
              const gap = [
                box.left - left,
                right - box.right,
                box.top - previousBottom,
              ]
              previousBottom = box.bottom
              return gap
            })
            return {
              expected,
              gaps,
              bottom: Number.parseFloat(style.paddingBlockEnd),
            }
          })
        const detail = `${preset} ${JSON.stringify(spacing)}`
        assert.ok(spacing.expected > 0 && spacing.gaps.length > 1, detail)
        assert.ok(
          [...spacing.gaps.flat(), spacing.bottom].every(
            (gap) => Math.abs(gap - spacing.expected) < 0.5,
          ),
          detail,
        )
      }
    },
  )

  await record(
    'gallery: long sidebar labels remain readable without overflowing controls',
    async () => {
      await page.setViewportSize({ width: 1280, height: 900 })
      await loadPage(page, `${url}?gallery=fields`)
      await page.locator('.gallery-example-host').waitFor()
      const longLabel = await page
        .locator('.ui-sidebar-group')
        .first()
        .evaluate((group) => {
          group.style.inlineSize = '150px'
          const label = group.querySelector('.ui-section-label')
          label.textContent =
            'A long navigation group label that must stay on one line'
          const face = group
            .querySelector('.ui-section-control')
            .getBoundingClientRect()
          const text = label.getBoundingClientRect()
          return {
            truncated: label.scrollWidth > label.clientWidth,
            fits: text.top >= face.top && text.bottom <= face.bottom,
            fullText: label.textContent,
          }
        })
      assert.equal(longLabel.truncated, true)
      assert.equal(longLabel.fits, true)
      assert.equal(
        longLabel.fullText,
        'A long navigation group label that must stay on one line',
      )
    },
  )
  await record(
    'gallery: divider triangle toggles only on activation without a toolbar row',
    async () => {
      await page.setViewportSize({ width: 1280, height: 900 })
      await loadPage(page, `${url}?gallery=fields`)
      await expect(page.locator('.gallery-example-host')).toBeVisible()
      const toggle = page.locator('.ui-dashboard-divider-toggle')
      await expect(page.locator('.gallery-sidebar-toggle')).toHaveCount(0)

      await toggle.hover()
      await expect(toggle).toHaveAttribute('aria-expanded', 'true')
      await toggle.click()
      await expect(toggle).toHaveAttribute('aria-expanded', 'false')
      await toggle.hover()
      await expect(toggle).toHaveAttribute('aria-expanded', 'false')
      await toggle.press('Enter')
      await expect(toggle).toHaveAttribute('aria-expanded', 'true')
      await expect(toggle).toBeFocused()
      await page.setViewportSize({ width: 390, height: 844 })
      await expect(toggle).toBeHidden()
      await expect(
        page.getByRole('button', { name: 'Components', exact: true }),
      ).toBeFocused()
    },
  )

  await record(
    'gallery: text-only sidebar groups support nested navigation and compact modes',
    async () => {
      await page.setViewportSize({ width: 1280, height: 900 })
      await loadPage(page, `${url}?gallery=collapsible`)
      const fixture = page.locator('#sidebar-review')
      const groups = fixture.locator('.ui-sidebar-group[data-text-only]')
      await expect(groups).toHaveCount(2)
      await expect(groups.locator('.ui-section-icon')).toHaveCount(0)
      const reports = fixture.locator('summary').filter({ hasText: 'Reports' })
      await reports.click()
      await expect(
        fixture.getByRole('link', { name: 'Saved report' }),
      ).toBeVisible()
      await fixture.locator('#sidebar-collapse').click()
      const trigger = fixture.getByRole('button', {
        name: 'Collections',
        exact: true,
      })
      await expect(trigger).toHaveText('C')
      await expect(trigger).toHaveAttribute('title', 'Collections')
      await trigger.press('Enter')
      const flyout = page.locator('.ui-sidebar-flyout')
      await expect(
        flyout.getByRole('link', { name: 'Saved report' }),
      ).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(trigger).toBeFocused()
      await fixture.locator('#sidebar-behavior').click()
      await trigger.press('Enter')
      await expect(
        fixture.locator('summary').filter({ hasText: 'Collections' }),
      ).toBeFocused()
      await expect(
        fixture.getByRole('link', { name: 'Saved report' }),
      ).toBeVisible()
      await expect(page.locator('.ui-sidebar-flyout')).toHaveCount(0)
      await page.setViewportSize({ width: 390, height: 844 })
      const navigation = fixture.getByRole('button', {
        name: 'Navigation',
        exact: true,
      })
      await navigation.click()
      await expect(
        fixture.locator('summary').filter({ hasText: 'Collections' }),
      ).toBeVisible()
      await fixture.getByRole('link', { name: 'Saved report' }).click()
      await expect(
        fixture.getByRole('link', { name: 'Saved report' }),
      ).toBeHidden()
      await expect(fixture.locator('#sidebar-draft')).toBeVisible()
    },
  )
  await record(
    'gallery: generic sidebar retains focus across external presentation changes',
    async () => {
      await page.setViewportSize({ width: 1280, height: 900 })
      await loadPage(page, `${url}?gallery=collapsible`)
      const previewHost = page.locator('.gallery-example-host')
      const fixture = previewHost.locator('#sidebar-review')
      const destination = previewHost.locator('#sidebar-destination')
      await destination.focus()
      await previewHost
        .locator('#sidebar-collapse')
        .evaluate((node) => node.click())
      const trigger = fixture.getByRole('button', {
        name: 'Fixture pages',
        exact: true,
      })
      await expect(trigger).toBeFocused()
      const size = await trigger.evaluate((node) => ({
        width: node.getBoundingClientRect().width,
        height: node.getBoundingClientRect().height,
      }))
      assert.equal(size.width, size.height)
      const nestedWidth = await fixture.evaluate((node) => {
        const nested = document.createElement('div')
        nested.className = 'ui-dashboard'
        nested.setAttribute('data-ui', '')
        nested.setAttribute('data-has-navigation', '')
        nested.style.setProperty('--ui-navigation-width', '176px')
        node.querySelector('.ui-dashboard-main').append(nested)
        const width = getComputedStyle(nested).gridTemplateColumns.split(' ')[0]
        nested.remove()
        return width
      })
      assert.equal(nestedWidth, '176px')

      await trigger.click()
      await destination.focus()
      await previewHost
        .locator('#sidebar-behavior')
        .evaluate((node) => node.click())
      await expect(trigger).toBeFocused()
      await expect(previewHost.locator('.ui-sidebar-flyout')).toHaveCount(0)
      await trigger.press('Enter')
      await expect(fixture.locator('summary').first()).toBeFocused()
      await expect(previewHost.locator('#sidebar-draft')).toHaveValue(
        'Retained content',
      )
      await previewHost
        .locator('#sidebar-behavior')
        .evaluate((node) => node.click())
      await previewHost
        .locator('#sidebar-collapse')
        .evaluate((node) => node.click())
      await trigger.click()
      await destination.focus()
      await page.setViewportSize({ width: 390, height: 844 })
      const toggle = fixture.getByRole('button', {
        name: 'Navigation',
        exact: true,
      })
      await expect(toggle).toBeFocused()
      await expect(previewHost.locator('.ui-sidebar-flyout')).toHaveCount(0)
      await toggle.press('Enter')
      await destination.focus()
      await page.setViewportSize({ width: 1280, height: 900 })
      await expect(trigger).toBeFocused()
      await previewHost
        .locator('#sidebar-behavior')
        .evaluate((node) => node.click())
      await previewHost.locator('#sidebar-draft').evaluate((node) => {
        document.addEventListener('click', () => node.focus(), { once: true })
      })
      await trigger.click()
      await expect(previewHost.locator('#sidebar-draft')).toBeFocused()
    },
  )
  await record(
    'gallery: icon sidebar supports flyout, expansion and mobile navigation',
    async () => {
      await page.setViewportSize({ width: 1280, height: 900 })
      await loadPage(page, `${url}?gallery=fields`)
      const preview = page.locator('.gallery-example-host')
      const name = preview.getByRole('textbox', { name: 'Name', exact: true })
      await name.fill('Sidebar draft')
      const nav = page.getByRole('navigation', { name: 'Component catalog' })
      const shell = page.locator('.gallery-dashboard')
      const wide = await nav.evaluate(
        (node) => node.getBoundingClientRect().width,
      )
      await page
        .getByRole('button', { name: 'Collapse sidebar', exact: true })
        .click()
      await expect(shell).toHaveAttribute('data-navigation-collapsed', '')
      assert.ok(
        (await nav.evaluate((node) => node.getBoundingClientRect().width)) <
          wide / 2,
      )
      await expect(name).toHaveValue('Sidebar draft')
      const forms = nav.getByRole('button', { name: 'Forms', exact: true })
      await forms.press('Enter')
      const flyout = page.locator('.ui-sidebar-flyout')
      await expect(flyout).toBeVisible()
      await expect(
        flyout.getByRole('link', { name: 'Fields', exact: true }),
      ).toHaveAttribute('aria-current', 'page')
      await page.keyboard.press('Escape')
      await expect(flyout).toBeHidden()
      await expect(forms).toBeFocused()
      await forms.click()
      await page
        .getByRole('button', { name: 'Appearance', exact: true })
        .click()
      await expect(flyout).toBeHidden()
      await page
        .getByRole('group', { name: 'Icon sidebar behavior' })
        .getByRole('button', { name: 'Expand sidebar', exact: true })
        .click()
      await forms.click()
      await expect(shell).not.toHaveAttribute('data-navigation-collapsed', '')
      await expect(
        nav.locator('summary').filter({ hasText: 'Forms' }),
      ).toBeFocused()
      await expect(
        nav.getByRole('link', { name: 'Fields', exact: true }),
      ).toBeVisible()
      await expect(name).toHaveValue('Sidebar draft')
      await page
        .getByRole('button', { name: 'Open beside icons', exact: true })
        .click()
      await forms.click()
      await page.evaluate(() => {
        document.addEventListener(
          'click',
          (event) => {
            window.sidebarModifiedClick = {
              prevented: event.defaultPrevented,
              control: event.ctrlKey,
              href: event.target.closest('a')?.href,
            }
            // Observe after the application handler, then contain browser transport.
            event.preventDefault()
          },
          { once: true },
        )
      })
      await flyout
        .getByRole('link', { name: 'Numbers', exact: true })
        .click({ modifiers: ['Control'] })
      const modified = await page.evaluate(() => window.sidebarModifiedClick)
      assert.equal(modified.prevented, false)
      assert.equal(modified.control, true)
      assert.equal(
        new URL(modified.href).searchParams.get('gallery'),
        'numbers',
      )
      await expect(page).toHaveURL(/gallery=fields/)
      await expect(name).toHaveValue('Sidebar draft')
      await page.keyboard.press('Escape')
      await page.setViewportSize({ width: 390, height: 844 })
      await expect(nav).toBeHidden()
      await page
        .getByRole('button', { name: 'Components', exact: true })
        .click()
      await expect(
        nav.getByRole('link', { name: 'Fields', exact: true }),
      ).toBeVisible()
      await expect(nav.locator('[data-compact]')).toHaveCount(0)
      await nav.getByRole('link', { name: 'Numbers', exact: true }).click()
      await expect(page).toHaveURL(/gallery=numbers/)
      await expect(nav).toBeHidden()
      await page.setViewportSize({ width: 1280, height: 900 })
      await expect(shell).toHaveAttribute('data-navigation-collapsed', '')
      await expect(
        nav.getByRole('button', { name: 'Forms', exact: true }),
      ).toHaveAttribute('aria-pressed', 'true')
      await forms.click()
      await flyout.getByRole('link', { name: 'Fields', exact: true }).click()
      await expect(page).toHaveURL(/gallery=fields/)
      await expect(flyout).toBeHidden()
      await expect(
        page.getByRole('heading', { name: 'Fields', exact: true }),
      ).toBeFocused()
    },
  )
}
