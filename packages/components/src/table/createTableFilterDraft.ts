import { createMemo, createSignal, untrack } from 'solid-js'
import type { NativeTable, NativeTableState } from './engine'

export type TableFilterCriteria = Pick<
  NativeTableState,
  'columnFilters' | 'globalFilter'
>

function sameValue(left: unknown, right: unknown): boolean {
  if (Object.is(left, right)) return true
  if (Array.isArray(left) && Array.isArray(right))
    return (
      left.length === right.length &&
      left.every((value, index) => Object.is(value, right[index]))
    )
  if (!left || !right || typeof left !== 'object' || typeof right !== 'object')
    return false
  if (
    Object.getPrototypeOf(left) !== Object.prototype ||
    Object.getPrototypeOf(right) !== Object.prototype
  )
    return false
  const a = left as Record<string, unknown>
  const b = right as Record<string, unknown>
  const keys = Object.keys(a)
  return (
    keys.length === Object.keys(b).length &&
    keys.every((key) => {
      if (!Object.hasOwn(b, key)) return false
      const value = a[key]
      const other = b[key]
      return (
        Object.is(value, other) ||
        (Array.isArray(value) &&
          Array.isArray(other) &&
          value.length === other.length &&
          value.every((item, index) => Object.is(item, other[index])))
      )
    })
  )
}
function sameColumns(
  left: TableFilterCriteria['columnFilters'],
  right: TableFilterCriteria['columnFilters'],
) {
  return (
    left.length === right.length &&
    left.every((entry) => {
      const other = right.find((filter) => filter.id === entry.id)
      return other !== undefined && sameValue(entry.value, other.value)
    })
  )
}

/** Pending UI criteria. Application changes replace the pending snapshot. */
export function createTableFilterDraft<T, M>(
  table: NativeTable<T, M>,
  options: {
    live?: boolean
    onApply?: (criteria: TableFilterCriteria) => void
  } = {},
) {
  return createFilterDraft(
    () => table.state,
    (value, previous) => {
      if (options.onApply) {
        options.onApply(value)
        return
      }
      if (!sameColumns(value.columnFilters, previous.columnFilters))
        table.setColumnFilters(value.columnFilters)
      if (value.globalFilter !== previous.globalFilter)
        table.setGlobalFilter(value.globalFilter)
    },
    () => Boolean(options.live),
  )
}

export function createFilterDraft(
  applied: () => TableFilterCriteria,
  onApply: (value: TableFilterCriteria, previous: TableFilterCriteria) => void,
  live: () => boolean = () => false,
) {
  const snapshot = (): TableFilterCriteria => ({
    columnFilters: applied().columnFilters.map(({ id, value }) => ({
      id,
      value,
    })),
    globalFilter: applied().globalFilter,
  })
  const [draft, setDraft] = createSignal(snapshot)
  const changed = createMemo(() => {
    const value = draft()
    return (
      value.globalFilter !== applied().globalFilter ||
      !sameColumns(value.columnFilters, applied().columnFilters)
    )
  })
  function applyCriteria(
    value: TableFilterCriteria,
    previous: TableFilterCriteria = applied(),
  ) {
    const columnFilters = value.columnFilters.map(({ id, value }) => ({
      id,
      value,
    }))
    onApply({ columnFilters, globalFilter: value.globalFilter }, previous)
  }
  function update(change: (old: TableFilterCriteria) => TableFilterCriteria) {
    if (!live()) {
      setDraft(change)
      return
    }
    let previous!: TableFilterCriteria
    const value = setDraft((old) => {
      previous = old
      return change(old)
    })
    applyCriteria(value, previous)
  }
  return {
    get criteria() {
      return draft()
    },
    restore(value: TableFilterCriteria) {
      setDraft(value)
      applyCriteria(value)
    },
    get changed() {
      return changed()
    },
    get globalFilter() {
      return draft().globalFilter
    },
    getValue(id: string) {
      return draft().columnFilters.find((filter) => filter.id === id)?.value
    },
    setValue(id: string, value: unknown) {
      update((old) => ({
        ...old,
        columnFilters:
          value === undefined || value === ''
            ? old.columnFilters.filter((filter) => filter.id !== id)
            : old.columnFilters.some((filter) => filter.id === id)
              ? old.columnFilters.map((filter) =>
                  filter.id === id ? { id, value } : filter,
                )
              : [...old.columnFilters, { id, value }],
      }))
    },
    setGlobalFilter(value: string) {
      update((old) => ({ ...old, globalFilter: value }))
    },
    clear() {
      const value = { columnFilters: [], globalFilter: '' }
      if (live()) update(() => value)
      else {
        setDraft(value)
        applyCriteria(value)
      }
    },
    apply({ refresh = false }: { refresh?: boolean } = {}) {
      if (!untrack(changed) && !refresh) return
      applyCriteria(untrack(draft))
    },
  }
}
