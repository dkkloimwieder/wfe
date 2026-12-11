import assert from 'node:assert/strict'
import { expect } from '@playwright/test'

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

export async function expectValueColors(values) {
  const entries = await values.evaluateAll((elements) =>
    elements.map((element) => {
      const link = document.createElement('a')
      link.href = '#color-reference'
      element.parentElement.append(link)
      const linkColor = getComputedStyle(link).color
      link.remove()
      return {
        label: element.getAttribute('aria-label') ?? element.textContent.trim(),
        color: getComputedStyle(element).color,
        linkColor,
      }
    }),
  )
  assert.ok(entries.length > 0, 'The view contains picker values')
  for (const { label, color, linkColor } of entries)
    assert.notEqual(color, linkColor, `${label} must use a value color`)
}

export async function expectValueBorders(scope) {
  const values = scope.locator(
    'dd, .ui-button[data-ui-text="value"][data-variant="ghost"]',
  )
  assert.ok(await values.count(), 'The view contains values')
  assert.deepEqual(
    await values.evaluateAll((elements) =>
      elements
        .filter((element) => getComputedStyle(element).borderWidth !== '0px')
        .map((element) => element.textContent.trim()),
    ),
    [],
  )
  const badges = scope.locator('.ui-badge')
  assert.ok(await badges.count(), 'The view contains badges')
  assert.deepEqual(
    await badges.evaluateAll((elements) => {
      const toneColors = {
        success: 'var(--ui-badge-success-text, var(--ui-success))',
        warning: 'var(--ui-badge-warning-text, var(--ui-warning-text))',
        error: 'var(--ui-badge-error-text, var(--ui-error))',
      }
      return elements.flatMap((badge) => {
        const reference = document.createElement('span')
        reference.style.color =
          toneColors[badge.dataset.tone] ?? 'var(--ui-border)'
        badge.parentElement.append(reference)
        const expected = getComputedStyle(reference).color
        reference.remove()
        const actual = getComputedStyle(badge)
        return actual.borderWidth === '1px' && actual.borderColor === expected
          ? []
          : [
              {
                badge: badge.textContent.trim(),
                width: actual.borderWidth,
                color: actual.borderColor,
                expected,
              },
            ]
      })
    }),
    [],
  )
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
      const lefts = new Map()
      return elements.flatMap((row) => {
        const issues = []
        const box = bounds(row)
        if (!close(box.height, height)) issues.push('Row height differs')
        for (const cell of row.children) {
          const cellBox = bounds(cell)
          if (!close(center(cellBox), center(box)))
            issues.push(cell.className + ' center differs')
          if (cell.matches('.record-row-status, .record-row-assignee')) {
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
              const style = getComputedStyle(item)
              const sample = getComputedStyle(reference)
              if (
                !close(itemBox.height, bounds(reference).height) ||
                style.fontSize !== sample.fontSize ||
                style.padding !== sample.padding
              )
                issues.push('Badge size differs')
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
  await expect(close).toHaveCSS('outline-style', 'none')
  await page.keyboard.press('Tab')
  await expect(close).toBeFocused()
  await expect(close).toHaveCSS('outline-style', 'solid')
}

export async function expectRecordLayout(layout, sections, dates, placement) {
  const header = layout.locator(':scope > header')
  const properties = layout.getByRole('region', { name: 'Properties' })
  const body = placement ? layout.locator('.record-body') : layout
  await expect(header).toBeVisible()
  await expect(properties.locator('dl')).toHaveCount(1)
  await expect(properties.locator('input:visible')).toHaveCount(0)
  await expect(properties.locator('.ui-datetime-zone:visible')).toHaveCount(0)
  for (const label of dates)
    await expect(layout.getByText(label, { exact: true })).toHaveCount(1)

  assert.deepEqual(
    await body.evaluate((element) =>
      Array.from(element.children)
        .map((child) => child.getAttribute('aria-label'))
        .filter(Boolean),
    ),
    sections,
  )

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
            attributes: items.every(
              ({ label, value }) => value.left >= label.right - 1,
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
              ({ row, label, value }, index) =>
                fits(row, properties) &&
                below(value, label) &&
                Math.abs(label.left - value.left) <= 1 &&
                (placement !== 'right' ||
                  (Math.abs(row.left - properties.left) <= 1 &&
                    (index === 0 || below(row, items[index - 1].row)))),
            ),
        }
      }, placement),
    )
    .toEqual({ contained: true, ordered: true, attributes: true })

  await expectValueColors(
    layout.locator(
      '.record-properties dd, .record-properties dd button, .record-properties dd .ui-badge, h2',
    ),
  )
  if (!placement) return

  await expectValueBorders(properties)
  if (placement === 'right') {
    assert.deepEqual(
      await properties.locator('dd').evaluateAll((entries) => {
        const valueLeft = (entry) => {
          const value = entry.querySelector('button') ?? entry
          const first = [...value.childNodes].find(
            (node) =>
              node.nodeType !== Node.COMMENT_NODE && node.textContent.trim(),
          )
          if (first instanceof Element)
            return first.getBoundingClientRect().left
          if (first instanceof Text) {
            const range = document.createRange()
            range.selectNodeContents(first)
            const line = range.getClientRects()[0]
            if (line) return line.left
          }
          return value.getBoundingClientRect().left
        }
        const assignee = entries.find((entry) =>
          entry.querySelector('button[aria-label="Assignee"]'),
        )
        const edge = valueLeft(assignee)
        return entries.flatMap((entry) =>
          Math.abs(valueLeft(entry) - edge) <= 1
            ? []
            : [entry.textContent.trim()],
        )
      }),
      [],
    )
  }
}
