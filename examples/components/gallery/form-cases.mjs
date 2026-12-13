import { loadPage } from '../../shared/browser/runner.mjs'
import assert from 'node:assert/strict'
import { expect } from '@playwright/test'

export async function galleryFormCases({ page, url, record }) {
  await record(
    'gallery: generated decimal fields and compact repeated rows',
    async () => {
      await page.setViewportSize({ width: 1280, height: 900 })
      await loadPage(page, `${url}?gallery=repeated-fields`)
      const form = page.getByRole('form', { name: 'Invoice form' })
      const lines = form.getByRole('group', {
        name: 'Invoice lines',
        exact: true,
      })
      const plan = lines.getByRole('group', {
        name: '1',
        exact: true,
      })
      const setup = lines.getByRole('group', {
        name: '2',
        exact: true,
      })
      await expect(lines.getByRole('button', { name: 'Add row' })).toHaveCount(
        0,
      )
      await expect(lines.locator('.ui-form-repeat-header')).toBeVisible()
      await expect(lines).toHaveCSS('border-top-width', '0px')
      await expect(
        plan.getByRole('button', { name: 'Remove Invoice lines row 1' }),
      ).toHaveCount(0)
      await expect(plan.getByRole('textbox', { name: 'Amount' })).toHaveCount(0)
      await expect(plan.getByText('125.00', { exact: true })).toBeVisible()
      await expect(plan.getByRole('textbox', { name: 'Note' })).toBeDisabled()
      await plan.getByRole('button', { name: /^Billing/ }).click()
      await expect(page.getByRole('option')).toHaveText(['Monthly', 'Yearly'])
      await page.keyboard.press('Escape')
      await setup.getByRole('button', { name: /^Billing/ }).click()
      await expect(page.getByRole('option')).toHaveText(['One time'])
      await page.keyboard.press('Escape')

      await setup.getByRole('textbox', { name: 'Item' }).fill('Installation')
      await expect(
        setup.getByPlaceholder('Note for Installation'),
      ).toBeEditable()
      await setup
        .getByRole('button', { name: 'Remove Invoice lines row 2' })
        .press('Space')
      await expect(setup).toHaveCount(0)
      await expect(lines).toBeFocused()

      const adjustments = form.getByRole('group', {
        name: 'Adjustments',
        exact: true,
      })
      const add = adjustments.getByRole('button', { name: 'Add row' })
      await add.click()
      await expect(add).toHaveAttribute('aria-disabled', 'true')
      await expect(
        adjustments.getByRole('textbox', { name: 'Reason' }),
      ).toHaveCount(2)

      await form
        .getByRole('textbox', { name: 'Invoice total' })
        .fill('9007199254740995.0200')
      await form.getByRole('button', { name: 'Save invoice' }).click()
      await expect(
        page.getByText('Saved invoice total 9007199254740995.0200.'),
      ).toBeVisible()
    },
  )

  await record(
    'gallery: generated reference search saves a record ID',
    async () => {
      await page.setViewportSize({ width: 1280, height: 900 })
      await loadPage(page, `${url}?gallery=repeated-fields`)
      const form = page.getByRole('form', { name: 'Invoice form' })
      const customer = form.getByRole('combobox', { name: 'Customer' })
      const results = page.getByRole('listbox')
      await customer.fill('No')
      await expect(
        page.getByText('Type 3 or more characters', { exact: true }),
      ).toBeVisible()
      await expect(results.getByRole('option')).toHaveCount(0)
      await customer.fill('North')
      await expect(results).toHaveAttribute('aria-busy', 'true')
      await expect(results).not.toHaveAttribute('aria-busy', 'true')
      const scrollToEnd = () =>
        results.evaluate((node) => (node.scrollTop = node.scrollHeight))
      await scrollToEnd()
      await expect(results).toHaveAttribute('aria-busy', 'true')
      await expect(results).not.toHaveAttribute('aria-busy', 'true')
      await scrollToEnd()
      await results.getByRole('option', { name: 'North record 59' }).click()
      await expect(customer).toHaveValue('North record 59')
      await form.getByRole('button', { name: 'Save invoice' }).click()
      await expect(
        page.getByRole('status').filter({ hasText: 'Customer record 59.' }),
      ).toBeVisible()
    },
  )

  await record(
    'gallery: everything form validates, submits and resets in both modes',
    async () => {
      for (const scheme of [1, 2]) {
        await page.setViewportSize({ width: 1280, height: 900 })
        await loadPage(page, `${url}?gallery=everything&scheme=${scheme}`)
        const previewHost = page.locator('.gallery-example-host')
        const form = previewHost.getByRole('form', { name: 'Everything form' })
        await expect(form).toBeVisible()
        const name = form.getByRole('textbox', {
          name: 'Record name',
          exact: true,
        })
        const outline = () =>
          name.locator('..').evaluate((frame) => {
            const style = getComputedStyle(frame)
            return {
              widths: [
                style.borderTopWidth,
                style.borderRightWidth,
                style.borderBottomWidth,
                style.borderLeftWidth,
              ],
              colors: [
                style.borderTopColor,
                style.borderRightColor,
                style.borderBottomColor,
                style.borderLeftColor,
              ],
            }
          })
        const before = await outline()
        await form
          .getByRole('button', { name: 'Save example', exact: true })
          .click()
        await expect(form.getByRole('alert')).toContainText(
          'Review the highlighted fields.',
        )
        await expect(name).toBeFocused()
        const invalid = await outline()
        assert.deepEqual(invalid.widths, before.widths)
        assert.equal(new Set(invalid.widths).size, 1)
        assert.ok(parseFloat(invalid.widths[0]) > 0)
        assert.equal(new Set(invalid.colors).size, 1)
        assert.notDeepEqual(invalid.colors, before.colors)
        await name.fill('Combined example')
        await form
          .getByRole('textbox', { name: 'Contact email', exact: true })
          .fill('review@example.test')
        const quantity = form.getByRole('textbox', {
          name: 'Quantity',
          exact: true,
        })
        await quantity.fill('-1')
        await form
          .getByRole('button', { name: 'Save example', exact: true })
          .click()
        await expect(form.getByRole('alert')).toBeVisible()
        await expect(quantity).toBeFocused()
        await quantity.fill('24')
        await form.getByText('Send notifications', { exact: true }).click()
        const appointment = form.getByRole('textbox', { name: 'Appointment' })
        await form
          .getByRole('button', {
            name: 'Open Appointment date and time picker',
          })
          .click()
        const popup = page.getByRole('dialog', { name: 'Appointment' })
        await popup.locator('[data-date="2026-10-20"]').click()
        const dial = popup.getByRole('slider', { name: 'Hour' })
        await expect(dial).toBeFocused()
        await dial.press('ArrowDown')
        await expect(appointment).toHaveValue('2026-10-20 14:30')
        await popup.getByRole('button', { name: 'Apply date and time' }).click()
        await expect(appointment).toHaveValue('2026-10-20 13:30')
        await form
          .getByRole('button', { name: 'Save example', exact: true })
          .click()
        await expect(form.getByLabel('Saved example')).toContainText(
          'Combined example',
        )
        await form
          .getByRole('button', { name: 'Reset example', exact: true })
          .click()
        await expect(
          form.getByRole('textbox', { name: 'Record name', exact: true }),
        ).toHaveValue('')
        await expect(form.getByLabel('Saved example')).toHaveCount(0)
        await expect(quantity).toHaveValue('12')
        await expect(appointment).toHaveValue('2026-10-20 14:30')
        await expect(
          form.getByRole('checkbox', {
            name: 'Send notifications',
            exact: true,
          }),
        ).toBeChecked()
        await page.setViewportSize({ width: 390, height: 900 })
        assert.equal(
          await form.evaluate(
            (node) =>
              document.documentElement.scrollWidth <= innerWidth &&
              node.getBoundingClientRect().width <= innerWidth,
          ),
          true,
        )
      }
    },
  )
}
