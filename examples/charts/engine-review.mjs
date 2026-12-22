import { expect } from '@playwright/test'

/** Stateful engine checks live on the qualification page, outside the gallery catalog. */
export async function reviewEngineFixture(page, { hydration = false } = {}) {
  const host = page.locator('[data-chart-engine-fixture]')
  const chart = host.getByRole('img', { name: 'Controlled chart', exact: true })
  const revision = host.getByLabel('Fixture revision')
  const note = host.getByRole('textbox', { name: 'Retained fixture note' })
  const tooltip = page.locator('.ts-chart-tooltip:visible')
  const details = tooltip.locator('[data-engine-details]')
  const points = () =>
    host.evaluate((node) => node.chartEngineFixture.scene()?.points.length ?? 0)
  await expect.poll(points).toBe(18)
  if (hydration) {
    expect(
      await page.evaluate(() => {
        const nodes = window.chartServerFixtureNodes
        const current = [
          ...document.querySelectorAll(
            '[data-chart-engine-fixture] svg.ts-chart, [data-chart-engine-fixture] button, [data-chart-engine-fixture] input',
          ),
        ]
        const svgs = current.filter((node) => node.matches('svg.ts-chart'))
        return (
          nodes.length > 4 &&
          nodes.every((node) => node.isConnected && current.includes(node)) &&
          nodes
            .filter((node) => node.matches('svg.ts-chart'))
            .every((node, index) => node === svgs[index])
        )
      }),
    ).toBe(true)
  }
  await note.fill('Retain this analysis')
  await host.evaluate((node) => {
    window.fixtureNodes = {
      note: node.querySelector('input[aria-label="Retained fixture note"]'),
      svgs: [...node.querySelectorAll('svg.ts-chart')],
    }
  })
  async function pointPosition(interval = 0) {
    await chart.scrollIntoViewIfNeeded()
    return chart.evaluate((svg, interval) => {
      const scene = svg
        .closest('[data-chart-engine-fixture]')
        .chartEngineFixture.scene()
      const point = scene.points.find(
        (point) => point.datum.interval === interval,
      )
      const box = svg.getBoundingClientRect()
      const x = box.x + (point.x * box.width) / scene.width
      const y = box.y + (point.y * box.height) / scene.height
      const target = [...svg.querySelectorAll('circle')]
        .map((circle) => circle.getBoundingClientRect())
        .find(
          (bounds) =>
            bounds.width > 0 &&
            Math.abs(bounds.left + bounds.width / 2 - x) <= 1 &&
            Math.abs(bounds.top + bounds.height / 2 - y) <= 1,
        )
      return {
        x,
        y,
        left: target?.left ?? x,
        right: target?.right ?? x,
        top: target?.top ?? y,
        bottom: target?.bottom ?? y,
      }
    }, interval)
  }
  async function assertPopupGeometry() {
    await expect
      .poll(async () => {
        const bounds = await tooltip.boundingBox()
        if (!bounds) return false
        const viewport = page.viewportSize()
        // The focused point and the whole popup remain inside the viewport and separate.
        const target = await pointPosition()
        return (
          bounds.x >= -1 &&
          bounds.y >= -1 &&
          bounds.x + bounds.width <= viewport.width + 1 &&
          bounds.y + bounds.height <= viewport.height + 1 &&
          (bounds.x + bounds.width <= target.left ||
            bounds.x >= target.right ||
            bounds.y + bounds.height <= target.top ||
            bounds.y >= target.bottom)
        )
      })
      .toBe(true)
  }
  const position = await pointPosition()
  await page.mouse.move(position.x, position.y)
  await expect(tooltip).toBeVisible()
  await expect(details).toHaveCount(0)
  await page.mouse.click(position.x, position.y)
  await expect(details).toBeVisible()
  await expect(host.getByLabel('Fixture selection')).toHaveText(
    'Source identity retained',
  )
  const annotation = details.getByRole('textbox', {
    name: 'Interval annotation',
  })
  await annotation.fill('Retained interval')
  await expect(annotation).toBeFocused()
  await annotation.evaluate((element) => {
    window.fixtureAnnotation = element
  })
  const originalTotal = await details.getByLabel('Interval total').innerText()
  await details.getByRole('button', { name: 'Update interval records' }).click()
  await expect(revision).toHaveText('1')
  await expect(annotation).toHaveValue('Retained interval')
  expect(
    await annotation.evaluate(
      (element) => element === window.fixtureAnnotation,
    ),
  ).toBe(true)
  await expect(details.getByLabel('Interval total')).not.toHaveText(
    originalTotal,
  )
  const sourceTable = details.getByRole('table', {
    name: 'Interval source records',
  })
  await expect(sourceTable).toBeHidden()
  await details.getByText('Source records', { exact: true }).click()
  await expect(sourceTable.locator('tbody tr')).toHaveCount(6)
  const total = await sourceTable
    .locator('tbody tr td:last-child')
    .evaluateAll((cells) =>
      cells.reduce((sum, cell) => sum + Number(cell.textContent), 0),
    )
  await expect(details.getByLabel('Interval total')).toHaveText(String(total))
  await details.getByRole('button', { name: 'Inspect source records' }).click()
  await expect(host.locator('[data-inspected-source]')).toContainText(
    'North-0-0',
  )
  await assertPopupGeometry()
  const originalViewport = page.viewportSize()
  try {
    await page.setViewportSize({ width: 390, height: 1000 })
    await assertPopupGeometry()
    await details.getByText('Source records', { exact: true }).click()
    await expect(sourceTable).toBeHidden()
    await assertPopupGeometry()
    await details.getByText('Source records', { exact: true }).click()
    await expect(sourceTable).toBeVisible()
    await assertPopupGeometry()
  } finally {
    if (originalViewport) await page.setViewportSize(originalViewport)
  }
  await annotation.press('Escape')
  await expect(tooltip).toHaveCount(0)
  await expect(chart).toBeFocused()
  // Different intervals have independent annotations. Reopening a source point retains its note.
  const other = await pointPosition(1)
  await page.mouse.click(other.x, other.y)
  await expect(annotation).toHaveValue('')
  await annotation.fill('Second interval')
  await tooltip.getByRole('button', { name: 'Close', exact: true }).click()
  const same = await pointPosition()
  await page.mouse.click(same.x, same.y)
  await expect(annotation).toHaveValue('Retained interval')
  await tooltip.getByRole('button', { name: 'Close', exact: true }).click()
  await expect(chart).toBeFocused()
  const accept = host.getByText('Accept fixture changes', { exact: true })
  await accept.click()
  await host.getByRole('button', { name: 'Update fixture records' }).click()
  await expect(host.getByLabel('Fixture request')).toHaveText(
    'Requested revision 2',
  )
  await expect(revision).toHaveText('1')
  const legend = host.getByRole('group', { name: 'Fixture series' })
  const north = legend.getByRole('button', { name: 'North', exact: true })
  await north.click()
  await expect(north).toHaveAttribute('aria-pressed', 'true')
  await expect.poll(points).toBe(18)
  await accept.click()
  await north.click()
  await expect.poll(points).toBe(12)
  await north.click()
  await expect.poll(points).toBe(18)
  await host.getByText('Raw fixture pointer events', { exact: true }).click()
  const layout = host.getByRole('group', { name: 'Fixture mark layout' })
  for (const mode of ['grouped', 'stacked', 'percent', 'horizontal', 'line']) {
    await layout.getByRole('button', { name: mode, exact: true }).click()
    await expect.poll(points).toBe(18)
    if (mode === 'grouped') {
      const bars = await chart
        .locator('.ts-chart__bar > :is(rect, path)')
        .evaluateAll(
          (marks) =>
            marks
              .map((mark) => mark.getBBox())
              .filter((box) => box.width > 0 && box.height > 0).length,
        )
      expect(bars).toBeGreaterThanOrEqual(18)
    }
    await chart.focus()
    await chart.press('ArrowRight')
    await chart.press('Enter')
    await expect(details).toBeVisible()
    await expect(host.getByLabel('Fixture selection')).toHaveText(
      'Source identity retained',
    )
    await tooltip.getByRole('button', { name: 'Close', exact: true }).click()
    await expect(chart).toBeFocused()
    expect(await chart.innerHTML()).not.toMatch(/NaN|Infinity/)
  }
  await host.getByText('Missing fixture interval', { exact: true }).click()
  await expect.poll(points).toBe(15)
  const paths = await chart
    .locator('.ts-chart__line path')
    .evaluateAll((nodes) =>
      nodes.map((node) => node.getAttribute('d')).join(' '),
    )
  expect(paths.match(/M/g)?.length ?? 0).toBeGreaterThanOrEqual(6)
  await host.getByText('Missing fixture interval', { exact: true }).click()
  await expect.poll(points).toBe(18)
  // Both generated kinds return the original records, including the transformed pie.
  for (const name of ['Fixture generated layers', 'Fixture generated pie']) {
    const generated = host.getByRole('img', { name, exact: true })
    await generated.focus()
    await generated.press('ArrowRight')
    await generated.press('Enter')
    await expect(host.getByLabel('Fixture selection')).toHaveText(
      'Source identity retained',
    )
    await expect(details).toBeVisible()
    await generated.press('Escape')
    await expect(generated).toBeFocused()
    await generated.blur()
  }
  const layerView = host.locator(
    '[data-generator-view="fixture-generated-layers"]',
  )
  const pieView = host.locator('[data-generator-view="fixture-generated-pie"]')
  const seriesColors = (view) =>
    view
      .locator('.ui-chart-legend-item')
      .evaluateAll((items) =>
        items.map((item) => [
          item.textContent,
          item
            .querySelector('.ui-chart-legend-swatch')
            .style.getPropertyValue('--ui-chart-series-color'),
        ]),
      )
  const matchesPaint = () =>
    layerView.evaluate((view) => {
      const [barSwatch, lineSwatch] = view.querySelectorAll(
        '.ui-chart-legend-swatch',
      )
      const bar = view.querySelector('.ts-chart__bar > :is(rect, path)')
      const line = view.querySelector('.ts-chart__line path')
      const point = view.querySelector('.ts-chart__dot circle')
      return (
        !!bar &&
        !!line &&
        !!point &&
        getComputedStyle(bar).fill ===
          getComputedStyle(barSwatch).backgroundColor &&
        getComputedStyle(line).stroke ===
          getComputedStyle(lineSwatch).borderTopColor &&
        getComputedStyle(point).fill === getComputedStyle(line).stroke
      )
    })
  await expect(layerView.locator('.ui-chart-legend-item')).toHaveCount(2)
  await expect.poll(matchesPaint).toBe(true)
  const originalColors = await seriesColors(layerView)
  await host.getByText('Alternate fixture palette', { exact: true }).click()
  await expect.poll(() => seriesColors(layerView)).not.toEqual(originalColors)
  await expect.poll(matchesPaint).toBe(true)
  const pieColors = await seriesColors(pieView)
  await host.getByText('Fixture donut', { exact: true }).click()
  await host.getByRole('button', { name: 'Reverse fixture records' }).click()
  await expect.poll(() => seriesColors(pieView)).toEqual(pieColors)
  await host.getByText('Empty fixture records', { exact: true }).click()
  await expect.poll(points).toBe(0)
  await host.getByText('Empty fixture records', { exact: true }).click()
  await expect.poll(points).toBe(18)
  await expect.poll(() => seriesColors(pieView)).toEqual(pieColors)
  await expect(note).toHaveValue('Retain this analysis')
  expect(
    await host.evaluate(
      (node) =>
        window.fixtureNodes.note ===
          node.querySelector('input[aria-label="Retained fixture note"]') &&
        window.fixtureNodes.svgs.every(
          (svg, index) => svg === node.querySelectorAll('svg.ts-chart')[index],
        ),
    ),
  ).toBe(true)
  // Linked overview handles and the detail chart share application-accepted data ranges.
  const range = host.getByLabel('Fixture range')
  const start = host.getByRole('slider', { name: 'Range start' })
  const end = host.getByRole('slider', { name: 'Range end' })
  await expect(range).toHaveText('1 to 4')
  await accept.click()
  await start.press('Home')
  await expect(range).toHaveText('1 to 4')
  await accept.click()
  await start.press('Home')
  await end.press('End')
  await expect(range).toHaveText('0 to 5')
  const detail = host.getByRole('img', { name: 'Fixture detail' })
  await detail.focus()
  await detail.press('+')
  await expect(range).not.toHaveText('0 to 5')
  await detail.press('0')
  await expect(range).toHaveText('0 to 5')
  await start.press('End')
  const [low, high] = (await range.innerText()).split(' to ').map(Number)
  expect(low).toBeLessThan(high)
  await detail.focus()
  await detail.press('0')
  await expect(range).toHaveText('0 to 5')
  const overview = host.getByRole('img', { name: 'Fixture overview' })
  await overview.scrollIntoViewIfNeeded()
  const box = await overview.boundingBox()
  const handle = await start.boundingBox()
  await page.mouse.move(
    handle.x + handle.width / 2,
    handle.y + handle.height / 2,
  )
  await page.mouse.down()
  await page.mouse.move(box.x + box.width * 0.4, handle.y + handle.height / 2, {
    steps: 5,
  })
  await page.mouse.up()
  await expect(range).not.toHaveText('0 to 5')
  const acceptedRange = await range.innerText()
  const movedHandle = await start.boundingBox()
  await page.mouse.move(
    movedHandle.x + movedHandle.width / 2,
    movedHandle.y + movedHandle.height / 2,
  )
  await page.mouse.down()
  await page.mouse.move(
    box.x + box.width * 0.6,
    movedHandle.y + movedHandle.height / 2,
    { steps: 5 },
  )
  await page.keyboard.press('Escape')
  await page.mouse.up()
  await expect(range).toHaveText(acceptedRange)
  // Keep the actual fixture callback and DOM surfaces for the disposal assertion.
  await host.evaluate((node) => {
    window.retainedEngineFixture = {
      host: node,
      api: node.chartEngineFixture,
      svgs: [...node.querySelectorAll('svg.ts-chart')],
    }
  })
}

export async function reviewEngineDisposal(page) {
  expect(
    await page.evaluate(async () => {
      const { host, api, svgs } = window.retainedEngineFixture
      const before = api.selections()
      for (const svg of svgs) {
        for (const key of ['ArrowRight', 'Enter'])
          svg.dispatchEvent(
            new KeyboardEvent('keydown', { key, bubbles: true }),
          )
        for (const type of ['pointermove', 'pointerup'])
          svg.dispatchEvent(
            new PointerEvent(type, {
              bubbles: true,
              clientX: 100,
              clientY: 100,
            }),
          )
      }
      window.dispatchEvent(new Event('resize'))
      await new Promise((resolve) => requestAnimationFrame(resolve))
      return (
        !host.isConnected &&
        !host.chartEngineFixture &&
        svgs.every((svg) => !svg.isConnected) &&
        before === api.selections()
      )
    }),
  ).toBe(true)
}
