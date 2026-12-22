import type { JSX } from '@solidjs/web'
import { createMemo, untrack } from 'solid-js'
import { Button, EmptyState } from '@wfe/components'
import { ReadOnlyTable } from '@wfe/components/table'
import type { NativeColumnDef, TableViewValue } from '@wfe/components/table'
import { localTableViews } from '../controls/tableViewStorage'
import { formatDate } from './formatDate'
import { FilterSelect, RecordLink, useTable } from './RecordTable'
import type { RecordAction } from './RecordTable'

export type ActivityRow = {
  id: string
  issue: string
  issueLabel: string
  issueTitle: string
  time: string
  person: string
  field: string
  oldValue: string
  newValue: string
}
const columns: readonly NativeColumnDef<ActivityRow>[] = [
  { id: 'time', header: 'Time', accessorKey: 'time' },
  { id: 'issue', header: 'Issue', accessorKey: 'issueLabel' },
  { id: 'person', header: 'Person', accessorKey: 'person' },
  {
    id: 'field',
    header: 'Field',
    accessorKey: 'field',
    filterFn: (value, filter) =>
      Boolean(
        filter &&
        typeof filter === 'object' &&
        'values' in filter &&
        Array.isArray(filter.values) &&
        filter.values.some((entry: unknown) => entry === value),
      ),
  },
  { id: 'oldValue', header: 'Old value', accessorKey: 'oldValue' },
  { id: 'newValue', header: 'New value', accessorKey: 'newValue' },
]
const viewState = (value: TableViewValue) => {
  const entry =
    value && typeof value === 'object' && 'issue' in value ? value.issue : ''
  return { issue: typeof entry === 'string' ? entry : '' }
}

export function ActivityTable(props: {
  toolbarActions?: JSX.Element
  rows: readonly ActivityRow[]
  issue: string
  issues: readonly { value: string; label: string }[]
  viewKey: string
  onFilter: (id: string) => void
  onIssue: RecordAction
  issueHref?: (id: string) => string
}) {
  const rows = createMemo(() =>
    props.rows.filter((row) => !props.issue || row.issue === props.issue),
  )
  const table = useTable(rows, columns)
  const views = localTableViews(props.viewKey, {
    systemViews: [
      { id: 'all', name: 'All changes', state: { version: 1 } },
      {
        id: 'assignments',
        name: 'Assignments',
        state: {
          version: 1,
          columnFilters: [
            { id: 'field', value: { operator: 'in', values: ['Assignee'] } },
          ],
        },
      },
    ],
  })
  const filteredOnEntry = untrack(() => Boolean(props.issue))
  return (
    <ReadOnlyTable
      toolbarActions={props.toolbarActions}
      table={table}
      title="Activity"
      fill
      toolbarLayout="wrap"
      columnWidths={{
        time: '13.5rem',
        issue: '12rem',
        person: '10rem',
        field: '11rem',
        oldValue: '18rem',
        newValue: '18rem',
      }}
      minWidth="82.5rem"
      cellWrap="ellipsis"
      controlsPlacement="left"
      defaultControlsCollapsed
      refreshEnabled={false}
      filterMode="live"
      clientPagination={{
        get resetKey() {
          return props.issue
        },
      }}
      controls={{ sorting: false, grouping: false }}
      filterable={(column) => column.id === 'field'}
      filter={(column) =>
        column.id === 'field'
          ? {
              kind: 'select',
              choices: [...new Set(props.rows.map(({ field }) => field))]
                .sort()
                .map((value) => ({ value, label: value })),
            }
          : undefined
      }
      search={{ label: 'Search activity' }}
      extraFilters={
        <FilterSelect
          label="Issue"
          value={props.issue}
          choices={[{ value: '', label: 'Any issue' }, ...props.issues]}
          onValueChange={props.onFilter}
        />
      }
      filtersActive={Boolean(props.issue)}
      onClearFilters={() => props.onFilter('')}
      views={{
        ...views,
        storage: {
          ...views.storage,
          async list(signal) {
            const list = await views.storage.list(signal)
            return filteredOnEntry ? { ...list, defaultId: null } : list
          },
        },
        initialViewId: filteredOnEntry ? undefined : 'all',
        extraFilters: {
          capture: () => ({ issue: props.issue }),
          normalize: viewState,
          restore: (value) => props.onFilter(viewState(value).issue),
        },
      }}
      emptyResults={({ filtered, clearFilters }) => (
        <EmptyState>
          No activity matches these filters.
          {filtered && <Button onClick={clearFilters}>Clear filters</Button>}
        </EmptyState>
      )}
      renderCell={(cell) => {
        const row = () => cell.row.original!
        if (cell.column.id === 'issue')
          return (
            <RecordLink
              path="issues"
              id={row().issue}
              label={row().issueTitle}
              text={row().issueLabel}
              href={props.issueHref?.(row().issue)}
              onOpen={props.onIssue}
            />
          )
        const value = () => String(cell.getValue() ?? '')
        if (cell.column.id === 'time')
          return <time datetime={value()}>{formatDate(value())}</time>
        return <>{value() || '—'}</>
      }}
    />
  )
}
