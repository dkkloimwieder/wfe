import { expect } from '@playwright/test'

const ringSides = ['top', 'right', 'bottom', 'left']

export async function expectOutsideDayRing(
  day,
  description,
  sides = ringSides,
) {
  const expected = ringSides.map((side) =>
    sides.includes(side) ? true : expect.any(Boolean),
  )
  await expect
    .poll(
      () =>
        day.evaluate((node) => {
          const cell = node.getBoundingClientRect()
          const face = getComputedStyle(node)
          const ring = getComputedStyle(node, '::before')
          if (ring.content === 'none' || Number(ring.opacity) <= 0) return null
          const left =
            cell.left + parseFloat(face.borderLeftWidth) + parseFloat(ring.left)
          const top =
            cell.top + parseFloat(face.borderTopWidth) + parseFloat(ring.top)
          const width = parseFloat(ring.width)
          const height = parseFloat(ring.height)
          const [originX, originY] = ring.transformOrigin
            .split(' ')
            .map(parseFloat)
          const matrix = new DOMMatrixReadOnly(
            ring.transform === 'none' ? undefined : ring.transform,
          )
          const point = (x, y) => {
            const p = matrix.transformPoint({
              x: x - originX,
              y: y - originY,
            })
            return [left + originX + p.x / p.w, top + originY + p.y / p.w]
          }
          const corners = [
            point(0, 0),
            point(width, 0),
            point(width, height),
            point(0, height),
          ]
          const xs = corners.map(([x]) => x)
          const ys = corners.map(([, y]) => y)
          const outside = [
            Math.min(...ys) < cell.top,
            Math.max(...xs) > cell.right,
            Math.max(...ys) > cell.bottom,
            Math.min(...xs) < cell.left,
          ]

          // The ring normally lets clicks through. Use the theme's hit-test
          // switch without changing the geometry or stacking of either day.
          const property = '--_ui-decoration-events'
          const previous = node.style.getPropertyValue(property)
          node.style.setProperty(property, 'auto')
          try {
            const points = [
              point(width / 2, 1),
              point(width - 1, height / 2),
              point(width / 2, height - 1),
              point(1, height / 2),
            ]
            const hits = points.map(([x, y], side) => {
              const beyond = [
                y < cell.top,
                x > cell.right,
                y > cell.bottom,
                x < cell.left,
              ][side]
              const hit = document.elementFromPoint(x, y)
              return beyond && !!hit && node.contains(hit)
            })
            return { outside, hits }
          } finally {
            if (previous) node.style.setProperty(property, previous)
            else node.style.removeProperty(property)
          }
        }),
      {
        message: `${description} owns its outside ring on ${sides.join(', ')}`,
      },
    )
    .toEqual({
      outside: expected,
      hits: expected,
    })
}
