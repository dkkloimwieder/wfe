import {
  createContext,
  createMemo,
  createSignal,
  For,
  onCleanup,
  Show,
  untrack,
  useContext,
} from 'solid-js'
import type { JSX } from '@solidjs/web'
import { AlertDialog } from '@wfe/components/alert-dialog'
import {
  Chart,
  ChartLegend,
  chartColors,
  createSeriesVisibility,
  defineChart,
  lineY,
  recordTooltip,
  scaleLinear,
  scaleTime,
  seriesLegendItems,
} from '@wfe/components/chart'
import { DashboardPanel } from '@wfe/components/dashboard'
import { Badge, EmptyState } from '@wfe/components/display'
import { Field, FieldError, Input, Label } from '@wfe/components/fields'
import { FormActions, FormGrid } from '@wfe/components/form-layout'
import { SelectField } from '@wfe/components/select'
import { Tabs } from '@wfe/components/tabs'
import type { NativeColumnDef } from '@wfe/components/table/core'
import type { TableFilterConfig } from '@wfe/components/table/column-filters'
import type { TableRowDetails } from '@wfe/components/table/details'
import type { TablePaginationProps } from '@wfe/components/table/client-pagination'
import { localTableViews } from '../shared/controls/tableViewStorage'
import { RecordLink } from '../shared/issue-workflow/RecordLink'
import { formatDate } from '../shared/issue-workflow/formatDate'
import { columnBehavior } from '../shared/workspace/filters'
import {
  RecordFields,
  type RecordField,
} from '../shared/workspace/RecordFields'
import { choices } from '../shared/workspace/values'
import {
  TableEmptyResults,
  WorkspaceTable,
} from '../shared/workspace/WorkspaceTable'
import { appsOf, ranges, type Role, type Sample } from './data'
import type { Route } from './route'

export const Navigation = createContext<(path: string) => void>()
export const useNavigate = () => useContext(Navigation)

export type PageProps = { route: Route }

export const allApps = 'All applications'
/** The active role and the application filter of the open environment. */
export const Session = createContext<{
  guard: (dirty: () => boolean) => () => void
  route: () => Route
  role: () => Role
  app: () => string
  setApp: (app: string) => void
}>()
export const useSession = () => useContext(Session)

export function useNarrow() {
  const media = window.matchMedia('(max-width: 42em)')
  const [narrow, setNarrow] = createSignal(media.matches)
  const resize = () => setNarrow(media.matches)
  media.addEventListener('change', resize)
  onCleanup(() => media.removeEventListener('change', resize))
  return narrow
}

export function protectEdits(dirty: () => boolean) {
  onCleanup(useSession().guard(dirty))
  function leave(event: BeforeUnloadEvent) {
    if (dirty()) {
      event.preventDefault()
      event.returnValue = true
    }
  }
  window.addEventListener('beforeunload', leave)
  onCleanup(() => window.removeEventListener('beforeunload', leave))
}

export function AppSelect(props: { project?: string }) {
  const session = useSession()
  return (
    <SelectField
      label="Application"
      choices={choices([allApps, ...appsOf(props.project)])}
      value={session.app()}
      onValueChange={session.setApp}
    />
  )
}

export function Go(props: {
  to: string
  text: string
  label?: string
  variant?: 'ghost' | 'outline'
}) {
  const navigate = useNavigate()
  return (
    <RecordLink
      path=""
      id=""
      href={props.to}
      text={props.text}
      label={props.label ?? props.text.replace(/^Open /, '')}
      variant={props.variant}
      onOpen={() => navigate(props.to)}
    />
  )
}

const tones: Record<string, 'success' | 'warning' | 'error'> = {}
for (const value of [
  'Healthy',
  'Active',
  'Live',
  'Completed',
  'Reachable',
  'OK',
])
  tones[value] = 'success'
for (const value of [
  'Lagging',
  'Running',
  'No credential',
  'Idle in transaction',
  'Warning',
  'warn',
])
  tones[value] = 'warning'
for (const value of ['Degraded', 'Failed', 'Refused', 'Error', 'error'])
  tones[value] = 'error'
export function Status(props: { value: string }) {
  return <Badge tone={tones[props.value] ?? 'neutral'}>{props.value}</Badge>
}

export type Col<Row> = {
  id: string
  /** The heading, when it differs from the ID. */
  label?: string
  value: (row: Row) => string | number | boolean | undefined
  kind?: 'text' | 'choice' | 'status' | 'number' | 'date' | 'reference'
  width?: string
  hidden?: boolean
  render?: (row: Row) => JSX.Element
}

/** The shared application table with columns declared in one place. */
export function List<Row extends { id: string }>(props: {
  title: string
  viewId?: string
  remember?: boolean
  rows: readonly Row[]
  columns: readonly Col<Row>[]
  sort?: readonly { id: string; desc: boolean }[]
  toolbar?: JSX.Element
  details?: TableRowDetails
  empty?: string
  /** Pages that the server returns. Without it, the table pages its rows. */
  pagination?: TablePaginationProps
}) {
  const source = untrack(() => props.columns)
  const byId = new Map(source.map((column) => [column.id, column]))
  const filters = createMemo(
    () =>
      new Map(
        source
          .filter((c) => c.kind === 'choice' || c.kind === 'status')
          .map((column): [string, TableFilterConfig] => [
            column.id,
            {
              kind: 'multi-select',
              choices: choices([
                ...new Set(
                  props.rows
                    .map(column.value)
                    .filter((v): v is string => typeof v === 'string'),
                ),
              ]),
            },
          ]),
      ),
  )
  const columns = source.map((column): NativeColumnDef<Row> => ({
    id: column.id,
    header: column.label ?? column.id,
    accessorFn: column.value,
    ...columnBehavior(column.kind ?? 'text'),
  }))
  const visibility = Object.fromEntries(
    source.filter((c) => c.hidden).map((c) => [c.id, false]),
  )
  const sorting = [...(untrack(() => props.sort) ?? [])]
  const pagination = untrack(() => props.pagination)
  // The application pages the rows, so the table cannot sort or filter them.
  const query = pagination && {
    get sourceRows() {
      return props.rows
    },
    pagination,
    criteria: { globalFilter: '', columnFilters: [] },
    onApply: () => {},
    sorting: [],
    onSort: () => {},
    sortable: () => false,
    filterable: () => false,
  }
  const session = useSession()
  const key = untrack(() => {
    const { env, project } = session.route()
    return [
      'console',
      session.role(),
      env,
      project,
      props.viewId ?? props.title,
    ].join('/')
  })
  const views = localTableViews(key, {
    initialViewId: 'all',
    systemViews: [
      {
        id: 'all',
        name: 'All',
        state: { version: 1, columnVisibility: visibility, sorting },
      },
    ],
  })
  const narrow = useNarrow()
  return (
    <div class="console-stack">
      <Show when={narrow() && props.toolbar}>
        {(actions) => (
          <div class="console-filters console-strip">{actions()}</div>
        )}
      </Show>
      <div class="console-fill">
        <WorkspaceTable
          title={props.title}
          rows={props.rows}
          columns={columns}
          views={views}
          historyKey={props.remember ? key : undefined}
          visibility={visibility}
          defaultSorting={sorting}
          toolbarActions={narrow() ? undefined : props.toolbar}
          toolbarLayout="wrap"
          rowDetails={props.details}
          filter={(column) => filters().get(column.id)}
          columnWidths={Object.fromEntries(
            source.map((c) => [
              c.id,
              c.kind === 'date' ? '14rem' : (c.width ?? '10rem'),
            ]),
          )}
          columnAlignment={Object.fromEntries(
            source
              .filter((c) => c.kind === 'number')
              .map((c) => [c.id, 'right']),
          )}
          clientPagination={pagination ? undefined : {}}
          query={query}
          emptyResults={(state) => (
            <TableEmptyResults
              state={state}
              message={
                state.filtered
                  ? 'No records match these filters.'
                  : (props.empty ?? 'No records found.')
              }
            />
          )}
          renderCell={(entry) => {
            const row = entry.row.original
            const column = byId.get(entry.column.id)
            if (!row || !column) return '—'
            if (column.render) return column.render(row)
            const value = column.value(row)
            if (value === undefined || value === '') return '—'
            if (column.kind === 'status')
              return <Status value={String(value)} />
            if (column.kind === 'date')
              return (
                <time datetime={String(value)}>
                  {formatDate(String(value))}
                </time>
              )
            if (typeof value === 'number') return value.toLocaleString('en-US')
            return <span title={String(value)}>{String(value)}</span>
          }}
        />
      </div>
    </div>
  )
}

/** Gives a table on a scrolling page the height of its rows. */
export function Fit(props: { rows: number; children: JSX.Element }) {
  return (
    <div
      class="console-table"
      style={{
        height: Math.max(14, Math.min(28, 7 + props.rows * 2.05)) + 'rem',
      }}
    >
      {props.children}
    </div>
  )
}

/** A strip of controls or tiles above one region that fills the page. */
export function Stack(props: { top: JSX.Element; children: JSX.Element }) {
  return (
    <div class="console-stack">
      <div class="console-strip">{props.top}</div>
      <div class="console-fill">{props.children}</div>
    </div>
  )
}

type RecordTab = { label: string; render: () => JSX.Element }
export function RecordPage(props: {
  title: string
  sections: readonly { title: string; fields: readonly RecordField[] }[]
  tabs?: readonly RecordTab[]
  actions?: JSX.Element
  notice?: JSX.Element
}) {
  return (
    <DashboardPanel flush>
      <Tabs fill data-form-panels="" defaultValue="Details" panelMount="active">
        <Tabs.List end={props.actions} aria-label={props.title + ' sections'}>
          <Tabs.Trigger value="Details">Details</Tabs.Trigger>
          <For each={props.tabs}>
            {(tab) => (
              <Tabs.Trigger value={tab.label}>{tab.label}</Tabs.Trigger>
            )}
          </For>
        </Tabs.List>
        <Tabs.Content value="Details">
          <FormGrid spacing="sections">
            {props.notice}
            <For each={props.sections}>
              {(section) => (
                <RecordFields title={section.title} fields={section.fields} />
              )}
            </For>
          </FormGrid>
        </Tabs.Content>
        <For each={props.tabs}>
          {(tab) => (
            <Tabs.Content value={tab.label} padding="none">
              {tab.render()}
            </Tabs.Content>
          )}
        </For>
      </Tabs>
    </DashboardPanel>
  )
}

/** Confirms one named effect. Production asks for the typed target name. */
export function Confirm(props: {
  open: boolean
  onClose: () => void
  title: string
  children: JSX.Element
  action: string
  typed?: string
  onConfirm: () => void
}) {
  const [text, setText] = createSignal('')
  const mismatch = () => props.typed !== undefined && text() !== props.typed
  const close = () => {
    setText('')
    props.onClose()
  }
  return (
    <AlertDialog
      open={props.open}
      onOpenChange={(open) => {
        if (!open) close()
      }}
    >
      <AlertDialog.Portal>
        <AlertDialog.Overlay />
        <AlertDialog.Content>
          <AlertDialog.Title>{props.title}</AlertDialog.Title>
          <AlertDialog.Description>{props.children}</AlertDialog.Description>
          <Show when={props.typed}>
            <Field invalid={Boolean(text()) && mismatch()}>
              <Label>Confirmation</Label>
              <p>
                Type <code>{props.typed}</code> to continue.
              </p>
              <Input value={text()} onValueChange={setText} />
              <FieldError>Enter {props.typed}.</FieldError>
            </Field>
          </Show>
          <FormActions>
            <AlertDialog.Cancel>Cancel</AlertDialog.Cancel>
            <AlertDialog.Action
              disabled={mismatch()}
              onClick={() => {
                props.onConfirm()
                close()
              }}
            >
              {props.action}
            </AlertDialog.Action>
          </FormActions>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog>
  )
}

export function RangeSelect(props: {
  value: string
  onChange: (value: string) => void
}) {
  return (
    <SelectField
      label="Time range"
      choices={ranges}
      value={props.value}
      onValueChange={props.onChange}
    />
  )
}

type TrendSeries = { label: string; samples: Sample[]; error?: boolean }
export function Trend(props: {
  title: string
  unit: string
  series: readonly TrendSeries[]
  height?: number
}) {
  const names = untrack(() => props.series.map((entry) => entry.label))
  const visibility = createSeriesVisibility<string>(names)
  const items = createMemo(() =>
    seriesLegendItems(names, 'line').map((item, index) => ({
      ...item,
      color: props.series[index]?.error ? chartColors.status.error : item.color,
      visible: visibility.isVisible(item.id),
    })),
  )
  const hasData = () =>
    props.series.some((entry) => entry.samples.some((s) => s.value !== 0))
  const definition = createMemo(() =>
    defineChart({
      marks: props.series
        .filter((entry) => visibility.isVisible(entry.label))
        .map((entry) =>
          lineY(
            entry.samples.map((sample) => ({ ...sample, name: entry.label })),
            { id: entry.label, key: 'key', x: 'time', y: 'value', z: 'name' },
          ),
        ),
      color: { domain: names, range: items().map((item) => item.color) },
      scales: {
        x: {
          scale: scaleTime,
          axis: timeAxis,
        },
        y: { scale: scaleLinear },
      },
      tooltip: recordTooltip(
        (row: Sample & { name: string }) => stamp(row.time.getTime()),
        [
          {
            label: (row) => row.name,
            value: (row) => Number(row.value.toFixed(2)),
            unit: props.unit,
          },
        ],
      ),
    }),
  )
  return (
    <DashboardPanel
      title={props.title}
      titleAs="h2"
      headerEnd={
        names.length === 1 ? names[0] + ' · ' + props.unit : props.unit
      }
    >
      <Show when={hasData()} fallback={<EmptyState>No data</EmptyState>}>
        <Show
          when={items().some((item) => item.visible)}
          fallback={<EmptyState>All series are hidden.</EmptyState>}
        >
          <Chart
            definition={definition()}
            ariaLabel={props.title}
            highlightSeries={visibility.highlighted()}
            height={props.height ?? 200}
            initialWidth={320}
          />
        </Show>
        <ChartLegend
          label={props.title + ' series'}
          items={items()}
          onVisibilityChange={visibility.setVisible}
          onHighlightChange={visibility.setHighlighted}
        />
      </Show>
    </DashboardPanel>
  )
}

export const duration = (ms: number) =>
  ms >= 60_000
    ? (ms / 60_000).toFixed(1) + ' min'
    : ms >= 1000
      ? (ms / 1000).toFixed(2) + ' s'
      : ms.toFixed(ms < 10 ? 1 : 0) + ' ms'
export const percent = (value: number) => (value * 100).toFixed(2) + '%'
export const stamp = (at: number) => formatDate(new Date(at).toISOString())
export const timeAxis = {
  ticks: { count: 5, format: (value: Date) => stamp(value.getTime()) },
  tickLabels: { thin: true },
}
