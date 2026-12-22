import { reviewPresetIds } from '../../shared/appearance/theme-preset-cases.ts'
import { expect } from '@playwright/test'
import { loadPage } from '../../shared/browser/runner.mjs'
import { expectOutsideDayRing } from '../../shared/browser/calendar-rings.mjs'
import { expectSamePickerAnchor, pickerBounds } from './time-cases.mjs'

export async function eventCalendarCases({
  url,
  record,
  reviewPage,
  representative = false,
}) {
  // Layout and palette cases still use every preset. Repeat the editing
  // workflows for each input path and direction within two of those presets.
  const reviewsDirection = (preset, direction) =>
    !representative || preset === (direction === 'ltr' ? 'default' : 'clean')
  const open = async (page, phone = false, preset = 'default', scheme = 1) => {
    await page.setViewportSize(
      phone ? { width: 390, height: 820 } : { width: 1440, height: 960 },
    )
    await loadPage(
      page,
      `${url}?gallery=event-calendar&preset=${preset}&scheme=${scheme}${phone ? '&viewport=phone' : ''}`,
    )
    const review = page.locator('section[aria-label="Event calendar review"]')
    await expect(
      review.getByRole('grid', { name: 'November 2026' }),
    ).toBeVisible()
    return review
  }
  async function recipe(page, review, name) {
    await review.getByRole('button', { name: /^Calendar recipe / }).click()
    await page.getByRole('option', { name, exact: true }).click()
  }
  async function switchView(page, review, name) {
    await review.getByRole('button', { name: /^Calendar view / }).click()
    await page.getByRole('option', { name, exact: true }).click()
  }

  for (const preset of reviewPresetIds) {
    for (const scheme of [1, 2]) {
      await record(
        `event-calendar: shared Gantt face ${preset} scheme ${scheme}`,
        () =>
          reviewPage(async (page) => {
            const review = await open(page, false, preset, scheme)
            await recipe(page, review, 'Edit the schedule')
            const style = (locator) =>
              locator.evaluate((node) => {
                const css = getComputedStyle(node)
                const sides = ['top', 'right', 'bottom', 'left']
                return {
                  width: sides.map((side) =>
                    css.getPropertyValue(`border-${side}-width`),
                  ),
                  color: sides.map((side) =>
                    css.getPropertyValue(`border-${side}-color`),
                  ),
                  radius: css.borderRadius,
                  background: css.backgroundColor,
                  font: [
                    css.fontFamily,
                    css.fontSize,
                    css.fontWeight,
                    css.lineHeight,
                  ],
                }
              })
            const focus = async (locator) => {
              await page.mouse.move(1, 1)
              await page.keyboard.press('Tab')
              await locator.focus()
              return locator.evaluate((node) => {
                const css = getComputedStyle(node)
                return [
                  css.outlineWidth,
                  css.outlineStyle,
                  css.outlineColor,
                  css.outlineOffset,
                ]
              })
            }
            const calendar = review.locator('[data-event-id="ship"]:visible')
            const locked = review.locator('[data-event-id="rollout"]:visible')
            await expect(calendar).toBeVisible()
            await expectLabelFits(
              calendar.locator('.ui-event-calendar-event-label[data-value]'),
            )
            const face = await style(calendar)
            expect(new Set(face.color).size).toBe(1)
            await calendar.hover()
            const hover = await style(calendar)
            const focused = await focus(calendar)
            await expect(locked.locator('.ui-gantt-lock')).toBeVisible()
            const lockedStyle = await style(locked)
            await loadPage(
              page,
              `${url}?gallery=gantt&preset=${preset}&scheme=${scheme}`,
            )
            const gantt = page.locator('[data-interval="research-work"]')
            const lockedBar = page.locator('[data-interval="planning-summary"]')
            await expect(gantt).toBeVisible()
            await expectLabelFits(
              lockedBar.locator('.ui-gantt-bar-label[data-value]'),
            )
            expect(face).toEqual(await style(gantt))
            await gantt.hover()
            expect(hover).toEqual(await style(gantt))
            expect(focused).toEqual(await focus(gantt))
            expect(lockedStyle.color).toEqual((await style(lockedBar)).color)
          }),
      )
    }
  }

  await record(
    'event-calendar: inside continuation icons and start alignment',
    () =>
      reviewPage(async (page) => {
        const review = await open(page)
        const grid = review.getByRole('grid')
        for (const direction of ['ltr', 'rtl']) {
          await grid.evaluate(
            (node, dir) => node.setAttribute('dir', dir),
            direction,
          )
          const continued = grid.locator(
            '[data-event-id]:is([data-continues-before], [data-continues-after]):visible',
          )
          expect(await continued.count()).toBeGreaterThan(0)
          for (const event of await continued.all()) {
            const box = await event.boundingBox()
            const icons = event.locator('.ui-event-calendar-continuation')
            const before =
              (await event.getAttribute('data-continues-before')) !== null
            const after =
              (await event.getAttribute('data-continues-after')) !== null
            await expect(icons).toHaveCount(Number(before) + Number(after))
            await expect(event).toHaveCSS('text-align', 'start')
            for (const icon of await icons.all()) {
              const rect = await icon.boundingBox()
              expect(rect.x).toBeGreaterThan(box.x)
              expect(rect.x + rect.width).toBeLessThan(box.x + box.width)
            }
          }
        }
        await grid.locator('button[data-date="2026-11-12"]').click()
        const overflow = page.getByRole('dialog', {
          name: 'Thursday, November 12, 2026',
        })
        await expect(overflow).toHaveAttribute('dir', 'rtl')
        const continuation = overflow.locator('[data-event-id="rollout"]')
        await expect(continuation).toHaveAccessibleName(
          /Continues from earlier.*Continues later/,
        )
        await page.keyboard.press('Escape')
        const picker = review.getByRole('textbox', { name: 'Go to date' })
        await expect(picker).toHaveAttribute('required', '')
        await expect(
          review.locator('[data-slot="date-picker-clear-button"]'),
        ).toBeHidden()
        const accepted = await picker.inputValue()
        await picker.fill('')
        await picker.press('Tab')
        await expect(picker).toHaveValue(accepted)
        await expect(grid).toHaveAccessibleName('November 2026')
      }),
  )

  await record(
    'event-calendar: toolbar, overflow, keyboard and Admin details',
    () =>
      reviewPage(async (page) => {
        const review = await open(page)
        const grid = review.getByRole('grid')
        const day = grid.locator('button[data-date="2026-11-12"]')
        const more = grid.getByRole('button', {
          name: /more events on Thursday, November 12/,
        })
        await expect(grid.getByRole('columnheader')).toHaveCount(7)
        await expect(grid.getByRole('gridcell')).toHaveCount(42)
        await expect(day).toHaveAttribute('aria-current', 'date')
        await expect(
          grid.locator('[data-continues-after]').first(),
        ).toBeVisible()
        const rollout = grid.locator('[data-event-id="rollout"]').first()
        const dayBox = await grid.getByRole('gridcell').first().boundingBox()
        const spanBox = await rollout.boundingBox()
        expect(spanBox.width).toBeGreaterThan(6 * dayBox.width)
        await day.focus()
        const inDay = await day.evaluate(
          (node) =>
            [
              ...node.closest('[role="gridcell"]').querySelectorAll('button'),
            ].filter((button) => button.tabIndex === 0).length,
        )
        for (let step = 1; step < inDay; step++)
          await page.keyboard.press('Tab')
        await expect(more).toBeFocused()
        await page.keyboard.press('Enter')
        const overflow = page.getByRole('dialog', {
          name: 'Thursday, November 12, 2026',
        })
        await expect(overflow.getByRole('listitem')).toHaveCount(11)
        await expect(
          overflow.getByRole('button', { name: /^Pilot rollout/ }),
        ).toBeFocused()
        await page.keyboard.press('Escape')
        await expect(more).toBeFocused()
        await expect(overflow).toBeHidden()
        const originalOverflow = await more.getAttribute('aria-label')
        const calendar = review.getByRole('region', {
          name: 'Release schedule',
        })
        await calendar.evaluate((node) =>
          node.style.setProperty('block-size', '80rem'),
        )
        await expect
          .poll(async () =>
            Number.parseInt(await more.getAttribute('aria-label'), 10),
          )
          .toBeLessThan(Number.parseInt(originalOverflow, 10))
        await calendar.evaluate((node) =>
          node.style.removeProperty('block-size'),
        )
        await expect(more).toHaveAttribute('aria-label', originalOverflow)

        await review.getByRole('button', { name: /^Calendar view / }).click()
        await expect(page.getByRole('option')).toHaveCount(4)
        await page.getByRole('option', { name: 'Month' }).click()
        await review.getByRole('button', { name: 'Next month' }).click()
        await expect(grid).toHaveAccessibleName('December 2026')
        await review.getByRole('button', { name: 'Previous month' }).click()
        await expect(grid).toHaveAccessibleName('November 2026')
        const picker = review.getByRole('textbox', { name: 'Go to date' })
        await picker.fill('2027-01-04')
        await picker.press('Tab')
        await expect(grid).toHaveAccessibleName('January 2027')
        await review.getByRole('button', { name: 'Today' }).click()
        await expect(grid).toHaveAccessibleName('November 2026')
        await grid.evaluate((node) => node.setAttribute('dir', 'rtl'))
        await day.focus()
        await page.keyboard.press('ArrowLeft')
        await expect(
          grid.locator('button[data-date="2026-11-13"]'),
        ).toBeFocused()

        await recipe(page, review, 'French, first weekday Sunday')
        await expect(grid).toHaveAccessibleName('novembre 2026')
        await expect(
          grid.getByRole('columnheader').first(),
        ).toHaveAccessibleName('dimanche')
        await recipe(page, review, 'Loading')
        await expect(
          review.locator('[data-slot="event-calendar-content"]'),
        ).toHaveAttribute('aria-busy', 'true')
        await expect(
          grid.locator('[data-event-id="rollout"]').first(),
        ).toBeVisible()
        await recipe(page, review, 'Rejected navigation')
        await review.getByRole('button', { name: 'Next month' }).click()
        await expect(grid).toHaveAccessibleName('November 2026')
        await expect(review.getByLabel('Navigation result')).toHaveText(
          'Declined 2026-12-12',
        )
        await review.getByRole('button', { name: 'Reject navigation' }).click()
        await review.getByRole('button', { name: 'Next month' }).click()
        await expect(grid).toHaveAccessibleName('December 2026')
        await recipe(page, review, 'Admin schedule')
        await expect(
          review.getByRole('region', { name: 'Release operations' }),
        ).toBeVisible()
        const event = grid.locator('[data-event-id="rollout"]').first()
        await event.click()
        const sheet = page.getByRole('dialog', { name: 'Pilot rollout' })
        await expect(sheet).toBeVisible()
        await expect(sheet).toHaveAttribute('data-side', 'right')
        await sheet.getByRole('button', { name: 'Close event details' }).click()
        await expect(sheet).toBeHidden()
        await expect(event).toBeFocused()
      }),
  )

  await record('event-calendar: month day rings clear their neighbors', () =>
    reviewPage(async (page) => {
      for (const preset of [
        'default',
        'clean-alt',
        'clean-ui',
        'vanilla-alt',
      ]) {
        for (const scheme of [1, 2]) {
          const review = await open(page, false, preset, scheme)
          const day = (value) =>
            review.locator(
              `[data-calendar-day="${value}"] .ui-event-calendar-date`,
            )
          const today = day('2026-11-12')
          const selected = day('2026-11-11')
          const hovered = day('2026-11-13')
          await expect(today).toHaveAttribute('aria-current', 'date')
          await today.press('ArrowLeft')
          await expect(selected).toBeFocused()
          await selected.press('Enter')
          const popup = page.getByRole('dialog', { name: /November 11/ })
          await expect(popup).toBeVisible()
          await page.keyboard.press('Escape')
          await expect(popup).toBeHidden()
          await expect(selected).toHaveAttribute('data-selected', '')
          await hovered.hover()
          if (preset === 'default') {
            await expectOutsideDayRing(selected, 'The selected month day')
            await expectOutsideDayRing(today, 'Today in the month grid')
            await expectOutsideDayRing(hovered, 'The hovered month day')
          }
        }
      }
    }),
  )
  await record('event-calendar: phone date selection and event list', () =>
    reviewPage(
      async (page) => {
        const review = await open(page, true)
        const grid = review.getByRole('grid')
        const list = review.locator('[data-slot="event-calendar-day-list"]')
        const toolbar = review.locator('[data-slot="event-calendar-toolbar"]')
        await expect(list).toBeVisible()
        const rows = await toolbar
          .locator(':scope > div')
          .evaluateAll(
            (parts) =>
              new Set(
                parts.map((part) =>
                  Math.round(part.getBoundingClientRect().top),
                ),
              ).size,
          )
        expect(rows).toBeLessThanOrEqual(2)
        const thirdEvent = list.getByRole('listitem').nth(2)
        await thirdEvent.scrollIntoViewIfNeeded()
        await expect(thirdEvent).toBeInViewport({ ratio: 1 })
        for (const face of await list.locator('[data-event-id]').all()) {
          await expect(face).toHaveCSS(
            'justify-content',
            /^(?:flex|flow)-start$/,
          )
          await expect(face).toHaveCSS('text-align', 'start')
        }
        await expect(list.getByRole('listitem')).toHaveCount(11)
        await expect(
          grid.getByRole('button', { name: /more events on/ }),
        ).toHaveCount(0)
        expect(
          await grid.evaluate((node) => node.scrollWidth),
        ).toBeLessThanOrEqual(390)
        const next = grid.locator('button[data-date="2026-11-13"]')
        await expect(
          next
            .locator('xpath=..')
            .locator('.ui-event-calendar-dots > span')
            .first(),
        ).toBeVisible()
        await next.tap()
        const dayEvents = page.getByRole('dialog', {
          name: 'Friday, November 13, 2026',
        })
        await expect(dayEvents).toBeVisible()
        await page.keyboard.press('Escape')
        await expect(dayEvents).toBeHidden()
        await expect(
          next.locator('xpath=ancestor::*[@role="gridcell"]'),
        ).toHaveAttribute('aria-selected', 'true')
        await expect(list).toHaveAccessibleName('Friday, November 13, 2026')
        await expect(list.getByRole('listitem')).toHaveCount(2)
        const event = list.getByRole('button', { name: /^Staff training/ })
        await event.press('Enter')
        await expect(
          page.getByRole('dialog', { name: 'Staff training' }),
        ).toBeVisible()
        await page.keyboard.press('Escape')
        await expect(event).toBeFocused()
      },
      { hasTouch: true },
    ),
  )
  await record('event-calendar: dense overflow reaches the last event', () =>
    reviewPage(async (page) => {
      const review = await open(page)
      await recipe(page, review, '2,000 events')
      const grid = review.getByRole('grid')
      await expect(grid.locator('[data-event-id]').first()).toBeVisible()
      expect(await grid.locator('[data-event-id]').count()).toBeLessThan(200)
      await grid
        .getByRole('button', { name: /more events on Thursday, November 12/ })
        .click()
      const overflow = page.getByRole('dialog', {
        name: 'Thursday, November 12, 2026',
      })
      const rows = overflow.getByRole('listitem')
      await expect(rows.first()).toBeVisible()
      const total = Number(await rows.first().getAttribute('aria-setsize'))
      expect(total).toBeGreaterThan(400)
      expect(await rows.count()).toBeLessThan(48)
      await expect(overflow.locator('[aria-posinset="1"] button')).toBeFocused()
      await page.keyboard.press('End')
      await expect(
        overflow.locator(`[aria-posinset="${total}"] button`),
      ).toBeFocused()
      await page.keyboard.press('Home')
      await expect(overflow.locator('[aria-posinset="1"] button')).toBeFocused()
      await page.keyboard.press('Escape')
      await expect(
        grid.getByRole('button', {
          name: /more events on Thursday, November 12/,
        }),
      ).toBeFocused()
    }),
  )

  await record(
    'event-calendar: week slots, sticky header and full overflow',
    () =>
      reviewPage(async (page) => {
        const review = await open(page)
        await recipe(page, review, 'Busy work week')
        const grid = review.getByRole('grid')
        const slot = (day, time) =>
          grid.getByRole('gridcell', {
            name: new RegExp(day + '.*' + time + '$'),
          })
        const first = slot('Thursday, November 12', '9:00 AM')
        const viewport = grid.locator('..')
        await expect(
          grid.getByRole('columnheader', { name: /November/ }),
        ).toHaveCount(7)
        const head = grid
          .locator('[data-slot="event-calendar-date-header"]')
          .first()
        const initial = await viewport.evaluate((node) => node.scrollTop)
        expect(initial).toBeGreaterThan(0)
        await first.focus()
        const event = first.getByRole('button', { name: /^Release sign-off/ })
        await page.keyboard.press('Tab')
        await expect(event).toBeFocused()
        const overflowSlot = slot('Thursday, November 12', '9:30 AM')
        await overflowSlot.focus()
        const more = overflowSlot.getByRole('button', { name: /more events/ })
        await page.keyboard.press('Tab')
        await page.keyboard.press('Tab')
        await expect(more).toBeFocused()
        await page.keyboard.press('Enter')
        const dialog = page.getByRole('dialog', {
          name: /Thursday, November 12.*9:45/,
        })
        await expect(dialog.getByRole('listitem')).toHaveCount(5)
        await expect(
          dialog.getByRole('button', { name: /^Release sign-off/ }),
        ).toBeFocused()
        await page.keyboard.press('Escape')
        await expect(more).toBeFocused()
        await page.keyboard.press('Escape')
        await expect(overflowSlot).toBeFocused()
        await first.focus()
        await page.keyboard.press('ArrowRight')
        const friday = slot('Friday, November 13', '9:00 AM')
        await expect(friday).toBeFocused()
        await page.keyboard.press('ArrowDown')
        await expect(slot('Friday, November 13', '9:30 AM')).toBeFocused()
        await page.keyboard.press('End')
        await expect(slot('Friday, November 13', '11:30 PM')).toBeFocused()
        const headerAtEnd = await head.boundingBox()
        expect(
          Math.abs(headerAtEnd.y - (await viewport.boundingBox()).y),
        ).toBeLessThan(2)
        await page.keyboard.press('Home')
        await expect(slot('Friday, November 13', '12:00 AM')).toBeFocused()
        await expect(
          grid.locator('[data-event-id="overnight"][data-continues-before]'),
        ).toHaveCount(1)
        await expect(
          grid.locator('[data-event-id="overnight"][data-continues-after]'),
        ).toHaveCount(1)
        const strip = grid.locator('[data-slot="event-calendar-all-day"]')
        await expect(strip.locator('[data-event-id="archive"]')).toHaveCount(1)
        await strip
          .getByRole('button', { name: /more events on Thursday/ })
          .click()
        await expect(
          page.getByRole('dialog').getByRole('listitem'),
        ).toHaveCount(4)
        await page.keyboard.press('Escape')
        await first.focus()
        await page.keyboard.press('PageDown')
        await expect(slot('Thursday, November 19', '9:00 AM')).toBeFocused()
        await expect(review.getByLabel('Visible dates')).toHaveText(
          '2026-11-16 to 2026-11-23',
        )
      }),
  )

  await record(
    'event-calendar: real clock-change slots and separate week axes',
    () =>
      reviewPage(async (page) => {
        const review = await open(page)
        await recipe(page, review, 'Spring clock change')
        const grid = review.getByRole('grid')
        const slots = grid.locator('[data-slot="event-calendar-time-slot"]')
        await expect(slots).toHaveCount(46)
        await expect(
          grid.getByRole('gridcell', { name: /, 2:30 AM$/ }),
        ).toHaveCount(0)
        await expect(
          grid.locator('[data-slot="event-calendar-now-indicator"]'),
        ).toHaveCount(1)
        await switchView(page, review, 'Week')
        await expect(grid).toHaveAttribute('data-divergent', '')
        await expect(slots).toHaveCount(334)
        const saturday = grid.getByRole('gridcell', {
          name: /Saturday, March 7.*, 2:30 AM$/,
        })
        await saturday.focus()
        await page.keyboard.press('ArrowRight')
        await expect(
          grid.getByRole('gridcell', { name: /Sunday, March 8.*, 3:00 AM$/ }),
        ).toBeFocused()
        await recipe(page, review, 'Autumn clock change')
        await expect(slots).toHaveCount(50)
        const first = grid.getByRole('gridcell', { name: /1:30 AM, first$/ })
        const second = grid.getByRole('gridcell', { name: /1:30 AM, second$/ })
        await first.focus()
        await page.keyboard.press('ArrowDown')
        await expect(
          grid.getByRole('gridcell', { name: /1:00 AM, second$/ }),
        ).toBeFocused()
        await page.keyboard.press('ArrowDown')
        await expect(second).toBeFocused()
        expect(await first.getAttribute('data-slot-instant')).not.toBe(
          await second.getAttribute('data-slot-instant'),
        )
      }),
  )

  await record('event-calendar: phone week and virtual agenda', () =>
    reviewPage(
      async (page) => {
        const review = await open(page, true)
        await recipe(page, review, 'Phone agenda')
        await expect(
          review.locator('[data-view="agenda"]').first(),
        ).toBeVisible()
        const grid = review.getByRole('grid')
        await expect(grid).toHaveCount(0)
        const list = review.getByRole('list', { name: 'November 2026' })
        await expect(list.getByRole('listitem').first()).toBeVisible()
        await switchView(page, review, 'Week')
        const strip = review.getByRole('group', { name: 'Days of the week' })
        await expect(strip.getByRole('button')).toHaveCount(7)
        await expect(
          grid.getByRole('columnheader', { name: /November/ }),
        ).toHaveCount(1)
        await strip.getByRole('button', { name: /Friday, November 13/ }).tap()
        await expect(
          grid.getByRole('columnheader', { name: /Friday, November 13/ }),
        ).toBeVisible()
        await expect(review.getByLabel('Visible dates')).toHaveText(
          '2026-11-09 to 2026-11-16',
        )
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth),
        ).toBeLessThanOrEqual(390)
        await recipe(page, review, 'Large agenda')
        const first = list.locator('[aria-posinset="1"] button')
        await first.focus()
        const header = list.locator('.ui-event-calendar-agenda-sticky')
        const firstLabel = await header.textContent()
        await page.keyboard.press('End')
        const listSize = Number(
          await list.getByRole('listitem').first().getAttribute('aria-setsize'),
        )
        await expect(
          list.locator(`[aria-posinset="${listSize}"] button`),
        ).toBeFocused()
        expect(await list.getByRole('listitem').count()).toBeLessThan(60)
        await expect(header).not.toHaveText(firstLabel)
        const headerPosition = (await header.boundingBox()).y
        expect(
          Math.abs(headerPosition - (await list.boundingBox()).y),
        ).toBeLessThan(2)
        await list.evaluate((node) => {
          node.scrollTop = 0
        })
        await expect(list.locator('button:focus')).toHaveCount(1)
        await expect(header).toHaveText(firstLabel)
        await page.keyboard.press('Home')
        await expect(first).toBeFocused()
      },
      { hasTouch: true },
    ),
  )

  await record('event-calendar: view rejection and Admin view switching', () =>
    reviewPage(async (page) => {
      const review = await open(page)
      await recipe(page, review, 'Rejected navigation')
      await switchView(page, review, 'Week')
      await expect(review.getByLabel('Navigation result')).toHaveText(
        'Declined week',
      )
      await expect(
        review.getByRole('button', { name: /^Calendar view / }),
      ).toContainText('Month')
      await expect(review.getByRole('grid')).toHaveAccessibleName(
        'November 2026',
      )
      await recipe(page, review, 'Admin schedule')
      await switchView(page, review, 'Agenda')
      const event = review
        .getByRole('list', { name: 'November 2026' })
        .getByRole('button', { name: /^Release handoff/ })
        .first()
      await event.click()
      await expect(
        page.getByRole('dialog', { name: 'Release handoff' }),
      ).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(event).toBeFocused()
    }),
  )

  await record(
    'event-calendar: booking starts at its first event and keeps scroll on navigation',
    () =>
      reviewPage(async (page) => {
        const review = await open(page)
        await recipe(page, review, 'One-day booking')
        const grid = review.getByRole('grid')
        const scroller = grid.locator('..')
        const first = grid.getByRole('button', { name: /^Intake appointment/ })
        const header = grid.locator('[data-slot="event-calendar-all-day"]')
        await expect
          .poll(async () => {
            const event = await first.boundingBox()
            const strip = await header.boundingBox()
            return Math.abs(event.y - strip.y - strip.height)
          })
          .toBeLessThan(3)
        await first.click()
        const details = page.getByRole('dialog', { name: 'Intake appointment' })
        await expect(details).toBeVisible()
        await page.keyboard.press('Escape')
        await expect(details).toBeHidden()
        await expect(first).toBeFocused()
        await scroller.evaluate((node) => {
          node.scrollTop += 100
        })
        const position = await scroller.evaluate((node) => node.scrollTop)
        await review.getByRole('button', { name: 'Next day' }).click()
        await expect(grid).toHaveAccessibleName('Friday, November 13, 2026')
        expect(await scroller.evaluate((node) => node.scrollTop)).toBe(position)
        await expect(
          grid.locator('[data-slot="event-calendar-now-indicator"]'),
        ).toHaveCount(0)
      }),
  )

  await record(
    'event-calendar: dense week overflow reaches the last event',
    () =>
      reviewPage(async (page) => {
        const review = await open(page)
        await recipe(page, review, '300-event week')
        const grid = review.getByRole('grid')
        const more = grid.getByRole('button', {
          name: /more events on Thursday, November 12.*8:00/,
        })
        await more.click()
        const dialog = page.getByRole('dialog', {
          name: /Thursday, November 12.*8:00/,
        })
        const rows = dialog.getByRole('listitem')
        const total = Number(await rows.first().getAttribute('aria-setsize'))
        expect(total).toBeGreaterThanOrEqual(60)
        expect(await rows.count()).toBeLessThan(48)
        await page.keyboard.press('End')
        await expect(
          dialog.locator(`[aria-posinset="${total}"] button`),
        ).toBeFocused()
        await page.keyboard.press('Escape')
        await expect(more).toBeFocused()
      }),
  )

  for (const preset of reviewPresetIds) {
    await record(
      `event-calendar: timed overflow and axis layout in ${preset}`,
      () =>
        reviewPage(async (page) => {
          const review = await open(page, false, preset)
          await recipe(page, review, '300-event week')
          const grid = review.getByRole('grid')
          const triggers = grid.locator('.ui-event-calendar-timed-more button')
          expect(await triggers.count()).toBeGreaterThan(7)
          const layout = await triggers.evaluateAll((buttons) => {
            const fits = (badge) => badge.scrollWidth <= badge.clientWidth
            const byDay = new Map()
            for (const button of buttons) {
              const day = button.closest('[data-calendar-day]').dataset
                .calendarDay
              if (!byDay.has(day)) byDay.set(day, [])
              byDay.get(day).push(button.getBoundingClientRect())
            }
            const separated = [...byDay.values()].every((rectangles) =>
              rectangles
                .sort((first, second) => first.top - second.top)
                .every(
                  (bounds, index) =>
                    index === 0 ||
                    rectangles[index - 1].bottom <= bounds.top + 0.5,
                ),
            )
            const badge = buttons[0].firstElementChild
            const original = badge.textContent
            const widths = [9, 99, 999].map((count) => {
              badge.textContent = `+${count} more`
              return fits(badge)
            })
            badge.textContent = original
            return {
              separated,
              widths,
              allFit: buttons.every((button) => fits(button.firstElementChild)),
            }
          })
          expect(layout).toEqual({
            separated: true,
            widths: [true, true, true],
            allFit: true,
          })

          await recipe(page, review, 'Autumn clock change')
          await switchView(page, review, 'Week')
          await expect(
            grid.getByRole('rowheader', { name: 'All day' }),
          ).toBeVisible()
          const localTime = grid
            .locator('.ui-event-calendar-local-time')
            .first()
          const inset = await localTime.evaluate((node) => ({
            actual:
              node.getBoundingClientRect().left -
              node.parentElement.getBoundingClientRect().left,
            gutter: Number.parseFloat(
              getComputedStyle(
                node
                  .closest('[role="grid"]')
                  .querySelector(
                    '[data-slot="event-calendar-all-day"] [role="rowheader"]',
                  ),
              ).paddingInlineStart,
            ),
          }))
          expect(inset.actual).toBeCloseTo(inset.gutter, 0)

          await recipe(page, review, 'Phone agenda')
          const list = review.getByRole('list', { name: 'November 2026' })
          const time = list.locator('.ui-event-calendar-event-time').first()
          await expect(time).toBeVisible()
          const labelGap = await time.evaluate(
            (node) =>
              node.getBoundingClientRect().left -
              node.previousElementSibling.getBoundingClientRect().right,
          )
          expect(labelGap).toBeGreaterThanOrEqual(0)
        }),
    )
  }
  const calendarRoot = (review) =>
    review.locator('[data-slot="event-calendar-root"]')
  const eventFace = (review, id) =>
    calendarRoot(review).locator(`[data-event-id="${id}"]:visible`).first()
  const editHandle = (review, operation, label) =>
    calendarRoot(review).getByRole('button', {
      name: `${operation} ${label}`,
      exact: true,
    })
  const editSlot = (review, instant) =>
    calendarRoot(review).locator(`[data-slot-instant="${Date.parse(instant)}"]`)
  const preview = (review) =>
    calendarRoot(review).locator('[data-calendar-preview]')
  const editResult = (review) => review.getByLabel('Scheduling result')

  async function revealTimedEdit(source, destination) {
    await source.scrollIntoViewIfNeeded()
    const eventId = await source.getAttribute('data-event-id')
    await destination.evaluate((cell, id) => {
      const viewport = cell.closest('[data-slot="event-calendar-viewport"]')
      const event = viewport.querySelector(`[data-event-id="${id}"]`)
      const header = viewport.querySelector('.ui-event-calendar-time-header')
      const bounds = viewport.getBoundingClientRect()
      const top = Math.max(bounds.top, header.getBoundingClientRect().bottom, 0)
      const bottom = Math.min(bounds.bottom, window.innerHeight)
      const destinationInset = cell.getBoundingClientRect().bottom - bottom
      const sourceInset = event.getBoundingClientRect().top - top
      viewport.scrollTop += Math.min(sourceInset, Math.max(destinationInset, 0))
    }, eventId)
  }

  for (const phone of [false, true]) {
    await record(
      `event-calendar: Admin Sheet keeps picker stages in place on ${phone ? 'phone' : 'desktop'}`,
      () =>
        reviewPage(
          async (page) => {
            const review = await open(page, phone)
            await recipe(page, review, 'Admin schedule')
            await switchView(page, review, 'Day')
            await editSlot(review, '2026-11-12T12:30Z').click({
              position: { x: 30, y: 15 },
            })
            const root = calendarRoot(review)
            await root.getByRole('button', { name: 'Select range' }).click()
            await root.getByRole('button', { name: 'Create event' }).click()
            const sheet = page.getByRole('dialog', { name: 'New event' })
            const input = sheet.getByRole('textbox', {
              name: 'Start',
              exact: true,
            })
            const start = await input.inputValue()
            const trigger = sheet.getByRole('button', {
              name: 'Open Start date and time picker',
            })
            await trigger.click()
            const popup = page.getByRole('dialog', {
              name: 'Start',
              exact: true,
            })
            const day = popup.locator('[data-date="2026-11-12"]')
            await expect(day).toBeFocused()
            const before = await pickerBounds(popup)
            if (phone) await day.tap()
            else await day.click()
            const dial = popup.getByRole('slider')
            await expect(dial).toBeFocused()
            expectSamePickerAnchor(
              before,
              await pickerBounds(popup),
              await trigger.boundingBox(),
            )
            await dial.press('ArrowUp')
            const apply = popup.getByRole('button', {
              name: 'Apply date and time',
            })
            if (phone) await apply.tap()
            else await apply.click()
            await expect(input).not.toHaveValue(start)
            await expect(trigger).toBeFocused()
            await expect(sheet).toBeVisible()
          },
          { hasTouch: phone },
        ),
    )
  }

  for (const preset of reviewPresetIds) {
    await record(`event-calendar: wide scheduling fields ${preset}`, () =>
      reviewPage(async (page) => {
        const review = await open(page, false, preset)
        await recipe(page, review, 'Admin schedule')
        await switchView(page, review, 'Day')
        await editSlot(review, '2026-11-12T12:30Z').click({
          position: { x: 30, y: 15 },
        })
        const root = calendarRoot(review)
        await root.getByRole('button', { name: 'Select range' }).click()
        await root.getByRole('button', { name: 'Create event' }).click()
        const sheet = page.getByRole('dialog', { name: 'New event' })
        const frames = sheet.locator('.ui-datetime-picker .ui-input-affix')
        await expect(frames).toHaveCount(2)
        const widths = await frames.evaluateAll((nodes) =>
          nodes.map((node) => {
            const frame = node.getBoundingClientRect()
            const title = node
              .closest('form')
              .querySelector('input')
              .getBoundingClientRect()
            const action = node.lastElementChild.getBoundingClientRect()
            return {
              widthDifference: Math.abs(frame.width - title.width),
              edgeGap: Math.abs(frame.right - action.right),
            }
          }),
        )
        for (const { widthDifference, edgeGap } of widths) {
          expect(
            widthDifference,
            'picker and title field share the width limit',
          ).toBeLessThanOrEqual(2)
          expect(
            edgeGap,
            'last action reaches the frame edge',
          ).toBeLessThanOrEqual(2)
        }
      }),
    )
  }

  for (const preset of reviewPresetIds) {
    for (const dir of ['ltr', 'rtl']) {
      if (!reviewsDirection(preset, dir)) continue
      const scheduling = (name, run, phone = false) =>
        record(`event-calendar: editing repair ${name} ${preset} ${dir}`, () =>
          reviewPage(async (page) => {
            const review = await open(page, phone, preset)
            await recipe(page, review, 'Edit the schedule')
            const root = calendarRoot(review)
            await root.evaluate((node, direction) => {
              node.dir = direction
            }, dir)
            await run(page, review, root)
          }),
        )

      await scheduling('strip drag', async (page, review, root) => {
        await root.getByRole('button', { name: 'Next week' }).click()
        const source = eventFace(review, 'cutover')
        const target = root.locator(
          '.ui-event-calendar-all-day [data-calendar-day="2026-11-19"]',
        )
        const face = await source.boundingBox()
        const cell = await target.boundingBox()
        const x = dir === 'rtl' ? face.x + face.width - 25 : face.x + 25
        const y = face.y + face.height / 2
        await page.mouse.move(x, y)
        await page.mouse.down()
        await page.mouse.move(cell.x + cell.width / 2, y, { steps: 10 })
        await expect(preview(review)).toHaveCount(3)
        await expect(source.locator('..')).toHaveAttribute('data-dragging', '')
        await page.mouse.up()
        await expect(editResult(review)).toHaveText('Saved Service cutover.')
        await expect(source).toHaveAttribute(
          'aria-label',
          /November 19.*11:30 PM/,
        )
        const handle = eventFace(review, 'cutover')
        await expect(handle).toBeEnabled()
        await handle.focus()
        await page.keyboard.press('Space')
        await page.keyboard.press(dir === 'rtl' ? 'ArrowRight' : 'ArrowLeft')
        await expect(preview(review)).toHaveCount(3)
        await page.keyboard.press('Space')
        await expect(source).toHaveAttribute(
          'aria-label',
          /November 18.*11:30 PM/,
        )
        const end = editHandle(review, 'Resize end', 'Service cutover')
        const handleBox = await end.boundingBox()
        const lastDay = await root
          .locator(
            '.ui-event-calendar-all-day [data-calendar-day="2026-11-21"]',
          )
          .boundingBox()
        const edgeY = handleBox.y + handleBox.height / 2
        await page.mouse.move(handleBox.x + handleBox.width / 2, edgeY)
        await page.mouse.down()
        await page.mouse.move(lastDay.x + lastDay.width / 2, edgeY, {
          steps: 10,
        })
        await expect(preview(review)).toHaveCount(4)
        await page.mouse.up()
        await expect(source).toHaveAccessibleName(/November 21.*2:00 AM/)
      })

      await scheduling(
        'strip phone keys',
        async (page, review, root) => {
          await root.getByRole('button', { name: 'Next week' }).click()
          const strip = root.locator('.ui-event-calendar-all-day')
          await expect(
            strip.locator('[data-calendar-day="2026-11-19"]'),
          ).toHaveCount(1)
          const handle = eventFace(review, 'cutover')
          await expect(handle).toBeEnabled()
          await handle.press('Space')
          await page.keyboard.press(dir === 'rtl' ? 'ArrowLeft' : 'ArrowRight')
          await expect(preview(review)).toHaveCount(1)
          await expect(
            eventFace(review, 'cutover').locator('..'),
          ).toHaveAttribute('data-dragging', '')
          await page.keyboard.press('Space')
          await expect(editResult(review)).toHaveText('Saved Service cutover.')
          await expect(eventFace(review, 'cutover')).toHaveAttribute(
            'aria-label',
            /November 19.*11:30 PM/,
          )
        },
        true,
      )

      for (const phone of [false, true]) {
        await scheduling(
          `label ${phone ? 'phone' : 'desktop'}`,
          async (_page, _review, root) => {
            const short = root.locator('[data-event-id^="review-"]')
            await expect(short).toHaveCount(8)
            for (const event of await short.all()) {
              const box = await event.boundingBox()
              const label = await event
                .locator('.ui-event-calendar-event-label')
                .boundingBox()
              expect(label.x).toBeGreaterThanOrEqual(box.x)
              expect(label.x + label.width).toBeLessThanOrEqual(
                box.x + box.width,
              )
            }
          },
          phone,
        )
      }

      await scheduling('single preview', async (page, review) => {
        const face = eventFace(review, 'inventory')
        await face.scrollIntoViewIfNeeded()
        const box = await face.boundingBox()
        const target = await editSlot(review, '2026-11-11T10:30Z').boundingBox()
        const x = box.x + box.width / 2
        await page.mouse.move(x, box.y + 18)
        await page.mouse.down()
        await page.mouse.move(x, target.y + target.height / 2, { steps: 8 })
        await expect(preview(review)).toHaveCount(1)
        await expect(face.locator('..')).toHaveAttribute('data-dragging', '')
        expect(
          await preview(review).evaluate(
            (node) => getComputedStyle(node).pointerEvents,
          ),
        ).toBe('none')
        const candidate = await preview(review).boundingBox()
        expect(candidate.height).toBeGreaterThan(target.height * 2)
        await page.keyboard.press('Escape')
        await page.mouse.up()
        await expect(preview(review)).toHaveCount(0)
      })

      for (const phone of [false, true]) {
        await scheduling(
          `selection tools ${phone ? 'phone' : 'desktop'}`,
          async (page, review, root) => {
            const viewport = root.locator(
              '[data-slot="event-calendar-viewport"]',
            )
            const last = editSlot(review, '2026-11-12T23:30Z')
            const assertRoomAtEnd = async (tools) => {
              await expect(tools).toBeVisible()
              await viewport.evaluate((node) => {
                node.scrollTop = node.scrollHeight
              })
              const end = await last.boundingBox()
              const barBox = await tools.boundingBox()
              expect(
                end.y + end.height,
                'last slot ends before the bar',
              ).toBeLessThanOrEqual(barBox.y)
            }
            await last.click()
            await assertRoomAtEnd(
              root.locator('[data-slot="event-calendar-selection-tools"]'),
            )
          },
          phone,
        )
      }
    }
  }

  for (const dir of ['ltr', 'rtl']) {
    await record(
      `event-calendar: pointer edits and viewport edge scroll in ${dir}`,
      () =>
        reviewPage(async (page) => {
          const review = await open(page)
          await recipe(page, review, 'Edit the schedule')
          const root = calendarRoot(review)
          await root.evaluate((node, direction) => {
            node.dir = direction
          }, dir)
          const event = eventFace(review, 'ship')
          const viewport = root.locator('[data-slot="event-calendar-viewport"]')
          await expect
            .poll(() => viewport.evaluate((node) => node.scrollTop))
            .toBeGreaterThan(0)
          await event.scrollIntoViewIfNeeded()
          const original = await event.getAttribute('aria-label')
          const destination = editSlot(review, '2026-11-13T10:30Z')
          const face = await event.boundingBox()
          const bounds = await destination.boundingBox()
          await page.mouse.move(face.x + face.width / 2, face.y + 18)
          await page.mouse.down()
          await page.mouse.move(
            bounds.x + bounds.width / 2,
            bounds.y + bounds.height / 2,
            { steps: 12 },
          )
          await expect(preview(review).first()).toBeVisible()
          expect(
            await page.evaluate(() => document.body.hasPointerCapture(1)),
          ).toBe(true)
          await page.keyboard.press('Escape')
          await page.mouse.up()
          await expect(preview(review)).toHaveCount(0)
          await expect(event).toHaveAttribute('aria-label', original)
          await expect(editResult(review)).toBeEmpty()

          await page.mouse.move(face.x + face.width / 2, face.y + 18)
          await page.mouse.down()
          await page.mouse.move(
            bounds.x + bounds.width / 2,
            bounds.y + bounds.height / 2,
            { steps: 12 },
          )
          await page.mouse.up()
          await expect(editResult(review)).toHaveText('Saved Release sign-off.')
          await expect(editResult(review)).toHaveAttribute(
            'data-edit-requests',
            '1',
          )
          await expect(event).toHaveAttribute(
            'aria-label',
            /Friday, November 13.*10:30 AM/,
          )
          await expect(event).toBeFocused()

          const resize = editHandle(review, 'Resize end', 'Release sign-off')
          const edge = await resize.boundingBox()
          const area = await viewport.boundingBox()
          const top = await viewport.evaluate((node) => node.scrollTop)
          const windowScroll = await page.evaluate(() => window.scrollY)
          await page.mouse.move(
            edge.x + edge.width / 2,
            edge.y + edge.height / 2,
          )
          await page.mouse.down()
          await page.mouse.move(
            edge.x + edge.width / 2,
            area.y + area.height - 8,
            { steps: 14 },
          )
          await expect
            .poll(() => viewport.evaluate((node) => node.scrollTop))
            .toBeGreaterThan(top)
          expect(await page.evaluate(() => window.scrollY)).toBe(windowScroll)
          await page.mouse.move(area.x - 10, area.y + 20, { steps: 8 })
          await page.mouse.up()
          await expect(preview(review)).toHaveCount(0)
          await expect(event).toHaveAttribute(
            'aria-label',
            /10:30 AM.*12:00 PM/,
          )
          await expect(editResult(review)).toHaveAttribute(
            'data-edit-requests',
            '1',
          )
        }),
    )
  }

  for (const dir of ['ltr', 'rtl']) {
    await record(`event-calendar: mouse edits on a phone in ${dir}`, () =>
      reviewPage(async (page) => {
        const review = await open(page, true)
        await recipe(page, review, 'Edit the schedule')
        await calendarRoot(review).evaluate((node, direction) => {
          node.dir = direction
        }, dir)
        const viewport = calendarRoot(review).locator(
          '[data-slot="event-calendar-viewport"]',
        )
        await expect
          .poll(() => viewport.evaluate((node) => node.scrollTop))
          .toBeGreaterThan(0)
        const face = eventFace(review, 'ship')
        await expect(face).toHaveAttribute('aria-keyshortcuts', /Space/)
        const destination = editSlot(review, '2026-11-12T09:30Z')
        await revealTimedEdit(face, destination)
        const from = await face.boundingBox()
        const to = await destination.boundingBox()
        await page.mouse.move(from.x + from.width / 2, from.y + 18)
        await page.mouse.down()
        await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, {
          steps: 12,
        })
        await expect(preview(review)).toHaveCount(1)
        await page.mouse.up()
        await expect(editResult(review)).toHaveAttribute(
          'data-edit-requests',
          '1',
        )
        await expect(face).toHaveAttribute('aria-label', /9:30.*11:00 AM/)
        await expect(face).toBeFocused()
      }),
    )

    for (const phone of [false, true]) {
      await record(
        `event-calendar: keyboard range keys on ${phone ? 'a phone' : 'desktop'} in ${dir}`,
        () =>
          reviewPage(async (page) => {
            const review = await open(page, phone)
            await recipe(page, review, 'Edit the schedule')
            await switchView(page, review, 'Month')
            const root = calendarRoot(review)
            await root.evaluate((node, direction) => {
              node.dir = direction
            }, dir)
            const start = root.locator('button[data-date="2026-11-12"]')
            const next = root.locator('button[data-date="2026-11-13"]')
            await start.focus()
            await expect(root.locator('[data-calendar-selected]')).toHaveCount(
              0,
            )
            await start.press('Space')
            await page.keyboard.press(
              dir === 'rtl' ? 'Shift+ArrowLeft' : 'Shift+ArrowRight',
            )
            await expect(next).toBeFocused()
            await expect(root.locator('[data-calendar-selected]')).toHaveCount(
              2,
            )
            const tools = root.locator(
              '[data-slot="event-calendar-selection-tools"]',
            )
            const result = review.getByLabel('Selection result')
            await expect(tools).toHaveCount(0)
            await page.keyboard.press('Escape')
            await expect(root.locator('[data-calendar-selected]')).toHaveCount(
              0,
            )
            await expect(result).toHaveAttribute('data-selection-requests', '0')
            await start.press('Space')
            await page.keyboard.press(
              dir === 'rtl' ? 'Shift+ArrowLeft' : 'Shift+ArrowRight',
            )
            await page.keyboard.press('Enter')
            const creation = page.getByRole('dialog', { name: 'New event' })
            await expect(creation).toBeVisible()
            await expect(result).toHaveAttribute('data-selection-requests', '1')
            await expect(result).toHaveAttribute('data-creation-requests', '1')
            await expect(result).toHaveAttribute(
              'data-creation-input',
              'keyboard',
            )
            await expect(tools).toHaveCount(0)
            await creation
              .getByRole('button', { name: 'Close event details' })
              .click()
            await expect(creation).toBeHidden()
            await expect(next).toBeFocused()
            await expect(root.locator('[data-calendar-selected]')).toHaveCount(
              2,
            )
            if (phone) {
              await start.focus()
              const compact = root.locator(
                '[data-slot="event-calendar-day-list"]',
              )
              const before = compact.locator('[data-event-id="ship"]')
              await expect(
                compact.getByRole('button', {
                  name: 'Resize end Release sign-off',
                }),
              ).toHaveCount(0)
              await before.focus()
              await expect(before).toHaveAttribute('aria-keyshortcuts', /Space/)
              await expect(before).toHaveAccessibleDescription(
                /press Space.*Press Enter or type/,
              )
              await page.keyboard.press('Space')
              await page.keyboard.press('Escape')
              await expect(before).toBeFocused()
              await before.press('Enter')
              const title = compact.getByRole('textbox', {
                name: 'Edit event title',
              })
              await expect(title).toBeFocused()
              await expect(title).toHaveValue('Release sign-off')
              await title.press('Escape')
              await expect(title).toHaveCount(0)
              await expect(before).toBeFocused()
              await before.press('F2')
              const sheet = page.getByRole('dialog', {
                name: 'Release sign-off',
              })
              await expect(
                sheet.getByRole('button', { name: 'Save event' }),
              ).toBeVisible()
              await sheet
                .getByRole('button', { name: 'Close event details' })
                .click()
              await expect(before).toBeFocused()
            }
          }),
      )
    }
  }

  for (const preset of reviewPresetIds) {
    for (const direction of ['ltr', 'rtl']) {
      if (!reviewsDirection(preset, direction)) continue
      await record(
        `event-calendar: the focused event moves in all views in ${preset} ${direction}`,
        () =>
          reviewPage(async (page) => {
            const review = await open(page, false, preset)
            await recipe(page, review, 'Edit the schedule')
            const root = calendarRoot(review)
            await root.evaluate((node, dir) => {
              node.dir = dir
            }, direction)
            await expect(root.locator('[data-kind="move"]')).toHaveCount(0)
            const face = eventFace(review, 'ship')
            const start = editHandle(review, 'Resize start', 'Release sign-off')
            const end = editHandle(review, 'Resize end', 'Release sign-off')
            await expect(start).toBeEnabled()
            await face.focus()
            await page.keyboard.press('Tab')
            await expect(start).toBeFocused()
            await page.keyboard.press('Tab')
            await expect(end).toBeFocused()

            const moveOnly = eventFace(review, 'coverage')
            await expect(moveOnly).toHaveAttribute('aria-keyshortcuts', /Space/)
            await expect(
              moveOnly.locator('..').getByRole('button'),
            ).toHaveCount(1)
            const locked = eventFace(review, 'rollout')
            await expect(locked).toHaveAttribute('data-readonly', '')
            await expect(locked).not.toHaveAttribute(
              'aria-keyshortcuts',
              /Space/,
            )

            for (const [view, id, arrow] of [
              ['Week', 'ship', 'ArrowDown'],
              ['Day', 'ship', 'ArrowUp'],
              [
                'Month',
                'training',
                direction === 'rtl' ? 'ArrowLeft' : 'ArrowRight',
              ],
              ['Agenda', 'ship', 'ArrowUp'],
            ]) {
              // The multi-day event needs a visible lane in the Month grid.
              if (view === 'Month')
                await page.setViewportSize({ width: 1440, height: 1200 })
              await switchView(page, review, view)
              const event = eventFace(review, id)
              if (view === 'Agenda') {
                const agenda = root.getByRole('list', { name: 'November 2026' })
                await expect
                  .poll(async () => {
                    if (await event.count()) return true
                    await agenda.evaluate((node) => {
                      node.scrollTop += node.clientHeight / 2
                    })
                    return false
                  })
                  .toBe(true)
              }
              await expect(event).toHaveAccessibleDescription(/press Space/)
              await event.press('Space')
              await page.keyboard.press(arrow)
              await expect(preview(review).first()).toBeVisible()
              await page.keyboard.press('Escape')
              await expect(preview(review)).toHaveCount(0)
              await expect(event).toBeFocused()
              const before = await event.getAttribute('aria-label')
              await event.press('Space')
              await page.keyboard.press(arrow)
              await expect(preview(review).first()).toBeVisible()
              await page.keyboard.press('Space')
              await expect(preview(review)).toHaveCount(0)
              await expect(event).not.toHaveAttribute('aria-label', before)
              await expect(event).toBeFocused()
            }
          }),
      )
    }
  }

  for (const preset of reviewPresetIds) {
    await record(
      `event-calendar: schedule stays in place after edits in ${preset}`,
      () =>
        reviewPage(async (page) => {
          const review = await open(page, false, preset)
          await recipe(page, review, 'Edit the schedule')
          await expect(
            editHandle(review, 'Resize start', 'Release sign-off'),
          ).toBeEnabled()
          const position = () =>
            calendarRoot(review).evaluate(
              (node) =>
                node.getBoundingClientRect().top -
                node.closest('.event-calendar-example').getBoundingClientRect()
                  .top,
            )
          const y = await position()
          for (const [id, result] of [
            ['ship', /accepted|saved/i],
            ['quality', /The team rejected the request/],
          ]) {
            await eventFace(review, id).press('Space')
            await page.keyboard.press('ArrowDown')
            await expect(preview(review).first()).toBeVisible()
            await page.keyboard.press('Space')
            await expect(editResult(review)).toContainText(result)
            expect(await position()).toBe(y)
          }
        }),
    )
  }

  await record(
    'event-calendar: keyboard edits, pending save and application rejection',
    () =>
      reviewPage(async (page) => {
        const review = await open(page)
        await recipe(page, review, 'Edit the schedule')
        // The resize handle enables when the lazy edit runtime is ready.
        await expect(
          editHandle(review, 'Resize start', 'Release sign-off'),
        ).toBeEnabled()
        const pick = async (operation, label, key) => {
          await editHandle(review, operation, label).press('Space')
          await page.keyboard.press(key)
          await expect(preview(review).first()).toBeVisible()
          await page.keyboard.press('Enter')
          await expect(preview(review)).toHaveCount(0)
        }
        const signoff = eventFace(review, 'ship')
        const geometry = (locator) =>
          locator.evaluate((node) => {
            const origin = node
              .closest('.ui-event-calendar-time-body')
              .getBoundingClientRect()
            const box = node.getBoundingClientRect()
            return [box.x - origin.x, box.y - origin.y, box.width, box.height]
          })
        await signoff.press('Space')
        await page.keyboard.press('ArrowDown')
        await expect(preview(review)).toHaveCount(1)
        const proposed = await geometry(preview(review))
        await page.keyboard.press('Space')
        await expect(preview(review)).toHaveCount(0)
        const accepted = await geometry(signoff)
        for (const [index, value] of accepted.entries())
          expect(Math.abs(value - proposed[index])).toBeLessThanOrEqual(1)
        await expect(signoff).toHaveAttribute('aria-label', /9:30.*11:00 AM/)
        await expect(signoff).toBeFocused()
        await pick('Resize start', 'Release sign-off', 'ArrowUp')
        await expect(signoff).toHaveAttribute('aria-label', /9:00.*11:00 AM/)
        await expect(signoff).toBeFocused()
        await pick('Resize end', 'Release sign-off', 'ArrowDown')
        await expect(signoff).toHaveAttribute('aria-label', /9:00.*11:30 AM/)
        await expect(signoff).toBeFocused()

        const quality = eventFace(review, 'quality')
        const before = await quality.getAttribute('aria-label')
        await quality.press('Space')
        await page.keyboard.press('ArrowDown')
        await expect(preview(review).first()).toBeVisible()
        await page.keyboard.press('Space')
        await expect(preview(review)).toHaveCount(0)
        await expect(editResult(review)).toContainText(
          'The team rejected the request',
        )
        await expect(quality).toHaveAttribute('aria-label', before)
        await expect(quality).toBeFocused()
        await expect(
          calendarRoot(review).getByRole('button', {
            name: 'Move Archive window',
          }),
        ).toHaveCount(0)
      }),
  )

  await record(
    'event-calendar: a move-only record keeps focus through a delayed save',
    () =>
      reviewPage(async (page) => {
        const review = await open(page)
        await recipe(page, review, 'Edit the schedule')
        await expect(
          editHandle(review, 'Resize start', 'Release sign-off'),
        ).toBeEnabled()
        const coverage = eventFace(review, 'coverage')
        const initial = await coverage.getAttribute('aria-label')
        await expect(
          editHandle(review, 'Resize start', 'Coverage check'),
        ).toHaveCount(0)
        await expect(
          editHandle(review, 'Resize end', 'Coverage check'),
        ).toHaveCount(0)
        await coverage.press('Space')
        await page.keyboard.press('ArrowLeft')
        await page.keyboard.press('Space')
        await expect(editResult(review)).toHaveText('Saving Coverage check.')
        await expect(coverage).toHaveAttribute(
          'aria-label',
          initial.replace('Coverage check', 'Coverage check (saving)') +
            ', Read only',
        )
        await expect(coverage).toBeFocused()
        await expect(editResult(review)).toHaveText('Saved Coverage check.')
        await expect(coverage).toHaveAttribute(
          'aria-label',
          /Wednesday, November 11/,
        )
        await expect(coverage).toBeFocused()
      }),
  )

  await record('event-calendar: month drag keeps the grabbed day offset', () =>
    reviewPage(async (page) => {
      const review = await open(page)
      await recipe(page, review, 'Edit the schedule')
      // Expose the second lane so the pointer can grab the middle of the bar.
      await page.setViewportSize({ width: 1440, height: 1200 })
      await switchView(page, review, 'Month')
      const root = calendarRoot(review)
      const event = eventFace(review, 'training')
      const fromDay = root.locator(
        '[data-slot="event-calendar-day"][data-calendar-day="2026-11-12"]',
      )
      const toDay = root.locator(
        '[data-slot="event-calendar-day"][data-calendar-day="2026-11-14"]',
      )
      const from = await fromDay.boundingBox()
      const to = await toDay.boundingBox()
      const bar = await event.boundingBox()
      const y = bar.y + bar.height / 2
      await page.mouse.move(from.x + from.width / 2, y)
      await page.mouse.down()
      await page.mouse.move(to.x + to.width / 2, y, { steps: 10 })
      await expect(preview(review).first()).toBeVisible()
      await page.mouse.up()
      await expect(editResult(review)).toHaveAttribute(
        'data-edit-requests',
        '1',
      )
      await expect(event).toHaveAttribute(
        'aria-label',
        /Friday, November 13.*Sunday, November 15/,
      )
      await expect(event).toBeFocused()
    }),
  )

  async function selectWithPointer(page, first, last, endpoint = 'center') {
    await first.scrollIntoViewIfNeeded()
    await last.scrollIntoViewIfNeeded()
    const from = await first.boundingBox()
    const to = await last.boundingBox()
    const x = (box) => box.x + box.width * (endpoint === 'edge' ? 0.25 : 0.5)
    const y = (box) =>
      endpoint === 'bottom' ? box.y + box.height - 2 : box.y + box.height / 2
    await page.mouse.move(x(from), y(from))
    await page.mouse.down()
    await page.mouse.move(x(to), y(to), { steps: 10 })
  }

  const selectionTools = (review) =>
    calendarRoot(review).locator('[data-slot="event-calendar-selection-tools"]')
  const selectionResult = (review) => review.getByLabel('Selection result')
  const selectedCells = (review) =>
    calendarRoot(review).locator('[data-calendar-selected]')

  await record(
    'event-calendar: empty Month dates support keyboard and touch',
    () =>
      reviewPage(
        async (page) => {
          const review = await open(page, true)
          const cell = (date) =>
            calendarRoot(review).locator(`[data-calendar-day="${date}"]`)
          for (const [key, date] of [
            ['Enter', '2026-11-21'],
            ['Space', '2026-11-22'],
          ]) {
            const empty = cell(date)
            await expect(empty.getByRole('button')).toHaveCount(0)
            await empty.press(key)
            await expect(empty).toHaveAttribute('aria-selected', 'true')
          }
          await switchView(page, review, 'Day')
          await expect(review.getByRole('grid')).toHaveAccessibleName(
            'Sunday, November 22, 2026',
          )

          await recipe(page, review, 'Admin schedule')
          await switchView(page, review, 'Month')
          const empty = cell('2026-11-21')
          await empty.tap()
          await expect(selectionTools(review)).toBeVisible()
          await expect(empty).toHaveAttribute('data-calendar-selected', '')
          await expect(selectionResult(review)).toHaveAttribute(
            'data-creation-requests',
            '0',
          )
          const calendar = calendarRoot(review)
          await calendar.getByRole('button', { name: 'Select range' }).click()
          await calendar.getByRole('button', { name: 'Create event' }).click()
          await expect(
            page
              .getByRole('dialog', { name: 'New event' })
              .getByRole('textbox', { name: 'First day' }),
          ).toHaveValue('2026-11-21')
        },
        { hasTouch: true },
      ),
  )

  for (const preset of reviewPresetIds) {
    for (const view of ['Month', 'Week', 'Day']) {
      const dir = view === 'Month' && preset === 'default' ? 'ltr' : 'rtl'
      if (!reviewsDirection(preset, dir)) continue
      await record(
        `event-calendar: drag creates from empty time in ${view} ${preset} ${dir}`,
        () =>
          reviewPage(async (page) => {
            const review = await open(
              page,
              false,
              preset,
              preset === 'laser' ? 2 : 1,
            )
            await recipe(page, review, 'Admin schedule')
            await switchView(page, review, view)
            const root = calendarRoot(review)
            await root.evaluate((node, direction) => {
              node.dir = direction
            }, dir)
            const month = (day) =>
              root.locator(
                `[data-calendar-day="2026-11-${day}"] .ui-event-calendar-day-header`,
              )
            const allDay = (day) =>
              root.locator(
                `[data-slot="event-calendar-all-day"] [data-calendar-day="2026-11-${day}"]`,
              )
            const slots =
              view === 'Month'
                ? [month(12), month(13)]
                : view === 'Week'
                  ? [allDay(14), allDay(15)]
                  : [
                      editSlot(review, '2026-11-12T12:00Z'),
                      editSlot(review, '2026-11-12T12:30Z'),
                    ]
            await selectWithPointer(
              page,
              ...slots,
              view === 'Week' ? 'bottom' : view === 'Month' ? 'edge' : 'center',
            )
            await expect(selectedCells(review)).toHaveCount(2)
            await expect(selectionTools(review)).toHaveCount(0)
            await expect(selectionResult(review)).toHaveAttribute(
              'data-selection-requests',
              '0',
            )
            if (view === 'Day')
              await expect(
                root.locator('[data-calendar-range="time"]'),
              ).toHaveCount(1)
            await page.mouse.up()

            const sheet = page.getByRole('dialog', { name: 'New event' })
            await expect(sheet).toBeVisible()
            const [start, end] =
              view === 'Day'
                ? [
                    sheet.getByRole('textbox', { name: 'Start' }),
                    sheet.getByRole('textbox', { name: 'End' }),
                  ]
                : [
                    sheet.getByRole('textbox', { name: 'First day' }),
                    sheet.getByRole('textbox', {
                      name: 'End date (exclusive)',
                    }),
                  ]
            await expect(start).toHaveValue(
              view === 'Day'
                ? /12:00/
                : view === 'Month'
                  ? '2026-11-12'
                  : '2026-11-14',
            )
            await expect(end).toHaveValue(
              view === 'Day'
                ? /1:00|13:00/
                : view === 'Month'
                  ? '2026-11-14'
                  : '2026-11-16',
            )
            await expect(selectionResult(review)).toHaveAttribute(
              'data-selection-requests',
              '1',
            )
            await expect(selectionResult(review)).toHaveAttribute(
              'data-creation-requests',
              '1',
            )
            await expect(selectionResult(review)).toHaveAttribute(
              'data-creation-input',
              'pointer',
            )
            await expect(selectionTools(review)).toHaveCount(0)
            await sheet
              .getByRole('button', { name: 'Close event details' })
              .click()
            await expect(sheet).toBeHidden()
            await expect(selectedCells(review)).toHaveCount(2)
            await expect(selectionTools(review)).toHaveCount(0)
            await expect(selectionResult(review)).toHaveAttribute(
              'data-creation-requests',
              '1',
            )
          }),
      )
    }
  }

  await record(
    'event-calendar: escaped and declined drags never create events',
    () =>
      reviewPage(async (page) => {
        const review = await open(page)
        await recipe(page, review, 'Admin schedule')
        await switchView(page, review, 'Day')
        const first = editSlot(review, '2026-11-12T12:00Z')
        const last = editSlot(review, '2026-11-12T12:30Z')
        const result = selectionResult(review)
        const sheet = page.getByRole('dialog', { name: 'New event' })

        await selectWithPointer(page, first, last)
        await expect(selectedCells(review)).toHaveCount(2)
        await page.keyboard.press('Escape')
        await page.mouse.up()
        await expect(selectedCells(review)).toHaveCount(0)
        await expect(result).toHaveAttribute('data-selection-requests', '0')
        await expect(result).toHaveAttribute('data-creation-requests', '0')
        await expect(selectionTools(review)).toHaveCount(0)
        await expect(sheet).toBeHidden()

        const accept = review.getByText('Accept range selections', {
          exact: true,
        })
        await accept.click()
        await selectWithPointer(page, first, last)
        await expect(selectedCells(review)).toHaveCount(2)
        await page.mouse.up()
        await expect(result).toHaveText('Selection declined.')
        await expect(result).toHaveAttribute('data-selection-requests', '1')
        await expect(result).toHaveAttribute('data-creation-requests', '0')
        await expect(selectedCells(review)).toHaveCount(0)
        await expect(selectionTools(review)).toHaveCount(0)
        await expect(sheet).toBeHidden()

        await accept.click()
        await selectWithPointer(page, first, last)
        await expect(selectedCells(review)).toHaveCount(2)
        await page.mouse.up()
        await expect(sheet).toBeVisible()
        await expect(result).toHaveText('')
        await expect(result).toHaveAttribute('data-selection-requests', '2')
        await expect(result).toHaveAttribute('data-creation-requests', '1')
      }),
  )

  await record('event-calendar: edit an event from timed overflow', () =>
    reviewPage(async (page) => {
      const review = await open(page)
      await recipe(page, review, 'Edit the schedule')
      const root = calendarRoot(review)
      const more = root.getByRole('button', {
        name: /more events on Thursday, November 12.*9:45/,
      })
      await more.click()
      const overflow = page.getByRole('dialog', {
        name: /Thursday, November 12.*9:45/,
      })
      const security = overflow.locator('[data-event-id="security"]')
      await security.click()
      await expect(security).toBeFocused()
      await expect(
        page.getByRole('dialog', { name: 'Security review' }),
      ).toHaveCount(0)
      await security.dblclick()
      await expect(
        page
          .getByRole('dialog', { name: 'Security review' })
          .getByRole('textbox', { name: 'Start' }),
      ).toBeVisible()
    }),
  )

  for (const phone of [false, true]) {
    await record(
      `event-calendar: create one slot with the Admin Sheet by ${phone ? 'tap' : 'click'}`,
      () =>
        reviewPage(
          async (page) => {
            const review = await open(page, phone)
            await recipe(page, review, 'Admin schedule')
            await switchView(page, review, 'Day')
            const time = editSlot(review, '2026-11-12T12:30Z')
            const position = { x: 30, y: 15 }
            if (phone) await time.tap({ position })
            else await time.click({ position })
            await expect(selectionResult(review)).toHaveAttribute(
              'data-creation-requests',
              '0',
            )
            await expect(selectionTools(review)).toBeVisible()
            await expect(time).toHaveAttribute('aria-selected', 'true')
            const select = calendarRoot(review).getByRole('button', {
              name: 'Select range',
            })
            await select.click()
            expect(await page.getByRole('dialog').count()).toBe(0)
            const create = calendarRoot(review).getByRole('button', {
              name: 'Create event',
            })
            await create.click()
            const sheet = page.getByRole('dialog', { name: 'New event' })
            await expect(sheet).toBeVisible()
            await expect(
              sheet.getByRole('textbox', { name: 'Start' }),
            ).toBeVisible()
            await expect(
              sheet.getByRole('textbox', { name: 'End' }),
            ).toBeVisible()
            await sheet
              .getByRole('textbox', { name: 'Event title' })
              .fill('New check-in')
            await expect(
              calendarRoot(review).locator('[data-event-id="created-1"]'),
            ).toHaveCount(0)
            await sheet.getByRole('button', { name: 'Add event' }).click()
            await expect(sheet).toBeHidden()
            await expect(eventFace(review, 'created-1')).toHaveAttribute(
              'aria-label',
              /New check-in.*12:30.*1:00 PM/,
            )
            await expect(create).toBeFocused()
          },
          { hasTouch: phone },
        ),
    )
  }

  for (const preset of reviewPresetIds) {
    for (const dir of ['ltr', 'rtl']) {
      if (!reviewsDirection(preset, dir)) continue
      for (const phone of [false, true]) {
        await record(
          `event-calendar: touch scrolling and editing ${preset} on ${phone ? 'a phone' : 'desktop'} in ${dir}`,
          () =>
            reviewPage(
              async (page) => {
                const review = await open(page, phone, preset)
                await recipe(page, review, 'Edit the schedule')
                const root = calendarRoot(review)
                await root.evaluate((node, direction) => {
                  node.dir = direction
                }, dir)
                const target = eventFace(review, 'ship')
                await target.scrollIntoViewIfNeeded()
                const viewport = root.locator(
                  '[data-slot="event-calendar-viewport"]',
                )
                const initialTop = await viewport.evaluate(
                  (node) => node.scrollTop,
                )
                const client = await page.context().newCDPSession(page)
                const touch = (type, point) =>
                  client.send('Input.dispatchTouchEvent', {
                    type,
                    touchPoints: point ? [point] : [],
                  })
                const center = async (node) => {
                  const box = await node.boundingBox()
                  return {
                    x: box.x + box.width * 0.55,
                    y: box.y + Math.min(18, box.height / 2),
                  }
                }
                try {
                  const point = await center(target)
                  await touch('touchStart', point)
                  await touch('touchMove', { x: point.x, y: point.y - 50 })
                  await touch('touchMove', { x: point.x, y: point.y - 100 })
                  await touch('touchEnd')
                  await expect
                    .poll(() => viewport.evaluate((node) => node.scrollTop))
                    .toBeGreaterThan(initialTop)
                  await expect(editResult(review)).toBeEmpty()
                  await viewport.evaluate((node, top) => {
                    node.scrollTop = top
                  }, initialTop)
                  await target.tap()
                  await expect(
                    page.getByRole('dialog', { name: 'Release sign-off' }),
                  ).toHaveCount(0)
                  await target.tap()
                  const details = page.getByRole('dialog', {
                    name: 'Release sign-off',
                  })
                  await expect(details).toBeVisible()
                  await details
                    .getByRole('button', { name: 'Close event details' })
                    .tap()
                  await expect(editResult(review)).toBeEmpty()

                  await expect(details).toBeHidden()
                  const destination = editSlot(review, '2026-11-12T09:30Z')
                  await revealTimedEdit(target, destination)
                  const pickup = await center(target)
                  await touch('touchStart', pickup)
                  await expect(
                    review.getByText('Move Release sign-off', { exact: true }),
                  ).toHaveCount(1)
                  await touch('touchMove', await center(destination))
                  await expect(preview(review).first()).toBeVisible()
                  await touch('touchCancel')
                  await expect(preview(review)).toHaveCount(0)
                  await expect(editResult(review)).toBeEmpty()

                  await revealTimedEdit(target, destination)
                  await touch('touchStart', await center(target))
                  await expect(
                    review.getByText('Move Release sign-off', { exact: true }),
                  ).toHaveCount(1)
                  await touch('touchMove', await center(destination))
                  await touch('touchEnd')
                  await expect(editResult(review)).toHaveText(
                    'Saved Release sign-off.',
                  )
                  await expect(target).toBeFocused()
                  await expect(target).toHaveAttribute(
                    'aria-label',
                    /9:30.*11:00 AM/,
                  )

                  await switchView(page, review, 'Agenda')
                  const agenda = root.getByRole('list', {
                    name: 'November 2026',
                  })
                  const resize = agenda.getByRole('button', {
                    name: 'Resize end Release sign-off',
                  })
                  await expect
                    .poll(async () => {
                      if (await resize.count()) return true
                      await agenda.evaluate((node) => {
                        node.scrollTop += node.clientHeight / 2
                      })
                      return false
                    })
                    .toBe(true)
                  await resize.press('Enter')
                  await page.keyboard.press('ArrowDown')
                  await expect(preview(review)).toHaveCount(1)
                  await page.keyboard.press('Enter')
                  await expect(target).toHaveAttribute('aria-label', /11:30 AM/)
                  await expect(target).toBeFocused()
                } finally {
                  await touch('touchCancel').catch(() => {})
                  await client.detach()
                }
              },
              { hasTouch: true },
            ),
        )
      }
    }
  }
}

async function expectLabelFits(label) {
  await expect(label).toBeVisible()
  const { current, before, height, scrollHeight, contained } =
    await label.evaluate((node) => {
      const face = node.closest('.ui-gantt-bar, .ui-event-calendar-event')
      const shape = () => {
        const { width, height } = face.getBoundingClientRect()
        return [width, height]
      }
      const current = shape()
      const height = node.clientHeight
      const scrollHeight = node.scrollHeight
      const bounds = node.getBoundingClientRect()
      const bar = face.getBoundingClientRect()
      const contained =
        bounds.top >= bar.top - 1 && bounds.bottom <= bar.bottom + 1
      node.style.lineHeight = '1.1'
      const before = shape()
      node.style.removeProperty('line-height')
      return { current, before, height, scrollHeight, contained }
    })
  expect(current).toEqual(before)
  expect(scrollHeight).toBeLessThanOrEqual(height)
  expect(contained).toBe(true)
}
