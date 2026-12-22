import { expect } from '@playwright/test'

export const chartPageIds = [
  'bars',
  'lines',
  'parts',
  'distribution',
  'relation',
  'radial',
  'flow',
  'maps',
  'large-data',
  'descriptions',
]

export async function expectLargeDataCharts(page) {
  // The large data sets load in order, yielding between chart mounts. Wait for
  // each chart so the interaction and disposal cases cover the whole page.
  for (const name of [
    'Sensor temperature history',
    'Sensor history overview',
    'Cooling load scatter',
    'Cooling load density',
    'Live temperature',
  ]) {
    await expect(page.getByRole('img', { name, exact: true })).toBeVisible()
  }
}

/** The same public chart examples are reviewed in the gallery and after SSR. */
export async function reviewChartPage(page, { hydration = false, id } = {}) {
  const panels = page.locator('.chart-example')
  await expect(panels.first()).toBeVisible()
  const surfaces = panels.locator('.ts-chart[role="img"]')
  await expect(surfaces.first()).toBeVisible()
  if (id === 'large-data') await expectLargeDataCharts(page)
  if (hydration) {
    expect(
      await page.evaluate(() => {
        const nodes = window.chartServerExampleNodes
        const current = [
          ...document.querySelectorAll(
            '.chart-example svg.ts-chart, .chart-example button, .chart-example input',
          ),
        ]
        const svgs = current.filter((node) => node.matches('svg.ts-chart'))
        return (
          nodes.length > 0 &&
          nodes.every((node) => node.isConnected && current.includes(node)) &&
          nodes
            .filter((node) => node.matches('svg.ts-chart'))
            .every((node, index) => node === svgs[index])
        )
      }),
    ).toBe(true)
  }
  const tooltip = page.locator('.ts-chart-tooltip:visible')
  for (const surface of await surfaces.all()) {
    await expect(surface).toBeVisible()
    await expect(surface).toHaveAttribute('aria-label', /\S/)
    const geometry = await surface.evaluate((element) => {
      const box = element.getBoundingClientRect()
      const host = element.closest('.chart-example').getBoundingClientRect()
      return {
        contained:
          box.width > 0 &&
          box.left >= host.left - 1 &&
          box.right <= host.right + 1,
        finite: !/NaN|Infinity/.test(element.innerHTML),
      }
    })
    expect(geometry).toEqual({ contained: true, finite: true })
    if (id === 'radial') {
      expect(
        await surface.evaluate((svg) => {
          const host = svg.getBoundingClientRect()
          return [...svg.querySelectorAll('text')].every((label) => {
            const box = label.getBoundingClientRect()
            return (
              box.left >= host.left - 1 &&
              box.right <= host.right + 1 &&
              box.top >= host.top - 1 &&
              box.bottom <= host.bottom + 1
            )
          })
        }),
      ).toBe(true)
    }
    // The range overview has its own keyboard-accessible selection controls.
    if (
      (await surface.getAttribute('aria-label')) === 'Sensor history overview'
    )
      continue
    await surface.scrollIntoViewIfNeeded()
    await surface.focus()
    await surface.press('ArrowRight')
    await expect(tooltip).toBeVisible()
    await surface.press('Enter')
    await expect(tooltip).toHaveAttribute('data-sticky', 'true')
    await expect(
      tooltip.getByRole('button', { name: 'Close', exact: true }),
    ).toBeVisible()
    await expect
      .poll(() =>
        tooltip.evaluate((node) => {
          const box = node.getBoundingClientRect()
          return (
            box.left >= -1 &&
            box.top >= -1 &&
            box.right <= innerWidth + 1 &&
            box.bottom <= innerHeight + 1
          )
        }),
      )
      .toBe(true)
    await tooltip.getByRole('button', { name: 'Close', exact: true }).click()
    await expect(tooltip).toHaveCount(0)
    await expect(surface).toBeFocused()
    await surface.blur()
  }
  for (const panel of await panels.all()) {
    const table = panel.locator('table').last()
    const disclosure = panel.getByText(/^View data(?:\s|$)/i).first()
    if (!(await disclosure.count())) continue
    await disclosure.click()
    await expect(table).toBeVisible()
    await expect(table.locator('tbody tr').first()).toBeVisible()
    expect(
      await panel.evaluate((node) => node.scrollWidth <= node.clientWidth + 1),
    ).toBe(true)
    await disclosure.click()
  }
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true)
}

export async function reviewGeneratedDescriptions(page) {
  const layers = page.getByRole('img', {
    name: 'Actual and planned receipts by warehouse',
    exact: true,
  })
  const pie = page.getByRole('img', {
    name: 'Share of receipts by warehouse',
    exact: true,
  })
  for (const chart of [layers, pie]) {
    await chart.focus()
    await chart.press('ArrowRight')
    await chart.press('Enter')
    const popup = page.locator('.ts-chart-tooltip[data-sticky="true"]:visible')
    await expect(popup).toContainText('units')
    await expect(popup).toContainText('RCV-')
    await chart.press('Escape')
    await expect(popup).toHaveCount(0)
    await expect(chart).toBeFocused()
    await chart.blur()
    await chart.scrollIntoViewIfNeeded()
    const position = await chart.evaluate((svg) => {
      const marks = [
        ...svg.querySelectorAll(
          '[data-ts-key="marks"] :is(path, rect, circle)',
        ),
      ]
      for (const mark of marks) {
        const box = mark.getBBox()
        const fill = getComputedStyle(mark).fill
        if (
          box.width < 1 ||
          box.height < 1 ||
          fill === 'none' ||
          fill === 'rgba(0, 0, 0, 0)'
        )
          continue
        for (const [x, y] of [
          [0.5, 0.5],
          [0.6, 0.3],
          [0.7, 0.5],
          [0.4, 0.25],
          [0.3, 0.55],
        ]) {
          const point = new DOMPoint(
            box.x + box.width * x,
            box.y + box.height * y,
          )
          if (mark.isPointInFill(point)) {
            const screen = point.matrixTransform(mark.getScreenCTM())
            return { x: screen.x, y: screen.y }
          }
        }
      }
      return null
    })
    expect(position).not.toBeNull()
    await page.mouse.move(position.x, position.y)
    const hover = page.locator('.ts-chart-tooltip:visible')
    await expect(hover).toBeVisible()
    await expect(hover).not.toContainText('RCV-')
    await page.mouse.click(position.x, position.y)
    await expect(popup).toContainText('RCV-')
    // Pick a viewport corner outside the popup and interactive controls.
    const outside = await popup.evaluate((node) => {
      const box = node.getBoundingClientRect()
      return [
        { x: 2, y: 2 },
        { x: innerWidth - 2, y: 2 },
        { x: 2, y: innerHeight - 2 },
        { x: innerWidth - 2, y: innerHeight - 2 },
      ].find(({ x, y }) => {
        const element = document.elementFromPoint(x, y)
        return (
          (x < box.left || x > box.right || y < box.top || y > box.bottom) &&
          !element?.closest(
            'button, a, input, summary, [role="button"], .ui-chart',
          )
        )
      })
    })
    expect(outside).toBeDefined()
    await page.mouse.click(outside.x, outside.y)
    await expect(popup).toHaveCount(0)
    await expect(chart).toBeFocused()
    await chart.blur()
  }
}
