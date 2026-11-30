import { expect } from '@playwright/test'

export async function reviewAgentInitial(page) {
  await expect(page.getByRole('textbox', { name: 'Project name' })).toHaveValue(
    '',
  )
  await expect(page.getByLabel('Saved project')).toHaveText('None')
  await expect(page.getByRole('button', { name: 'Reset draft' })).toBeVisible()
  const original = page.viewportSize()
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 900 })
    for (const [name, field] of [
      ['Project', 'Project name'],
      ['Agent console', 'Query selector (JSON)'],
    ]) {
      const panel = page.getByRole('region', { name, exact: true })
      const title = await panel.getByRole('heading', { name }).boundingBox()
      const label = await panel.getByText(field, { exact: true }).boundingBox()
      expect(Math.abs(title.x - label.x)).toBeLessThan(1)
      const box = await panel.boundingBox()
      expect(box.x + box.width).toBeLessThanOrEqual(width)
    }
  }
  await page.setViewportSize(original)
}

export async function reviewAgent({ page, record }) {
  const consolePanel = page.getByRole('region', { name: 'Agent console' })
  const field = (name) =>
    consolePanel.getByRole('textbox', { name, exact: true })
  const button = (name) =>
    consolePanel.getByRole('button', { name, exact: true })
  async function act(targetId, action, args) {
    await field('Target ID').fill(targetId)
    await field('Action name').fill(action)
    await field('Argument (JSON)').fill(
      args === undefined ? '' : JSON.stringify(args),
    )
    await button('Act').click()
  }

  await record(
    'the console discovers targets and saves only through the bridge',
    async () => {
      await button('Query').click()
      await expect(field('Outcome')).toHaveValue(
        /"id": "form\/project\/field\/name"/,
      )
      await expect(field('Live snapshot')).toHaveValue(/"secret": true/)
      await act('form/project/field/name', 'set', 'North')
      await expect(field('Outcome')).toHaveValue(/"status": "accepted"/)
      await expect(
        page.getByRole('textbox', { name: 'Project name' }),
      ).toHaveValue('North')
      await act('form/project/field/active', 'set', true)
      await expect(page.getByRole('switch', { name: 'Active' })).toBeChecked()

      await button('Undo').click()
      await expect(
        page.getByRole('switch', { name: 'Active' }),
      ).not.toBeChecked()
      await expect(field('Draft journal')).toHaveValue(/Undo draft change/)
      await act('form/project/field/active', 'set', true)
      await act('form/project/action/preview', 'run')
      await expect(page.getByLabel('Project preview')).toHaveText('North')
      await act('form/project/action/save', 'submit')
      await expect(field('Outcome')).toHaveValue(/"status": "accepted"/)
      await expect(page.getByLabel('Saved project')).toHaveText(
        'North · Active',
      )
      await expect
        .poll(() =>
          page.evaluate(() => window.generatorFixture.snapshot().saved),
        )
        .toEqual({ name: 'North', active: true })
      await button('Undo').click()
      await expect(field('Outcome')).toHaveValue(/nothing-to-undo/)
      await expect(page.getByLabel('Saved project')).toHaveText(
        'North · Active',
      )
    },
  )

  await record('unmount removes every registered target', async () => {
    await page.evaluate(() => window.generatorFixture.stop())
    await expect(page.locator('#root')).toBeEmpty()
    expect(
      await page.evaluate(
        () => window.generatorFixture.snapshot().registry.targets,
      ),
    ).toEqual([])
  })
}
