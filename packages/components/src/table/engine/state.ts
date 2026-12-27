import { createSignal, createStore, untrack } from 'solid-js'
import type {
  NativeStateCallbacks,
  NativeStateSetters,
  NativeTableState,
  Updater,
} from './types'

export function resolveUpdater<T>(updater: Updater<T>, previous: T): T {
  return typeof updater === 'function'
    ? (updater as (previous: T) => T)(previous)
    : updater
}

type StateSlot<T> = readonly [
  read: () => T,
  write: (updater: Updater<T>) => void,
]

function signalSlot<T>(initial: T, snapshot: (value: T) => T): StateSlot<T> {
  const [value, setValue] = createSignal<T>(() => snapshot(initial), {
    ownedWrite: true,
  })
  return [
    value,
    (updater) => {
      setValue((previous) => snapshot(resolveUpdater(updater, previous)))
    },
  ]
}

export function createRowExpansionState(initial: Record<string, boolean> = {}) {
  return signalSlot(initial, (value) => ({ ...value }))
}

function keyedSlot<T>(
  initial: Record<string, T>,
): StateSlot<Record<string, T>> {
  const [value, setValue] = createStore({ ...initial })
  return [
    () => value,
    (updater) =>
      setValue((draft) => {
        const next = resolveUpdater(updater, draft)
        for (const id of Object.keys(draft))
          if (!Object.hasOwn(next, id)) delete draft[id]
        for (const [id, item] of Object.entries(next)) draft[id] = item
      }),
  ]
}

function listSlot<T>(
  initial: T[],
  update: (draft: T[], next: T[]) => void,
): StateSlot<T[]> {
  const [value, setValue] = createStore(initial)
  return [
    () => value,
    (updater) =>
      setValue((draft) => {
        // Draft reads include earlier setter calls in the same batch.
        const next = resolveUpdater(updater, draft)
        update(draft, next)
        draft.length = next.length
      }),
  ]
}

function keyedListSlot<T extends object, K>(
  initial: T[],
  key: (entry: T) => K,
): StateSlot<T[]> {
  return listSlot(
    initial.map((entry) => ({ ...entry })),
    (draft, next) => {
      const available = new Map<K, T[]>()
      for (const entry of draft) {
        const id = key(entry)
        const entries = available.get(id)
        if (entries) entries.push(entry)
        else available.set(id, [entry])
      }
      // Snapshot entry fields before moving proxies. Filter values stay opaque.
      const entries = next.map((entry) => ({ ...entry }))
      for (const [index, entry] of entries.entries()) {
        const previous = available.get(key(entry))?.shift()
        if (previous) Object.assign(previous, entry)
        draft[index] = previous ?? entry
      }
    },
  )
}

export function createNativeState(
  options: NativeStateCallbacks & {
    initialState?: Partial<NativeTableState>
    state?: Partial<NativeTableState>
  },
) {
  const initial = untrack(() => options.initialState)
  const state = {} as NativeTableState
  const setters = {} as NativeStateSetters

  function install<K extends keyof NativeTableState>(
    key: K,
    [value, update]: StateSlot<NativeTableState[K]>,
  ) {
    const name = `${key[0]!.toUpperCase()}${key.slice(1)}`
    Object.defineProperty(state, key, {
      enumerable: true,
      get: () => options.state?.[key] ?? value(),
    })
    Object.defineProperty(setters, `set${name}`, {
      enumerable: true,
      value: (updater: Updater<NativeTableState[K]>) => {
        const callback = options[
          `on${name}Change` as keyof NativeStateCallbacks
        ] as ((update: Updater<NativeTableState[K]>) => void) | undefined
        if (options.state?.[key] === undefined) update(updater)
        callback?.(updater)
      },
    })
  }

  install(
    'columnFilters',
    keyedListSlot(initial?.columnFilters ?? [], (entry) => entry.id),
  )
  install(
    'globalFilter',
    signalSlot(initial?.globalFilter ?? '', (value) => value),
  )
  install(
    'sorting',
    keyedListSlot(initial?.sorting ?? [], (entry) => entry.id),
  )
  install(
    'grouping',
    listSlot(initial?.grouping?.slice() ?? [], (draft, next) => {
      for (const [index, id] of next.slice().entries()) draft[index] = id
    }),
  )
  install('groupAggregations', keyedSlot(initial?.groupAggregations ?? {}))
  install(
    'groupSorting',
    keyedListSlot(initial?.groupSorting ?? [], (entry) => entry.depth),
  )
  install('groupExpanded', keyedSlot(initial?.groupExpanded ?? {}))
  install(
    'rowSelection',
    signalSlot(initial?.rowSelection ?? {}, (value) => ({ ...value })),
  )
  install('expanded', createRowExpansionState(initial?.expanded))
  install('columnVisibility', keyedSlot(initial?.columnVisibility ?? {}))
  install(
    'columnOrder',
    signalSlot(initial?.columnOrder ?? [], (value) => value.slice()),
  )
  install(
    'columnPinning',
    signalSlot(
      initial?.columnPinning ?? { start: [], end: [] },
      ({ start, end }) => ({ start: start.slice(), end: end.slice() }),
    ),
  )
  install('columnSizing', keyedSlot(initial?.columnSizing ?? {}))
  install(
    'rowPinning',
    signalSlot(
      initial?.rowPinning ?? { top: [], bottom: [] },
      ({ top, bottom }) => ({ top: top.slice(), bottom: bottom.slice() }),
    ),
  )
  return { state, setters }
}
