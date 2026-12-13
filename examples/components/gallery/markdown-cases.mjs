import { expect } from '@playwright/test'
import { loadPage } from '../../shared/browser/runner.mjs'

export async function markdownCases({ url, record, reviewPage }) {
  await record(
    'gallery: markdown renders safely and keeps accepted checklist state',
    () =>
      reviewPage(async (page) => {
        const sample = page.getByRole('region', {
          name: 'Release notes sample',
        })
        const recipe = page.getByRole('region', { name: 'Checklist approval' })
        const view = sample.locator('[data-slot="markdown-view"]')
        await page.setViewportSize({ width: 390, height: 820 })
        await loadPage(page, `${url}?gallery=markdown&viewport=phone`)

        await expect(
          sample.getByRole('heading', { name: 'Release notes' }),
        ).toBeVisible()
        const heading = sample.getByRole('heading', {
          name: 'Review checklist',
        })
        await expect(
          sample.getByRole('link', { name: 'review checklist' }),
        ).toHaveAttribute('href', '#' + (await heading.getAttribute('id')))
        await expect(
          sample.getByRole('columnheader', { name: 'Status' }),
        ).toBeVisible()
        const image = sample.getByRole('img', { name: 'A drawing of a cat' })
        await image.scrollIntoViewIfNeeded()
        await expect
          .poll(() => image.evaluate((node) => node.naturalWidth))
          .toBeGreaterThan(0)
        await expect(sample.locator('aside')).toHaveCount(0)
        expect(
          await view.evaluate((node) => node.scrollWidth <= node.clientWidth),
        ).toBe(true)

        const draft = recipe.getByRole('checkbox', { name: 'Check the draft' })
        const approval = recipe.getByRole('checkbox', {
          name: 'Approve the release',
        })
        await recipe.locator('[data-slot="checkbox-control"]').first().click()
        await expect(draft).toBeChecked()
        await expect(draft).toBeFocused()
        await expect(recipe.getByLabel('Checklist result')).toHaveText(
          'The draft checklist changed.',
        )
        await approval.press('Space')
        await expect(approval).not.toBeChecked()
        await expect(recipe.getByLabel('Checklist result')).toHaveText(
          'The release needs a reviewer.',
        )
        await expect(draft).toBeChecked()
        const readOnly = page.getByRole('checkbox', {
          name: 'Archive the release notes',
        })
        await expect(readOnly).toHaveAttribute('aria-readonly', 'true')
        await readOnly.press('Space')
        await expect(readOnly).toBeChecked()
      }),
  )
}
