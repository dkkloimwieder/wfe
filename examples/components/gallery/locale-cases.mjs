import { reviewPresetIds } from '../../shared/appearance/theme-preset-cases.ts'
import { expect } from '@playwright/test'
import { loadPage } from '../../shared/browser/runner.mjs'

export async function localeCases({ url, record, reviewPage }) {
  for (const preset of reviewPresetIds) {
    await record(`gallery: locale and direction scope in ${preset}`, () =>
      reviewPage(async (page) => {
        await page.setViewportSize({ width: 390, height: 820 })
        const review = page.getByRole('region', {
          name: 'Locale settings review',
        })
        await loadPage(
          page,
          `${url}?gallery=locale-direction&preset=${preset}&viewport=phone`,
          {
            waitUntil: 'domcontentloaded',
            timeout: 20_000,
            ready: () => expect(review).toBeVisible({ timeout: 15_000 }),
          },
        )
        const choose = async (control, name) => {
          await review.getByRole('button', { name: control }).click()
          await page.getByRole('option', { name, exact: true }).click()
        }
        const date = review.getByRole('textbox', {
          name: 'Visit date',
          exact: true,
        })
        await expect(date).toHaveValue('11/29/2026')
        await choose('Formatting locale', 'German (Germany)')
        await expect(date).toHaveValue('29.11.2026')
        await expect(
          review.getByRole('textbox', { name: 'Arrival time' }),
        ).toHaveValue('14:30')
        const expectDirections = async (direction) => {
          const results = await review
            .locator(
              'label, button, input, select, textarea, h3, output, [role="checkbox"], [role="radiogroup"], [role="radio"], [role="slider"], [role="tablist"], [role="tab"], [role="tabpanel"], [role="tree"], [role="treeitem"]',
            )
            .evaluateAll((nodes) => {
              return nodes
                .filter(
                  (node) =>
                    node.getClientRects().length &&
                    getComputedStyle(node).visibility === 'visible',
                )
                .map((node) => ({
                  direction: getComputedStyle(node).direction,
                  nested: Boolean(
                    node.closest('[aria-label="Nested locale scope"]'),
                  ),
                  name:
                    node.getAttribute('aria-label') ||
                    node.textContent.trim() ||
                    node.tagName,
                }))
            })
          expect(results.some((item) => !item.nested)).toBe(true)
          expect(results.some((item) => item.nested)).toBe(true)
          expect(
            results.filter(
              (item) => item.direction !== (item.nested ? 'ltr' : direction),
            ),
          ).toEqual([])
        }
        await expectDirections('ltr')
        await choose('Formatting locale', 'Arabic (Egypt)')
        await choose('Reading direction', 'Right to left')
        await expectDirections('rtl')

        const location = review.getByRole('button', {
          name: 'Location',
        })
        await location.click()
        const choice = page.locator('[data-slot="select-content"]:visible')
        await expect(choice).toHaveAttribute('dir', 'rtl')
        await expect(choice).toHaveAttribute('lang', 'ar-EG')
        expect(
          await choice.evaluate((node) =>
            node.closest('[aria-label="Locale settings review"]'),
          ),
        ).toBeNull()
        await choice
          .getByRole('option', { name: 'Remote', exact: true })
          .click()
        await expect(location).toContainText('Remote')

        await review
          .getByRole('button', { name: 'Open Visit date calendar' })
          .press('Enter')
        const calendar = page.locator(
          '[data-slot="date-picker-content"]:visible',
        )
        await expect(calendar).toHaveAttribute('dir', 'rtl')
        await expect(calendar.locator('th').first()).toHaveText('السبت')
        await calendar.locator('[data-date="2026-11-29"]').press('ArrowLeft')
        await expect(calendar.locator('[data-date="2026-11-30"]')).toBeFocused()
        await page.keyboard.press('Enter')
        await expect(review.getByLabel('Visit result')).toHaveText(
          'Date accepted',
        )
        await review.getByText('Accept date changes', { exact: true }).click()
        await date.fill('01\u200f/12\u200f/2026')
        await expect(review.getByLabel('Visit result')).toHaveText(
          'Date rejected',
        )
        const nested = review.getByRole('textbox', {
          name: 'Japanese visit date',
        })
        await expect(nested).toHaveValue('2026/11/30')
        await expect(
          nested.locator('xpath=ancestor::*[@dir][1]'),
        ).toHaveAttribute('dir', 'ltr')
        await review
          .getByRole('button', { name: 'Open Japanese visit date calendar' })
          .press('Enter')
        await expect(calendar).toHaveAttribute('dir', 'ltr')
        await expect(calendar).toHaveAttribute('lang', 'ja-JP')
        await page.keyboard.press('Escape')

        await review
          .getByRole('button', { name: 'Visit actions' })
          .press('ArrowDown')
        const menu = page.locator('[data-slot="dropdown-menu-content"]:visible')
        const trigger = menu.getByRole('menuitem', {
          name: 'Export',
          exact: true,
        })
        await expect(menu).toHaveAttribute('dir', 'rtl')
        await expect(menu).toHaveAttribute('lang', 'ar-EG')
        await trigger.press('ArrowLeft')
        const submenu = page.locator(
          '[data-slot="dropdown-menu-sub-content"]:visible',
        )
        await expect(submenu).toHaveAttribute('dir', 'rtl')
        await expect(
          submenu.getByRole('menuitem', { name: 'Export visit' }),
        ).toBeFocused()
        await page.keyboard.press('ArrowRight')
        await expect(trigger).toBeFocused()
        await page.keyboard.press('Escape')

        await review.getByRole('tab', { name: 'Visit' }).press('ArrowLeft')
        await expect(review.getByRole('tab', { name: 'Notes' })).toBeFocused()
        const planning = review.getByRole('treeitem', { name: /^Planning/ })
        await planning.press('ArrowLeft')
        await expect(planning).toHaveAttribute('aria-expanded', 'true')
        await planning.press('ArrowLeft')
        await expect(
          review.getByRole('treeitem', { name: 'Agenda', exact: true }),
        ).toBeFocused()

        const slider = review.getByRole('slider', { name: 'Visit duration' })
        await slider.press('ArrowLeft')
        await expect(slider).toHaveAttribute('aria-valuenow', '31')
        await review.getByRole('button', { name: 'Morning' }).press('ArrowLeft')
        await expect(
          review.getByRole('button', { name: 'Afternoon' }),
        ).toBeFocused()
        await review.getByRole('radio', { name: 'Rail' }).press('ArrowLeft')
        await expect(review.getByRole('radio', { name: 'Bus' })).toBeChecked()
      }),
    )
  }
}
