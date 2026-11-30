import { expect } from '@playwright/test'
import { loadPage } from '../../shared/browser/runner.mjs'

export async function avatarHoverCardCases({ url, record, reviewPage }) {
  await record('avatar: pending and failed images keep the fallback size', () =>
    reviewPage(async (page) => {
      let release
      const loading = new Promise((resolve) => {
        release = resolve
      })
      await page.route(/\/cat-drawing[^/?]*\.svg(?:\?.*)?$/, async (route) => {
        if (route.request().resourceType() === 'image') await loading
        await route.continue()
      })
      const avatar = page.getByRole('img', { name: 'A drawing of a cat' })
      const fallback = avatar.getByText('NC', { exact: true })
      const drawing = avatar.locator('img')
      let before
      try {
        await loadPage(page, `${url}?gallery=avatar`, {
          waitUntil: 'domcontentloaded',
        })
        await expect(fallback).toBeVisible()
        await expect(drawing).toHaveCSS('visibility', 'hidden')
        before = await avatar.boundingBox()
      } finally {
        release()
      }
      await expect(drawing).toHaveCSS('visibility', 'visible')
      await expect(fallback).toBeHidden()
      const image = await drawing.elementHandle()
      await page
        .getByRole('button', { name: 'Load drawing', exact: true })
        .click()
      expect(
        await drawing.evaluate((node, current) => node === current, image),
      ).toBe(true)
      await image.dispose()
      await page
        .getByRole('button', { name: 'Load unavailable drawing' })
        .click()
      await expect(fallback).toBeVisible()
      await expect(drawing).toHaveCSS('visibility', 'hidden')
      expect(await avatar.boundingBox()).toEqual(before)
      await page
        .getByRole('button', { name: 'Load drawing', exact: true })
        .click()
      await expect(drawing).toHaveCSS('visibility', 'visible')
      expect(await avatar.boundingBox()).toEqual(before)
    }),
  )

  await record(
    'hover-card: pointer crosses into preview and leaves without moving focus',
    () =>
      reviewPage(async (page) => {
        await loadPage(page, `${url}?gallery=hover-card`)
        const link = page.getByRole('link', { name: 'Nadia Chen' })
        const card = page.getByRole('dialog', { name: 'Nadia Chen preview' })
        const initialFocus = await page.evaluateHandle(
          () => document.activeElement,
        )
        await link.hover()
        await expect(card).toHaveCount(0)
        await expect(card).toBeVisible()
        const origin = await link.boundingBox()
        const destination = await card.boundingBox()
        expect(origin).not.toBeNull()
        expect(destination).not.toBeNull()
        const gap = (origin.y + origin.height + destination.y) / 2
        await page.mouse.move(origin.x + origin.width / 2, gap)
        await page.waitForTimeout(350)
        await expect(card).toBeVisible()
        await card.getByRole('button', { name: 'Save contact' }).hover()
        await expect(card).toBeVisible()
        await page.mouse.move(3, 3)
        await expect(card).toHaveCount(0)
        expect(
          await page.evaluate(
            (node) => document.activeElement === node,
            initialFocus,
          ),
        ).toBe(true)
        await initialFocus.dispose()
      }),
  )

  await record(
    'hover-card: keyboard actions, Escape, and rejected preview requests',
    () =>
      reviewPage(async (page) => {
        await page.setViewportSize({ width: 390, height: 900 })
        await loadPage(page, `${url}?gallery=hover-card&viewport=phone`)
        const link = page.getByRole('link', { name: 'Nadia Chen' })
        const card = page.getByRole('dialog', { name: 'Nadia Chen preview' })
        const profile = card.getByRole('link', { name: 'View profile' })
        const result = page.getByLabel('Preview result')
        await link.focus()
        await expect(link).toBeFocused()
        await expect(card).toBeVisible()
        await expect(result).toHaveText('Preview opened')
        const bounds = await card.boundingBox()
        expect(bounds.x).toBeGreaterThanOrEqual(0)
        expect(bounds.x + bounds.width).toBeLessThanOrEqual(390)
        await page.keyboard.press('Tab')
        await expect(profile).toBeFocused()
        await page.keyboard.press('Shift+Tab')
        await expect(link).toBeFocused()
        await page.keyboard.press('Tab')
        await page.keyboard.press('Tab')
        await expect(
          card.getByRole('button', { name: 'Save contact' }),
        ).toBeFocused()
        await page.keyboard.press('Enter')
        await expect(
          card.getByRole('button', { name: 'Remove from contacts' }),
        ).toBeFocused()
        await page.keyboard.press('Escape')
        await expect(card).toHaveCount(0)
        await expect(link).toBeFocused()
        await page.keyboard.press('Tab')
        await expect(
          page.getByRole('checkbox', { name: 'Allow preview' }),
        ).toBeFocused()
        await page.keyboard.press('Shift+Tab')
        await expect(card).toBeVisible()
        await page.keyboard.press('Tab')
        await page.keyboard.press('Tab')
        await page.keyboard.press('Tab')
        await expect(
          page.getByRole('checkbox', { name: 'Allow preview' }),
        ).toBeFocused()
        await expect(card).toHaveCount(0)
        await page.keyboard.press('Space')
        await page.keyboard.press('Shift+Tab')
        await expect(result).toHaveText('Preview rejected')
        await expect(card).toHaveCount(0)
      }),
  )

  await record('hover-card: a touch tap follows the native link', () =>
    reviewPage(
      async (page) => {
        await loadPage(page, `${url}?gallery=hover-card&viewport=phone`)
        await page.getByRole('link', { name: 'Nadia Chen' }).tap()
        await expect(page).toHaveURL(/#nadia-profile$/)
        await expect(
          page.getByRole('dialog', { name: 'Nadia Chen preview' }),
        ).toHaveCount(0)
        await expect(page.getByLabel('Preview result')).toBeEmpty()
      },
      { hasTouch: true, viewport: { width: 390, height: 900 } },
    ),
  )
}
