export function diagramIntersections(root) {
  return root.evaluate((element) => {
    // Ignore rounding at node boundaries.
    const inset = 0.25
    const nodes = Array.from(
      element.querySelectorAll('[data-diagram-node]'),
      (node) => ({
        id: node.dataset.diagramNode,
        name: node.querySelector('.ui-diagram-node-title').textContent,
        box: node.getBoundingClientRect(),
      }),
    )
    const paths = []
    const labels = []
    for (const edge of element.querySelectorAll('[data-diagram-edge]')) {
      const [from, to] = edge.getAttribute('aria-label').split(' → ')
      const path = edge.querySelector('.ui-diagram-edge-line')
      const bounds = path.getBoundingClientRect()
      const unrelated = nodes.filter(
        ({ name, box }) =>
          bounds.left < box.right - inset &&
          bounds.right > box.left + inset &&
          bounds.top < box.bottom - inset &&
          bounds.bottom > box.top + inset &&
          from !== name &&
          !from.startsWith(name + ' / ') &&
          !to.startsWith(name + ': ') &&
          !to.startsWith(name + ' / '),
      )
      const hit = new Set()
      // Sample only paths whose bounds reach an unrelated node.
      if (unrelated.length) {
        const matrix = path.getScreenCTM()
        const length = path.getTotalLength()
        const steps = Math.max(1, Math.ceil(length / 2))
        const stepLength = length / steps
        // This bounds how far one sample step can travel on either screen axis.
        const screenStep =
          stepLength * Math.hypot(matrix.a, matrix.b, matrix.c, matrix.d)
        for (let i = 0; i <= steps;) {
          const point = DOMPoint.fromPoint(
            path.getPointAtLength((length * i) / steps),
          ).matrixTransform(matrix)
          let clearance = Infinity
          for (const { id, box } of unrelated) {
            if (hit.has(id)) continue
            const distance = Math.max(
              box.left + inset - point.x,
              point.x - (box.right - inset),
              box.top + inset - point.y,
              point.y - (box.bottom - inset),
            )
            if (distance < 0) hit.add(id)
            else clearance = Math.min(clearance, distance)
          }
          // Skip only the samples that cannot reach any remaining node.
          i += Math.max(1, Math.floor(clearance / (screenStep || 1)))
        }
      }
      const id = edge.dataset.diagramEdge
      for (const node of hit) paths.push([id, node])
      const label = edge
        .querySelector('.ui-diagram-edge-label-background')
        ?.getBoundingClientRect()
      if (label)
        for (const { id: node, box } of nodes)
          if (
            label.left < box.right &&
            label.right > box.left &&
            label.top < box.bottom &&
            label.bottom > box.top
          )
            labels.push([id, node])
    }
    return { paths, labels }
  })
}
