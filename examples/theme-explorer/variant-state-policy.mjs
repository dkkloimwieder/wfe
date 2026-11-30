/** Every state has one shared paint change. Accepted groups name their members. */
export function matchesVariantState(changes, exceptions) {
  if (!changes || changes.has('{}')) return false
  if (!exceptions?.length) return changes.size === 1

  const owners = new Map()
  for (const [index, { controls }] of exceptions.entries()) {
    for (const control of controls) {
      if (owners.has(control)) return false
      owners.set(control, index)
    }
  }

  const shared = new Set()
  const alternate = exceptions.map(() => new Set())
  for (const [paint, controls] of changes) {
    for (const control of controls) {
      const exception = owners.get(control)
      if (exception === undefined) {
        shared.add(paint)
      } else {
        alternate[exception].add(paint)
        owners.delete(control)
      }
    }
  }
  return (
    shared.size === 1 &&
    owners.size === 0 &&
    alternate.every((paints, index) => {
      return (
        paints.size > 0 &&
        [...paints].every((paint) => {
          const properties = Object.keys(JSON.parse(paint))
          return (
            properties.length === exceptions[index].properties.length &&
            properties.every((name) =>
              exceptions[index].properties.includes(name),
            )
          )
        })
      )
    })
  )
}
