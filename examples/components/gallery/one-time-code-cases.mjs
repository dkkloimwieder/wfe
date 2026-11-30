import { reviewPresetIds } from '../../shared/appearance/theme-preset-cases.ts'
import { expect } from '@playwright/test'
import { loadPage } from '../../shared/browser/runner.mjs'

export async function oneTimeCodeCases({ url, record, reviewPage }) {
  for (const preset of reviewPresetIds) {
    await record(`one-time-code: cell pointer hit in ${preset}`, () =>
      reviewPage(async (page) => {
        await page.setViewportSize({ width: 1280, height: 900 })
        await loadPage(page, `${url}?gallery=one-time-code&preset=${preset}`)
        const review = page.getByRole('region', {
          name: 'One-time-code review',
        })
        const code = review.getByRole('textbox', { name: 'Verification code' })
        const frame = review.locator('form .ui-code')
        const row = frame.locator('.ui-code-cells')
        const thirdCell = row.locator('.ui-code-cell-face').nth(2)
        await thirdCell.scrollIntoViewIfNeeded()
        const inputBox = await code.boundingBox()
        const rowBox = await row.boundingBox()
        for (const edge of ['x', 'y', 'width', 'height']) {
          expect(inputBox[edge], `${edge} of the native input`).toBeCloseTo(
            rowBox[edge],
            0,
          )
        }
        expect((await frame.boundingBox()).height).toBeCloseTo(rowBox.height, 0)
        const cell = await thirdCell.boundingBox()
        await page.mouse.click(
          cell.x + cell.width / 2,
          cell.y + cell.height / 2,
        )
        await expect(code).toBeFocused()
      }),
    )
  }
  await record(
    'one-time-code: keyboard editing and native form submission',
    () =>
      reviewPage(async (page) => {
        await page.setViewportSize({ width: 390, height: 900 })
        await loadPage(page, `${url}?gallery=one-time-code&viewport=phone`)
        const review = page.getByRole('region', {
          name: 'One-time-code review',
        })
        const code = review.getByRole('textbox', { name: 'Verification code' })
        const cells = review.locator('form .ui-code-cell-face')
        await code.evaluate((input) => input.form.setAttribute('dir', 'rtl'))
        await expect(cells).toHaveCount(6)
        await expect(review.locator('form .ui-code')).toHaveAttribute(
          'dir',
          'ltr',
        )
        await expect(code).toHaveAttribute('autocomplete', 'one-time-code')
        await code.pressSequentially('124')
        await expect(cells.nth(3)).toHaveAttribute('data-active', '')
        await code.press('ArrowLeft')
        await code.press('ArrowRight')
        await code.press('Backspace')
        await code.pressSequentially('3456')
        await expect(code).toHaveValue('123456')
        await expect(review.getByLabel('Code result')).toHaveText(
          'Code accepted',
        )
        await code.press('Enter')
        await expect(review.getByLabel('Submitted code')).toHaveText('123456')
        const bounds = await review.locator('form .ui-code').boundingBox()
        expect(bounds.x + bounds.width).toBeLessThanOrEqual(390)
        await expect(
          review.getByRole('textbox', { name: 'Expired code' }),
        ).toBeDisabled()
        await expect(
          review.getByRole('textbox', { name: 'Saved code' }),
        ).toHaveAttribute('readonly', '')
      }),
  )
  await record(
    'one-time-code: paste, rejected edits, and application error policy',
    () =>
      reviewPage(async (page) => {
        await loadPage(page, `${url}?gallery=one-time-code`)
        const review = page.getByRole('region', {
          name: 'One-time-code review',
        })
        const code = review.getByRole('textbox', { name: 'Verification code' })
        async function paste(text) {
          await code.evaluate((input, source) => {
            const data = new DataTransfer()
            data.setData('text/plain', source)
            input.dispatchEvent(
              new ClipboardEvent('paste', {
                clipboardData: data,
                bubbles: true,
                cancelable: true,
              }),
            )
          }, text)
        }
        await code.focus()
        await paste('123 - 456')
        await expect(code).toHaveValue('123456')
        await expect(review.getByLabel('Code result')).toHaveText(
          'Code accepted',
        )
        await paste('12345x')
        await expect(code).toHaveValue('123456')
        await review.getByText('Accept edits', { exact: true }).click()
        await paste('654321')
        await expect(review.getByLabel('Code result')).toHaveText(
          'Edit rejected',
        )
        await expect(code).toHaveValue('123456')
        await review.getByText('Accept edits', { exact: true }).click()
        await paste('654-321')
        await expect(code).toHaveValue('654321')
        await expect(code).toHaveAttribute('aria-invalid', 'true')
        await expect(code).toHaveAccessibleDescription(/Wrong code/)
        await review.getByText('Clear wrong code', { exact: true }).click()
        await paste('444444')
        await expect(code).toHaveValue('')
        await expect(review.getByText('Wrong code. Try again.')).toBeVisible()
      }),
  )
}
