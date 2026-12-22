import { expect } from '@playwright/test'

export async function expectChoiceRings(rows, decorated, targets = [0]) {
  await expect.poll(() => rows.count()).toBeGreaterThan(1)
  await expect
    .poll(() =>
      rows.evaluateAll((nodes, decorated) => {
        const width = nodes[0].getBoundingClientRect().width
        const ringWidth = parseFloat(
          getComputedStyle(nodes[0], '::before').width,
        )
        return nodes.flatMap((node) => {
          const row = node.getBoundingClientRect()
          if (Math.abs(row.width - width) > 1) return [node.textContent]
          if (!decorated) return []

          const ring = getComputedStyle(node, '::before')
          const insets = [ring.top, ring.right, ring.bottom, ring.left].map(
            parseFloat,
          )
          // Subtract the two outward bands to compare the ring's base to the row.
          const span = parseFloat(ring.width) + insets[1] + insets[3]
          return ring.content === 'none' ||
            Math.abs(parseFloat(ring.width) - ringWidth) > 1 ||
            Math.abs(span - row.width) > 1 ||
            insets.some((inset) => !(inset < 0))
            ? [node.textContent]
            : []
        })
      }, decorated),
    )
    .toEqual([])

  for (const index of targets) {
    const row = rows.nth(index)
    await row.evaluate((node) =>
      node.scrollIntoView({ block: 'center', inline: 'nearest' }),
    )
    await row.hover()
    await expect
      .poll(() =>
        row.evaluate((node, decorated) => {
          const box = node.getBoundingClientRect()
          let left = box.left
          let top = box.top
          let width = box.width
          let height = box.height
          let matrix = new DOMMatrix()

          if (decorated) {
            const ring = getComputedStyle(node, '::before')
            if (Number(ring.opacity) === 0) return ['hidden ring']
            left += parseFloat(ring.left)
            top += parseFloat(ring.top)
            width = parseFloat(ring.width)
            height = parseFloat(ring.height)
            if (ring.transform !== 'none')
              matrix = new DOMMatrix(ring.transform)
          } else if (
            getComputedStyle(node).backgroundColor === 'rgba(0, 0, 0, 0)'
          ) {
            return ['hidden row highlight']
          }

          const edge = 1.5
          return [
            ['top', width / 2, edge],
            ['right', width - edge, height / 2],
            ['bottom', width / 2, height - edge],
            ['left', edge, height / 2],
          ].flatMap(([side, x, y]) => {
            const point = matrix.transformPoint({
              x: x - width / 2,
              y: y - height / 2,
            })
            const px = left + width / 2 + point.x / point.w
            const py = top + height / 2 + point.y / point.w
            const outside =
              px < box.left || px > box.right || py < box.top || py > box.bottom
            const hit = document.elementFromPoint(px, py)
            return outside === decorated && node.contains(hit)
              ? []
              : [
                  {
                    side,
                    row: node.textContent.trim(),
                    hit: hit?.outerHTML.split('>')[0],
                    outside,
                  },
                ]
          })
        }, decorated),
      )
      .toEqual([])
  }
}

export async function choiceCaret(trigger, open = false) {
  await expect(trigger).toHaveAttribute('aria-expanded', String(open))
  const caret = trigger.locator('.ui-popup-caret:visible')
  await expect(caret).toHaveCount(1)
  const { rotate, ...paint } = await caret.evaluate((node) => {
    const style = getComputedStyle(node)
    return {
      rotate: style.rotate,
      color: style.backgroundColor,
      shape: style.clipPath,
      width: style.width,
      height: style.height,
    }
  })
  expect(rotate).toBe(open ? 'none' : '-90deg')
  return paint
}
