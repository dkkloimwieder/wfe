import { expect } from '@playwright/test'
import { chooseSidebarAction } from '../../shared/browser/record-review.mjs'
import {
  choiceCaret,
  expectChoiceRings,
} from '../../shared/browser/choice-rings.mjs'
import {
  attachStrictDiagnostics,
  loadPage,
} from '../../shared/browser/runner.mjs'
import {
  choiceControl,
  selectValue,
} from '../../shared/controls/select-review.mjs'

export async function choiceRingCases({ url, record, reviewPage }) {
  await record(
    'gallery: choice rings fit rows and share one caret',
    async () => {
      await reviewPage(async (page) => {
        for (const preset of [
          'default',
          'clean-alt',
          'clean-ui',
          'vanilla-alt',
        ]) {
          const decorated = preset === 'default'
          for (const scheme of [1, 2]) {
            const visit = (id) =>
              loadPage(
                page,
                `${url}?gallery=${id}&preset=${preset}&scheme=${scheme}`,
              )
            const button = (name) =>
              page.getByRole('button', { name, exact: true })
            const options = page.getByRole('listbox').getByRole('option')
            const escape = () => page.keyboard.press('Escape')

            await visit('choices')
            const select = page.getByRole('button', {
              name: /Selected category/,
            })
            const caret = await choiceCaret(select)
            await select.click()
            expect(await choiceCaret(select, true)).toEqual(caret)
            await expectChoiceRings(options, decorated, [0, -1])
            await escape()

            const combo = page.locator('[data-slot="combobox-trigger"]').first()
            expect(await choiceCaret(combo)).toEqual(caret)
            await combo.click()
            expect(await choiceCaret(combo, true)).toEqual(caret)
            await expectChoiceRings(options, decorated, [0, -1])
            await escape()

            await visit('reference-select')
            const reference = page
              .locator('[data-slot="reference-select"]')
              .first()
            const show = reference.locator('[data-slot="combobox-trigger"]')
            expect(await choiceCaret(show)).toEqual(caret)
            await show.click()
            expect(await choiceCaret(show, true)).toEqual(caret)
            await expectChoiceRings(options, decorated)

            await visit('commands')
            const commands = page.locator(
              '[data-command-review] .ui-command-list',
            )
            await expectChoiceRings(
              commands.getByRole('option'),
              decorated,
              [0, 2],
            )

            await visit('context-menu')
            const menu = page.getByRole('menu').locator('.ui-menu-item')
            await button('Other record actions').click()
            await expectChoiceRings(menu, decorated, [0, -1])
            await escape()
            await page
              .getByLabel('Project record', { exact: true })
              .click({ button: 'right' })
            await expectChoiceRings(menu, decorated, [0, 1])

            await visit('tree')
            await expectChoiceRings(
              page.getByRole('tree', { name: 'Files' }).getByRole('treeitem'),
              decorated,
              [0, -1],
            )

            await visit('sidebar-links')
            await expectChoiceRings(
              page
                .getByRole('navigation', { name: 'Project sections' })
                .getByRole('link'),
              decorated,
              [0, -1],
            )

            await visit('contexts')
            await expectChoiceRings(
              page
                .getByRole('navigation', { name: 'Context navigation' })
                .locator('[data-context-menu] > a'),
              decorated,
              [0, -1],
            )
          }
        }
      })
    },
  )

  if (!process.env.TRACKER_CHOICE_URL) return
  await record(
    'gallery: live tracker choice rings fit menus and sidebar',
    async () => {
      await reviewPage(async (page) => {
        const report = { diagnostics: [], errors: [], warnings: [] }
        await attachStrictDiagnostics(page, report)
        await page.exposeBinding('reportTrackerDiagnostic', (_, diagnostic) => {
          report.diagnostics.push(diagnostic)
        })
        await loadPage(page, process.env.TRACKER_CHOICE_URL, { report })
        const theme = page.locator('.tracker-theme')
        const priority = page
          .getByRole('row')
          .filter({
            has: page.getByRole('link', {
              name: 'Open Inventory operations',
              exact: true,
            }),
          })
          .getByRole('button', { name: 'Priority', exact: true })
        for (const preset of [
          'default',
          'clean-alt',
          'clean-ui',
          'vanilla-alt',
        ]) {
          for (const mode of ['Light', 'Dark']) {
            await chooseSidebarAction(page, 'Appearance')
            const themeControl = choiceControl(page, {
              name: 'Theme',
              exact: true,
            })
            if ((await theme.getAttribute('data-ui-preset')) !== preset)
              await selectValue(themeControl, preset)
            await page
              .getByRole('button', { name: `${mode} surfaces`, exact: true })
              .click()
            await expect(theme).toHaveAttribute('data-ui-preset', preset)
            await expect(theme).toHaveAttribute(
              'data-ui-mode',
              mode.toLowerCase(),
            )
            await chooseSidebarAction(page, 'Appearance')
            const decorated = preset === 'default'
            const navigation = page.getByRole('navigation', {
              name: 'Tracker navigation',
              exact: true,
            })
            await expectChoiceRings(
              navigation
                .locator('.ui-dashboard-menu:visible')
                .first()
                .getByRole('link'),
              decorated,
            )
            await priority.click()
            await expectChoiceRings(
              page.getByRole('menu').locator('.ui-menu-item'),
              decorated,
              [0, -1],
            )
            await page.keyboard.press('Escape')
          }
        }
        expect(report.diagnostics).toEqual([])
        expect(report.warnings).toEqual([])
        expect(report.errors).toEqual([])
      })
    },
  )
}
