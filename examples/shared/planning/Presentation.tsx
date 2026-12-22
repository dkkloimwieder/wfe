import { HelpLink, type HelpTarget } from '../workspace/Help'
import { DetailList } from '../workspace/DetailList'
import { createContext, createMemo, useContext, untrack } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { ControlsPane } from '@wfe/components/table/controls-pane'
import type { TableRowDetails } from '@wfe/components/table/details'
import type { TableView } from '@wfe/components/table/views'
import type { NativeColumnDef } from '@wfe/components/table/core'
import type { TableFilterConfig } from '@wfe/components/table/column-filters'
import { localTableViews } from '../controls/tableViewStorage'
import { RecordLink } from '../issue-workflow/RecordLink'
import { RecordFields, type RecordField } from '../workspace/RecordFields'
import {
  WorkspaceTable,
  TableEmptyResults,
  StatusBadge,
} from '../workspace/WorkspaceTable'
import { choices } from '../workspace/values'
import { columnBehavior, sortNumber } from '../workspace/filters'
import {
  display,
  href,
  type ColumnValue,
  type Row,
  type Target,
} from './fields'

export const Navigation = createContext<(path: string) => void>()
export function Link(props: { to: Target; text?: string }) {
  const navigate = useContext(Navigation)
  return (
    <RecordLink
      path={props.to.path}
      id={props.to.id}
      href={href(props.to)}
      text={props.text ?? props.to.label}
      label={props.to.label}
      onOpen={() => navigate(href(props.to))}
    />
  )
}

function cell(field: ColumnValue | undefined) {
  if (!field || field.value === undefined) return '—'
  if (field.to) return <Link to={field.to} text={display(field)} />
  if (field.kind === 'status') return <StatusBadge value={display(field)} />
  if (field.kind === 'date')
    return <time datetime={String(field.value)}>{display(field)}</time>
  if (field.kind === 'text')
    return <span title={display(field)}>{display(field)}</span>
  return display(field)
}

export function Fields(props: {
  title: string
  help: HelpTarget
  fields: ColumnValue[]
}) {
  const fields = () =>
    props.fields
      .filter((f) => f.value !== undefined)
      .map((field): RecordField => [
        field.label,
        display(field),
        field.quantity ? 'end' : 'start',
        field.to ? () => cell(field) : undefined,
      ])
  return (
    <RecordFields
      title={props.title}
      headerAction={<HelpLink title={props.title} to={props.help} />}
      fields={fields()}
    />
  )
}

function columnWidth(field: ColumnValue) {
  if (field.width) return field.width
  const { label } = field
  if (label.length > 19) return '15rem'
  if (label.length > 14) return '12rem'
  if (label.length > 10) return '10rem'
  if (label === 'Site' || label === 'Unit') return '6rem'
  if (label === 'Type' || label === 'ID') return '7rem'
  if (field.kind === 'date' || typeof field.value === 'number') return '8rem'
  if (typeof field.value === 'boolean') return '7rem'
  if (label === 'Item' || label === 'Status') return '9rem'
  return '11rem'
}

export type TableDefaults = {
  sortBy?: string[]
  hidden?: string[]
  omit?: string[]
  widths?: Record<string, string>
  views?: TableView[]
  descending?: string[]
}
const openFirst = (a: unknown, b: unknown) =>
  Number(b === 'Open') - Number(a === 'Open')

function columnsFor(rows: readonly Row[], defaults: TableDefaults) {
  const samples = new Map<string, ColumnValue>()
  const filters = new Map<string, TableFilterConfig>()
  const widths: Record<string, string> = {}
  const alignment: Record<string, 'right'> = {}
  const visibility: Record<string, boolean> = {}
  for (const row of rows)
    for (const field of row.fields) {
      if (samples.get(field.label)?.value === undefined)
        samples.set(field.label, field)
    }
  const columns: NativeColumnDef<Row>[] = []
  for (const [id, field] of samples) {
    if (field.value === undefined || defaults.omit?.includes(id)) continue
    const { kind, value } = field
    const identifier = kind === 'reference' && typeof value === 'number'
    const number = typeof value === 'number' && !identifier
    const read = (row: Row) => {
      const cell = row.fields.find((f) => f.label === id)?.value
      // The table aligns numeric data and numeric aggregations as measures.
      return identifier ? cell?.toString() : cell
    }
    if (typeof value === 'boolean') filters.set(id, { kind: 'boolean' })
    if (kind === 'choice' || kind === 'status') {
      const values = new Set(
        rows.map(read).filter((v): v is string => typeof v === 'string'),
      )
      filters.set(id, { kind: 'multi-select', choices: choices([...values]) })
    }
    columns.push({
      id,
      header: id,
      accessorFn: read,
      // Match the date visible in the field, including runs in another time zone.
      filterAccessorFn:
        kind === 'date'
          ? (row) =>
              row.fields
                .find((f) => f.label === id)
                ?.text?.slice(0, 10)
                .replaceAll('/', '-')
          : undefined,
      ...columnBehavior(
        number ? 'number' : typeof value === 'boolean' ? 'boolean' : kind,
      ),
      ...(identifier ? { sortFn: sortNumber } : {}),
      ...(id === 'Status' && defaults.sortBy?.[0] === id
        ? { sortFn: openFirst }
        : {}),
    })
    if (number) alignment[id] = 'right'
    if (field.hidden || defaults.hidden?.includes(id)) visibility[id] = false
    widths[id] = defaults.widths?.[id] ?? columnWidth(field)
  }
  const sorting = (defaults.sortBy ?? [])
    .filter((id) => columns.some((column) => column.id === id))
    .map((id) => ({ id, desc: defaults.descending?.includes(id) ?? false }))
  return { columns, filters, widths, alignment, visibility, sorting }
}

export function PlanningPane(props: {
  title: string
  help: HelpTarget
  toolbar?: JSX.Element
  children: JSX.Element
}) {
  return (
    <ControlsPane
      class="table-component"
      label={props.title}
      resultsHeader={props.title}
      resultsHeaderAction={<HelpLink title={props.title} to={props.help} />}
      toolbarLayout="nowrap"
      controlsEnabled={false}
      controls={null}
      controlsHeader={props.toolbar}
      footerEnabled={false}
      fill
    >
      {props.children}
    </ControlsPane>
  )
}

export function PlanningTable(props: {
  title: string
  help: HelpTarget
  rows: readonly Row[]
  toolbar?: JSX.Element
  viewId?: string
  schema?: readonly Row[]
  defaults?: TableDefaults
  rowDetails?: TableRowDetails
}) {
  const rows = createMemo(() => props.rows)
  const { columns, filters, widths, alignment, visibility, sorting } = untrack(
    () => columnsFor(props.schema ?? rows(), props.defaults ?? {}),
  )
  const views = localTableViews(
    untrack(() => 'planning-' + (props.viewId ?? props.title)),
    {
      initialViewId: 'all',
      systemViews: [
        {
          id: 'all',
          name: 'All',
          state: { version: 1, columnVisibility: visibility, sorting },
        },
        ...untrack(() => props.defaults?.views ?? []).map((view) => ({
          ...view,
          state: { columnVisibility: visibility, sorting, ...view.state },
        })),
      ],
    },
  )
  return (
    <WorkspaceTable
      title={props.title}
      titleAction={<HelpLink title={props.title} to={props.help} />}
      rows={rows()}
      columns={columns}
      views={views}
      rowDetails={props.rowDetails}
      visibility={visibility}
      defaultSorting={sorting}
      toolbarActions={props.toolbar}
      toolbarLayout="nowrap"
      filter={(column) => filters.get(column.id)}
      columnWidths={widths}
      columnAlignment={alignment}
      clientPagination={{}}
      emptyResults={(state) => (
        <TableEmptyResults
          state={state}
          message={
            state.filtered
              ? 'No records match these filters.'
              : 'No records found.'
          }
        />
      )}
      renderCell={(entry) =>
        cell(
          entry.row.original?.fields.find((f) => f.label === entry.column.id),
        )
      }
    />
  )
}

export function Detail(props: { fields: ColumnValue[]; links?: boolean }) {
  return (
    <DetailList
      lines={props.fields
        .filter((f) => f.value !== undefined)
        .map((field) => ({
          field: field.label,
          text:
            props.links && field.to ? (
              <Link to={field.to} text={display(field)} />
            ) : (
              display(field)
            ),
        }))}
    />
  )
}
