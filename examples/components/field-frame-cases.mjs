import assert from 'node:assert/strict'
import { expect } from '@playwright/test'
import { loadPage } from '../shared/browser/runner.mjs'

const surface = '[data-ui-control-surface]'

async function expectFieldFrame(frame, order) {
  await frame.scrollIntoViewIfNeeded()
  const geometry = await frame.evaluate((node) => {
    const outer = node.getBoundingClientRect()
    const parts = [
      ...node.querySelectorAll('input, button, bdi, .ui-choice-icon'),
    ].filter((part) => part.getBoundingClientRect().width > 1)
    const borders = (element) => {
      const style = getComputedStyle(element)
      return [
        style.borderTopWidth,
        style.borderRightWidth,
        style.borderBottomWidth,
        style.borderLeftWidth,
      ].some((width) => parseFloat(width) > 0)
    }
    return {
      borders: [node, ...parts].filter(borders).length,
      outerBorder: borders(node),
      contained: parts.every((part) => {
        const rect = part.getBoundingClientRect()
        return (
          rect.left >= outer.left &&
          rect.right <= outer.right &&
          rect.top >= outer.top &&
          rect.bottom <= outer.bottom
        )
      }),
    }
  })
  assert.deepEqual(geometry, {
    borders: 1,
    outerBorder: true,
    contained: true,
  })
  if (!order) return

  const [clear, caret] = order
  await expect(clear).toBeVisible()
  await expect(caret).toBeVisible()
  const clearBox = await clear.boundingBox()
  const caretBox = await caret.boundingBox()
  assert.ok(clearBox.x + clearBox.width <= caretBox.x)

  for (const button of order) {
    const face = () =>
      button.evaluate((node) => {
        const style = getComputedStyle(node)
        const backing = getComputedStyle(node, '::before')
        return {
          border: [
            style.borderTopWidth,
            style.borderRightWidth,
            style.borderBottomWidth,
            style.borderLeftWidth,
          ],
          outline: style.outlineStyle,
          background: style.backgroundColor,
          image: style.backgroundImage,
          backing: backing.content,
        }
      })
    const frameless = {
      border: ['0px', '0px', '0px', '0px'],
      outline: 'none',
      background: 'rgba(0, 0, 0, 0)',
      image: 'none',
      backing: 'none',
    }
    assert.deepEqual(await face(), frameless)
    await button.hover()
    assert.deepEqual(await face(), frameless)
  }
}

export async function fieldFrameCases({ page, url, record }) {
  for (const preset of ['clean-alt', 'clean-ui', 'default', 'vanilla-alt']) {
    for (const scheme of [1, 2]) {
      const mode = scheme === 1 ? 'light' : 'dark'
      await record(
        `fields: compound controls share one frame in ${preset} ${mode}`,
        async () => {
          const route = (id) =>
            `${url}?gallery=${id}&preset=${preset}&scheme=${scheme}`
          const frameOf = (input) =>
            input.locator('xpath=ancestor::*[@data-ui-control-surface][1]')
          const textbox = (name) =>
            page.getByRole('textbox', { name, exact: true })
          const combo = (name) =>
            page.getByRole('combobox', { name, exact: true })

          const expectFrameFocus = async (frame) => {
            if (preset === 'vanilla-alt') {
              await expect(frame).toHaveCSS('outline-width', '0px')
            } else {
              await expect(frame).toHaveCSS('outline-style', 'solid')
            }
          }

          await loadPage(page, route('dates'))
          for (const name of ['Date', 'Time (24-hour)', 'Datetime (clock)']) {
            const input = textbox(name)
            const frame = frameOf(input)
            const clear = frame.getByRole('button', { name: /^Clear / })
            const caret = frame.getByRole('button', { name: /^Open / })
            await expectFieldFrame(frame, [clear, caret])
            await input.press('Tab')
            await expect(clear).toBeFocused()
            await expectFrameFocus(frame)
            if (preset !== 'vanilla-alt')
              assert.ok(
                await frame.evaluate(
                  (node) => parseFloat(getComputedStyle(node).outlineWidth) > 0,
                ),
              )
            await page.keyboard.press('Tab')
            await expect(caret).toBeFocused()
            await expectFrameFocus(frame)
          }

          await loadPage(page, route('choices'))
          const combobox = frameOf(combo('Contains'))
          await expectFieldFrame(combobox, [
            combobox.getByRole('button', { name: 'Clear category' }),
            combobox.getByRole('button', { name: 'Show categories' }),
          ])
          const select = page
            .locator(`[data-slot="select-trigger"]${surface}`)
            .filter({
              hasText: 'Alpha',
            })
          await expectFieldFrame(select)
          await page.keyboard.press('Shift')
          await select.focus()
          await expectFrameFocus(select)

          await loadPage(page, route('reference-select'))
          for (const name of ['Record', 'Records']) {
            const frame = frameOf(combo(name))
            const caret = frame.getByRole('button', {
              name: 'Show suggestions',
            })
            await caret.click()
            await page
              .getByRole('option', { name: 'North record 1', exact: true })
              .click()
            if (name === 'Records') await combo(name).press('Escape')
            await expectFieldFrame(frame, [
              frame.getByRole('button', { name: 'Clear selection' }),
              caret,
            ])
          }
        },
      )
    }
  }
}
