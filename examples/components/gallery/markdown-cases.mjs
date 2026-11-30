import { join } from 'node:path'
import { expect } from '@playwright/test'
import { artifactPath } from '../../../scripts/artifacts.mjs'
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
        const shots = process.env.BENCH_MARKDOWN_SCREENSHOTS
        if (shots) {
          for (const [preset, scheme] of [
            ['default', 1],
            ['vanilla', 1],
            ['laser', 2],
            ['clean', 1],
          ]) {
            for (const [layout, width] of [
              ['desktop', 1280],
              ['phone', 390],
            ]) {
              await page.setViewportSize({ width, height: 900 })
              await loadPage(
                page,
                `${url}?gallery=markdown&preset=${preset}&scheme=${scheme}&viewport=${layout}`,
              )
              const image = sample.getByRole('img', {
                name: 'A drawing of a cat',
              })
              await image.scrollIntoViewIfNeeded()
              await expect
                .poll(() => image.evaluate((node) => node.naturalWidth))
                .toBeGreaterThan(0)
              const path = `markdown-${preset}-${layout}.png`
              await view.screenshot({
                path: await artifactPath(path, join(shots, path)),
              })
            }
          }
        } else {
          await page.setViewportSize({ width: 390, height: 820 })
          await loadPage(page, `${url}?gallery=markdown&viewport=phone`)
        }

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
        await expect(sample.locator('aside')).toHaveCount(0)
        await expect(
          sample.getByText('<aside>Raw HTML stays visible as text.</aside>', {
            exact: true,
          }),
        ).toBeVisible()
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
