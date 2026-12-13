import assert from 'node:assert/strict'

export async function reviewAppearanceFocus(page) {
  const original = page.viewportSize()
  const settleLayout = () =>
    page.evaluate(
      () =>
        new Promise((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(resolve)),
        ),
    )
  try {
    for (const width of [1440, 390]) {
      await page.setViewportSize({ width, height: 900 })
      await settleLayout()
      const panel = page.locator('.appearance-review')
      const bounds = await panel.boundingBox()
      await page.keyboard.press('Tab')
      for (const strip of await page
        .locator('.appearance-pickers, .appearance-layers')
        .all()) {
        for (const button of [
          strip.getByRole('button').first(),
          strip.getByRole('button').last(),
        ]) {
          await button.focus()
          await settleLayout()
          const ring = await button.evaluate((node) => {
            if (!node.matches(':focus-visible')) return
            const style = getComputedStyle(node)
            const target = node.getBoundingClientRect()
            const viewport = node
              .closest('.appearance-pickers, .appearance-layers')
              .getBoundingClientRect()
            let { left, right, top, bottom } = target
            const outlineWidth = parseFloat(style.outlineWidth)
            if (style.outlineStyle !== 'none' && outlineWidth > 0) {
              const outside = outlineWidth + parseFloat(style.outlineOffset)
              left -= outside
              right += outside
              top -= outside
              bottom += outside
            } else {
              const backing = getComputedStyle(node, '::before')
              if (
                backing.content === 'none' ||
                backing.display === 'none' ||
                backing.visibility !== 'visible' ||
                Number(backing.opacity) <= 0 ||
                parseFloat(backing.borderTopWidth) <= 0
              )
                return
              // The absolute backing starts at the button's padding edge.
              // Project its tilted corners into the strip's coordinates.
              const x =
                left +
                parseFloat(style.borderLeftWidth) +
                parseFloat(backing.left)
              const y =
                top + parseFloat(style.borderTopWidth) + parseFloat(backing.top)
              const [originX, originY] = backing.transformOrigin
                .split(' ')
                .map(parseFloat)
              const matrix = new DOMMatrix(
                backing.transform === 'none' ? undefined : backing.transform,
              )
              const project = (cornerX, cornerY) => {
                const point = matrix.transformPoint({
                  x: cornerX - originX,
                  y: cornerY - originY,
                })
                return {
                  x: x + originX + point.x / point.w,
                  y: y + originY + point.y / point.w,
                }
              }
              const width = parseFloat(backing.width)
              const height = parseFloat(backing.height)
              const corners = [
                project(0, 0),
                project(width, 0),
                project(0, height),
                project(width, height),
              ]
              left = Math.min(...corners.map((point) => point.x))
              right = Math.max(...corners.map((point) => point.x))
              top = Math.min(...corners.map((point) => point.y))
              bottom = Math.max(...corners.map((point) => point.y))
            }
            return {
              left: left - viewport.left,
              right: viewport.right - right,
              top: top - viewport.top,
              bottom: viewport.bottom - bottom,
            }
          })
          assert.ok(ring, 'The focused appearance button shows a ring')
          for (const edge of ['left', 'right', 'top', 'bottom'])
            assert.ok(ring[edge] >= -1, JSON.stringify({ width, edge, ring }))
          assert.deepEqual(await panel.boundingBox(), bounds)
        }
      }
      assert.equal(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        true,
      )
    }
  } finally {
    await page.setViewportSize(original)
    await settleLayout()
  }
}

export async function appearanceColor(page, role) {
  return page.locator('main').evaluate((scope, role) => {
    const probe = document.createElement('span')
    probe.style.color = `var(${role})`
    scope.append(probe)
    const color = getComputedStyle(probe).color
    probe.remove()
    return color
  }, role)
}
