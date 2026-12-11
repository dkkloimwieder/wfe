import { reviewPresetIds } from '../../shared/appearance/theme-preset-cases.ts'
import { expect } from '@playwright/test'
import { loadPage } from '../../shared/browser/runner.mjs'

const phone = { width: 390, height: 820 }

async function dragTouch(page, x, y, delta, during, axis = 'y') {
  const client = await page.context().newCDPSession(page)
  const dispatch = (type, distance) =>
    client.send('Input.dispatchTouchEvent', {
      type,
      touchPoints:
        distance === undefined
          ? []
          : [
              {
                x: x + (axis === 'x' ? distance : 0),
                y: y + (axis === 'y' ? distance : 0),
                id: 1,
              },
            ],
    })
  try {
    await dispatch('touchStart', 0)
    for (const step of [0.2, 0.4, 0.6, 0.8, 1]) {
      await dispatch('touchMove', step * delta)
    }
    await during?.()
    await dispatch('touchEnd')
  } finally {
    await client.detach()
  }
}

async function openSheet(page, url, name, appearance = '') {
  const trigger = page.getByRole('button', { name, exact: true })
  await loadPage(page, `${url}?gallery=dialogs&viewport=phone${appearance}`, {
    waitUntil: 'domcontentloaded',
    ready: () => expect(trigger).toBeVisible({ timeout: 15_000 }),
  })
  await trigger.tap()
  const sheet = page.getByRole('dialog', { name, exact: true })
  await expect(sheet).toBeVisible()
  return { trigger, sheet }
}

async function dragHandle(page, handle, delta, during) {
  const box = await handle.boundingBox()
  if (!box) throw new Error('Expected a visible Sheet handle')
  await dragTouch(
    page,
    box.x + box.width / 2,
    box.y + box.height / 2,
    delta,
    during,
  )
}

function handleStyle(handle) {
  return handle.evaluate((button) => {
    const properties = [
      'width',
      'height',
      'padding',
      'border',
      'border-radius',
      'background-color',
      'color',
      'box-shadow',
      'font-size',
      'cursor',
      'touch-action',
      'outline',
    ]
    const style = getComputedStyle(button)
    return Object.fromEntries(
      properties.map((property) => [
        property,
        style.getPropertyValue(property),
      ]),
    )
  })
}

export async function sheetCases({
  url,
  record,
  reviewPage,
  representative = false,
}) {
  const touchPage = { viewport: phone, hasTouch: true, isMobile: true }
  for (const [index, preset] of reviewPresetIds.entries()) {
    for (const scheme of [1, 2]) {
      if (representative && scheme !== (index % 2) + 1) continue
      await record(
        `gallery: Sheet grip shares the DragHandle style in ${preset} scheme ${scheme}`,
        () =>
          reviewPage(async (page) => {
            const appearance = `&preset=${preset}&scheme=${scheme}`
            const reference = page.getByRole('button', {
              name: 'Move draft document',
            })
            await loadPage(page, `${url}?gallery=drag-and-drop${appearance}`, {
              ready: () => expect(reference).toBeVisible(),
            })
            const resting = await handleStyle(reference)
            await reference.focus()
            const focused = await handleStyle(reference)
            await reference.press('Space')
            await expect(reference).toHaveCSS('cursor', 'grabbing')
            await reference.press('Escape')

            const { sheet } = await openSheet(
              page,
              url,
              'Swipe to dismiss',
              appearance,
            )
            const handle = sheet.getByRole('button', { name: 'Dismiss sheet' })
            await expect(handle).toBeFocused()
            await page.keyboard.press('Tab')
            await handle.focus()
            expect(await handleStyle(handle)).toEqual(focused)
            await sheet.locator('[data-slot="sheet-close-button"]').focus()
            expect(await handleStyle(handle)).toEqual(resting)
            await expect(handle).toHaveText('')
            await expect(handle.locator('svg circle')).toHaveCount(6)
            await dragHandle(page, handle, 175, async () => {
              await expect(handle).toHaveCSS('cursor', 'grabbing')
            })
            await expect(sheet).toBeHidden()
          }, touchPage),
      )
      await record(
        `gallery: Sheet trusted touch dismissal and focus in ${preset} scheme ${scheme}`,
        () =>
          reviewPage(async (page) => {
            const { trigger, sheet } = await openSheet(
              page,
              url,
              'Swipe to dismiss',
              `&preset=${preset}&scheme=${scheme}`,
            )
            const bounds = await sheet.boundingBox()
            if (!bounds) throw new Error('Expected a visible Sheet')
            await dragTouch(page, 14, bounds.y + 12, 170, async () => {
              await expect(sheet).toHaveAttribute('data-sheet-dragging', '')
              const moved = await sheet.boundingBox()
              expect(moved.y).toBeGreaterThan(bounds.y + 90)
            })
            await expect(sheet).toBeHidden()
            await expect(trigger).toBeFocused()
          }, touchPage),
      )
    }
  }

  await record(
    'gallery: Sheet trusted touch snaps up and down and offers keyboard sizes',
    () =>
      reviewPage(
        async (page) => {
          const { sheet } = await openSheet(page, url, 'Snap positions')
          const handle = sheet.getByRole('button', { name: 'Resize sheet' })
          await expect(sheet).toHaveAttribute('data-sheet-snap', '0.4')
          await dragHandle(page, handle, -370, async () => {
            await expect(sheet).toHaveAttribute('data-sheet-dragging', '')
          })
          await expect(sheet).toHaveAttribute('data-sheet-snap', '1')
          await dragHandle(page, handle, 400)
          await expect(sheet).toHaveAttribute('data-sheet-snap', '0.4')
          await handle.press('Enter')
          await expect(sheet).toHaveAttribute('data-sheet-snap', '1')
          await handle.press('Space')
          await expect(sheet).toHaveAttribute('data-sheet-snap', '0.4')
          await handle.press('ArrowUp')
          await expect(sheet).toHaveAttribute('data-sheet-snap', '1')
          await handle.press('ArrowDown')
          await expect(sheet).toHaveAttribute('data-sheet-snap', '0.4')
          await sheet.getByText('Accept size changes').click()
          await handle.press('ArrowUp')
          await expect(sheet).toHaveAttribute('data-sheet-snap', '0.4')
          await dragHandle(page, handle, -370)
          await expect(sheet).toHaveAttribute('data-sheet-snap', '0.4')
          await handle.press('Escape')
          await expect(sheet).toBeHidden()
        },
        { ...touchPage, reducedMotion: 'reduce' },
      ),
  )

  await record(
    'gallery: Sheet trusted touch scrolls first and dismisses on a new drag at the top',
    () =>
      reviewPage(async (page) => {
        const { sheet } = await openSheet(page, url, 'Scrollable content')
        const top = () => sheet.evaluate((node) => node.scrollTop)
        const bounds = await sheet.boundingBox()
        if (!bounds) throw new Error('Expected a visible Sheet')
        const y = bounds.y
        await expect(sheet).toHaveAttribute('data-sheet-at-scroll-edge', '')
        await dragTouch(page, 55, y + 340, -240)
        await expect.poll(top).toBeGreaterThan(60)
        await expect(sheet).not.toHaveAttribute('data-sheet-at-scroll-edge', '')
        await dragTouch(page, 55, y + 20, 400, async () => {
          await expect(sheet).not.toHaveAttribute('data-sheet-dragging', '')
        })
        await expect.poll(top).toBeLessThanOrEqual(1)
        await expect(sheet).toHaveAttribute('data-sheet-at-scroll-edge', '')
        expect(
          await page.evaluate(
            () => getComputedStyle(document.documentElement).overflow,
          ),
        ).toBe('hidden')
        await expect(sheet).toHaveCSS('overscroll-behavior', 'contain')
        await dragTouch(page, 65, y + 90, 210)
        await expect(sheet).toBeHidden()
      }, touchPage),
  )

  await record(
    'gallery: Sheet grip remains in place and dismisses after scrolling',
    () =>
      reviewPage(async (page) => {
        const { sheet } = await openSheet(page, url, 'Scrollable content')
        const handle = sheet.getByRole('button', { name: 'Dismiss sheet' })
        const before = await handle.boundingBox()
        await sheet.evaluate((node) => {
          node.scrollTop = 220
        })
        await expect(sheet).not.toHaveAttribute('data-sheet-at-scroll-edge', '')
        const panel = await sheet.boundingBox()
        const scrolled = await handle.boundingBox()
        expect(scrolled.y).toBeGreaterThanOrEqual(panel.y)
        expect(scrolled.y).toBe(before.y)
        expect(
          await handle.evaluate((button) => {
            const row = button.parentElement
            const panel = row.parentElement
            const border = parseFloat(getComputedStyle(panel).borderTopWidth)
            return (
              row.getBoundingClientRect().top -
              panel.getBoundingClientRect().top -
              border
            )
          }),
        ).toBeCloseTo(0)
        await dragHandle(page, handle, 190, async () => {
          await expect(handle).toHaveCSS('cursor', 'grabbing')
        })
        await expect(sheet).toBeHidden()
      }, touchPage),
  )

  for (const [side, sign] of [
    ['Left', -1],
    ['Right', 1],
  ]) {
    await record(
      `gallery: Sheet ${side.toLowerCase()} swipe keeps the physical RTL edge`,
      () =>
        reviewPage(
          async (page) => {
            const open = page.getByRole('button', { name: 'Open wide sheet' })
            await loadPage(page, `${url}?gallery=dialogs`, {
              ready: () => expect(open).toBeVisible(),
            })
            const settings = page.getByRole('group', { name: 'Sheet options' })
            await settings.getByRole('button', { name: /^Size/ }).click()
            await page
              .getByRole('option', { name: 'Default', exact: true })
              .click()
            await settings.getByRole('button', { name: /^Side/ }).click()
            await page.getByRole('option', { name: side, exact: true }).click()
            await page.evaluate(() => {
              document.documentElement.dir = 'rtl'
            })
            const trigger = page.getByRole('button', {
              name: 'Open sheet',
              exact: true,
            })
            const sheet = page.getByRole('dialog', {
              name: 'Sheet',
              exact: true,
            })
            await trigger.tap()
            await expect(sheet).toHaveCSS('direction', 'rtl')
            const before = await sheet.boundingBox()
            expect(side === 'Left' ? before.x : before.x + before.width).toBe(
              side === 'Left' ? 0 : 1000,
            )
            const handle = sheet.getByRole('button', { name: 'Dismiss sheet' })
            await expect(handle).toHaveCount(0)
            await page.keyboard.press('Escape')
            await expect(sheet).toBeHidden()

            await page.getByText('Enable sheet swipe', { exact: true }).click()
            await trigger.tap()
            await expect(handle).toBeVisible()
            expect(await sheet.boundingBox()).toEqual(before)
            const box = await handle.boundingBox()
            await dragTouch(
              page,
              box.x + box.width / 2,
              box.y + box.height / 2,
              160 * sign,
              async () => {
                const tracked = await sheet.boundingBox()
                expect((tracked.x - before.x) * sign).toBeGreaterThan(100)
                await expect(handle).toHaveCSS('cursor', 'grabbing')
              },
              'x',
            )
            await expect(sheet).toBeHidden()
          },
          {
            ...touchPage,
            viewport: { width: 1000, height: 820 },
            isMobile: false,
            reducedMotion: 'reduce',
          },
        ),
    )
  }

  await record('gallery: Sheet trusted touch preserves a nested Select', () =>
    reviewPage(
      async (page) => {
        const { sheet } = await openSheet(page, url, 'Snap positions')
        const handle = sheet.getByRole('button', { name: 'Resize sheet' })
        await handle.press('ArrowUp')
        const select = sheet.getByRole('button', { name: 'Meeting location' })
        await select.tap()
        const option = page.getByRole('option', { name: 'Remote' })
        await expect(option).toBeVisible()
        const box = await option.boundingBox()
        if (!box) throw new Error('Expected a visible Select option')
        await dragTouch(
          page,
          box.x + box.width / 2,
          box.y + box.height / 2,
          150,
          async () => {
            await expect(sheet).not.toHaveAttribute('data-sheet-dragging', '')
          },
        )
        await expect(option).toBeVisible()
        await expect(sheet).toHaveAttribute('data-sheet-snap', '1')
        await option.tap()
        await expect(select).toContainText('Remote')
        await expect(select).toBeFocused()
        await expect(sheet).toBeVisible()
      },
      { ...touchPage, reducedMotion: 'reduce' },
    ),
  )

  for (const reducedMotion of ['no-preference', 'reduce']) {
    await record(
      `gallery: Sheet rejected touch dismissal returns with motion set to ${reducedMotion}`,
      () =>
        reviewPage(
          async (page) => {
            const { sheet } = await openSheet(page, url, 'Rejected dismissal')
            const handle = sheet.getByRole('button', { name: 'Dismiss sheet' })
            const before = await sheet.boundingBox()
            const zeroDuration = /^0s(?:, 0s)*$/
            if (reducedMotion === 'reduce') {
              await expect(sheet).toHaveCSS('transition-duration', zeroDuration)
            } else {
              await expect(sheet).not.toHaveCSS(
                'transition-duration',
                zeroDuration,
              )
            }
            await dragHandle(page, handle, 200, async () => {
              await expect(sheet).toHaveAttribute('data-sheet-dragging', '')
              expect((await sheet.boundingBox()).y).toBeGreaterThan(
                before.y + 150,
              )
            })
            await expect(sheet.getByLabel('Dismissal result')).toHaveText(
              'Dismissal rejected.',
            )
            await expect.poll(() => sheet.boundingBox()).toEqual(before)
            await sheet.getByText('Allow dismissal').click()
            await handle.press('Enter')
            await expect(sheet).toBeHidden()
          },
          { ...touchPage, reducedMotion },
        ),
    )
  }
}
