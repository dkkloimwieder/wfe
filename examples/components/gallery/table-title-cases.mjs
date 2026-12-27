import { allReviewPresetIds } from '../../shared/appearance/theme-preset-cases.ts'
import { loadPage } from '../../shared/browser/runner.mjs'
import assert from 'node:assert/strict'
import { expect } from '@playwright/test'

export async function tableTitleCases({ page, url, record }) {
  await record(
    'table title: short and long titles stay centered without covering actions',
    async () => {
      for (const preset of allReviewPresetIds) {
        for (const scheme of [1, 2]) {
          for (const width of [1280, 390]) {
            await page.setViewportSize({ width, height: 900 })
            await loadPage(
              page,
              `${url}?galleryPreview=table&preset=${preset}&scheme=${scheme}`,
            )
            const header = page
              .getByRole('region', { name: 'Records', exact: true })
              .locator('.table-workspace-header')
            const title = header.locator('.table-workspace-title-face')
            const text = title.locator('.table-workspace-title-text')
            await expect(title).toHaveText('Records')
            assert.equal(await title.getAttribute('role'), null)
            assert.equal(await title.getAttribute('tabindex'), null)
            await expectCenteredTitle(header)
            await text.evaluate((node) => {
              const heading = document.createElement('h2')
              heading.textContent = 'A deliberately long table title '.repeat(
                12,
              )
              node.replaceChildren(heading)
            })
            await expect(title.getByRole('heading', { level: 2 })).toBeVisible()
            await expectCenteredTitle(header)
            assert.ok(
              await text.evaluate(
                (node) => node.scrollWidth > node.clientWidth,
              ),
            )
            await expect(text).toHaveCSS('text-overflow', 'ellipsis')
            assert.ok(
              await page.evaluate(
                () => document.documentElement.scrollWidth <= innerWidth,
              ),
            )
            await header
              .getByRole('button', { name: 'Refresh results', exact: true })
              .click()
          }
        }
      }
    },
  )
  await record('table rows and column headers show no outline', async () => {
    await page.setViewportSize({ width: 1280, height: 900 })
    for (const preset of allReviewPresetIds) {
      for (const scheme of [1, 2]) {
        await loadPage(
          page,
          `${url}?gallery=blocks-records&preset=${preset}&scheme=${scheme}`,
        )
        const table = page.locator('.table-workspace .ui-table').first()
        const row = table.locator('tbody > tr[data-row]').first()
        await page.mouse.move(0, 0)
        const background = () =>
          row.evaluate((node) => getComputedStyle(node).backgroundColor)
        const rest = await background()
        await row.locator('td').nth(1).hover()
        await expect(row).toHaveCSS('outline-style', 'none')
        const hover = await background()
        assert.notEqual(
          hover,
          rest,
          `${preset} scheme ${scheme} has a row hover fill`,
        )
        const checkbox = row.getByRole('checkbox')
        await checkbox.press('Space')
        await expect(checkbox).toBeChecked()
        const sort = table
          .locator('thead button:has(> .column-sort-icon):enabled')
          .first()
        await sort.focus()
        await sort.hover()
        await expect(row).toHaveCSS('background-color', hover)
        await expect(row).toHaveCSS('outline-style', 'none')
        await expect(sort.locator('xpath=ancestor::th')).toHaveCSS(
          'outline-style',
          'none',
        )
        await expect(sort).toHaveCSS('outline-style', 'none')
        assert.equal(
          await sort.evaluate(
            (node) => getComputedStyle(node, '::before').content,
          ),
          'none',
        )
        await sort.press('Enter')
        await expect(sort.locator('.column-sort-icon')).toHaveAttribute(
          'data-sort',
          /asc|desc/,
        )
        await expect(sort).toHaveCSS('outline-style', 'none')
      }
    }
  })
}

async function expectCenteredTitle(header) {
  await expect
    .poll(() =>
      header.evaluate((node) => {
        const bounds = node.getBoundingClientRect()
        const title = node
          .querySelector('.table-workspace-title-face')
          .getBoundingClientRect()
        const actions = node
          .querySelector('.table-workspace-header-actions')
          .getBoundingClientRect()
        return {
          centered:
            Math.abs(
              bounds.left + bounds.width / 2 - title.left - title.width / 2,
            ) <= 1,
          separate: actions.right <= title.left || actions.bottom <= title.top,
        }
      }),
    )
    .toEqual({ centered: true, separate: true })
}
