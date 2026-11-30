import { loadPage } from '../shared/browser/runner.mjs'
import { reviewDefaultAppearance } from '../shared/appearance/default-review.mjs'
import assert from 'node:assert/strict'
import { reviewBreadcrumbs } from '../shared/controls/breadcrumb-review.mjs'
export async function breadcrumbCases({ page, url, record, settle }) {
  await record(
    'breadcrumbs: native links, current page, keyboard, responsive layout and disposal',
    async () => {
      await loadPage(page, `${url}?breadcrumbs=1`, {
        ready: () =>
          page.waitForFunction(() => Boolean(window.breadcrumbFixture)),
      })
      await reviewDefaultAppearance(page)
      await reviewBreadcrumbs(page, 'client')
      const result = await page.evaluate(() => {
        const fixture = window.breadcrumbFixture
        const link = document.querySelector('#breadcrumb-review a')
        fixture.stop()
        const before = fixture.read()
        link.click()
        return { before, after: fixture.read(), connected: link.isConnected }
      })
      assert.deepEqual(result.after, result.before)
      assert.equal(result.connected, false)
      await settle()
    },
  )
}
