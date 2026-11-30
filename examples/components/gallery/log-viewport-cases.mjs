import { reviewPresetIds } from '../../shared/appearance/theme-preset-cases.ts'
import { expect } from '@playwright/test'
import { loadPage } from '../../shared/browser/runner.mjs'

const distanceFromEnd = (log) =>
  log.evaluate((node) => node.scrollHeight - node.scrollTop - node.clientHeight)

export async function logViewportCases({ url, record, reviewPage }) {
  for (const preset of reviewPresetIds) {
    await record(
      `gallery: log viewport width, stable footer and modified keys in ${preset}`,
      () =>
        reviewPage(async (page) => {
          await page.setViewportSize({ width: 1440, height: 960 })
          await loadPage(page, `${url}?gallery=log-viewport&preset=${preset}`)
          const chat = page.getByRole('region', { name: 'Project chat' })
          const log = chat.getByRole('log')
          const add = chat.getByRole('button', { name: 'Add message' })
          const width = await log.evaluate((node) => {
            const box = node.getBoundingClientRect()
            const parent = node.closest('form').getBoundingClientRect()
            return [box.width, parent.width]
          })
          expect(width[1]).toBeGreaterThan(480)
          expect(width[0]).toBe(width[1])
          await expect.poll(() => distanceFromEnd(log)).toBeLessThanOrEqual(1)
          const jump = chat.getByRole('button', { name: /^Jump to latest/ })
          await expect(jump).toHaveCount(0)
          const y = (await add.boundingBox()).y
          const consumed = await log.evaluate((node) =>
            ['ctrlKey', 'altKey', 'metaKey'].flatMap((modifier) =>
              [
                'ArrowUp',
                'ArrowDown',
                'PageUp',
                'PageDown',
                'Home',
                'End',
              ].filter(
                (key) =>
                  !node.dispatchEvent(
                    new KeyboardEvent('keydown', {
                      key,
                      [modifier]: true,
                      bubbles: true,
                      cancelable: true,
                    }),
                  ),
              ),
            ),
          )
          expect(consumed).toEqual([])
          await log.press('PageUp')
          await expect(jump).toBeVisible()
          expect((await add.boundingBox()).y).toBe(y)
        }),
    )
  }

  await record(
    'gallery: log viewport follows, anchors history and returns focus',
    () =>
      reviewPage(async (page) => {
        await page.setViewportSize({ width: 390, height: 820 })
        await loadPage(page, `${url}?gallery=log-viewport&viewport=phone`)
        const chat = page.getByRole('region', { name: 'Project chat' })
        const log = chat.getByRole('log', { name: 'Project messages' })
        const add = chat.getByRole('button', { name: 'Add message' })
        await expect(log).toHaveAttribute('aria-live', 'polite')
        await expect.poll(() => distanceFromEnd(log)).toBeLessThanOrEqual(1)
        await add.click()
        await expect(log.locator('[data-message="60"]')).toBeVisible()
        await expect.poll(() => distanceFromEnd(log)).toBeLessThanOrEqual(1)
        await log.press('PageUp')
        const jump = chat.getByRole('button', { name: /^Jump to latest/ })
        await expect(jump).toHaveText('Jump to latest')

        const anchor = await log.evaluate((node) => {
          const top = node.getBoundingClientRect().top + node.clientTop
          const row = [...node.querySelectorAll('[data-message]')].find(
            (entry) => entry.getBoundingClientRect().bottom > top,
          )
          return {
            id: row.dataset.message,
            offset: row.getBoundingClientRect().top - top,
          }
        })
        const offset = () =>
          log.locator(`[data-message="${anchor.id}"]`).evaluate((row) => {
            const viewport = row.closest('[role="log"]')
            return (
              row.getBoundingClientRect().top -
              viewport.getBoundingClientRect().top -
              viewport.clientTop
            )
          })
        await chat.getByRole('button', { name: 'Load older messages' }).click()
        await expect.poll(offset).toBeCloseTo(anchor.offset, 0)
        await add.click()
        await expect(jump).toHaveText('Jump to latest (1)')
        await expect.poll(offset).toBeCloseTo(anchor.offset, 0)
        await log.focus()
        await page.keyboard.press('Tab')
        await expect(jump).toBeFocused()
        await page.keyboard.press('Enter')
        await expect(jump).toHaveCount(0)
        await expect(log).toBeFocused()
        await expect.poll(() => distanceFromEnd(log)).toBeLessThanOrEqual(1)

        await log.press('Home')
        await expect(log.locator('[data-message="20"]')).toBeVisible()
        await expect
          .poll(() => log.evaluate((node) => node.scrollTop))
          .toBeGreaterThan(0)
        await log.press('End')
        await expect.poll(() => distanceFromEnd(log)).toBeLessThanOrEqual(1)
      }),
  )

  await record('gallery: log viewport retains a rejected follow request', () =>
    reviewPage(async (page) => {
      await loadPage(page, `${url}?gallery=log-viewport`)
      const sample = page.getByRole('region', { name: 'Follow requests' })
      const viewport = sample.getByRole('region', { name: 'Audit entries' })
      const jump = sample.getByRole('button', {
        name: 'Jump to latest audit entry',
      })
      await jump.press('Enter')
      await expect(sample.getByLabel('Follow request result')).toHaveText(
        'Follow request rejected',
      )
      await expect(jump).toBeFocused()
      await expect
        .poll(() => viewport.evaluate((node) => node.scrollTop))
        .toBe(0)
      await sample
        .getByRole('button', { name: 'Accept follow requests' })
        .click()
      await jump.press('Enter')
      await expect(sample.getByLabel('Follow request result')).toHaveText(
        'Follow request accepted',
      )
      await expect(viewport).toBeFocused()
      await expect.poll(() => distanceFromEnd(viewport)).toBeLessThanOrEqual(1)
    }),
  )

  await record(
    'gallery: log viewport streams 50000 lines without live announcements',
    () =>
      reviewPage(async (page) => {
        await loadPage(page, `${url}?gallery=log-viewport`)
        const stream = page.getByRole('region', { name: 'Streaming log' })
        const viewport = stream.getByRole('region', { name: 'Build output' })
        const count = stream.getByLabel('Log entry count')
        await expect(viewport).toHaveAttribute('aria-live', 'off')
        await expect(count).toHaveAttribute('aria-live', 'off')
        await expect(count).toHaveText('50000 entries')
        await expect
          .poll(() => distanceFromEnd(viewport))
          .toBeLessThanOrEqual(1)
        const rowCount = await viewport
          .locator('[data-slot="log-viewport-row"]')
          .count()
        expect(rowCount).toBeLessThan(100)
        const supportsTiming = await page.evaluate(() => {
          if (!PerformanceObserver.supportedEntryTypes.includes('longtask'))
            return false
          window.logLongTasks = []
          window.logTaskObserver = new PerformanceObserver((list) => {
            window.logLongTasks.push(
              ...list.getEntries().map(({ duration }) => duration),
            )
          })
          window.logTaskObserver.observe({ type: 'longtask' })
          return true
        })
        try {
          await stream.getByRole('button', { name: 'Append log line' }).click()
          await expect(count).toHaveText('50001 entries')
          await expect(viewport.getByText(/^50001 /)).toBeVisible()
          await expect
            .poll(() => distanceFromEnd(viewport))
            .toBeLessThanOrEqual(1)
          if (supportsTiming) {
            const durations = await page.evaluate(() => window.logLongTasks)
            expect(durations).toEqual([])
          }
        } finally {
          if (supportsTiming)
            await page.evaluate(() => window.logTaskObserver.disconnect())
        }
        await stream.getByRole('button', { name: 'Resume stream' }).click()
        await expect(count).not.toHaveText('50001 entries')
        await stream.getByRole('button', { name: 'Pause stream' }).click()
        await expect(
          stream.getByRole('button', { name: 'Resume stream' }),
        ).toBeVisible()
      }),
  )
}
