import {
  allReviewPresetIds,
  reviewPresetIds,
} from '../../shared/appearance/theme-preset-cases.ts'
import { loadPage } from '../../shared/browser/runner.mjs'
import assert from 'node:assert/strict'
import { expect } from '@playwright/test'

export async function galleryTimeCases({
  page,
  url,
  record,
  reviewPage,
  representative = false,
}) {
  await record(
    'gallery: picker clock faces show focus on the hand',
    async () => {
      await page.setViewportSize({ width: 1280, height: 900 })
      for (const preset of allReviewPresetIds) {
        for (const scheme of [1, 2]) {
          await loadPage(
            page,
            `${url}?gallery=dates&preset=${preset}&scheme=${scheme}`,
          )
          for (const [name, action] of [
            ['Time (24-hour)', 'time picker'],
            ['Datetime (clock)', 'date and time picker'],
          ]) {
            await page
              .getByRole('button', { name: `Open ${name} ${action}` })
              .press('Enter')
            const popup = page.getByRole('dialog', { name, exact: true })
            if (action.startsWith('date'))
              await popup.locator('[data-date="2026-10-18"]').press('Enter')
            const face = popup.getByRole('slider')
            const hand = face.locator('.ui-time-clock-hand')
            await expect(face).toBeFocused()
            const focusedWidth = await hand.evaluate((node) => node.offsetWidth)
            await expect(face).toHaveCSS('outline-style', 'none')
            await expect(face).toHaveCSS('border-top-width', '0px')
            await popup
              .getByRole('textbox', { name: 'Hour', exact: true })
              .focus()
            await face.hover()
            await expect(face).toHaveCSS('outline-style', 'none')
            assert.equal(
              await face.evaluate(
                (node) => getComputedStyle(node, '::before').content,
              ),
              'none',
            )
            assert.ok(
              focusedWidth > (await hand.evaluate((node) => node.offsetWidth)),
            )
            assert.ok(
              await popup.evaluate(
                (node) => parseFloat(getComputedStyle(node).borderTopWidth) > 0,
              ),
            )
            await face.press('Escape')
            await expect(popup).toBeHidden()
          }
        }
      }
    },
  )
  await record(
    'gallery: standalone TimeClock responds to input and respects state',
    async () => {
      await page.setViewportSize({ width: 390, height: 820 })
      await loadPage(page, `${url}?gallery=dates&viewport=phone`)
      const clock = page.getByRole('group', { name: 'Time clock', exact: true })
      const dial = clock.getByRole('slider')
      const hour = clock.getByRole('textbox', { name: 'Hour', exact: true })
      const minute = clock.getByRole('textbox', { name: 'Minute', exact: true })
      const state = (name) =>
        page
          .getByRole('group', { name: 'Example state' })
          .getByRole('button', { name, exact: true })
      const clickTick = async (tick) => {
        await dial.scrollIntoViewIfNeeded()
        const tickBounds = await dial
          .getByText(tick, { exact: true })
          .boundingBox()
        assert.ok(tickBounds)
        await page.mouse.click(
          tickBounds.x + tickBounds.width / 2,
          tickBounds.y + tickBounds.height / 2,
        )
      }

      await expect(hour).toHaveValue('14')
      await clickTick('3')
      await expect(hour).toHaveValue('03')
      await expect(dial).toHaveAccessibleName('Minute')
      await clickTick('25')
      await expect(minute).toHaveValue('25')

      await hour.focus()
      await dial.press('ArrowRight')
      await expect(hour).toHaveValue('04')
      await dial.press('Enter')
      await expect(dial).toHaveAccessibleName('Minute')
      await dial.press('ArrowDown')
      await expect(minute).toHaveValue('24')

      await state('readonly').click()
      await expect(dial).toHaveAttribute('aria-readonly', 'true')
      await clickTick('10')
      await dial.press('ArrowRight')
      await expect(hour).toHaveValue('04')
      await expect(minute).toHaveValue('24')

      await state('disabled').click()
      await expect(hour).toBeDisabled()
      await expect(minute).toBeDisabled()
      await expect(dial).toBeDisabled()
      await expect(dial).toHaveAttribute('tabindex', '-1')
      await page.getByRole('region', { name: 'Preview viewport' }).focus()
      await page.keyboard.press('Tab')
      const containsFocus = () =>
        clock.evaluate((node) => node.contains(document.activeElement))
      assert.equal(await containsFocus(), false)
      await clickTick('10')
      assert.equal(await containsFocus(), false)
    },
  )
  await record(
    'gallery: picker popups inherit the nearest direction',
    async () => {
      await page.setViewportSize({ width: 1280, height: 900 })
      await loadPage(page, `${url}?gallery=dates`)
      const openDateTime = page.getByRole('button', {
        name: 'Open Datetime (clock) date and time picker',
      })
      await openDateTime.evaluate((node) => {
        node.closest('.ui-datetime-picker').dir = 'rtl'
      })
      await openDateTime.press('Enter')
      const dateTime = page.getByRole('dialog', { name: 'Datetime (clock)' })
      await expect(dateTime).toHaveAttribute('dir', 'rtl')
      const selected = dateTime.locator('[data-date="2026-10-18"]')
      await expect(selected).toBeFocused()
      await selected.press('ArrowLeft')
      const next = dateTime.locator('[data-date="2026-10-19"]')
      await expect(next).toBeFocused()
      await next.press('Enter')
      await expect(dateTime.getByRole('slider')).toBeFocused()
      await page.keyboard.press('Escape')
      await expect(dateTime).toBeHidden()

      const openTime = page.getByRole('button', {
        name: 'Open Time (24-hour) time picker',
      })
      await openTime.evaluate((node) => {
        node.closest('.ui-time-picker').dir = 'rtl'
      })
      await openTime.press('Enter')
      const time = page.getByRole('dialog', { name: 'Time (24-hour)' })
      await expect(time).toHaveAttribute('dir', 'rtl')
      await expect(time.getByRole('slider')).toBeFocused()
    },
  )
  for (const [index, preset] of reviewPresetIds.entries()) {
    await record(`gallery: ${preset} time picker near the window edge`, () =>
      reviewPage(
        async (page) => {
          await page.setViewportSize({ width: 390, height: 820 })
          await loadPage(
            page,
            `${url}?gallery=dates&preset=${preset}&viewport=phone`,
          )
          const name = 'Time (12-hour with seconds)'
          const trigger = page.getByRole('button', {
            name: `Open ${name} time picker`,
          })
          await trigger.evaluate((node) => {
            // Put the trigger at the lower window edge in a narrow field.
            Object.assign(node.closest('.ui-input-affix').style, {
              position: 'fixed',
              inset: 'auto 0 0 auto',
              width: '110px',
            })
          })
          await trigger.tap()
          const popup = page.getByRole('dialog', { name, exact: true })
          const dial = popup.getByRole('slider')
          await expect(dial).toBeFocused()
          await expect
            .poll(() =>
              dial.evaluate((node) => {
                const face = node.getBoundingClientRect()
                const surface = node
                  .closest('[role="dialog"]')
                  .getBoundingClientRect()
                return (
                  face.left >= Math.max(0, surface.left) &&
                  face.right <= Math.min(innerWidth, surface.right) &&
                  face.top >= Math.max(0, surface.top) &&
                  face.bottom <= Math.min(innerHeight, surface.bottom)
                )
              }),
            )
            .toBe(true)
          const input = page.getByRole('textbox', { name, exact: true })
          const original = await input.inputValue()
          await popup.getByRole('button', { name: 'AM', exact: true }).tap()
          await dial.press('Enter')
          await expect(dial).toHaveAccessibleName('Minute')
          const face = await dial.boundingBox()
          const tick = await dial.getByText('25', { exact: true }).boundingBox()
          assert.ok(face && tick)
          await dial.tap({
            position: {
              x: tick.x + tick.width / 2 - face.x,
              y: tick.y + tick.height / 2 - face.y,
            },
          })
          await expect(dial).toHaveAccessibleName('Second')
          await dial.press('End')
          await expect(input).toHaveValue(original)
          await popup.getByRole('button', { name: 'Apply time' }).tap()
          await expect(input).toHaveValue(/^\d{2}:25:59 AM$/)
        },
        { hasTouch: true },
      ),
    )

    for (const phone of [false, true]) {
      // Keep each preset and both input paths. The compact picker still
      // exercises both placement directions on the chosen viewport.
      if (representative && phone !== (index % 2 === 1)) continue
      await record(
        `gallery: ${preset} datetime stages stay in place on ${phone ? 'phone' : 'desktop'}`,
        async () => {
          await page.setViewportSize(
            phone ? { width: 390, height: 820 } : { width: 1280, height: 900 },
          )
          await loadPage(
            page,
            `${url}?gallery=dates&preset=${preset}${phone ? '&viewport=phone' : ''}`,
          )
          const input = page.getByRole('textbox', {
            name: 'Datetime (clock)',
            exact: true,
          })
          const trigger = page.getByRole('button', {
            name: 'Open Datetime (clock) date and time picker',
          })
          const popup = page.getByRole('dialog', { name: 'Datetime (clock)' })
          const dial = popup.getByRole('slider')
          const selected = popup.locator('[data-date="2026-10-18"]')
          await expect(input).toHaveValue('2026-10-18 14:30')
          await trigger.click()
          await expect(selected).toBeFocused()
          await expect(dial).toHaveCount(0)
          const before = await pickerBounds(popup)
          const firstClock = await firstPickerStageFrame(
            selected,
            phone ? 'click' : 'keydown',
            () => (phone ? selected.click() : selected.press('Enter')),
          )
          assert.equal(firstClock.time, true)
          expectSamePickerAnchor(
            before,
            firstClock.bounds,
            await trigger.boundingBox(),
          )
          await expect(dial).toBeFocused()
          await dial.press('ArrowUp')
          await dial.press('Enter')
          await dial.press('End')
          const changeDate = popup.getByRole('button', {
            name: 'Change date, Sunday, October 18, 2026',
            exact: true,
          })
          await expect(changeDate).toHaveText('Sunday, October 18, 2026')
          const firstCalendar = await firstPickerStageFrame(
            changeDate,
            'click',
            () => changeDate.click(),
          )
          assert.equal(firstCalendar.time, false)
          assert.deepEqual(firstCalendar.bounds, before)
          await expect(selected).toBeFocused()
          await expect(dial).toHaveCount(0)
          const nextClock = await firstPickerStageFrame(
            selected,
            'keydown',
            () => selected.press('Enter'),
          )
          assert.equal(nextClock.time, true)
          expectSamePickerAnchor(
            before,
            nextClock.bounds,
            await trigger.boundingBox(),
          )
          await expect(dial).toBeFocused()
          await expect(dial).toHaveAccessibleName('Hour')
          await expect(input).toHaveValue('2026-10-18 14:30')
          await popup
            .getByRole('button', { name: 'Apply date and time' })
            .click()
          await expect(input).toHaveValue('2026-10-18 15:59')
          await expect(trigger).toBeFocused()
          await trigger.click()
          await popup.locator('[data-date="2026-10-20"]').click()
          await popup
            .getByRole('button', { name: 'Apply date and time' })
            .click()
          await expect(input).toHaveValue('2026-10-20 15:59')
          await input.fill('2026-10-20 25:00')
          assert.equal(
            await input.evaluate((node) => node.validity.customError),
            true,
          )
          await input.press('Escape')
          await expect(input).toHaveValue('2026-10-20 15:59')
        },
      )
      for (const upward of [false, true]) {
        await record(
          `gallery: ${preset} datetime compact stages open ${upward ? 'up' : 'down'} on ${phone ? 'phone' : 'desktop'}`,
          async () => {
            await page.setViewportSize({
              width: phone ? 390 : 1280,
              height: phone ? 820 : 900,
            })
            await loadPage(page, `${url}?gallery=dates&preset=${preset}`)
            const trigger = page.getByRole('button', {
              name: 'Open Datetime (clock) date and time picker',
            })
            await trigger.evaluate((node, upward) => {
              // The picker uses display: contents. Position its visible field.
              Object.assign(node.closest('.ui-input-affix').style, {
                position: 'fixed',
                insetInlineStart: '24px',
                [upward ? 'bottom' : 'top']: '24px',
                zIndex: '50',
              })
            }, upward)
            const popup = page.getByRole('dialog', { name: 'Datetime (clock)' })
            await trigger.click()
            const day = popup.locator('[data-date="2026-10-31"]')
            const before = await pickerBounds(popup)
            const anchor = await trigger.boundingBox()
            assert.ok(anchor)
            assert.equal(before.y < anchor.y, upward)
            await expectCompactPicker(popup, trigger, upward)
            const cell = await day.boundingBox()
            assert.ok(cell)
            const firstClock = await firstPickerStageFrame(day, 'click', () =>
              page.mouse.dblclick(
                cell.x + cell.width / 2,
                cell.y + cell.height / 2,
              ),
            )
            assert.equal(firstClock.time, true)
            expectSamePickerAnchor(before, firstClock.bounds, anchor)
            await expect(popup.getByRole('slider')).toBeFocused()
            await expect(popup.getByRole('slider')).toHaveAttribute(
              'aria-valuenow',
              '14',
            )
            await expect(
              popup.getByRole('button', { name: 'Apply date and time' }),
            ).toBeEnabled()
            const after = await pickerBounds(popup)
            expectSamePickerAnchor(before, after, anchor)
            assert.notEqual(before.height, after.height)
            await expectCompactPicker(popup, trigger, upward)
            const nextAction = await page.evaluate(
              ({ x, y, width, height }) =>
                document
                  .elementFromPoint(x + width / 2, y + height / 2)
                  ?.closest('button')
                  ?.textContent?.trim(),
              cell,
            )
            assert.ok(!['Apply date and time', 'Cancel'].includes(nextAction))
            await expect(
              page.getByRole('textbox', {
                name: 'Datetime (clock)',
                exact: true,
              }),
            ).toHaveValue('2026-10-18 14:30')
          },
        )
      }
    }
  }
}

async function firstPickerStageFrame(control, event, changeStage) {
  const capture = await control.evaluateHandle((node, event) => {
    const popup = node.closest('[role="dialog"]')
    const time = popup.querySelector('.ui-datetime-time-stage')
    const sample = { frame: undefined }
    node.addEventListener(
      event,
      () => {
        // Capture the first frame after input, before Playwright can poll.
        sample.frame = new Promise((resolve) => {
          requestAnimationFrame(() => {
            const { x, y, width, height } = popup.getBoundingClientRect()
            resolve({
              time: !time.hidden,
              bounds: {
                x: Math.round(x),
                y: Math.round(y),
                width: Math.round(width),
                height: Math.round(height),
              },
            })
          })
        })
      },
      { capture: true, once: true },
    )
    return sample
  }, event)
  try {
    await changeStage()
    const frame = await capture.evaluate(({ frame }) => frame)
    assert.ok(frame, `Expected a ${event} event on the stage control`)
    return frame
  } finally {
    await capture.dispose()
  }
}

async function expectCompactPicker(popup, trigger, upward) {
  const { gap, edges, spaces, hiddenError } = await popup.evaluate((node) => {
    const style = getComputedStyle(node)
    const box = node.getBoundingClientRect()
    const content = [...node.children].filter(
      (child) =>
        child.matches(
          '.ui-datetime-stages, .ui-datetime-zone, .ui-field-error, .ui-form-actions',
        ) && child.getClientRects().length > 0,
    )
    const rectangles = content.map((child) => child.getBoundingClientRect())
    return {
      gap: parseFloat(style.rowGap),
      edges: [parseFloat(style.paddingTop), parseFloat(style.paddingBottom)],
      spaces: [
        rectangles[0].top - box.top - parseFloat(style.borderTopWidth),
        ...rectangles
          .slice(1)
          .map((rect, index) => rect.top - rectangles[index].bottom),
        box.bottom -
          rectangles.at(-1).bottom -
          parseFloat(style.borderBottomWidth),
      ],
      hiddenError:
        node.querySelector('.ui-field-error').getClientRects().length === 0,
    }
  })
  assert.equal(hiddenError, true)
  for (const [index, space] of spaces.entries()) {
    const expected =
      index === 0 ? edges[0] : index === spaces.length - 1 ? edges[1] : gap
    assert.ok(
      Math.abs(space - expected) <= 1,
      `Expected ${expected}px gap, got ${space}px`,
    )
  }
  const anchorGap = await trigger.evaluate((node) =>
    parseFloat(
      getComputedStyle(node).getPropertyValue('--_ui-popup-anchor-gap'),
    ),
  )
  const anchor = await trigger.boundingBox()
  const bounds = await popup.boundingBox()
  assert.ok(anchor && bounds && anchorGap > 0)
  const actual = upward
    ? anchor.y - (bounds.y + bounds.height)
    : bounds.y - (anchor.y + anchor.height)
  assert.ok(
    Math.abs(actual - anchorGap) <= 1,
    `Expected ${anchorGap}px anchor gap, got ${actual}px`,
  )
}

export function expectSamePickerAnchor(before, after, trigger) {
  assert.ok(trigger)
  assert.equal(after.x, before.x, JSON.stringify({ before, after, trigger }))
  assert.equal(
    after.width,
    before.width,
    JSON.stringify({ before, after, trigger }),
  )
  const upward = before.y < trigger.y
  const edge = ({ y, height }) => y + (upward ? height : 0)
  assert.ok(
    Math.abs(edge(before) - edge(after)) <= 1,
    `The anchored edge moved from ${edge(before)} to ${edge(after)}. ${JSON.stringify({ before, after, trigger })}`,
  )
}

export async function pickerBounds(popup) {
  // Let the shared positioner finish its layout update.
  return popup.evaluate(async (node) => {
    await new Promise((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(resolve)),
    )
    const { x, y, width, height } = node.getBoundingClientRect()
    return {
      x: Math.round(x),
      y: Math.round(y),
      width: Math.round(width),
      height: Math.round(height),
    }
  })
}
