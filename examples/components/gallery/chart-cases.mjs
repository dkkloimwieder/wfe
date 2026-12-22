import { reviewPresetSchemes } from '../../shared/appearance/theme-preset-cases.ts'
import { loadPage } from '../../shared/browser/runner.mjs'
import { expect } from '@playwright/test'
import {
  chartPageIds,
  expectLargeDataCharts,
  reviewChartPage,
  reviewGeneratedDescriptions,
} from '../../shared/charts/chart-page-review.mjs'

export async function galleryChartCases({ url, record, reviewPage }) {
  await record('gallery: chart runtime loads only on chart routes', () =>
    reviewPage(async (page) => {
      const requests = []
      page.on('request', (request) => {
        const path = new URL(request.url()).pathname
        if (
          /\/(?:vendor\/charts\/|charts\/(?:BarCharts|LineCharts)\.|(?:BarCharts|LineCharts)[-.]|d3[-_])/.test(
            path,
          ) &&
          !path.endsWith('.css')
        )
          requests.push(path)
      })
      await loadPage(page, `${url}?gallery=fields`)
      await expect(
        page.locator('.gallery-preview input:not([type=hidden])').first(),
      ).toBeVisible()
      expect(requests).toEqual([])
      const chartLinks = page
        .getByRole('navigation', { name: 'Component catalog' })
        .locator('a[href*="gallery=chart-"]')
      expect(
        await chartLinks.evaluateAll((links) =>
          links.map((link) => new URL(link.href).searchParams.get('gallery')),
        ),
      ).toEqual(chartPageIds.map((id) => `chart-${id}`))
      await loadPage(page, `${url}?gallery=chart-bars`)
      await expect(
        page.getByRole('img', {
          name: 'October receipts by warehouse in units',
          exact: true,
        }),
      ).toBeVisible()
      expect(requests.length).toBeGreaterThan(0)
    }),
  )
  for (const id of chartPageIds) {
    for (const { preset, scheme } of reviewPresetSchemes) {
      await record(
        `gallery: chart-${id} ${preset} scheme ${scheme} interactions`,
        () =>
          reviewPage(async (page) => {
            await page.setViewportSize({
              width: scheme === 2 ? 390 : 1280,
              height: 1000,
            })
            await loadPage(
              page,
              `${url}?gallery=chart-${id}&preset=${preset}&scheme=${scheme}`,
            )
            await reviewChartPage(page, { id })
            if (id === 'descriptions') await reviewGeneratedDescriptions(page)
          }),
      )
    }
  }
  // Navigation must dispose each chart family, including both linked history charts.
  for (const [id, label] of [
    ['lines', 'Daily steel bearing quote candlesticks in USD'],
    ['distribution', 'Picking cycle box plot by warehouse'],
    ['parts', 'Warehouse shares of all October receipt units'],
    ['large-data', 'Sensor temperature history'],
  ]) {
    await record(
      `gallery: chart-${id} disposal closes pinned details and releases charts`,
      () =>
        reviewPage(async (page) => {
          await loadPage(page, `${url}?gallery=chart-${id}`)
          const chart = page.getByRole('img', { name: label, exact: true })
          if (id === 'large-data') await expectLargeDataCharts(page)
          else await expect(chart).toBeVisible()
          await chart.focus()
          await chart.press('ArrowRight')
          await chart.press('Enter')
          await expect(
            page.locator('.ts-chart-tooltip[data-sticky="true"]:visible'),
          ).toBeVisible()
          await page.evaluate(() => {
            window.retainedCharts = [
              ...document.querySelectorAll('.gallery-preview .ts-chart'),
            ]
          })
          const nav = page.locator('.ui-dashboard-navigation')
          const forms = nav
            .locator('details')
            .filter({ has: page.locator('summary', { hasText: /^Forms$/ }) })
          if (!(await forms.evaluate((node) => node.open)))
            await forms.locator('summary').click()
          await nav.getByRole('link', { name: 'Fields', exact: true }).click()
          await expect(
            page.locator('.gallery-preview input:not([type=hidden])').first(),
          ).toBeVisible()
          await expect(page.locator('.ts-chart-tooltip')).toHaveCount(0)
          expect(
            await page.evaluate(async () => {
              for (const surface of window.retainedCharts) {
                for (const key of ['ArrowRight', 'Enter'])
                  surface.dispatchEvent(
                    new KeyboardEvent('keydown', { key, bubbles: true }),
                  )
                for (const type of ['pointermove', 'pointerup'])
                  surface.dispatchEvent(
                    new PointerEvent(type, {
                      bubbles: true,
                      clientX: 100,
                      clientY: 100,
                    }),
                  )
              }
              window.dispatchEvent(new Event('resize'))
              await new Promise((resolve) => requestAnimationFrame(resolve))
              return (
                window.retainedCharts.every(
                  (surface) => !surface.isConnected,
                ) &&
                !document.querySelector(
                  '.gallery-preview .ts-chart, .ts-chart-tooltip',
                )
              )
            }),
          ).toBe(true)
        }),
    )
  }
}
