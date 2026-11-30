import { reviewPresetIds } from '../../shared/appearance/theme-preset-cases.ts'
import { readFile } from 'node:fs/promises'
import { expect } from '@playwright/test'
import { loadPage } from '../../shared/browser/runner.mjs'

export async function attachmentCases({ url, record, reviewPage }) {
  await record(
    'gallery: attachment previews report progress, retry and controlled removal',
    () =>
      reviewPage(async (page) => {
        await loadPage(page, `${url}?gallery=attachments`)
        const upload = page.getByRole('region', {
          name: 'Attachment upload example',
        })
        const list = upload.getByRole('group', { name: 'Project attachments' })
        const row = list
          .getByRole('listitem')
          .filter({ hasText: 'project-plan.txt' })
        const drawing = list
          .getByRole('listitem')
          .filter({ hasText: 'cat-drawing.svg' })
        const thumbnail = drawing.locator('img')
        await expect(thumbnail).toHaveAttribute('src', /^blob:/)
        await expect
          .poll(() =>
            thumbnail.evaluate((node) => [
              node.naturalWidth,
              node.naturalHeight,
            ]),
          )
          .toEqual([192, 192])
        await expect(row.locator('img')).toHaveCount(0)
        await expect(row).toContainText('Ready')
        await upload
          .getByRole('button', { name: 'Upload attachments' })
          .press('Enter')
        await expect(
          row.getByRole('progressbar', { name: 'project-plan.txt' }),
        ).toBeVisible()
        await expect(row.getByRole('status')).toHaveText('Upload timed out.')
        await row
          .getByRole('button', { name: 'Retry project-plan.txt' })
          .press('Space')
        await expect(row.getByRole('status')).toHaveText('Complete')
        await upload.getByText('Accept removals', { exact: true }).click()
        const remove = row.getByRole('button', {
          name: 'Remove project-plan.txt',
        })
        await remove.press('Enter')
        await expect(upload.getByLabel('Attachment result')).toHaveText(
          'Removal rejected',
        )
        await expect(remove).toBeFocused()
        await upload.getByText('Accept removals', { exact: true }).click()
        await remove.press('Enter')
        await expect(row).toHaveCount(0)
        await expect(
          list.getByRole('button', { name: 'Remove notes.txt' }),
        ).toBeFocused()
      }),
  )

  for (const preset of reviewPresetIds) {
    for (const scheme of [1, 2]) {
      await record(
        `gallery: image crop handle surface in ${preset} scheme ${scheme}`,
        () =>
          reviewPage(async (page) => {
            for (const state of ['default', 'disabled']) {
              await loadPage(
                page,
                `${url}?gallery=image-crop&preset=${preset}&scheme=${scheme}&state=${state}`,
              )
              const handle = page
                .locator('[data-slot="image-crop-resize"]')
                .first()
              await expect(handle).toBeVisible()
              if (state === 'disabled') await expect(handle).toBeDisabled()
              else await expect(handle).toBeEnabled()
              const color = await handle.evaluate((node) => {
                const sample = document.createElement('canvas').getContext('2d')
                sample.fillStyle = getComputedStyle(node).backgroundColor
                sample.fillRect(0, 0, 1, 1)
                return sample.getImageData(0, 0, 1, 1).data[3]
              })
              expect(color).toBe(255)
            }
          }),
      )
    }
  }

  await record(
    'gallery: image crop supports keyboard, pointer, rejection and canvas export',
    () =>
      reviewPage(async (page) => {
        await page.setViewportSize({ width: 390, height: 820 })
        await loadPage(
          page,
          `${url}?gallery=image-crop&viewport=phone&preset=laser&scheme=2`,
        )
        const crop = page.getByRole('region', { name: 'Cat drawing crop' })
        const area = crop.getByRole('group', { name: 'Crop area' })
        const resize = crop.getByRole('button', { name: 'Resize crop' })
        const dimensions = crop.locator('[data-slot="image-crop-dimensions"]')
        await expect(dimensions).toHaveText('96 × 96 pixels at 32, 24')
        await area.press('ArrowRight')
        await area.press('Shift+ArrowDown')
        await expect(dimensions).toHaveText('97 × 97 pixels at 33, 24')
        await page.keyboard.press('Tab')
        await expect(resize).toBeFocused()
        await page.keyboard.press('ArrowLeft')
        await expect(dimensions).toHaveText('96 × 96 pixels at 33, 24')
        await crop.getByText('Accept crop changes', { exact: true }).click()
        await area.press('Shift+ArrowRight')
        await expect(crop.getByLabel('Crop result')).toHaveText(
          'Crop change rejected',
        )
        await expect(dimensions).toHaveText('96 × 96 pixels at 33, 24')
        await crop.getByText('Accept crop changes', { exact: true }).click()
        const box = await area.boundingBox()
        expect(box).toBeTruthy()
        await page.mouse.move(box.x + 15, box.y + 15)
        await page.mouse.down()
        await page.mouse.move(box.x + 35, box.y + 27, { steps: 5 })
        await page.mouse.up()
        await expect(area).toBeFocused()
        await expect(dimensions).not.toHaveText('96 × 96 pixels at 33, 24')
        await expect(
          crop.locator('[data-slot="image-crop-announcement"]'),
        ).toHaveText('96 × 96 pixels at 33, 24')
        const handle = await resize.boundingBox()
        expect(handle).toBeTruthy()
        await page.mouse.move(
          handle.x + handle.width / 2,
          handle.y + handle.height / 2,
        )
        await page.mouse.down()
        await page.mouse.move(
          handle.x + handle.width / 2 + 12,
          handle.y + handle.height / 2 + 12,
          { steps: 4 },
        )
        await page.mouse.up()
        await expect(dimensions).toHaveText(/^108 × 108 pixels at /)
        await crop.getByRole('button', { name: 'Export crop' }).click()
        await expect(crop.getByLabel('Crop result')).toHaveText(
          'Saved 108 × 108 pixels',
        )
        await expect
          .poll(() =>
            crop
              .getByRole('img', { name: 'Cropped preview' })
              .locator('img')
              .evaluate((node) => [node.naturalWidth, node.naturalHeight]),
          )
          .toEqual([108, 108])
      }),
  )

  await record(
    'gallery: FileInput composes with attachment previews and image crop in a form',
    () =>
      reviewPage(async (page) => {
        await page.setViewportSize({ width: 390, height: 820 })
        await loadPage(page, `${url}?gallery=attachments&viewport=phone`)
        const combined = page.getByRole('region', {
          name: 'Select and crop attachments',
        })
        const file = combined.locator('input[type="file"]')
        const drawing = new URL(
          '../../shared/appearance/cat-drawing.svg',
          import.meta.url,
        )
        await file.setInputFiles([
          {
            name: 'source.svg',
            mimeType: 'image/svg+xml',
            buffer: await readFile(drawing),
          },
          {
            name: 'notes.txt',
            mimeType: 'text/plain',
            buffer: Buffer.from('Crop notes'),
          },
        ])
        const list = combined.getByRole('group', { name: 'Selected files' })
        await expect(list.getByRole('listitem')).toHaveCount(2)
        await expect(
          combined.locator('[data-slot="file-input-list"]'),
        ).toHaveCount(0)
        await expect(
          combined.getByRole('group', { name: 'Crop area' }),
        ).toBeVisible()
        await expect
          .poll(() =>
            combined
              .locator('[data-slot="image-crop"] img')
              .evaluate((node) => [node.naturalWidth, node.naturalHeight]),
          )
          .toEqual([192, 192])
        await combined.getByRole('button', { name: 'Review selection' }).click()
        await expect(combined.getByLabel('Selected file result')).toHaveText(
          '2 files selected',
        )
        await list.getByRole('button', { name: 'Remove source.svg' }).click()
        await expect(
          combined.getByRole('group', { name: 'Crop area' }),
        ).toHaveCount(0)
        await expect(list.getByRole('listitem')).toHaveCount(1)
      }),
  )
}
