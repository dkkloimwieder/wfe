import { merge as mergeProps, untrack } from 'solid-js'
import type { TableTreeRows } from './engine/types'
import type { JSX } from '@solidjs/web'
import type { TablePaneBindings } from './controls-pane'
import type { TableViewState } from './tableViewState'
import type { InlineEdit } from '../createInlineEdit'
import type { TableSelectionCell } from './createTableSelection'

import type {
  DisplayCell,
  DisplayColumn,
  DisplayController,
  DisplayTableProps,
  TableEdge,
} from './DisplayTable'

export type TableRowStage = 'filter' | 'sort' | 'group' | 'page'

export type TableTreeFeature<T> = (
  ids: () => readonly string[],
  getRecord: (id: string) => T | undefined,
  matches: () => readonly string[],
) => {
  controls: TableTreeRows
  filteredIds: () => readonly string[]
  sortIds: (
    ids: readonly string[],
    sort: (siblings: readonly string[]) => readonly string[],
  ) => readonly string[]
  visibleIds: (ids: readonly string[]) => readonly string[]
  toolbar: () => JSX.Element
}

export interface TableFeatureContext<C extends DisplayColumn> {
  treeRows?: TableTreeRows
  getSourceIds: () => readonly string[]
  getRowIds: () => readonly string[]
  getRowIdsBefore: (stage: TableRowStage) => readonly string[]
  getColumns: () => readonly C[]
  getVisibleColumns: () => readonly C[]
  getValue: (id: string, columnId: string) => unknown
  getRecord: (id: string) => unknown
}

export interface TableBodySlots<C extends DisplayColumn = DisplayColumn> {
  row: (id: string) => JSX.Element
  leading: () => JSX.Element
  trailing: () => JSX.Element
  alignment: () => DisplayTableProps<
    DisplayColumn,
    DisplayCell<DisplayColumn>
  >['columnAlignment']
  formatValue: () => ((value: unknown, column: C) => JSX.Element) | undefined
}

export interface TableRowSlots {
  leading?: () => JSX.Element
  trailing?: () => JSX.Element
  detail?: () => JSX.Element
}

export interface TablePaneViews {
  active: () => boolean
  actions: () => JSX.Element
  controls: () => JSX.Element
}

export type TablePaneViewBinding = (pane: TablePaneBindings) => TablePaneViews

export interface TableFeatureView {
  capture: () =>
    Partial<Omit<TableViewState, 'version' | 'controls'>> | undefined
  restore: (state: TableViewState) => void
}

export interface TableLayoutSlots {
  children: JSX.Element
  controls: JSX.Element
  toolbar: JSX.Element
  footer: JSX.Element
  footerActions: JSX.Element
  bindViews?: TablePaneViewBinding
}

export interface TableFeatureSlots<
  C extends DisplayColumn,
  V extends DisplayCell<C>,
> {
  /** Set up work that reads the processed table after all features register. */
  setup?: () => void
  display?: Partial<Omit<DisplayTableProps<C, V>, 'table'>>
  hasColumnMove?: (column: C) => boolean
  beforeHeader?: (column: C) => JSX.Element
  afterHeader?: (column: C) => JSX.Element
  beforeTable?: () => JSX.Element
  afterBody?: () => JSX.Element
  leading?: () => readonly TableEdge[]
  trailing?: () => TableEdge | undefined
  row?: (id: string) => TableRowSlots
  controls?: () => JSX.Element
  toolbar?: () => JSX.Element
  footer?: () => JSX.Element
  footerActions?: () => JSX.Element
  layout?: (slots: TableLayoutSlots) => JSX.Element
  view?: TableFeatureView
  bindViews?: (features: readonly TableFeatureView[]) => TablePaneViewBinding
  elementRef?: (element: HTMLTableElement) => void
  inlineEdit?: InlineEdit<TableSelectionCell>
  body?: (slots: TableBodySlots<C>) => JSX.Element
  rows?: {
    stage: TableRowStage
    apply: (ids: readonly string[]) => readonly string[]
  }
  columns?: (columns: readonly C[]) => readonly C[]
  /** Presentation columns before row controls and data columns. */
  groupColumns?: () => readonly C[]
}

/** Register a feature once per table. Read changing inputs through accessors. */
export type TableFeature<
  C extends DisplayColumn,
  V extends DisplayCell<C>,
  Slot extends keyof TableFeatureSlots<C, V> = keyof TableFeatureSlots<C, V>,
> = (table: TableFeatureContext<C>) => Pick<TableFeatureSlots<C, V>, Slot>

export function registerTableFeatures<
  C extends DisplayColumn,
  V extends DisplayCell<C>,
>(
  table: Omit<TableFeatureContext<C>, 'getRowIdsBefore' | 'getRecord'> &
    Partial<Pick<TableFeatureContext<C>, 'getRowIdsBefore' | 'getRecord'>>,
  features: readonly TableFeature<C, V>[],
) {
  const context = {
    treeRows: table.treeRows,
    getSourceIds: table.getSourceIds,
    getRowIds: table.getRowIds,
    getRowIdsBefore: table.getRowIdsBefore ?? table.getRowIds,
    getColumns: table.getColumns,
    getVisibleColumns: table.getVisibleColumns,
    getValue: table.getValue,
    getRecord: table.getRecord ?? (() => undefined),
  }
  return features.map((feature) => feature(context))
}

export function tableDisplayProps<
  C extends DisplayColumn,
  V extends DisplayCell<C>,
>(props: DisplayTableProps<C, V>, table: DisplayController<C, V>) {
  const slots = untrack(() => [
    ...(table.features ?? []),
    ...(props.features ?? []),
  ])
  const defaults = slots.flatMap((slot) => (slot.display ? [slot.display] : []))
  if (!defaults.length) return { slots, display: props }
  const overrides = {}
  const priority = defaults.reverse()
  const keys = new Set(defaults.flatMap((source) => Object.keys(source)))
  for (const key of keys as Set<keyof DisplayTableProps<C, V>>) {
    Object.defineProperty(overrides, key, {
      enumerable: true,
      get: () => {
        const value = props[key]
        if (value !== undefined) return value
        for (const source of priority) {
          const fallback = source[key as keyof typeof source]
          if (fallback !== undefined) return fallback
        }
        return undefined
      },
    })
  }
  return { slots, display: mergeProps(props, overrides) }
}
