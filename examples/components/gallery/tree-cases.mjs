import { reviewPresetSchemes } from '../../shared/appearance/theme-preset-cases.ts'
import { loadPage } from '../../shared/browser/runner.mjs'
import { expect } from '@playwright/test'
export async function treeCases({ url, record, reviewPage }) {
  for (const { preset, scheme } of reviewPresetSchemes) {
    await record(
      `gallery: tree ${preset} scheme ${scheme} selection and keyboard navigation`,
      () =>
        reviewPage(async (page) => {
          await page.setViewportSize({
            width: scheme === 2 ? 390 : 1280,
            height: 1000,
          })
          await loadPage(
            page,
            `${url}?gallery=tree&preset=${preset}&scheme=${scheme}`,
          )
          const tree = page.getByRole('tree', { name: 'Files' })
          const alpha = tree.getByRole('treeitem', {
            name: 'Alpha',
            exact: true,
          })
          await alpha.focus()
          await alpha.press('ArrowRight')
          await expect(
            tree.getByRole('treeitem', { name: 'Notes', exact: true }),
          ).toBeVisible()
          await alpha.press('Enter')
          await expect(alpha).toHaveAttribute('aria-selected', 'true')
          const beta = tree.getByRole('treeitem', { name: 'Beta', exact: true })
          const archive = tree.getByRole('treeitem', {
            name: 'Archive',
            exact: true,
          })
          await beta.press('ArrowDown')
          await expect(archive).toBeFocused()
          await expect(archive).toBeDisabled()
          await expect
            .poll(() =>
              archive.locator('.ui-action-label').evaluate((label) => {
                const outline = getComputedStyle(label)
                const ring = getComputedStyle(label, '::before')
                return (
                  (outline.outlineStyle !== 'none' &&
                    parseFloat(outline.outlineWidth) > 0) ||
                  (ring.content !== 'none' && Number(ring.opacity) > 0)
                )
              }),
            )
            .toBe(true)
          await archive.press('Enter')
          await expect(alpha).toHaveAttribute('aria-selected', 'true')
          await expect(
            page.locator('[aria-label="Single select"]'),
          ).toHaveCount(0)
          await expect(page.locator('[aria-label="Multiselect"]')).toHaveCount(
            0,
          )
          await expect(
            page.getByText('Theme comparison', { exact: true }),
          ).toHaveCount(0)
          expect(
            await page.evaluate(
              () => document.documentElement.scrollWidth <= innerWidth,
            ),
          ).toBe(true)
        }),
    )
  }
}
