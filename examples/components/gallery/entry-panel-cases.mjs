import { loadPage } from '../../shared/browser/runner.mjs'
import { artifactPath } from '../../../scripts/artifacts.mjs'
import assert from 'node:assert/strict'
import { expect } from '@playwright/test'

export async function entryPanelCases({ page, url, record }) {
  await record(
    'entry panel: centered, responsive, scrollable and application-owned form',
    async () => {
      const frame = page.locator('.ui-entry-panel[data-size="container"]')
      const surface = frame.locator('.ui-entry-panel-surface')
      for (const scheme of [1, 2]) {
        await page.setViewportSize({ width: 1280, height: 900 })
        await loadPage(page, `${url}?galleryPreview=entry&scheme=${scheme}`)

        await expect(frame).toHaveAccessibleName('Welcome')
        await frame.evaluate((n) => (n.hidden = true))
        await expect(frame).toBeHidden()
        await frame.evaluate((n) => (n.hidden = false))
        const a = await frame.boundingBox(),
          b = await surface.boundingBox()
        assert.ok(Math.abs(a.x + a.width / 2 - b.x - b.width / 2) < 1)
        assert.ok(Math.abs(a.y + a.height / 2 - b.y - b.height / 2) < 1)
        assert.ok(b.width <= 480 && b.height < 600)
        const equalActions = async () => {
          const row = await frame
            .locator('.ui-entry-panel-actions')
            .boundingBox()
          const buttons = await frame
            .locator('.ui-entry-panel-actions > button')
            .evaluateAll((nodes) =>
              nodes.map((n) => n.getBoundingClientRect().toJSON()),
            )
          assert.equal(buttons.length, 2)
          assert.ok(Math.abs(buttons[0].width - buttons[1].width) < 1)
          assert.ok(Math.abs(buttons[0].x - row.x) < 1)
          assert.ok(
            Math.abs(buttons[1].x + buttons[1].width - row.x - row.width) < 1,
          )
          assert.ok(Math.abs(buttons[0].height - buttons[1].height) < 1)
        }
        await equalActions()

        await frame.getByLabel('Name', { exact: true }).fill('Ada')
        await frame
          .getByLabel('Email', { exact: true })
          .fill('ada@example.test')
        await frame
          .getByRole('button', { name: 'Continue', exact: true })
          .click()
        await expect(frame.getByRole('status')).toHaveText(
          'Example submitted. No request was sent.',
        )
        await page.screenshot({
          path: await artifactPath(`wfe-entry-${scheme}.png`),
        })
        await page.setViewportSize({ width: 320, height: 220 })
        await equalActions()
        const bounds = await surface.boundingBox()
        assert.ok(bounds.x >= 8 && bounds.x + bounds.width <= 312)
        assert.ok(bounds.y >= 8, 'overflow starts below the reachable top edge')
        assert.equal(
          await frame.evaluate((n) => n.scrollWidth <= n.clientWidth),
          true,
        )
        await frame.getByRole('button', { name: 'Clear', exact: true }).click()
        await expect(frame.getByLabel('Name', { exact: true })).toHaveValue('')
        await expect(frame.getByRole('status')).toBeEmpty()
      }
      await page.setViewportSize({ width: 1280, height: 900 })
      await loadPage(page, `${url}?gallery=entry`)
      const panel = await frame.boundingBox()
      const stage = await page.locator('.gallery-stage').boundingBox()
      assert.ok(
        Math.abs(panel.height - stage.height) < 1,
        'container mode fills the available gallery pane',
      )
    },
  )
}
