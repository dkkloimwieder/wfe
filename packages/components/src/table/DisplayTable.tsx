import {
  For,
  Show,
  createEffect,
  createMemo,
  createSignal,
  createContext,
  useContext,
  untrack,
} from 'solid-js'
import type { JSX } from '@solidjs/web'
import { columnLabel } from './columnLabel'
import {
  ColumnMoveContext,
  DataColumnResizeContext,
  GroupColumnsContext,
  columnAlignment,
  observeGroupColumnWidths,
  useGroupColumns,
  type ResizeMessages,
} from './displayColumns'
import type { NativeColumnAggregation, TableTreeRows } from './engine/types'
import { TableColumnResize } from './TableColumnResize'
import { minimumColumnSize, sampleColumnValue } from './tableData'
import { tableDisplayProps, type TableFeatureSlots } from './tableFeature'
import type { InlineEdit } from '../createInlineEdit'
import type { TableSelectionCell } from './createTableSelection'
import { InlineEditInput } from '../internal/InlineEditInput'

const CellEditContext = createContext<InlineEdit<TableSelectionCell> | null>(
  null,
)

export type TableColumnAlignment = 'left' | 'center' | 'right'
export type TableColumnAlignments = Readonly<
  Record<string, TableColumnAlignment | undefined>
>
export type TableColumnWidths = Readonly<
  Record<string, number | string | undefined>
>
export type TableCellWrap = 'normal' | 'anywhere' | 'ellipsis'

function cssWidth(width: number | string | undefined) {
  return typeof width === 'number' ? `${width}px` : width
}

export type TableEdge = {
  /** Numeric pixel width or a CSS length, including shared sizing variables. */
  width: number | string
  /** Use intrinsic table layout to fit the contents of a trailing edge. */
  fitContent?: boolean
  header: () => JSX.Element
  group: () => JSX.Element
}

export interface DisplayColumn {
  readonly id: string
  readonly columnDef?:
    | {
        header?: unknown
        minSize?: number
        aggregation?: NativeColumnAggregation
      }
    | undefined
  getWidth?: () => number | string | undefined
  getSize: () => number
}

export interface DisplayCell<C extends DisplayColumn> {
  readonly column: C
  getValue: <V = unknown>() => V | undefined
}

export interface DisplayController<
  C extends DisplayColumn,
  V extends DisplayCell<C>,
> {
  features?: readonly TableFeatureSlots<C, V>[]
  treeRows?: TableTreeRows
  emptyResults?: string
  getVisibleColumns: () => readonly C[]
  getRowIds: () => readonly string[]
  getSourceIds?: () => readonly string[]
  getValue?: (rowId: string, columnId: string) => unknown
  createRowView: (id: string) => { getVisibleCells: () => readonly V[] }
}

export interface DisplayTableProps<
  C extends DisplayColumn,
  V extends DisplayCell<C>,
> {
  table: DisplayController<C, V>
  features?: readonly TableFeatureSlots<C, V>[]
  emptyResults?: () => JSX.Element
  columnAlignment?: TableColumnAlignments
  caption?: string
  accessibleLabel?: string
  description?: string
  tabIndex?: number
  label?: (column: C) => string
  header?: (column: C) => JSX.Element
  headerStart?: (column: C) => JSX.Element
  headerEnd?: (column: C) => JSX.Element
  summaryHeader?: (column: C) => JSX.Element
  ariaSort?: (column: C) => JSX.AriaAttributes['aria-sort']
  renderRow?: (id: string) => JSX.Element
  renderBody?: () => JSX.Element
  renderCell?: (cell: V) => JSX.Element
  formatValue?: (value: unknown, column: C) => JSX.Element
  rowIds?: readonly string[]
  leading?: TableEdge
  leadingColumns?: readonly TableEdge[]
  trailing?: TableEdge
  rowLeading?: (id: string) => JSX.Element
  rowTrailing?: (id: string) => JSX.Element
  width?: number
  minWidth?: number | string
  columnWidths?: TableColumnWidths
  cellWrap?: TableCellWrap
  elementRef?: (element: HTMLTableElement) => void
  beforeTable?: () => JSX.Element
  bodyEnd?: () => JSX.Element
}

export function DisplayTable<C extends DisplayColumn, V extends DisplayCell<C>>(
  input: DisplayTableProps<C, V>,
) {
  const table = untrack(() => input.table)
  const { display: props, slots } = tableDisplayProps(input, table)
  const layouts = slots.filter((slot) => slot.layout)
  const edges = slots.filter((slot) => slot.leading)
  const trailing = () =>
    props.trailing ??
    slots
      .map((slot) => slot.trailing?.())
      .filter(Boolean)
      .at(-1)
  const rowFeatures = slots.filter((slot) => slot.row)
  function Row(row: { id: string }) {
    const id = untrack(() => row.id)
    const extra = rowFeatures.map((slot) => slot.row!(id))
    return (
      <DisplayRow
        table={table}
        id={id}
        columnAlignment={props.columnAlignment}
        renderCell={props.renderCell}
        formatValue={props.formatValue}
        leading={() => (
          <>
            {extra.map((slot) => slot.leading?.())}
            {props.rowLeading?.(id)}
          </>
        )}
        trailing={() => (
          <>
            {extra.map((slot) => slot.trailing?.())}
            {props.rowTrailing?.(id)}
          </>
        )}
        detail={() => extra.map((slot) => slot.detail?.())}
      />
    )
  }
  const elementRef = untrack(() => props.elementRef)
  const headerEnd = createMemo(() => props.headerEnd)
  const leading = createMemo(() => [
    ...(props.leading ? [props.leading] : []),
    ...(props.leadingColumns ?? []),
    ...edges.flatMap((slot) => slot.leading!()),
  ])
  const label = (column: C) => props.label?.(column) ?? columnLabel(column)
  function createHeaderAlignment(column: C) {
    const value = createMemo(
      () =>
        column.columnDef?.aggregation
          ? undefined
          : sampleColumnValue(table, column.id),
      { lazy: true },
    )
    return () => columnAlignment(column, props.columnAlignment, value())
  }
  const readGroupColumns = slots.find((slot) => slot.groupColumns)?.groupColumns
  const groupColumns = createMemo(() => readGroupColumns?.() ?? [])
  const [tableElement, setTableElement] = createSignal<HTMLTableElement>()
  const rowIds = () => props.rowIds ?? table.getRowIds()
  const [contentWidths, setContentWidths] = createSignal<
    ReadonlyMap<string, number>
  >(new Map(), {
    equals: (previous, next) =>
      previous.size === next.size &&
      [...next].every(([id, width]) => previous.get(id) === width),
  })
  const [groupWidths, setGroupWidths] = createSignal(new Map<string, number>())
  const groupWidth = (column: C) =>
    Math.max(
      minimumColumnSize(column.columnDef),
      groupWidths().get(column.id) ?? contentWidths().get(column.id) ?? 0,
    )
  if (readGroupColumns)
    createEffect(
      () => (groupColumns().length ? tableElement() : undefined),
      (element) =>
        element
          ? observeGroupColumnWidths(element, setContentWidths)
          : undefined,
    )
  const width = () =>
    props.width === undefined
      ? '100%'
      : cssWidth(
          props.width +
            groupColumns().reduce((sum, column) => sum + groupWidth(column), 0),
        )
  function dataColumnWidth(column: C) {
    const width = cssWidth(
      props.columnWidths?.[column.id] ??
        (props.width === undefined ? column.getWidth?.() : column.getSize()),
    )
    const tree = table.treeRows
    if (!tree || column.id !== table.getVisibleColumns()[0]?.id) return width
    // Leave space for the deepest row's indentation and disclosure control.
    return `calc(${width ?? '9rem'} + ${tree.getMaxLevel() - 1} * var(--ui-tree-indent) + var(--ui-table-control-height, 1.625rem) + var(--ui-gap, 0.5rem))`
  }
  // Intrinsic layout makes the columns smaller than their widths if the table is
  // narrow. Keep room for all of them, and let the table scroll.
  const minWidth = () => {
    if (props.minWidth !== undefined || props.width !== undefined)
      return cssWidth(props.minWidth)
    if (!trailing()?.fitContent) return undefined
    const widths = [
      ...leading().map((edge) => cssWidth(edge.width)),
      ...table.getVisibleColumns().map(dataColumnWidth),
    ].filter(Boolean)
    return widths.length ? `calc(${widths.join(' + ')} + 5rem)` : undefined
  }
  const [dataResizers, setDataResizers] = createSignal<ResizeMessages[]>([])
  function registerDataResize(messages: ResizeMessages) {
    setDataResizers((current) => [...current, messages])
    return () =>
      setDataResizers((current) => current.filter((read) => read !== messages))
  }
  const row = (id: string) =>
    props.renderRow ? props.renderRow(id) : <Row id={id} />
  const body = slots.find((slot) => slot.body)?.body
  const bodySlots = {
    row,
    leading: () => <For each={leading()}>{(edge) => edge.group()}</For>,
    trailing: () => trailing()?.group(),
    alignment: () => props.columnAlignment,
    formatValue: () => props.formatValue,
  }
  const renderFeatureBody = body && (() => body(bodySlots))
  const render = () => (
    <>
      {slots.map((slot) => slot.beforeTable?.())}
      {props.beforeTable?.()}
      <table
        class="ui-table"
        role={table.treeRows ? 'treegrid' : undefined}
        data-cell-wrap={props.cellWrap}
        data-range-editable={
          slots.some((slot) => slot.inlineEdit) ? '' : undefined
        }
        data-fit-trailing={trailing()?.fitContent ? '' : undefined}
        ref={(element) => {
          if (readGroupColumns) setTableElement(element)
          for (const slot of slots) slot.elementRef?.(element)
          elementRef?.(element)
        }}
        tabindex={props.tabIndex ?? -1}
        aria-label={props.accessibleLabel}
        aria-description={props.description}
        style={{
          width: width(),
          'min-width': minWidth(),
        }}
      >
        <Show when={props.caption}>
          <caption>{props.caption}</caption>
        </Show>
        <Show
          when={
            props.width !== undefined ||
            table.treeRows ||
            props.columnWidths ||
            table
              .getVisibleColumns()
              .some((column) => column.getWidth?.() !== undefined) ||
            groupColumns().length ||
            leading()?.length ||
            trailing()
          }
        >
          <colgroup>
            <For each={groupColumns()}>
              {(column) => (
                <col
                  data-group-column-width={column.id}
                  style={{ width: cssWidth(groupWidth(column)) }}
                />
              )}
            </For>
            <For each={leading()}>
              {(edge) => <col style={{ width: cssWidth(edge.width) }} />}
            </For>
            <For each={table.getVisibleColumns()}>
              {(column) => (
                <col
                  data-column-width={column.id}
                  style={{ width: dataColumnWidth(column) }}
                />
              )}
            </For>
            <Show when={trailing()}>
              <col style={{ width: cssWidth(trailing()?.width) }} />
            </Show>
          </colgroup>
        </Show>
        <thead>
          <tr>
            <For each={groupColumns()}>
              {(column) => {
                const alignment = createHeaderAlignment(column)
                return (
                  <th
                    scope="col"
                    data-group-column={column.id}
                    data-column-alignment={alignment()}
                    class="column-header"
                  >
                    <div class="column-heading">
                      <span class="column-title">{label(column)}</span>
                    </div>
                    <Show when={dataResizers().length > 0}>
                      <TableColumnResize
                        messages={dataResizers()[0]?.()}
                        label={label(column)}
                        size={groupWidth(column)}
                        min={minimumColumnSize(column.columnDef)}
                        max={Number.MAX_SAFE_INTEGER}
                        onSizeChange={(size) =>
                          setGroupWidths((current) =>
                            new Map(current).set(column.id, size),
                          )
                        }
                      />
                    </Show>
                  </th>
                )
              }}
            </For>
            <For each={leading()}>{(edge) => edge.header()}</For>
            <DataColumnResizeContext
              value={readGroupColumns ? registerDataResize : null}
            >
              <For each={table.getVisibleColumns()}>
                {(column) => {
                  const alignment = createHeaderAlignment(column)
                  return (
                    <th
                      scope="col"
                      data-column={column.id}
                      data-column-header={column.id}
                      data-column-alignment={alignment()}
                      class="column-header"
                      aria-sort={props.ariaSort?.(column)}
                    >
                      <div class="column-heading">
                        {slots.map((slot) => slot.beforeHeader?.(column))}
                        {props.headerStart?.(column)}
                        <ColumnMoveContext
                          value={() =>
                            slots.some((slot) => slot.hasColumnMove?.(column))
                          }
                        >
                          {props.header ? (
                            props.header(column)
                          ) : (
                            <span class="column-title">{label(column)}</span>
                          )}
                        </ColumnMoveContext>
                      </div>
                      {slots.map((slot) => slot.afterHeader?.(column))}
                      {headerEnd()?.(column)}
                    </th>
                  )
                }}
              </For>
            </DataColumnResizeContext>
            {trailing()?.header()}
          </tr>
          <Show when={props.summaryHeader}>
            <tr class="group-summary-headers">
              <For each={groupColumns()}>{() => <th />}</For>
              <For each={leading()}>
                {() => <th class="sub-table-control" />}
              </For>
              <For each={table.getVisibleColumns()}>
                {(column) => {
                  const alignment = createHeaderAlignment(column)
                  const total = createMemo(
                    () => props.summaryHeader?.(column),
                    {
                      lazy: true,
                    },
                  )
                  return (
                    <th
                      scope="col"
                      data-summary-header={column.id}
                      data-column-alignment={
                        columnAlignment(
                          column,
                          props.columnAlignment,
                          total(),
                        ) === 'right'
                          ? 'right'
                          : alignment()
                      }
                    >
                      {total()}
                    </th>
                  )
                }}
              </For>
              <Show when={trailing()}>
                <th scope="col">-</th>
              </Show>
            </tr>
          </Show>
        </thead>
        <CellEditContext
          value={slots.find((slot) => slot.inlineEdit)?.inlineEdit ?? null}
        >
          <GroupColumnsContext value={groupColumns}>
            <Show
              when={props.renderBody ?? renderFeatureBody}
              keyed
              fallback={<For each={rowIds()}>{row}</For>}
            >
              {(renderBody) => renderBody()}
            </Show>
            {slots.map((slot) => slot.afterBody?.())}
            {props.bodyEnd?.()}
          </GroupColumnsContext>
        </CellEditContext>
      </table>
      <Show when={!rowIds().length}>
        {props.emptyResults
          ? props.emptyResults()
          : table.emptyResults && <p>{table.emptyResults}</p>}
      </Show>
    </>
  )
  const layout = layouts[0]?.layout
  function renderSlot(
    name: 'controls' | 'toolbar' | 'footer' | 'footerActions',
  ) {
    const items = slots.flatMap((slot) => (slot[name] ? [slot[name]] : []))
    return items.length ? items.map((render) => render()) : undefined
  }
  return layout
    ? layout({
        get children() {
          return render()
        },
        get controls() {
          return renderSlot('controls')
        },
        get toolbar() {
          return renderSlot('toolbar')
        },
        get footer() {
          return renderSlot('footer')
        },
        get footerActions() {
          return renderSlot('footerActions')
        },
        bindViews: slots
          .find((slot) => slot.bindViews)
          ?.bindViews?.(
            slots.flatMap((slot) => (slot.view ? [slot.view] : [])),
          ),
      })
    : render()
}

export function DisplayGroupCells(props: {
  activeColumn?: string
  activeLabel?: string
  children?: JSX.Element
}) {
  const columns = useGroupColumns()
  return (
    <For each={columns()}>
      {(column) => {
        const active = () => props.activeColumn === column.id
        return (
          <td
            data-group-column={column.id}
            aria-label={active() ? props.activeLabel : undefined}
            role={active() ? 'rowheader' : undefined}
          >
            <Show when={active()}>{props.children}</Show>
          </td>
        )
      }}
    </For>
  )
}

export function DisplayRow<
  C extends DisplayColumn,
  V extends DisplayCell<C>,
>(props: {
  table: DisplayController<C, V>
  columnAlignment?: TableColumnAlignments
  id: string
  renderCell?: (cell: V) => JSX.Element
  formatValue?: (value: unknown, column: C) => JSX.Element
  leading?: () => JSX.Element
  trailing?: () => JSX.Element
  detail?: () => JSX.Element
  onCell?: () => void
}) {
  const row = props.table.createRowView(props.id)
  const edit = useContext(CellEditContext)
  const tree = untrack(() => props.table.treeRows)
  return (
    <tbody>
      <tr
        data-row={props.id}
        aria-level={tree?.getLevel(props.id)}
        aria-expanded={
          tree?.getCanExpand(props.id)
            ? tree.getIsExpanded(props.id)
              ? 'true'
              : 'false'
            : undefined
        }
      >
        <DisplayGroupCells />
        {props.leading?.()}
        <For each={row.getVisibleCells()}>
          {(cell) => {
            props.onCell?.()
            const value = createMemo(cell.getValue, { lazy: true })
            const content = () =>
              props.renderCell
                ? props.renderCell(cell)
                : (props.formatValue?.(value(), cell.column) ??
                  // oxlint-disable-next-line typescript/no-base-to-string -- Preserve the public fallback for custom values.
                  String(value() ?? ''))
            const rowLabel = () => {
              const current = value()
              return typeof current === 'string' || typeof current === 'number'
                ? String(current)
                : props.id
            }
            const cellContent = () =>
              edit ? (
                <Show
                  when={(() => {
                    const session = edit.session()
                    return session?.item.row === props.id &&
                      session.item.column === cell.column.id
                      ? session
                      : undefined
                  })()}
                  keyed
                  fallback={content()}
                >
                  {(session) => (
                    <InlineEditInput
                      edit={edit}
                      session={session}
                      label={`Edit ${columnLabel(cell.column)}`}
                    />
                  )}
                </Show>
              ) : (
                content()
              )
            return (
              <td
                data-column={cell.column.id}
                class="read-only-value"
                title={
                  typeof value() === 'string' ? (value() as string) : undefined
                }
                data-column-alignment={columnAlignment(
                  cell.column,
                  props.columnAlignment,
                  value(),
                )}
              >
                {tree ? (
                  <Show
                    when={
                      cell.column.id === props.table.getVisibleColumns()[0]?.id
                    }
                    fallback={cellContent()}
                  >
                    <tree.Cell tree={tree} id={props.id} label={rowLabel()}>
                      {cellContent()}
                    </tree.Cell>
                  </Show>
                ) : (
                  cellContent()
                )}
              </td>
            )
          }}
        </For>
        {props.trailing?.()}
      </tr>
      {props.detail?.()}
    </tbody>
  )
}
