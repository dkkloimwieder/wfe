import { expect } from '@playwright/test'
import { loadPage } from '../../shared/browser/runner.mjs'

export async function tableLoadMoreCases({ page, url, record }) {
  await record(
    'gallery: Table and ReadOnlyTable append a page on scroll',
    async () => {
      await page.setViewportSize({ width: 1280, height: 900 })
      await loadPage(page, `${url}?gallery=table-load-more`)
      const preview = page.locator('.gallery-preview')
      const table = preview.getByRole('table', { name: 'Records', exact: true })
      const scroll = preview.locator('.table-scroll')
      const first = table.getByRole('cell', { name: 'Record 1', exact: true })
      const pending = table
        .getByRole('status')
        .filter({ hasText: 'Loading more rows' })

      for (const view of ['ReadOnlyTable', 'Table']) {
        if (view === 'Table')
          await preview
            .getByRole('button', { name: 'Show Table', exact: true })
            .click()
        await expect(first).toBeVisible()
        await expect(pending).toHaveCount(0)
        const offset = await scroll.evaluate((node) => {
          node.scrollTop = node.scrollHeight
          return node.scrollTop
        })
        await expect(pending).toBeVisible()
        await expect(pending).toHaveCount(0)
        await expect
          .poll(() => scroll.evaluate((node) => node.scrollTop))
          .toBe(offset)
        await scroll.evaluate((node) => {
          node.scrollTop += node.clientHeight / 2
        })
        await expect(
          table.getByRole('cell', { name: 'Record 51', exact: true }),
        ).toBeVisible()
      }
    },
  )
}
