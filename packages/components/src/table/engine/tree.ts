import { TreeRowCell } from '../TreeRowControls'
import { createMemo } from 'solid-js'
import type { ChangeHandler, TableTreeRows } from './types'

/** One hierarchy over the caller's source IDs, shared by both controllers. */
export function createTreeRows<T>(
  getSubRowIds: (record: T) => readonly string[] | undefined,
  ids: () => readonly string[],
  getRecord: (id: string) => T | undefined,
  matches: () => readonly string[],
  expanded: () => Record<string, boolean>,
  setExpanded: ChangeHandler<Record<string, boolean>>,
) {
  const hierarchy = createMemo(
    () => {
      const source = ids()
      const available = new Set(source)
      const parents = new Map<string, string>()
      const children = new Map<string, readonly string[]>()
      for (const id of source) {
        const subRows = getSubRowIds(getRecord(id)!) ?? []
        for (const child of subRows) {
          if (!available.has(child) || parents.has(child))
            throw new Error(
              'Tree rows require existing child IDs with one parent each',
            )
          parents.set(child, id)
        }
        if (subRows.length) children.set(id, subRows)
      }
      const levels = new Map<string, number>()
      let maxLevel = 1
      function visit(id: string, level: number) {
        levels.set(id, level)
        maxLevel = Math.max(maxLevel, level)
        for (const child of children.get(id) ?? []) visit(child, level + 1)
      }
      for (const id of source) if (!parents.has(id)) visit(id, 1)
      if (levels.size !== source.length)
        throw new Error('Tree rows cannot contain cycles')
      return {
        parents,
        children,
        levels,
        maxLevel,
        roots: source.filter((id) => !parents.has(id)),
      }
    },
    { lazy: true },
  )
  const matchingAncestors = createMemo(
    () => {
      const ancestors = new Set<string>()
      const input = matches()
      if (input.length === ids().length) return ancestors
      const { parents } = hierarchy()
      for (const id of input) {
        let parent = parents.get(id)
        while (parent !== undefined && !ancestors.has(parent)) {
          ancestors.add(parent)
          parent = parents.get(parent)
        }
      }
      return ancestors
    },
    { lazy: true },
  )
  const filteredIds = createMemo(
    () => {
      const input = matches()
      const ancestors = matchingAncestors()
      if (!ancestors.size) return input
      const included = new Set(input)
      return ids().filter((id) => included.has(id) || ancestors.has(id))
    },
    { lazy: true },
  )
  const getIsExpanded = (id: string) => {
    const state = expanded()
    return Object.hasOwn(state, id)
      ? state[id] === true
      : matchingAncestors().has(id)
  }
  const controls: TableTreeRows = {
    Cell: TreeRowCell,
    getLevel: (id) => hierarchy().levels.get(id) ?? 1,
    getMaxLevel: () => hierarchy().maxLevel,
    getCanExpand: (id) => hierarchy().children.has(id),
    getIsExpanded,
    toggleExpanded: (id, open) => {
      if (!hierarchy().children.has(id)) return
      const fallback = matchingAncestors().has(id)
      setExpanded((old) => ({
        ...old,
        [id]: open ?? !(Object.hasOwn(old, id) ? old[id] : fallback),
      }))
    },
    toggleAllExpanded: (open) =>
      setExpanded(
        Object.fromEntries(
          [...hierarchy().children.keys()].map((id) => [id, open]),
        ),
      ),
  }
  function sortIds(
    input: readonly string[],
    sort: (siblings: readonly string[]) => readonly string[],
  ) {
    const { children, roots } = hierarchy()
    const included = new Set(input)
    const result: string[] = []
    function append(siblings: readonly string[]) {
      for (const id of sort(siblings.filter((id) => included.has(id)))) {
        result.push(id)
        const next = children.get(id)
        if (next) append(next)
      }
    }
    append(roots)
    return result
  }
  function visibleIds(sorted: readonly string[]) {
    const { parents } = hierarchy()
    const visible = new Set<string>()
    const result: string[] = []
    for (const id of sorted) {
      const parent = parents.get(id)
      if (
        parent !== undefined &&
        (!visible.has(parent) || !getIsExpanded(parent))
      )
        continue
      visible.add(id)
      result.push(id)
    }
    return result
  }
  return { controls, filteredIds, sortIds, visibleIds }
}
