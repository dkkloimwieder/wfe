import { reviewPresetIds } from '../../shared/appearance/theme-preset-cases.ts'
import { loadPage } from '../../shared/browser/runner.mjs'
import { expect } from '@playwright/test'
import { reviewChartGrammar } from '../../shared/charts/grammar-review.mjs'

export function readLayerPaint(root) {
  const marks = (chart) =>
    [
      ...chart.querySelectorAll(
        '[data-ts-key="marks"] [data-ts-key]:is(path, rect, circle, line)',
      ),
    ].map((mark) => {
      const { fill, fillOpacity, stroke, strokeOpacity } =
        getComputedStyle(mark)
      const layer = mark.dataset.tsKey.split(':', 1)[0]
      return [layer, mark.localName, fill, fillOpacity, stroke, strokeOpacity]
    })
  return [...root.querySelectorAll('[data-layer-paint]')].map((pair) => ({
    fields: Number(pair.dataset.layerPaint),
    palette: pair.dataset.palette === 'true',
    released: marks(pair.querySelector('[aria-label="Released layer paint"]')),
    current: marks(pair.querySelector('[aria-label="Current layer paint"]')),
  }))
}

export async function galleryChartCases({ url, record, reviewPage }) {
  await record(
    'gallery: generated layer paint matches v0.0.14 in the older presets',
    () =>
      reviewPage(async (page) => {
        for (const preset of reviewPresetIds.filter((id) => id !== 'clean')) {
          for (const scheme of [1, 2]) {
            await loadPage(
              page,
              `${url}?gallery=chart-descriptions&galleryLayerPaint=1&preset=${preset}&scheme=${scheme}`,
            )
            await expect(
              page.locator('[data-layer-paint] svg.ts-chart'),
            ).toHaveCount(12)
            const cases = await page
              .locator('.gallery-preview')
              .evaluate(readLayerPaint)
            expect(
              cases.map(({ fields, palette }) => [fields, palette]),
            ).toEqual([
              [1, false],
              [1, true],
              [2, false],
              [2, true],
              [3, false],
              [3, true],
            ])
            for (const { fields, palette, released, current } of cases) {
              expect(released.length).toBeGreaterThanOrEqual(6)
              expect(
                current,
                `${preset} scheme ${scheme}, ${fields} fields, palette ${palette}`,
              ).toEqual(released)
            }
          }
        }
      }),
  )
  await record('gallery: chart grammar loads only on chart routes', () =>
    reviewPage(async (page) => {
      const requests = []
      page.on('request', (request) => {
        const path = new URL(request.url()).pathname
        if (
          /\/(?:vendor\/charts\/|charts\/(?:Grammar|TimeSeries)\.|(?:Grammar|TimeSeries)[-.]|d3[-_])/.test(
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
      await loadPage(page, `${url}?gallery=chart-layers`)
      await expect(
        page.getByRole('img', { name: 'Layered request trend', exact: true }),
      ).toBeVisible()
      expect(requests.length).toBeGreaterThan(0)
    }),
  )
  for (const family of ['layers', 'data', 'polar'])
    for (const preset of reviewPresetIds)
      for (const scheme of [1, 2])
        await record(
          `gallery: chart grammar ${family} ${preset} scheme ${scheme}`,
          () =>
            reviewPage(async (page) => {
              await page.setViewportSize({
                width: scheme === 2 ? 390 : 1280,
                height: 1000,
              })
              await loadPage(
                page,
                `${url}?gallery=chart-${family}&preset=${preset}&scheme=${scheme}`,
              )
              await reviewChartGrammar(page, { family })
              expect(
                await page.evaluate(
                  () => document.documentElement.scrollWidth <= innerWidth,
                ),
              ).toBe(true)
            }),
        )
  for (const scheme of [1, 2]) {
    await record(
      `gallery: Clean chart series have distinct paint in scheme ${scheme}`,
      () =>
        reviewPage(async (page) => {
          async function visit(id) {
            await loadPage(
              page,
              `${url}?gallery=${id}&preset=clean&scheme=${scheme}`,
            )
          }
          async function distinct(chart, selector, property, expected) {
            const marks = chart.locator(selector)
            await expect(marks.first()).toBeVisible()
            await expect
              .poll(() =>
                marks.evaluateAll((nodes, key) => {
                  const canvas = document.createElement('canvas')
                  const context = canvas.getContext('2d')
                  return new Set(
                    nodes.map((node) => {
                      context.fillStyle =
                        getComputedStyle(node).getPropertyValue(key)
                      return context.fillStyle
                    }),
                  ).size
                }, property),
              )
              .toBe(expected)
          }
          const chart = (name) => page.getByRole('img', { name, exact: true })
          const mark = (id, shape = 'path') => `${shape}[data-ts-key^="${id}:"]`

          await visit('blocks-dashboard')
          await distinct(
            chart('Daily requests per application'),
            ['Billing', 'Inventory', 'Support']
              .map((id) => mark(id))
              .join(', '),
            'stroke',
            3,
          )

          await visit('chart-financial')
          await distinct(
            chart('Slope comparison'),
            'path[data-ts-key^="slope-"]',
            'stroke',
            4,
          )

          await visit('chart-statistics')
          await distinct(
            chart('Statistical distributions'),
            ['API:box', 'Workers:box', 'Storage:box']
              .map((id) => mark(id, 'rect'))
              .join(', '),
            'fill',
            3,
          )

          await visit('chart-descriptions')
          await distinct(
            chart('Generated monthly actual and target'),
            [mark('actual', 'rect'), mark('target-points', 'circle')].join(
              ', ',
            ),
            'fill',
            2,
          )
          await distinct(
            chart('Generated monthly share'),
            mark('description-pie-slices'),
            'fill',
            3,
          )

          await visit('chart-time-series')
          const view = page.getByRole('button', { name: /^Time-series view/ })
          await view.click()
          await page
            .getByRole('option', {
              name: 'Columns and total line',
              exact: true,
            })
            .click()
          const time = chart('Operational time series')
          await distinct(time, mark('service-columns', 'rect'), 'fill', 3)
          const total = await time
            .locator(mark('total-overlay'))
            .evaluate((node) => getComputedStyle(node).stroke)
          const columns = await time
            .locator(mark('service-columns', 'rect'))
            .evaluateAll((nodes) =>
              nodes.map((node) => getComputedStyle(node).fill),
            )
          expect(columns).not.toContain(total)

          await visit('chart-layers')
          await distinct(
            chart('Layered request trend'),
            [mark('observed'), mark('average')].join(', '),
            'stroke',
            2,
          )

          await visit('chart-polar')
          await distinct(
            chart('Radial service measures'),
            mark('radial-values'),
            'fill',
            5,
          )
        }),
    )
  }
  await record(
    'gallery: disposed chart grammar cannot select retained points',
    () =>
      reviewPage(async (page) => {
        await loadPage(page, `${url}?gallery=chart-polar`)
        await expect(
          page.getByRole('img', { name: 'Service composition', exact: true }),
        ).toBeVisible()
        await page.evaluate(() => {
          window.retainedGrammar = document.querySelector(
            '[data-chart-grammar]',
          )
          window.retainedGrammarApi = window.retainedGrammar.chartGrammar
          window.retainedGrammarSvg = document.querySelector(
            '[data-chart-panel="pie"] svg',
          )
        })
        const nav = page.locator('.ui-dashboard-navigation')
        await nav
          .locator('details')
          .filter({ has: page.locator('summary', { hasText: /^Forms$/ }) })
          .locator('summary')
          .click()
        await nav.getByRole('link', { name: 'Fields', exact: true }).click()
        await expect(
          page.locator('.gallery-preview input:not([type=hidden])').first(),
        ).toBeVisible()
        expect(
          await page.evaluate(() => {
            const before = window.retainedGrammarApi.selections()
            window.retainedGrammarSvg.dispatchEvent(
              new KeyboardEvent('keydown', {
                key: 'ArrowRight',
                bubbles: true,
              }),
            )
            window.retainedGrammarSvg.dispatchEvent(
              new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }),
            )
            return (
              !window.retainedGrammar.isConnected &&
              !window.retainedGrammar.chartGrammar &&
              before === window.retainedGrammarApi.selections()
            )
          }),
        ).toBe(true)
      }),
  )
}
