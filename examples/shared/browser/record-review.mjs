import assert from 'node:assert/strict'
import { expect } from '@playwright/test'

/** Select an action from the shell's sidebar account menu. */
export async function chooseSidebarAction(page, name) {
  await page
    .locator('.ui-dashboard-navigation-header')
    .first()
    .getByRole('button', { name: /^Account menu for / })
    .click()
  await page.getByRole('menuitem', { name, exact: true }).click()
}

/** Choose a saved view in the controls pane. The table header has no view picker. */
export async function chooseSavedView(workspace, option) {
  const header = workspace.locator('.table-workspace-header')
  await expect(
    header.getByRole('button', { name: /^Saved view / }),
  ).toHaveCount(0)
  const toggle = header.getByRole('button', {
    name: 'Table controls',
    exact: true,
  })
  const closed = (await toggle.getAttribute('aria-expanded')) !== 'true'
  if (closed) await toggle.click()
  await workspace
    .getByRole('complementary', { name: 'Table controls', exact: true })
    .getByRole('group', { name: 'Saved view', exact: true })
    .getByRole('button', { name: /^Saved view / })
    .click()
  await workspace
    .page()
    .getByRole('option', { name: option, exact: true })
    .click()
  if (closed) await toggle.click()
}

export async function expectRecordRows(layout) {
  const rows = layout.locator('.record-row')
  assert.ok(await rows.count(), 'The view contains record rows')
  assert.deepEqual(
    await rows.evaluateAll((elements) => {
      const first = elements[0]
      const layout = first.closest('.record-layout')
      const reference = layout.querySelector(
        'dd button[aria-label="Status"] .ui-badge',
      )
      const bounds = (element) => element.getBoundingClientRect()
      const center = (box) => box.top + box.height / 2
      const close = (left, right) => Math.abs(left - right) <= 1
      const height = bounds(first).height
      const columnsByList = new Map()
      return elements.flatMap((row) => {
        const issues = []
        const box = bounds(row)
        if (!close(box.height, height)) issues.push('Row height differs')
        for (const cell of row.children) {
          const cellBox = bounds(cell)
          if (!close(center(cellBox), center(box)))
            issues.push(cell.className + ' center differs')
          if (cell.matches('.record-row-status, .record-row-assignee')) {
            // Rows in separate framed lists can have different column widths.
            const list = row.closest('.record-list')
            if (!columnsByList.has(list)) columnsByList.set(list, new Map())
            const lefts = columnsByList.get(list)
            const start = cellBox.left - box.left
            if (!lefts.has(cell.className)) lefts.set(cell.className, start)
            if (!close(start, lefts.get(cell.className)))
              issues.push(cell.className + ' column differs')
          }
          for (const item of cell.children) {
            const itemBox = bounds(item)
            if (!close(center(itemBox), center(box)))
              issues.push(item.className + ' center differs')
            if (item.matches('.ui-badge') && reference) {
              if (!close(itemBox.height, bounds(reference).height))
                issues.push('Badge height differs')
            }
            if (
              item.matches('.record-row-action') &&
              !close(itemBox.right, box.right)
            )
              issues.push('Remove button is away from the row end')
          }
        }
        if (
          row.closest('section[aria-label="Attachments"]') &&
          row.querySelector('.record-row-link :is(svg, img, .ui-avatar)')
        )
          issues.push('Attachment has an icon')
        return issues.length ? [{ row: row.textContent.trim(), issues }] : []
      })
    }),
    [],
  )
}

export async function cancelRemove(page, trigger, item) {
  const label = await trigger.getAttribute('aria-label')
  await trigger.click()
  const dialog = page.getByRole('alertdialog', {
    name: label + '?',
    exact: true,
  })
  await expect(dialog).toBeVisible()
  await expect(dialog.getByRole('button')).toHaveCount(2)
  await expect(dialog.locator('input, textarea, select, a[href]')).toHaveCount(
    0,
  )
  const cancel = dialog.getByRole('button', { name: 'Cancel', exact: true })
  await expect(cancel).toBeFocused()
  await cancel.click()
  await expect(dialog).toHaveCount(0)
  await expect(item).toBeVisible()
  await expect(trigger).toBeFocused()
}

export async function expectSheetCloseFocus(page, drawer) {
  const close = drawer.getByRole('button', { name: 'Close', exact: true })
  await expect(drawer.locator('[data-slot="sheet-title"]')).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(close).toBeFocused()
  await expect(close).toBeInViewport()
}

export async function expectRecordLayout(
  layout,
  { placement, regions, dateLabels = [], dateControls = [] },
) {
  const header = layout.locator(':scope > header')
  const properties = layout.getByRole('region', { name: 'Properties' })
  const body = placement ? layout.locator('.record-body') : layout
  await expect(header).toBeVisible()
  await expect(properties).toBeVisible()
  await expect(properties.locator('dl').first()).toBeVisible()
  await expect(properties.locator('input:visible')).toHaveCount(0)
  await expect(properties.locator('.ui-datetime-zone:visible')).toHaveCount(0)
  for (const name of regions)
    await expect(body.getByRole('region', { name, exact: true })).toBeVisible()
  for (const label of dateLabels)
    await expect(properties.getByText(label, { exact: true })).toBeVisible()
  for (const name of dateControls)
    await expect(
      properties.getByRole('button', { name, exact: true }),
    ).toBeVisible()
  await expect
    .poll(() =>
      layout.evaluate((element, placement) => {
        const bounds = element.getBoundingClientRect()
        const rect = (selector) =>
          element.querySelector(selector).getBoundingClientRect()
        const fits = (rect, parent) =>
          rect.left >= parent.left - 1 && rect.right <= parent.right + 1
        const below = (rect, previous) => rect.top >= previous.bottom - 1
        const header = rect(':scope > header')
        const properties = rect('.record-properties')
        const items = Array.from(
          element.querySelectorAll('.record-properties dl > div'),
          (row) => ({
            row: row.getBoundingClientRect(),
            label: row.querySelector('dt').getBoundingClientRect(),
            value: row.querySelector('dd').getBoundingClientRect(),
          }),
        )
        if (!placement) {
          const children = Array.from(element.children, (child) =>
            child.getBoundingClientRect(),
          )
          return {
            contained: children.every((child) => fits(child, bounds)),
            ordered: children.every(
              (child, index) =>
                index === 0 || below(child, children[index - 1]),
            ),
            attributes:
              items.length > 0 &&
              items.every(
                ({ row, label, value }) => fits(label, row) && fits(value, row),
              ),
          }
        }
        const body = rect('.record-body')
        return {
          contained: [header, properties, body].every((region) =>
            fits(region, bounds),
          ),
          ordered:
            below(body, header) &&
            below(properties, header) &&
            (placement === 'right'
              ? properties.left >= body.right - 1 &&
                Math.abs(properties.top - body.top) <= 1
              : below(body, properties)),
          attributes:
            items.length > 0 &&
            items.every(
              ({ row, label, value }) =>
                fits(row, properties) && fits(label, row) && fits(value, row),
            ),
        }
      }, placement),
    )
    .toEqual({ contained: true, ordered: true, attributes: true })

  // A stacked field column keeps its entries aligned inside its frame.
  if (placement === 'right') {
    for (const list of await properties.locator('dl').all()) {
      assert.deepEqual(
        await list.locator('dd').evaluateAll((entries) => {
          const edges = entries.map(
            (entry) => entry.getBoundingClientRect().left,
          )
          return entries
            .filter((_, i) => Math.abs(edges[i] - edges[0]) > 1)
            .map((entry) => entry.textContent.trim())
        }),
        [],
      )
    }
  }
}
