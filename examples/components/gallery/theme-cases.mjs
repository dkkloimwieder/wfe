import { reviewPresetIds } from '../../shared/appearance/theme-preset-cases.ts'
import {
  expectLaserFrame,
  expectLaserRest,
  expectLaserIcon,
  expectLaserLabel,
} from '../../shared/browser/laser-glow.mjs'
import { loadPage } from '../../shared/browser/runner.mjs'
import { chooseSidebarAction } from '../../shared/browser/record-review.mjs'
import {
  choiceControl,
  choiceListbox,
} from '../../shared/controls/select-review.mjs'
import assert from 'node:assert/strict'
import { expect } from '@playwright/test'

export async function galleryThemeCases({ page, url, record, reviewPage }) {
  await record(
    'gallery: Sketchy sidebar cards stay within their scroll gutter',
    async () => {
      for (const scheme of [1, 2]) {
        for (const [width, height] of [
          [1600, 1000],
          [1280, 800],
        ]) {
          const detail = `${scheme === 1 ? 'light' : 'dark'} ${width}×${height}`
          await page.setViewportSize({ width, height })
          await loadPage(page, `${url}?gallery&preset=default&scheme=${scheme}`)
          const nav = page.getByRole('navigation', {
            name: 'Component catalog',
          })
          const summaries = nav.locator('details > summary')
          await expect(summaries).toHaveCount(8)
          await page.mouse.move(width - 1, 0)
          const body = nav.locator('.ui-dashboard-navigation-body')
          const layout = () =>
            body.evaluate((node) => {
              const style = getComputedStyle(node)
              const frame = node.getBoundingClientRect()
              const left = frame.left + node.clientLeft
              const right = left + node.clientWidth
              const top = frame.top + node.clientTop
              const cards = [
                ...node.querySelectorAll('.ui-sidebar-group > details'),
              ]
              let previous = top - node.scrollTop
              const geometry = cards.map((card) => {
                const box = card.getBoundingClientRect()
                const result = {
                  left: box.left - left,
                  right: right - box.right,
                  gap: box.top - previous,
                  top: box.top,
                  bottom: box.bottom,
                }
                previous = box.bottom
                return result
              })
              return {
                gutters: [
                  node.clientLeft - parseFloat(style.borderLeftWidth),
                  frame.right - right - parseFloat(style.borderRightWidth),
                ],
                paddingBottom: parseFloat(style.paddingBottom),
                paddingInlineStart: parseFloat(style.paddingInlineStart),
                paddingInlineEnd: parseFloat(style.paddingInlineEnd),
                paddingTop: parseFloat(style.paddingTop),
                sectionGap: parseFloat(
                  style.getPropertyValue('--_ui-sidebar-gap'),
                ),
                overflowing: node.scrollHeight > node.clientHeight,
                top,
                bottom: top + node.clientHeight,
                scrollTop: node.scrollTop,
                geometry,
              }
            })
          const initial = await layout()
          function checkGaps(state) {
            assert.equal(state.gutters[0], 0, detail)
            assert.equal(state.gutters[1] > 0, state.overflowing, detail)
            for (const [
              index,
              { left, right, gap },
            ] of state.geometry.entries()) {
              assert.ok(
                Math.abs(left - state.paddingInlineStart) < 0.5 &&
                  Math.abs(right - state.paddingInlineEnd) < 0.5 &&
                  Math.abs(
                    gap - (index ? state.sectionGap : state.paddingTop),
                  ) < 0.5,
                `${detail} spacing: ${[left, right, gap]}`,
              )
            }
          }
          checkGaps(initial)

          const header = nav.locator('details:not([open]) > summary').first()
          // Keep a stable locator once the selected disclosure opens.
          const index = await header.evaluate((node) =>
            [
              ...node.closest('nav').querySelectorAll('details > summary'),
            ].indexOf(node),
          )
          const closed = summaries.nth(index)
          await closed.click()
          await expect(closed.locator('..')).toHaveAttribute('open', '')
          checkGaps(await layout())
          await closed.click()
          await expect(closed.locator('..')).not.toHaveAttribute('open')
          checkGaps(await layout())

          for (const summary of await summaries.all()) {
            if (!(await summary.evaluate((node) => node.parentElement.open)))
              await summary.click()
          }
          await page.mouse.move(width - 1, 0)
          await body.evaluate((node) => {
            node.scrollTop = node.scrollHeight
          })
          const expanded = await layout()
          checkGaps(expanded)
          const last = expanded.geometry.at(-1)
          assert.ok(expanded.scrollTop > 0, detail)
          assert.ok(
            last.top >= expanded.top &&
              expanded.bottom - last.bottom >= expanded.paddingBottom - 0.5,
            `${detail} last open card: ${JSON.stringify({ last, expanded })}`,
          )
        }
      }
    },
  )

  await record(
    'gallery: theme audit nested owners isolate optional overrides and retain popup state',
    async () => {
      await loadPage(page, `${url}?gallery=themes&preset=vanilla`)
      const optional = [
        '--ui-table-surface',
        '--ui-form-repeat-surface',
        '--_ui-clean-control-border-color',
        '--ui-table-header-action-border-width',
        '--ui-table-header-action-surface',
        '--ui-action-ring-width',
      ]
      for (const [id, expected] of [
        ['theme-review-clean-alt-dark', [true, false, true, true, true, true]],
        ['theme-review-clean-alt-light', [true, false, true, true, true, true]],
        [
          'theme-review-sketchy-in-clean-alt',
          [false, false, false, false, false, false],
        ],
      ]) {
        const assigned = await page
          .locator(`#${id}`)
          .evaluate(
            (node, keys) =>
              keys.map((key) =>
                Boolean(getComputedStyle(node).getPropertyValue(key).trim()),
              ),
            optional,
          )
        assert.deepEqual(assigned, expected, id)
      }
      const outer = page.locator('#theme-review-laser')
      const inner = page.locator('#theme-review-laser-vanilla')
      const draft = page.getByRole('textbox', {
        name: 'Vanilla within Laser draft',
        exact: true,
      })
      await draft.fill('Retained owner draft')
      const trigger = page.getByRole('button', {
        name: 'Vanilla within Laser details',
        exact: true,
      })
      await trigger.click()
      const popup = page.locator(
        '[data-theme-review-popup="Vanilla within Laser"]',
      )
      await popup.evaluate((node) => {
        node.dataset.retainedOwner = 'yes'
      })
      const roles = {
        '--ui-form-repeat-surface': 'var(--ui-surface)',
        '--ui-choice-selection-surface': 'var(--ui-surface)',
        '--ui-choice-selection-text': 'var(--ui-text)',
        '--ui-choice-decoration-color': 'var(--ui-primary)',
        '--ui-choice-decoration-opacity': '0.5',
        '--ui-choice-decoration-surface': 'var(--ui-surface)',
        '--ui-laser-action-surface': 'var(--ui-surface)',
        '--ui-laser-glow-strength': '0.5',
        '--ui-laser-text-glow-strength': '0.5',
        '--ui-laser-icon-glow-strength': '0.5',
      }
      const hasOverrides = (target) =>
        target.evaluate(
          (node, names) =>
            names.map(
              (name) =>
                getComputedStyle(node).getPropertyValue(name).trim() !== '',
            ),
          Object.keys(roles),
        )
      const all = Object.keys(roles).map(() => true)
      const none = Object.keys(roles).map(() => false)
      await outer.evaluate((node, values) => {
        for (const [name, value] of Object.entries(values))
          node.style.setProperty(name, value)
      }, roles)
      assert.deepEqual(await hasOverrides(outer), all)
      assert.deepEqual(await hasOverrides(inner), none)
      assert.deepEqual(await hasOverrides(popup), none)
      // Even a class declared before the library stylesheet beats the zero-specificity reset.
      await page.evaluate((values) => {
        const style = document.createElement('style')
        style.dataset.themeAudit = ''
        style.textContent = `.theme-audit-override { ${Object.entries(values)
          .map(([name, value]) => `${name}: ${value};`)
          .join(' ')} }`
        document.head.prepend(style)
      }, roles)
      await inner.evaluate((node) => node.classList.add('theme-audit-override'))
      assert.deepEqual(await hasOverrides(inner), all)
      assert.deepEqual(await hasOverrides(popup), all)
      // Inline values can replace a class override and can explicitly return to defaults.
      await inner.evaluate((node, names) => {
        for (const name of names) node.style.setProperty(name, 'initial')
      }, Object.keys(roles))
      assert.deepEqual(await hasOverrides(inner), none)
      assert.deepEqual(await hasOverrides(popup), none)
      await inner.evaluate((node, values) => {
        for (const [name, value] of Object.entries(values))
          node.style.setProperty(name, value)
      }, roles)
      assert.deepEqual(await hasOverrides(popup), all)
      assert.deepEqual(await hasOverrides(outer), all)
      await expect(popup).toHaveAttribute('data-retained-owner', 'yes')
      assert.equal(
        await popup.evaluate(
          (node) => node.closest('[data-ui-theme-owner]')?.id,
        ),
        'theme-review-laser-vanilla',
      )
      await expect(popup.getByRole('textbox')).toHaveValue(
        'Retained owner draft',
      )
      await expect(draft).toHaveValue('Retained owner draft')
      await page.keyboard.press('Escape')
      await expect(popup).toHaveCount(0)
      await expect(trigger).toBeFocused()
    },
  )

  for (const preset of reviewPresetIds) {
    await record(
      `gallery: theme audit ${preset} choice roles retain selection and geometry`,
      async () => {
        await loadPage(page, `${url}?gallery=tree&preset=${preset}`)
        const tree = page.getByRole('tree', { name: 'Files', exact: true })
        const selected = tree.getByRole('treeitem', {
          name: 'Beta',
          exact: true,
        })
        const unselected = tree.getByRole('treeitem', {
          name: 'Alpha',
          exact: true,
        })
        await page.mouse.move(0, 0)
        await expect(selected).toHaveAttribute('aria-selected', 'true')
        await expect(selected).toBeVisible()
        await selected.evaluate((node) => {
          node.dataset.retainedChoice = 'yes'
        })
        const owner = page.locator('.gallery-shell')
        await owner.evaluate((node) => {
          node.style.setProperty('--ui-tree-row-min-height', '64px')
          node.style.setProperty('--ui-tree-indent', '40px')
        })
        const geometry = await selected.boundingBox()
        await owner.evaluate((node) => {
          node.style.setProperty(
            '--ui-choice-selection-surface',
            'var(--ui-warning-surface)',
          )
          node.style.setProperty(
            '--ui-choice-selection-text',
            'var(--ui-warning-text)',
          )
          node.style.setProperty(
            '--ui-choice-decoration-color',
            'var(--ui-secondary)',
          )
        })
        await expect(selected).toHaveAttribute('data-retained-choice', 'yes')
        await expect(selected).toHaveAttribute('aria-selected', 'true')
        assert.deepEqual(
          await selected.boundingBox(),
          geometry,
          'Choice role overrides moved the selected tree row',
        )
        await expect(unselected).toHaveAttribute('aria-selected', 'false')
        assert.equal(
          await selected.evaluate((node) => {
            const box = node.getBoundingClientRect()
            return node.contains(
              document.elementFromPoint(
                box.x + box.width / 2,
                box.y + box.height / 2,
              ),
            )
          }),
          true,
        )
        await loadPage(page, `${url}?gallery=choices&preset=${preset}`)
        await owner.evaluate((node) => {
          node.style.setProperty(
            '--ui-choice-selection-surface',
            'var(--ui-warning-surface)',
          )
          node.style.setProperty(
            '--ui-choice-selection-text',
            'var(--ui-warning-text)',
          )
        })
        const trigger = page.getByRole('button', {
          name: /Selected category/,
        })
        async function expectSelectedOption(listbox) {
          const option = listbox
            .and(owner.getByRole('listbox'))
            .getByRole('option', { name: 'Alpha', exact: true })
          await expect(option).toHaveAttribute('aria-selected', 'true')
          await expect(option.locator('.custom-selection svg')).toBeVisible()
        }

        await trigger.click()
        const selectListbox = await choiceListbox(trigger)
        await expectSelectedOption(selectListbox)
        await page.keyboard.press('Escape')
        await expect(selectListbox).toHaveCount(0)
        await expect(trigger).toBeFocused()
        await expect(trigger).toHaveText('Alpha')
        const contains = page.getByRole('combobox', {
          name: 'Contains',
          exact: true,
        })
        await contains.focus()
        await contains.press('ArrowDown')
        const comboListbox = await choiceListbox(contains)
        await expectSelectedOption(comboListbox)
        await page.keyboard.press('Escape')
        await expect(comboListbox).toHaveCount(0)
        await expect(contains).toHaveValue('Alpha')
      },
    )
  }
  await record(
    'gallery: theme audit Laser light and dark use shared outline and content state cues',
    async () => {
      // Earlier cases can leave a narrow viewport that hides the sidebar.
      const viewport = page.viewportSize()
      await page.setViewportSize({ width: 1280, height: 900 })
      try {
        for (const scheme of [1, 2]) {
          await loadPage(
            page,
            `${url}?gallery=fields&preset=laser&scheme=${scheme}`,
          )
          const preview = page.locator('.gallery-preview')
          const input = preview.getByRole('textbox', {
            name: 'Name',
            exact: true,
          })
          const frame = input.locator('xpath=..')
          await expect(frame).toHaveAttribute('data-ui-control-surface', '')
          const restingGlow = await expectLaserRest(frame)
          await input.hover()
          const hoverGlow = await expectLaserFrame(frame, 'accent')
          assert.notEqual(hoverGlow, restingGlow)
          await page.keyboard.press('Tab')
          await input.focus()
          const focusGlow = await expectLaserFrame(frame, 'focus-ring')
          assert.notEqual(focusGlow, hoverGlow)
          await expect(input).toHaveCSS('outline-style', 'none')
          await expect(input).toHaveCSS('box-shadow', 'none')
          await frame.evaluate((node) => {
            node.style.setProperty('--ui-laser-glow-outer-blur', '1rem')
          })
          assert.notEqual(
            await expectLaserFrame(frame, 'focus-ring'),
            focusGlow,
          )

          const select = preview.locator('.popup-trigger').first()
          await page.mouse.move(0, 0)
          await expectLaserRest(select)
          await select.hover()
          await expectLaserFrame(select, 'accent')
          await select.click()
          await page.mouse.move(0, 0)
          await expectLaserFrame(select, 'primary')
          await expectLaserRest(page.locator('.popup-content:visible'))
          await page.keyboard.press('Escape')

          await loadPage(
            page,
            `${url}?gallery=buttons&preset=laser&scheme=${scheme}`,
          )
          const neutral = preview.locator(
            "button.ui-button[data-ui-button-kind='text'][data-tone='neutral'][data-variant='outline']",
          )
          await expectLaserRest(neutral)
          await neutral.hover()
          await expectLaserFrame(neutral, 'accent')

          for (const tone of ['primary', 'secondary', 'accent']) {
            const button = preview.locator(
              `button.ui-button[data-ui-button-kind='text'][data-tone='${tone}'][data-variant='outline']`,
            )
            await expectLaserRest(button, tone)
            await button.hover()
            await expectLaserFrame(button, tone)
            const icon = preview.locator(
              `.ui-button[data-ui-button-kind='icon'][data-tone='${tone}'][data-variant='outline']`,
            )
            await icon.hover()
            await expectLaserIcon(icon, tone)
          }

          await loadPage(
            page,
            `${url}?gallery=tabs&preset=laser&scheme=${scheme}`,
          )
          await expectLaserFrame(
            preview.locator('.ui-tabs-trigger[aria-selected="true"]').first(),
            'primary',
          )
          const otherTab = preview
            .locator('.ui-tabs-trigger[aria-selected="false"]:enabled')
            .first()
          await otherTab.hover()
          await expectLaserFrame(otherTab, 'accent')

          await loadPage(
            page,
            `${url}?gallery=booleans&preset=laser&scheme=${scheme}`,
          )
          const checkbox = preview.locator('[data-control="checkbox"]')
          const radio = preview.locator('[data-control="b"]')
          const switchFrame = preview.locator('[data-control="switch"]')
          await page.mouse.move(0, 0)
          for (const control of [checkbox, radio, switchFrame]) {
            await expectLaserRest(control)
          }
          const checkedRadio = preview.locator('[data-control="a"]')
          await expect(checkedRadio).toHaveAttribute('data-checked', '')
          await expectLaserFrame(checkedRadio, 'primary')
          await checkbox.hover()
          await expectLaserFrame(checkbox, 'accent')
          await checkbox.click()
          await page.mouse.move(0, 0)
          await expect(checkbox).toHaveAttribute('data-checked', '')
          await expectLaserFrame(checkbox, 'primary')

          await loadPage(
            page,
            `${url}?gallery=dates&preset=laser&scheme=${scheme}`,
          )
          await page.getByRole('button', { name: 'Open Date calendar' }).click()
          const day = page
            .locator(
              '.ui-calendar [data-date]:not([data-selected], [aria-current]):enabled',
            )
            .first()
          await page.mouse.move(0, 0)
          await expectLaserRest(day)
          await day.hover()
          await expectLaserFrame(day, 'accent')
          await page.keyboard.press('Escape')

          await reviewPage(async (narrow) => {
            await narrow.setViewportSize({ width: 390, height: 900 })
            await loadPage(
              narrow,
              `${url}?gallery=dates&preset=laser&scheme=${scheme}`,
            )
            await narrow
              .getByRole('button', { name: 'Open Date calendar' })
              .click()
            const popup = narrow.locator('.ui-date-popup')
            await expectLaserRest(popup)
            await expect
              .poll(() =>
                popup.evaluate((node) => {
                  const { top, right, bottom, left } =
                    node.getBoundingClientRect()
                  const clearance = parseFloat(
                    getComputedStyle(node).getPropertyValue(
                      '--_ui-scroll-glow-clearance',
                    ),
                  )
                  return (
                    Math.min(
                      top,
                      innerWidth - right,
                      innerHeight - bottom,
                      left,
                    ) >= clearance
                  )
                }),
              )
              .toBe(true)
          })

          await loadPage(
            page,
            `${url}?gallery=sidebar-links&preset=laser&scheme=${scheme}`,
          )
          await expectLaserRest(preview.locator('.ui-dashboard-panel'))
          const navigation = page.getByRole('navigation', {
            name: 'Project sections',
          })
          const current = navigation.getByRole('link', {
            name: 'Overview',
            exact: true,
          })
          await expect(current).toHaveAttribute('aria-current', 'page')
          const label = await expectLaserLabel(current, 'primary')
          const selectedGlow = await label.evaluate(
            (node) => getComputedStyle(node).textShadow,
          )
          const inactive = navigation.getByRole('link').nth(1)
          await inactive.hover()
          await expectLaserLabel(inactive, 'accent')
          await navigation.locator('summary').focus()
          await page.keyboard.press('Tab')
          await expect(current).toBeFocused()
          await expectLaserLabel(current, 'primary')
          await expect(label).not.toHaveCSS('text-shadow', selectedGlow)

          await loadPage(
            page,
            `${url}?gallery=table&preset=laser&scheme=${scheme}`,
          )
          const records = preview.getByRole('region', {
            name: 'Records',
            exact: true,
          })
          const icon = records.getByRole('button', {
            name: 'Table controls',
            exact: true,
          })
          await expect(icon).toHaveAttribute('data-ui-button-kind', 'icon')
          await expect(icon).toHaveAttribute('aria-expanded', 'false')
          await page.mouse.move(0, 0)
          await expectLaserIcon(icon, 'text')
          await icon.hover()
          await expectLaserIcon(icon, 'accent')
          await icon.click()
          await expect(icon).toHaveAttribute('aria-expanded', 'true')
          await page.mouse.move(0, 0)
          await expectLaserIcon(icon, 'primary')
          await page.keyboard.press('Tab')
          await page.keyboard.press('Shift+Tab')
          await expect(icon).toBeFocused()
          await expectLaserIcon(icon, 'primary')
        }
      } finally {
        if (viewport) await page.setViewportSize(viewport)
      }
    },
  )

  await record(
    'gallery: theme audit monochrome Laser retains independent keyboard focus without glow',
    async () => {
      await loadPage(page, `${url}?gallery=tree&preset=laser&scheme=0`)
      const tree = page.getByRole('tree', { name: 'Files', exact: true })
      await page.getByText('Multiple selection', { exact: true }).click()
      const alpha = tree.getByRole('treeitem', { name: 'Alpha', exact: true })
      const beta = tree.getByRole('treeitem', { name: 'Beta', exact: true })
      await alpha.focus()
      await alpha.press('Enter')
      await expect(alpha).toHaveAttribute('aria-selected', 'true')
      await expect(beta).toHaveAttribute('aria-selected', 'true')
      await alpha.press('ArrowDown')
      await expect(beta).toBeFocused()
      assert.equal(
        await beta.evaluate((node) => node.matches(':focus-visible')),
        true,
      )
      assert.equal(
        await alpha.evaluate((node) => node.matches(':focus-visible')),
        false,
      )
      const selectedFace = await alpha.evaluate(
        (node) => getComputedStyle(node).backgroundColor,
      )
      const focusedFace = await beta.evaluate(
        (node) => getComputedStyle(node).backgroundColor,
      )
      assert.notEqual(focusedFace, selectedFace)
      assert.equal(
        await beta.evaluate((node) => {
          const style = getComputedStyle(node)
          return (
            style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) > 0
          )
        }),
        false,
      )
      await loadPage(page, `${url}?gallery=buttons&preset=laser&scheme=0`)
      const icon = page.getByRole('button', {
        name: 'neutral refresh',
        exact: true,
      })
      await page.mouse.move(0, 0)
      const face = () =>
        icon.evaluate((node) => {
          const style = getComputedStyle(node)
          return [style.backgroundColor, style.backgroundImage, style.color]
        })
      const restingFace = await face()
      await icon.focus()
      await page.keyboard.press('Tab')
      await page.keyboard.press('Shift+Tab')
      await expect(icon).toBeFocused()
      assert.notDeepEqual(await face(), restingFace)
      assert.equal(
        await icon.evaluate((node) => {
          const style = getComputedStyle(node)
          return (
            node.matches(':focus-visible') &&
            (style.outlineStyle === 'none' ||
              parseFloat(style.outlineWidth) === 0)
          )
        }),
        true,
      )
      await page.locator('.gallery-shell').evaluate((node) => {
        node.style.setProperty('--ui-laser-glow', 'none')
        node.style.setProperty('--ui-laser-text-glow', 'none')
        node.style.setProperty('--ui-laser-icon-shadow', 'none')
      })
      await expect(icon).toBeFocused()
      assert.notDeepEqual(await face(), restingFace)
      assert.equal(
        await icon.evaluate((node) => {
          const style = getComputedStyle(node)
          return (
            style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) > 0
          )
        }),
        false,
      )
    },
  )

  await record(
    'gallery: theme changes retain the draft and save the preset across navigation',
    () =>
      reviewPage(async (page) => {
        await page.setViewportSize({ width: 1280, height: 900 })
        await loadPage(page, `${url}?gallery=fields&preset=default`)
        const shell = page.locator('.gallery-shell')
        const direct = page.getByRole('link', { name: 'Direct link' })
        const draft = page
          .locator('.gallery-preview')
          .getByRole('textbox', { name: 'Name', exact: true })
        await draft.fill('Retained through theme changes')
        await draft.evaluate((node) => {
          node.dataset.themeRetained = 'yes'
        })
        await chooseSidebarAction(page, 'Appearance')
        await choiceControl(page, { name: 'Theme', exact: true }).click()
        await page.getByRole('option', { name: 'Vanilla', exact: true }).click()
        await expect(draft).toHaveValue('Retained through theme changes')
        await expect(draft).toHaveAttribute('data-theme-retained', 'yes')
        await expect(shell).toHaveAttribute('data-ui-preset', 'vanilla')
        await expect(page).toHaveURL((url) => !url.searchParams.has('preset'))
        await expect(direct).toHaveAttribute(
          'href',
          /[?&]preset=vanilla(?:&|$)/,
        )
        await expect(
          page.getByRole('group', {
            name: 'Secondary colors',
            exact: true,
          }),
        ).toHaveCount(1)
        for (const [name, key, value] of [
          ['Orange primary', 'primary', '6'],
          ['Teal secondary', 'secondary', '2'],
          ['Pink accent', 'accent', '5'],
          ['Base Surface 3', 'canvas', '2'],
          ['Content Surface 2', 'content', '1'],
        ]) {
          const control = page.getByRole('button', { name, exact: true })
          await control.click()
          await expect(control).toHaveAttribute('aria-pressed', 'true')
          assert.equal(new URL(page.url()).searchParams.get(key), value)
          await expect(draft).toHaveValue('Retained through theme changes')
          await expect(draft).toHaveAttribute('data-theme-retained', 'yes')
        }
        await expect(page.getByRole('slider')).toHaveCount(0)
        await choiceControl(page, { name: 'Theme', exact: true }).click()
        await page.getByRole('option', { name: 'Laser', exact: true }).click()
        await expect(draft).toHaveValue('Retained through theme changes')
        await expect(draft).toHaveAttribute('data-theme-retained', 'yes')
        await expect(shell).toHaveAttribute('data-ui-preset', 'laser')
        await expect(direct).toHaveAttribute('href', /[?&]preset=laser(?:&|$)/)
        await expect(page.locator('.ui-disclosure-decoration')).toHaveCount(0)
        await choiceControl(page, { name: 'Theme', exact: true }).click()
        await page.getByRole('option', { name: 'Clean', exact: true }).click()
        await expect(shell).toHaveAttribute('data-ui-preset', 'clean')
        await expect(shell).toHaveAttribute('data-ui-primary', 'orange')
        await expect(draft).toHaveValue('Retained through theme changes')
        await expect(draft).toHaveAttribute('data-theme-retained', 'yes')
        await expect(direct).toHaveAttribute('href', /[?&]preset=clean(?:&|$)/)
        await expect
          .poll(() =>
            page.evaluate(
              () =>
                JSON.parse(
                  localStorage.getItem('wfe.settings.demo.anonymous.theme'),
                )?.value,
            ),
          )
          .toBe('clean')
        await choiceControl(page, { name: 'Theme', exact: true }).click()
        await page.getByRole('option', { name: 'Laser', exact: true }).click()
        await expect(shell).toHaveAttribute('data-ui-preset', 'laser')
        await page.goBack()
        await page.goBack()
        await expect(shell).toHaveAttribute('data-ui-preset', 'laser')
        await expect(draft).toHaveValue('Retained through theme changes')
        await expect(draft).toHaveAttribute('data-theme-retained', 'yes')

        await loadPage(page, `${url}?gallery=fields&preset=vanilla`)
        await expect(shell).toHaveAttribute('data-ui-preset', 'vanilla')
        await loadPage(page, `${url}?gallery=fields`)
        await expect(shell).toHaveAttribute('data-ui-preset', 'laser')
      }),
  )
  await record(
    'gallery: nested themes keep popups in their owning boundary and share application state',
    async () => {
      const examples = [
        ['Sketchy outer', 'theme-review-default'],
        ['Vanilla inner', 'theme-review-vanilla-inner'],
        ['Vanilla outer', 'theme-review-vanilla'],
        ['Sketchy inner', 'theme-review-default-inner'],
        ['Custom vanilla', 'theme-review-custom'],
        ['Laser outer', 'theme-review-laser'],
        ['Vanilla within Laser', 'theme-review-laser-vanilla'],
      ]
      for (const [preset, firstDraft, specimens] of [
        ['vanilla', 'Vanilla inner draft', examples],
        [
          'vanilla-alt',
          'Vanilla Alt outer draft',
          [
            ['Vanilla Alt outer', 'theme-review-vanilla-alt'],
            ['Sketchy within Vanilla Alt', 'theme-review-vanilla-alt-inner'],
          ],
        ],
        [
          'clean-alt',
          'Dark Clean Alt draft',
          [
            ['Dark Clean Alt', 'theme-review-clean-alt-dark'],
            [
              'Light Clean Alt within dark Clean Alt',
              'theme-review-clean-alt-light',
            ],
            [
              'Sketchy within dark Clean Alt',
              'theme-review-sketchy-in-clean-alt',
            ],
          ],
        ],
        [
          'clean',
          'Clean outer draft',
          [
            ['Clean outer', 'theme-review-clean'],
            ['Sketchy within Clean', 'theme-review-clean-inner'],
            examples[0],
          ],
        ],
      ]) {
        await loadPage(page, `${url}?gallery=themes&preset=${preset}`)
        await page
          .getByRole('textbox', { name: firstDraft, exact: true })
          .fill('One application draft')
        for (const [name, id] of specimens) {
          await expect(
            page.getByRole('textbox', { name: `${name} draft`, exact: true }),
          ).toHaveValue('One application draft')
          const trigger = page.getByRole('button', {
            name: `${name} details`,
            exact: true,
          })
          await trigger.press('Enter')
          const popup = page.locator(`[data-theme-review-popup="${name}"]`)
          await expect(popup).toBeVisible()
          assert.equal(
            await popup.evaluate(
              (node) => node.closest('[data-ui-theme-owner]')?.id,
            ),
            id,
          )
          await expect(popup.getByRole('textbox')).toHaveValue(
            'One application draft',
          )
          await page.keyboard.press('Escape')
          await expect(popup).toHaveCount(0)
          await expect(trigger).toBeFocused()
        }
      }
    },
  )
}
