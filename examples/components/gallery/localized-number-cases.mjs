import { reviewPresetIds } from '../../shared/appearance/theme-preset-cases.ts'
import { expect } from '@playwright/test'
import { loadPage } from '../../shared/browser/runner.mjs'

export async function localizedNumberCases({ url, record, reviewPage }) {
  await record('gallery: DecimalInput keeps exact digits after editing', () =>
    reviewPage(async (page) => {
      await loadPage(page, `${url}?gallery=numbers`)
      const input = page.getByRole('textbox', { name: 'Exact decimal amount' })
      await expect(input).toHaveValue('9007199254740993.0100')
      await input.fill('9007199254740995.0200')
      await input.blur()
      await expect(input).toHaveValue('9007199254740995.0200')
      await expect(
        page.locator('input[type="hidden"][name="exactAmount"]'),
      ).toHaveValue('9007199254740995.0200')
    }),
  )
  for (const preset of reviewPresetIds) {
    await record(
      `gallery: localized NumberInput and steppers in ${preset}`,
      () =>
        reviewPage(async (page) => {
          await page.setViewportSize({ width: 390, height: 820 })
          const samples = page.getByRole('region', {
            name: 'Localized numbers',
          })
          await loadPage(
            page,
            `${url}?gallery=numbers&preset=${preset}&viewport=phone`,
            {
              waitUntil: 'domcontentloaded',
              timeout: 20_000,
              ready: () => expect(samples).toBeVisible({ timeout: 15_000 }),
            },
          )
          const currency = samples.getByRole('textbox', {
            name: 'Currency (EUR)',
          })
          const percent = samples.getByRole('textbox', { name: 'Percent' })
          const distance = samples.getByRole('textbox', {
            name: 'Distance (kilometers)',
          })
          const german = samples.getByRole('textbox', { name: 'German number' })
          const arabic = samples.getByRole('textbox', { name: 'Arabic number' })
          const amount = (value) =>
            new Intl.NumberFormat('de-DE', {
              style: 'currency',
              currency: 'EUR',
            }).format(value)
          await expect(currency).toHaveValue(amount(1234.5))
          await currency.focus()
          await expect(currency).toHaveValue('1234,5')
          await currency.fill('2.345,75 €')
          await percent.focus()
          await expect(currency).toHaveValue(amount(2345.75))
          await expect(percent).toHaveValue('25')
          await percent.fill('24.03%')
          await distance.focus()
          await expect(percent).toHaveValue('24.03%')
          await distance.fill('12.56 km')
          await german.focus()
          await expect(distance).toHaveValue('12.6 km')
          await german.fill('1.234')
          await expect(german).not.toHaveAttribute('aria-invalid', 'true')
          await arabic.focus()
          await expect(german).toHaveValue('1.234')
          await expect(
            samples.locator('input[type="hidden"][name="german"]'),
          ).toHaveValue('1234')
          await german.focus()
          await german.fill('12.5')
          await arabic.focus()
          await expect(german).toHaveValue('12,5')
          await arabic.fill('١٢٬٣٤٥٫٦')
          await arabic.blur()
          await expect(arabic).toHaveValue('١٢٬٣٤٥٫٦')
          const data = await samples
            .getByRole('form', { name: 'Localized number values' })
            .evaluate((form) => Object.fromEntries(new FormData(form)))
          expect(data).toEqual({
            currency: '2345.75',
            percent: '0.2403',
            distance: '12.56',
            german: '12.5',
            arabic: '12345.6',
          })

          const steps = page.getByRole('region', { name: 'Number stepping' })
          const spin = steps.getByRole('spinbutton', { name: 'Step amount' })
          const plus = steps.getByRole('button', {
            name: 'Increase step amount',
          })
          const minus = steps.getByRole('button', {
            name: 'Decrease step amount',
          })
          await expect(plus).toHaveAttribute('tabindex', '-1')
          await expect(minus).toHaveAttribute('tabindex', '-1')
          await expect(spin).toHaveAttribute('aria-valuemin', '0.1')
          await expect(spin).toHaveAttribute('aria-valuemax', '2')
          await plus.click()
          await expect(spin).toBeFocused()
          await expect(spin).toHaveValue('0.3')
          await spin.press('PageUp')
          await expect(spin).toHaveValue('0.8')
          await spin.press('Shift+ArrowDown')
          await expect(spin).toHaveValue('0.1')
          await spin.press('End')
          await expect(spin).toHaveValue('2')
          await minus.click()
          await expect(spin).toHaveValue('1.9')
          await expect(spin).toHaveAttribute('aria-valuetext', '1.9')
          await steps.getByText('Accept step changes', { exact: true }).click()
          await spin.press('ArrowUp')
          await expect(steps.getByLabel('Step result')).toHaveText(
            'Step rejected',
          )
          await expect(spin).toHaveAttribute('aria-valuenow', '1.9')
          await expect(spin).toHaveValue('1.9')
        }),
    )
  }
}
