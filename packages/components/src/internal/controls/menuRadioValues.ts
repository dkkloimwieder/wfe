type MenuRadioGroupIdentity =
  | { id: string }
  | {
      path: string
      label: string
      choices: readonly unknown[]
      initial: unknown
    }

function sameGroup(
  saved: MenuRadioGroupIdentity,
  group: MenuRadioGroupIdentity,
) {
  if ('id' in saved || 'id' in group)
    return 'id' in saved && 'id' in group && saved.id === group.id

  return (
    saved.label === group.label &&
    Object.is(saved.initial, group.initial) &&
    saved.choices.length === group.choices.length &&
    saved.choices.every((item, index) => Object.is(item, group.choices[index]))
  )
}

export function createMenuRadioValues() {
  type Entry = {
    group: MenuRadioGroupIdentity
    value: unknown
    discard: VoidFunction
  }
  let groups: Map<string, Entry[]> | undefined
  const key = (group: MenuRadioGroupIdentity) =>
    'id' in group ? 'id:' + group.id : 'path:' + group.path

  return {
    read(group: MenuRadioGroupIdentity) {
      return groups
        ?.get(key(group))
        ?.find((entry) => sameGroup(entry.group, group))
    },
    write(group: MenuRadioGroupIdentity, value: unknown) {
      const values = (groups ??= new Map<string, Entry[]>())
      const id = key(group)
      const entries = values.get(id) ?? []
      const entry: Entry = {
        group,
        value,
        discard() {
          const index = entries.indexOf(entry)
          if (index === -1) return
          entries.splice(index, 1)
          if (!entries.length) values.delete(id)
        },
      }
      const index = entries.findIndex((saved) => sameGroup(saved.group, group))
      if (index === -1) entries.push(entry)
      else entries[index] = entry
      values.set(id, entries)
      return entry
    },
  }
}
