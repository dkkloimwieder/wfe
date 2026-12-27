import {
  controlsPaneMessages,
  viewsMessages,
  resolveTableMessageGroup,
} from './messageDefaults'
import { captureTableView, normalizeTableView } from './readOnlyTableViewState'
import type {
  TableColumnAlignment,
  TableColumnAlignments,
} from './DisplayTable'
import type { NativeTable } from './engine'
import type { TablePaginationProps } from './TablePagination'
import type { createTableFilterDraft } from './createTableFilterDraft'
import type { ReadOnlyTableProps } from './ReadOnlyTable'
import {
  Loading,
  Show,
  createMemo,
  createUniqueId,
  createSignal,
  lazy,
} from 'solid-js'
import type { SelectChoice, SelectField } from '../components/Select'
import { iconLock } from '../icons'
import type { DisplayCell, DisplayColumn } from './DisplayTable'
import type { TableFeature } from './tableFeature'
import type { TablePaneBindings } from './controls-pane'
import { createTableViews } from './createTableViews'
import type { TableViewControls } from './TableViewControls'
import type { TableViewPlacement } from './TableViewPlacement'
import {
  copyTableViewValue,
  readTableViewState,
  type TableViewState,
  type TableViewsOptions,
  type TableWorkspaceViewsOptions,
} from './tableViewState'

export { readTableView } from './tableViewState'
export type * from './tableViewState'

const DeferredViewControls = lazy(() => import('./TableViewControls'), {
  export: 'TableViewControls',
})
const DeferredViewPlacement = lazy(() => import('./TableViewPlacement'), {
  export: 'TableViewPlacement',
})
const DeferredViewSelect = lazy(() => import('../components/Select'), {
  export: 'SelectField',
})

/** Placement picker for a controls pane without saved views. */
export function placementControls(
  pane: TablePaneBindings,
  ViewPlacement: typeof TableViewPlacement = DeferredViewPlacement,
) {
  const messages = resolveTableMessageGroup(
    controlsPaneMessages,
    () => pane.configuration.messages,
  )
  return {
    active: () => false,
    actions: () => undefined,
    controls: () => (
      <Show when={pane.canPlace()}>
        <Loading>
          <ViewPlacement
            messages={messages}
            placement={pane.placement()}
            onPlacementChange={pane.changePlacement}
          />
        </Loading>
      </Show>
    ),
  }
}

export function workspaceViews(
  configuration: () => TableWorkspaceViewsOptions | undefined,
  ViewControls: typeof TableViewControls = DeferredViewControls,
  ViewPlacement: typeof TableViewPlacement = DeferredViewPlacement,
  ViewSelect: typeof SelectField = DeferredViewSelect,
) {
  return (pane: TablePaneBindings) => {
    const {
      placement,
      size,
      layoutReady,
      canPlace,
      changePlacement,
      setLocalSize,
      changeSize,
    } = pane
    const messages = resolveTableMessageGroup(
      { ...controlsPaneMessages, ...viewsMessages },
      () => pane.configuration.messages,
    )
    const viewOptions = createMemo(() =>
      pane.enabled() ? configuration() : undefined,
    )
    function captureView(): TableViewState | undefined {
      const data = readTableViewState(
        copyTableViewValue(viewOptions()?.capture()),
      )
      if (!data) return
      return {
        ...data,
        controls: {
          placement: placement(),
          size:
            pane.configuration.controlsResizable === true
              ? (size() ?? null)
              : undefined,
        },
      }
    }
    const views = createTableViews({
      configuration: () => (layoutReady() ? viewOptions() : undefined),
      capture: captureView,
      normalize: (
        { controls, ...state },
        { controls: initial, ...baseline },
      ) => ({
        ...(viewOptions()?.normalize?.(state, baseline) ?? state),
        controls: {
          placement: canPlace() ? controls?.placement : placement(),
          size:
            pane.configuration.controlsResizable !== true
              ? undefined
              : pane.configuration.controlsSize === undefined ||
                  (pane.configuration.onControlsSizeChange &&
                    controls?.size !== null)
                ? controls?.size !== undefined
                  ? controls.size
                  : (initial?.size ?? null)
                : size(),
        },
      }),
      restore: ({ controls, ...state }) => {
        if (controls?.placement) changePlacement(controls.placement)
        if (
          controls?.size === null &&
          pane.configuration.controlsSize === undefined
        )
          setLocalSize(undefined)
        else if (typeof controls?.size === 'number' && controls.size !== size())
          changeSize(controls.size)
        viewOptions()?.restore(state)
      },
    })
    const choices = createMemo<readonly SelectChoice[]>(() => [
      { value: '', label: messages.currentView },
      ...views.views().map(({ id, name }) =>
        views.isSystemView(id)
          ? {
              value: id,
              label: name.toUpperCase(),
              icon: { glyph: iconLock, label: messages.systemView },
            }
          : { value: id, label: name },
      ),
    ])
    const picker = placementControls(pane, ViewPlacement)
    function ViewPicker() {
      return (
        <Loading>
          <ViewSelect
            label={messages.savedViews}
            placeholder={messages.currentView}
            value={views.selected()?.id ?? ''}
            disabled={views.busy()}
            choices={choices()}
            onValueChange={views.choose}
          />
        </Loading>
      )
    }
    return {
      active: () => Boolean(viewOptions()),
      actions: () => (
        <Show when={viewOptions()}>
          <Loading>
            <ViewControls
              views={views}
              messages={messages}
              picker={<ViewPicker />}
            />
          </Loading>
        </Show>
      ),
      controls: () => <Show when={viewOptions()}>{picker.controls()}</Show>,
    }
  }
}

export function savedViews<T, M>(
  props: Pick<ReadOnlyTableProps<T, M>, 'savedViews' | 'views' | 'messages'>,
  resetPage: () => void,
  ViewSelect: typeof SelectField = DeferredViewSelect,
) {
  const messages = resolveTableMessageGroup(viewsMessages, () => props.messages)
  const savedViewId = `table-view-${createUniqueId()}`
  return () => (
    <Show when={!props.views && props.savedViews}>
      {(views) => (
        <div class="table-filter">
          <label class="ui-label" for={savedViewId}>
            {views().label ?? messages.savedViews}
          </label>
          <Loading>
            <ViewSelect
              id={savedViewId}
              label={views().label ?? messages.savedViews}
              choices={views().choices}
              value={views().value}
              onValueChange={(value) => {
                views().onChange(value)
                resetPage()
              }}
            />
          </Loading>
        </div>
      )}
    </Show>
  )
}

export function nativeViews<T, M>(
  props: Pick<
    ReadOnlyTableProps<T, M>,
    | 'views'
    | 'controls'
    | 'filterable'
    | 'onApplyFilters'
    | 'filter'
    | 'filterKind'
    | 'headerEnd'
    | 'groupable'
    | 'sortable'
    | 'columnAlignment'
    | 'onColumnAlignmentChange'
  >,
  table: NativeTable<T, M>,
  configuration: {
    filters: ReturnType<typeof createTableFilterDraft<T, M>>
    alignment: () => TableColumnAlignments
    changeAlignment: (id: string, value: TableColumnAlignment) => void
    pagination: () => TablePaginationProps | undefined
    resetPage: () => void
  },
) {
  const { filters, alignment, changeAlignment, pagination, resetPage } =
    configuration
  const processing = () => !table.options.manualProcessing
  const configuredViews = createMemo(() => props.views)
  const viewOptions = createMemo<TableWorkspaceViewsOptions | undefined>(() => {
    const configuration = configuredViews()
    if (!configuration) return
    return {
      get systemViews() {
        return configuredViews()?.systemViews
      },
      get initialViewId() {
        return configuredViews()?.initialViewId
      },
      storage: configuration.storage,
      capture() {
        const state = captureTableView(table, filters.criteria)
        if (!state) return
        const hooks = configuredViews()
        const extraFilters = copyTableViewValue(hooks?.extraFilters?.capture())
        const formatting = copyTableViewValue(hooks?.formatting?.capture())
        if (
          (hooks?.extraFilters && extraFilters === undefined) ||
          (hooks?.formatting && formatting === undefined)
        )
          return
        return {
          ...state,
          columnAlignment: Object.fromEntries(
            table.getColumns().map(({ id }) => [id, alignment()[id] ?? 'left']),
          ),
          pageSize: pagination()?.pageSize?.value,
          extraFilters,
          formatting,
        }
      },
      normalize(state, initial) {
        // Fill in omitted order entries from the definitions, even after a move.
        const columns = table.options.columns.map(({ id }) =>
          table.getColumn(id)!,
        )
        const next = normalizeTableView(state, initial, columns, {
          filterRule: (column) => {
            if (
              props.controls?.filtering === false ||
              props.filterable?.(column) === false ||
              (!props.onApplyFilters && !column.columnDef?.filterFn)
            )
              return undefined
            const config = props.filter?.(column)
            const kind = config?.kind ?? props.filterKind?.(column)
            // A custom header can use its own JSON filter value.
            return kind || !props.headerEnd
              ? { kind: kind ?? 'text', config }
              : undefined
          },
          filterable: (column) =>
            Boolean(
              props.onApplyFilters ||
              !processing() ||
              table.options.manualFiltering ||
              column.columnDef?.filterFn,
            ),
          groupable: (id) => !table.treeRows && (props.groupable?.(id) ?? true),
          groupSortable: (column) =>
            Boolean(
              !processing() ||
              table.options.manualGrouping ||
              column.columnDef?.sortFn,
            ),
          sortable: (column) =>
            props.sortable?.(column) !== false &&
            Boolean(
              !processing() ||
              table.options.manualSorting ||
              column.columnDef?.sortFn,
            ),
        })
        const pageSize = pagination()?.pageSize
        const size = next.pageSize
        const hooks = configuredViews()
        const extraFilters = next.extraFilters
        const formatting = next.formatting
        return {
          ...next,
          columnAlignment:
            props.columnAlignment && !props.onColumnAlignmentChange
              ? Object.fromEntries(
                  columns.map(({ id }) => [id, alignment()[id] ?? 'left']),
                )
              : next.columnAlignment,
          pageSize: !pageSize
            ? undefined
            : size !== undefined && pageSize.options.includes(size)
              ? size
              : pageSize.options.includes(initial.pageSize ?? 0)
                ? initial.pageSize
                : pageSize.options[0],
          extraFilters:
            hooks?.extraFilters && extraFilters !== undefined
              ? hooks.extraFilters.normalize
                ? hooks.extraFilters.normalize(extraFilters)
                : extraFilters
              : undefined,
          formatting:
            hooks?.formatting && formatting !== undefined
              ? hooks.formatting.normalize
                ? hooks.formatting.normalize(formatting)
                : formatting
              : undefined,
        }
      },
      restore,
    }
  })
  function restore(state: TableViewState) {
    if (state.extraFilters !== undefined)
      configuredViews()?.extraFilters?.restore(state.extraFilters)
    if (state.formatting !== undefined)
      configuredViews()?.formatting?.restore(state.formatting)
    filters.restore({
      columnFilters: [...(state.columnFilters ?? [])],
      globalFilter: state.globalFilter ?? '',
    })
    table.setSorting([...(state.sorting ?? [])])
    table.setGrouping([...(state.grouping ?? [])])
    table.setGroupAggregations({ ...state.groupAggregations })
    table.setGroupSorting([...(state.groupSorting ?? [])])
    table.setGroupExpanded({ ...state.groupExpanded })
    table.setColumnOrder([...(state.columnOrder ?? [])])
    table.setColumnVisibility({ ...state.columnVisibility })
    table.setColumnSizing({ ...state.columnSizing })
    table.setColumnPinning({
      start: [...(state.columnPinning?.start ?? [])],
      end: [...(state.columnPinning?.end ?? [])],
    })
    for (const [id, value] of Object.entries(state.columnAlignment ?? {}))
      if ((alignment()[id] ?? 'left') !== value) changeAlignment(id, value)
    const pageSize = pagination()?.pageSize
    if (state.pageSize !== undefined && state.pageSize !== pageSize?.value)
      pageSize?.onValueChange(state.pageSize)
    resetPage()
  }
  return viewOptions
}

export function views<C extends DisplayColumn, V extends DisplayCell<C>>(
  configuration: TableViewsOptions,
): TableFeature<C, V, 'bindViews'> {
  return () => {
    const [preserved, setPreserved] = createSignal<TableViewState>(
      (): TableViewState => {
        // Storage identifies the table whose dormant fields we retain.
        void configuration.storage
        return { version: 1 }
      },
    )
    return {
      bindViews: (features) =>
        workspaceViews(() => ({
          get storage() {
            return configuration.storage
          },
          get systemViews() {
            return configuration.systemViews
          },
          get initialViewId() {
            return configuration.initialViewId
          },
          capture() {
            const state: TableViewState = { ...preserved() }
            for (const feature of features) {
              const fields = feature.capture()
              if (!fields) return
              Object.assign(state, fields)
            }
            return state
          },
          restore(state) {
            setPreserved({ ...state })
            for (const feature of features) feature.restore(state)
          },
        })),
    }
  }
}
