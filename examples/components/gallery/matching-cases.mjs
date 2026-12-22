import { loadPage } from '../../shared/browser/runner.mjs'
import assert from 'node:assert/strict'
import { expect } from '@playwright/test'
export async function matchingCases({ page, url, record }) {
  await record(
    'gallery: reference search loads and appends matching options',
    async () => {
      await page.setViewportSize({ width: 1280, height: 900 })
      await loadPage(page, `${url}?gallery=reference-select`)
      const input = page.getByRole('combobox', { name: 'Record', exact: true })
      const list = page.getByRole('listbox')
      await input.fill(' No ')
      await expect(page.getByRole('status')).toHaveText(
        'Type 3 or more characters to search',
      )
      await expect(list.getByRole('option')).toHaveCount(0)
      await input.fill('No matching record')
      const empty = page.getByRole('status').filter({ hasText: 'No results.' })
      await expect(empty).toBeVisible()
      await expect(list.getByRole('option')).toHaveCount(0)
      await input.fill('North')
      await expect(list).toHaveAttribute('aria-busy', 'true')
      await expect(list).not.toHaveAttribute('aria-busy', 'true')
      await expect(
        list.getByRole('option', { name: 'North record 1', exact: true }),
      ).toBeVisible()
      await expect(list.getByRole('option', { name: /South/ })).toHaveCount(0)

      const scrollToEnd = () =>
        list.evaluate((node) => (node.scrollTop = node.scrollHeight))
      await scrollToEnd()
      await expect(list).toHaveAttribute('aria-busy', 'true')
      await expect(list).not.toHaveAttribute('aria-busy', 'true')
      await scrollToEnd()
      await list
        .getByRole('option', { name: 'North record 59', exact: true })
        .click()
      await expect(input).toHaveValue('North record 59')
    },
  )

  await record(
    'matching: contains, prefix and ranked fuzzy options follow typed input',
    async () => {
      await loadPage(page, `${url}?gallery=choices`)
      const choices = page.locator('.gallery-example-host')
      const matchWidth = choices.getByRole('switch', {
        name: 'Match popup to field width',
      })
      for (const sameWidth of [false, true]) {
        if (sameWidth) await matchWidth.press('Space')
        for (const family of ['select', 'combobox']) {
          const trigger = choices
            .locator(`[data-slot="${family}-trigger"]`)
            .first()
          await trigger.click()
          const popup = page.locator(`[data-slot="${family}-content"]`).first()
          await expect(
            popup.getByRole('option', { name: /Regional warehouse/ }),
          ).toBeVisible()
          const field =
            family === 'select'
              ? trigger
              : choices.locator('[data-slot="combobox-control"]').first()
          await expect
            .poll(async () => {
              const [anchor, content] = await Promise.all([
                field.boundingBox(),
                popup.boundingBox(),
              ])
              if (!anchor || !content) return false
              const difference = content.width - anchor.width
              return sameWidth ? Math.abs(difference) <= 1 : difference > 1
            })
            .toBe(true)
          await page.keyboard.press('Escape')
        }
      }
      await matchWidth.press('Space')
      const visible = () => page.getByRole('option')
      const contains = page.getByRole('combobox', {
        name: 'Contains',
        exact: true,
      })
      await contains.fill('gam')
      await expect(visible()).toHaveText(['Gamma'])
      await contains.fill('mm')
      await expect(visible()).toHaveText(['Gamma'])
      await contains.press('ArrowDown')
      await contains.press('Enter')
      await expect(contains).toHaveValue('Gamma')
      const prefix = page.getByRole('combobox', {
        name: 'Starts with',
        exact: true,
      })
      await prefix.fill('mm')
      await expect(visible()).toHaveCount(0)
      await prefix.fill('GA')
      await expect(visible()).toHaveText(['Gamma', 'Gamma Ray'])
      await prefix.fill('cafe')
      await expect(visible()).toHaveText(['Café'])
      await prefix.press('Escape')
      const fuzzy = page.getByRole('combobox', { name: 'Fuzzy', exact: true })
      await fuzzy.fill('gm')
      await expect(visible()).toHaveText(['Green Meadow', 'Gamma', 'Gamma Ray'])
      await fuzzy.press('ArrowDown')
      await fuzzy.press('Enter')
      assert.ok(
        ['Green Meadow', 'Gamma', 'Gamma Ray'].includes(
          await fuzzy.inputValue(),
        ),
      )
      await fuzzy.fill('zzzz')
      await expect(visible()).toHaveCount(0)
      await fuzzy.fill('')
      await expect(visible()).toHaveCount(5)
      await fuzzy.press('Escape')
      await page.setViewportSize({ width: 390, height: 844 })
      await fuzzy.fill('gm')
      const bounds = await page.getByRole('listbox').boundingBox()
      assert.ok(bounds.x >= 0 && bounds.x + bounds.width <= 391)
      await fuzzy.press('Escape')
    },
  )
  await record(
    'matching: all gallery modes retain disabled, readonly and invalid states',
    async () => {
      for (const state of ['disabled', 'readonly', 'invalid']) {
        await loadPage(page, `${url}?gallery=choices&state=${state}`)
        for (const name of ['Contains', 'Starts with', 'Fuzzy']) {
          const input = page.getByRole('combobox', { name, exact: true })
          if (state === 'disabled') await expect(input).toBeDisabled()
          else if (state === 'readonly')
            await expect(input).toHaveAttribute('readonly', '')
          else await expect(input).toHaveAttribute('aria-invalid', 'true')
        }
      }
    },
  )
}
