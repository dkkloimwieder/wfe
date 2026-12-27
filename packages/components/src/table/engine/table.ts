import { createMemo, getOwner, mapArray, untrack } from 'solid-js'
import { columnSize, createTableData, createTableRowView } from '../tableData'
import { createTreeRows } from './tree'
import { holdRowProcessing } from './processing'
import { createNativeState, resolveUpdater } from './state'
import { createNativeFiltering } from './filtering'
import { createNativeGrouping, createTableGroupView } from './grouping'
import { sortRowIds, sortDirection, toggleSorting } from './sorting'
import type {
  NativeCell,
  NativeCellContext,
  NativeColumn,
  NativeRow,
  NativeRowView,
  NativeTable,
  NativeTableOptions,
} from './types'

/** A Solid-owned table over a caller-owned record collection. */
export function createNativeTable<T, TMeta = unknown>(
  options: NativeTableOptions<T, TMeta>,
): NativeTable<T, TMeta> {
  if (!getOwner())
    throw new Error('Create the native table inside a Solid owner')
  const { state, setters } = createNativeState(options)
  const data = createTableData(options)
  const { definitions, ids, getRecord, access, getValue } = data
  const { filteredIds: matches, createFacets } = createNativeFiltering(
    options,
    state,
    ids,
    definitions,
    getRecord,
    access,
  )
  const getSubRowIds = untrack(() => options.getSubRowIds)
  const tree = getSubRowIds
    ? createTreeRows(
        getSubRowIds,
        ids,
        getRecord,
        matches,
        () => state.expanded,
        setters.setExpanded,
      )
    : undefined
  const filteredIds = tree?.filteredIds ?? matches
  const sortedIds = createMemo(
    holdRowProcessing(options, () => {
      const input = filteredIds()
      const sort = (siblings: readonly string[]) => {
        if (options.manualProcessing || options.manualSorting) return siblings
        return sortRowIds(
          siblings,
          state.sorting,
          (id) => definitions().get(id),
          (id, columns) => {
            const record = getRecord(id)!
            return columns.map((column) => access(record, column))
          },
        )
      }
      return tree ? tree.sortIds(input, sort) : sort(input)
    }),
    {
      name: 'createNativeTable.sortedIds',
      lazy: true,
      equals: (left, right) =>
        left === right ||
        (left.length === right.length &&
          left.every((id, index) => id === right[index])),
    },
  )
  const visibleIds = tree
    ? createMemo(
        holdRowProcessing(options, () => tree.visibleIds(sortedIds())),
        {
          lazy: true,
          equals: (left, right) =>
            left.length === right.length &&
            left.every((id, index) => id === right[index]),
        },
      )
    : sortedIds
  const displayIndexes = createMemo(
    () => new Map(visibleIds().map((id, index) => [id, index])),
    { lazy: true },
  )
  const grouping = createNativeGrouping(
    options,
    state,
    setters,
    ids,
    filteredIds,
    visibleIds,
    displayIndexes,
    definitions,
    getRecord,
    access,
  )
  const rowSections = createMemo(
    holdRowProcessing(options, () => {
      const display = grouping.getDisplayKeys()
      const topIds = state.rowPinning.top
      const bottomIds = state.rowPinning.bottom
      if (tree || (!topIds.length && !bottomIds.length))
        return { top: [], center: display, bottom: [] }
      const keep = options.keepPinnedRows !== false
      const available = keep ? new Set(ids()) : new Set(display)
      const seen = new Set<string>()
      const select = (input: ReadonlyArray<string>) =>
        input.flatMap((id) => {
          const key = grouping.getRowKey(id)
          if (
            seen.has(key) ||
            !available.has(keep ? id : key) ||
            (keep && !grouping.isRowVisibleThroughGroups(id))
          )
            return []
          seen.add(key)
          return [key]
        })
      const top = select(topIds)
      const bottom = select(bottomIds)
      return { top, center: display.filter((key) => !seen.has(key)), bottom }
    }),
    { lazy: true },
  )
  const columns = mapArray(
    () => Array.from(definitions().keys()),
    (id): NativeColumn<T, TMeta> =>
      Object.defineProperty(
        {
          id,
          ...createFacets(id),
          columnDef: undefined,
          getIsVisible: () =>
            definitions().has(id) && state.columnVisibility[id] !== false,
          toggleVisibility: (visible) => {
            if (definitions().get(id)?.enableHiding === false) return
            setters.setColumnVisibility((old) => ({
              ...old,
              [id]: visible ?? old[id] === false,
            }))
          },
          getIsPinned: () =>
            state.columnPinning.start.includes(id)
              ? 'start'
              : state.columnPinning.end.includes(id)
                ? 'end'
                : false,
          pin: (position) => {
            if (definitions().get(id)?.enablePinning === false) return
            setters.setColumnPinning((old) => ({
              start: [
                ...old.start.filter((key) => key !== id),
                ...(position === 'start' ? [id] : []),
              ],
              end: [
                ...old.end.filter((key) => key !== id),
                ...(position === 'end' ? [id] : []),
              ],
            }))
          },
          getSize: () =>
            columnSize(definitions().get(id), state.columnSizing[id]),
          setSize: (size) => {
            if (!Number.isFinite(size))
              throw new Error('Column size must be finite')
            if (definitions().get(id)?.enableResizing === false) return
            setters.setColumnSizing((old) => ({ ...old, [id]: size }))
          },
          getFilterValue: () =>
            state.columnFilters.find((filter) => filter.id === id)?.value,
          setFilterValue: (updater) =>
            setters.setColumnFilters((old) => {
              const value = resolveUpdater(
                updater,
                old.find((filter) => filter.id === id)?.value,
              )
              if (value === undefined)
                return old.filter((filter) => filter.id !== id)
              const index = old.findIndex((filter) => filter.id === id)
              return index < 0
                ? [...old, { id, value }]
                : old.map((filter, at) =>
                    at === index ? { id, value } : filter,
                  )
            }),
          getIsSorted: createMemo(() => sortDirection(state.sorting, id), {
            lazy: true,
          }),
          toggleSorting: (desc, multi) =>
            setters.setSorting((old) => toggleSorting(old, id, desc, multi)),
        } satisfies NativeColumn<T, TMeta>,
        'columnDef',
        {
          enumerable: true,
          configurable: true,
          // A literal getter can enter V8's allocation-template descriptor cache
          // and retain this table's closures after its owner is disposed.
          get: () => definitions().get(id),
        },
      ),
  )
  const columnLookup = createMemo(
    () => new Map(columns().map((column) => [column.id, column])),
  )
  const orderedColumns = createMemo(() => {
    const available = columnLookup()
    const seen = new Set<string>()
    const result: Array<NativeColumn<T, TMeta>> = []
    for (const id of [
      ...state.columnPinning.start,
      ...state.columnOrder,
      ...available.keys(),
    ]) {
      if (seen.has(id) || !available.has(id)) continue
      if (
        state.columnPinning.end.includes(id) &&
        !state.columnPinning.start.includes(id)
      )
        continue
      seen.add(id)
      result.push(available.get(id)!)
    }
    for (const id of state.columnPinning.end) {
      if (seen.has(id) || !available.has(id)) continue
      seen.add(id)
      result.push(available.get(id)!)
    }
    return result
  })
  const visibleColumns = createMemo(() =>
    orderedColumns().filter((column) => column.getIsVisible()),
  )
  function getRow(id: string): NativeRow<T> {
    return Object.assign(data.getRow(id), {
      getIsSelected: () => state.rowSelection[id] === true,
      toggleSelected: (selected?: boolean) =>
        setters.setRowSelection((old) => ({
          ...old,
          [id]: selected ?? old[id] !== true,
        })),
      getIsExpanded: () =>
        tree?.controls.getIsExpanded(id) ?? state.expanded[id] === true,
      toggleExpanded: (expanded?: boolean) =>
        tree
          ? tree.controls.toggleExpanded(id, expanded)
          : setters.setExpanded((old) => ({
              ...old,
              [id]: expanded ?? old[id] !== true,
            })),
      getIsPinned: () =>
        state.rowPinning.top.includes(id)
          ? 'top'
          : state.rowPinning.bottom.includes(id)
            ? 'bottom'
            : false,
      pin: (position: 'top' | 'bottom' | false) =>
        setters.setRowPinning((old) => ({
          top: [
            ...old.top.filter((key) => key !== id),
            ...(position === 'top' ? [id] : []),
          ],
          bottom: [
            ...old.bottom.filter((key) => key !== id),
            ...(position === 'bottom' ? [id] : []),
          ],
        })),
    })
  }
  function createRowView(id: string): NativeRowView<T, TMeta> {
    return createTableRowView(getRow(id), visibleColumns, (base) => {
      const cell: NativeCell<T, TMeta> = {
        ...base,
        getContext: () => context,
      }
      const context: NativeCellContext<T, TMeta> = { table, ...base, cell }
      return cell
    })
  }
  const table: NativeTable<T, TMeta> = {
    options,
    state,
    ...setters,
    ...grouping,
    getRowSections: rowSections,
    createGroupView: (key) =>
      createTableGroupView(
        grouping.getGroup(key),
        visibleColumns,
        () => state.groupAggregations,
      ),
    getSourceIds: ids,
    getFilteredRowIds: filteredIds,
    getRowIds: visibleIds,
    treeRows: tree?.controls,
    getSourceIndex: data.getSourceIndex,
    getDisplayIndex: (id) => displayIndexes().get(id) ?? -1,
    getValue,
    getColumn: (id) => columnLookup().get(id),
    getColumns: orderedColumns,
    getVisibleColumns: visibleColumns,
    getRow,
    createRowView,
  }
  return table
}
