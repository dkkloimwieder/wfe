import { createEffect, createSignal, untrack } from 'solid-js'
import { SelectField, type SelectFieldProps } from '@wfe/components/select'
import { defaultTablePageSizes } from '@wfe/components/table/client-pagination'
import type {
  CoreColumn,
  CoreCell,
  TableFeature,
} from '@wfe/components/table/core'
import {
  readTableView,
  workspaceViews,
  type TableViewState,
  type TableViewsOptions,
} from '@wfe/components/table/views'
import { recordState, rememberEntry } from '../navigation/recordNavigation'

export const tableKey = (id: string) => 'table:' + id

export function tableEntry(id: string) {
  const saved = recordState()[tableKey(id)]
  if (!saved || typeof saved !== 'object' || !('state' in saved)) return
  const state = readTableView({ id, name: id, state: saved.state })?.state
  if (!state) return
  if (!defaultTablePageSizes.includes(state.pageSize ?? 0))
    delete state.pageSize
  const page =
    'page' in saved && typeof saved.page === 'number' ? saved.page : 0
  const selected =
    'selected' in saved && typeof saved.selected === 'string'
      ? saved.selected
      : ''
  return {
    state,
    selected,
    page: Number.isSafeInteger(page) && page >= 0 ? page : 0,
  }
}
type Entry = ReturnType<typeof tableEntry>
export function entryCriteria(entry: Entry) {
  return {
    globalFilter: entry?.state.globalFilter ?? '',
    columnFilters: entry?.state.columnFilters?.slice() ?? [],
  }
}

// Use the same feature bindings as saved views. Only an explicit view choice
// should replace restored working filters, even if the preferred view changed.
export function entryViews<Row>(
  key: string,
  entry: Entry,
  options: TableViewsOptions,
  page: () => number,
  /** Undefined if the page opens without the rows, so it has no position. */
  element: (() => HTMLTableElement | undefined) | undefined,
): TableFeature<CoreColumn<Row>, CoreCell<Row>> {
  return () => ({
    bindViews: (features) => (pane) => {
      const [selected, select] = createSignal(
        entry?.selected ?? options.initialViewId ?? '',
      )
      let restoring = !!entry
      function capture() {
        const state: TableViewState = { version: 1 }
        for (const feature of features) {
          const fields = feature.capture()
          if (!fields) return
          Object.assign(state, fields)
        }
        return state
      }
      rememberEntry(
        tableKey(key),
        () => {
          const state = capture()
          if (!state) return
          state.controls = {
            placement: pane.placement(),
            collapsed: pane.collapsed(),
          }
          return { state, selected: selected(), page: page() }
        },
        element && (() => element()?.closest<HTMLElement>('.table-scroll')),
      )
      const storage = options.storage
      const config = {
        ...options,
        storage: {
          ...storage,
          async list(signal: AbortSignal) {
            const list = await storage.list(signal)
            if (!entry && list.defaultId && !signal.aborted)
              select(list.defaultId)
            return list
          },
        },
        initialViewId: entry?.selected ?? options.initialViewId,
        capture,
        restore(state: TableViewState) {
          if (!restoring) for (const feature of features) feature.restore(state)
        },
      }
      // The picker mounts on first open. Wait for the view list to resolve
      // before checking whether the selected ID still exists.
      function Picker(props: SelectFieldProps) {
        createEffect(
          () =>
            pane.layoutReady() && !props.disabled ? props.value : undefined,
          (value) => {
            if (value === undefined) return
            if (!restoring) return void select(value)
            const id = entry?.selected ?? ''
            const current = untrack(() =>
              props.choices.some((c) => c.value === id),
            )
              ? id
              : ''
            if (current !== value) untrack(() => props.onValueChange(current))
            select(current)
            restoring = false
          },
        )
        return <SelectField {...props} />
      }
      return workspaceViews(
        () => config,
        undefined,
        undefined,
        Picker,
      )({
        ...pane,
        changePlacement: (next) => {
          if (!restoring) pane.changePlacement(next)
        },
      })
    },
  })
}
