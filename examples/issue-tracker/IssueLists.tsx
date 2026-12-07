import { createMemo, For, Show, untrack } from 'solid-js'
import { Button, EmptyState, SwitchField } from '@wfe/components'
import { ReadOnlyTable } from '@wfe/components/table'
import type {
  NativeColumnDef,
  TableViewList,
  TableViewValue,
} from '@wfe/components/table'
import { localTableViews } from '../shared/controls/tableViewStorage'
import {
  priorityChoices,
  statusChoices,
  TrackerBadge,
  typeChoices,
} from './controls'
import { formatDate } from '../shared/issue-workflow/formatDate'
import {
  FilterSelect,
  RecordLink,
  useTable,
} from '../shared/issue-workflow/RecordTable'
import type { RecordAction } from '../shared/issue-workflow/RecordTable'
import { dateFields } from './store'
import {
  assigneeChoices,
  issueActionGroups,
  peopleChoices,
} from './issueActions'
import {
  ActionPalette,
  ChoiceMenu,
  PropertyPicker,
  RecordContext,
} from '../shared/issue-workflow/Workflow'
import type { Priority, Status } from './store'
import type {
  Filters,
  IssueRow,
  Order,
  Tracker,
  TrackerDocument,
} from './store'

export type IssueCriteria = Filters & {
  order?: Order
  search?: string
  userView?: 'assigned' | 'created'
}
export type ListProps = {
  store: Tracker
  criteria: IssueCriteria
  onCriteria: (criteria: IssueCriteria) => void
  onIssue: RecordAction
}
const issuePresets = [
  { id: 'ready', name: 'Ready to start', criteria: { ready: true } },
  { id: 'blocked', name: 'Blocked', criteria: { blocked: true } },
  {
    id: 'in-progress',
    name: 'In progress',
    criteria: { status: 'in_progress' },
  },
  { id: 'review', name: 'Review', criteria: { status: 'review' } },
  {
    id: 'mine',
    name: 'Assigned to me',
    criteria: { userView: 'assigned', order: 'priority' },
  },
  { id: 'all', name: 'All open', criteria: {} },
  { id: 'unassigned', name: 'Unassigned', criteria: { unassigned: true } },
  { id: 'no-milestone', name: 'No milestone', criteria: { noMilestone: true } },
  { id: 'created', name: 'Created by me', criteria: { userView: 'created' } },
]
const views = localTableViews('issue-tracker-issues', {
  initialViewId: 'mine',
  systemViews: issuePresets.map(({ id, name, criteria }) => ({
    id,
    name,
    state: { version: 1, extraFilters: criteria },
  })),
})

function readCriteria(value: TableViewValue): IssueCriteria {
  if (value === null || typeof value !== 'object' || Array.isArray(value))
    return {}
  const entry = value as Record<string, unknown>
  const text = (key: string) =>
    typeof entry[key] === 'string' ? entry[key] : undefined
  return {
    userView:
      entry.userView === 'assigned' || entry.userView === 'created'
        ? entry.userView
        : undefined,
    createdBy: text('createdBy'),
    noMilestone: entry.noMilestone === true,
    status: text('status'),
    type: text('type'),
    priority: text('priority'),
    assignee: text('assignee'),
    app: text('app'),
    blocks: text('blocks'),
    blockedBy: text('blockedBy'),
    includeClosed: entry.includeClosed === true,
    unassigned: entry.unassigned === true,
    ready: entry.ready === true,
    blocked: entry.blocked === true,
    order: entry.order === 'priority' ? 'priority' : 'manual',
  }
}
function restoreViewSearch(list: TableViewList): TableViewList {
  return {
    ...list,
    views: list.views.map((view) => {
      const extra = view.state.extraFilters
      const search =
        extra && typeof extra === 'object' && 'search' in extra
          ? extra.search
          : undefined
      return typeof search === 'string' && !view.state.globalFilter
        ? { ...view, state: { ...view.state, globalFilter: search } }
        : view
    }),
  }
}
export function filterActive(criteria: IssueCriteria) {
  return Object.entries(criteria).some(
    ([key, value]) => key !== 'order' && key !== 'search' && Boolean(value),
  )
}
export function FiltersPane(
  props: Pick<ListProps, 'store' | 'criteria' | 'onCriteria'> & {
    milestone?: boolean
  },
) {
  const apps = createMemo(() =>
    [...new Set(props.store.issues().flatMap(({ app }) => (app ? [app] : [])))]
      .sort()
      .map((app) => ({ value: app, label: app })),
  )
  const set = <K extends keyof IssueCriteria>(
    key: K,
    value: IssueCriteria[K],
  ) => props.onCriteria({ ...props.criteria, [key]: value })
  const selections = [
    { key: 'status', label: 'Status', choices: () => statusChoices },
    { key: 'type', label: 'Type', choices: () => typeChoices },
    { key: 'priority', label: 'Priority', choices: () => priorityChoices },
    { key: 'assignee', label: 'Assignee', choices: () => peopleChoices },
    { key: 'app', label: 'App', choices: apps },
    { key: 'createdBy', label: 'Created by', choices: () => peopleChoices },
  ] as const
  return (
    <>
      <For each={selections}>
        {(filter) => (
          <Show when={filter.key !== 'type' || !props.milestone}>
            <FilterSelect
              label={filter.label}
              value={
                props.criteria[filter.key] ??
                ((filter.key === 'assignee' &&
                  props.criteria.userView === 'assigned') ||
                (filter.key === 'createdBy' &&
                  props.criteria.userView === 'created')
                  ? props.store.currentUser().id
                  : '')
              }
              choices={[{ value: '', label: 'Any' }, ...filter.choices()]}
              onValueChange={(value) => {
                if (filter.key === 'assignee' || filter.key === 'createdBy')
                  props.onCriteria({
                    ...props.criteria,
                    userView: undefined,
                    [filter.key]: value || undefined,
                  })
                else set(filter.key, value || undefined)
              }}
            />
          </Show>
        )}
      </For>
      <SwitchField
        label="Unassigned"
        checked={Boolean(props.criteria.unassigned)}
        onChange={(value) => set('unassigned', value)}
      />
      <SwitchField
        label="Blocked"
        checked={Boolean(props.criteria.blocked)}
        onChange={(value) => set('blocked', value)}
      />
      <SwitchField
        label="No milestone"
        checked={Boolean(props.criteria.noMilestone)}
        onChange={(value) => set('noMilestone', value)}
      />
      <SwitchField
        label="Include closed"
        checked={Boolean(props.criteria.includeClosed)}
        onChange={(value) => set('includeClosed', value)}
      />
      <Show when={props.criteria.blocks || props.criteria.blockedBy}>
        <p>
          {props.criteria.blocks ? 'Blockers of' : 'Blocked by'}{' '}
          {
            props.store.issue(
              props.criteria.blocks || props.criteria.blockedBy || '',
            )?.number
          }
        </p>
      </Show>
    </>
  )
}
const orderChoices = [
  { value: 'manual', label: 'Manual order' },
  { value: 'priority', label: 'Priority order' },
]
export function OrderPicker(props: Pick<ListProps, 'criteria' | 'onCriteria'>) {
  return (
    <FilterSelect
      label="Order"
      choices={orderChoices}
      value={props.criteria.order ?? 'manual'}
      onValueChange={(order) =>
        props.onCriteria({
          ...props.criteria,
          order: order === 'priority' ? 'priority' : 'manual',
        })
      }
    />
  )
}
const issueColumns: readonly NativeColumnDef<IssueRow>[] = [
  {
    id: 'number',
    accessorKey: 'number',
    header: 'Number',
    enableHiding: false,
  },
  { id: 'title', accessorKey: 'title', header: 'Title', enableHiding: false },
  { id: 'status', accessorKey: 'status', header: 'Status' },
  { id: 'type', accessorKey: 'type', header: 'Type' },
  { id: 'priority', accessorKey: 'priority', header: 'Priority' },
  { id: 'assignee', accessorKey: 'assignee', header: 'Assignee' },
  { id: 'app', accessorKey: 'app', header: 'App' },
  { id: 'parentNumber', accessorKey: 'parentNumber', header: 'Parent' },
  { id: 'openChildren', accessorKey: 'openChildren', header: 'Open children' },
  { id: 'doneChildren', accessorKey: 'doneChildren', header: 'Done children' },
  {
    id: 'cancelledChildren',
    accessorKey: 'cancelledChildren',
    header: 'Cancelled children',
  },
  {
    id: 'unsatisfied',
    accessorKey: 'unsatisfied',
    header: 'Unsatisfied blockers',
  },
  ...Object.entries(dateFields).map(([key, label]) => ({
    id: key,
    accessorKey: key as keyof typeof dateFields,
    header: label,
  })),
  { id: 'position', accessorKey: 'position', header: 'Position' },
  { id: 'revision', accessorKey: 'revision', header: 'Revision' },
]
const progressColumn: NativeColumnDef<IssueRow> = {
  id: 'blockerProgress',
  accessorKey: 'blockerProgress',
  header: 'Blocker progress',
}
const milestoneColumns = [
  ...issueColumns.slice(0, 4),
  progressColumn,
  ...issueColumns.slice(4),
]
const issueWidths = {
  number: '10rem',
  title: '19rem',
  status: '8.5rem',
  type: '7rem',
  priority: '6rem',
  assignee: '10rem',
  app: '7.5rem',
  parentNumber: '7rem',
  openChildren: '8rem',
  doneChildren: '8rem',
  cancelledChildren: '10rem',
  unsatisfied: '11rem',
  scheduledStart: '13.5rem',
  scheduledEnd: '13.5rem',
  actualStart: '13.5rem',
  actualEnd: '13.5rem',
  position: '6rem',
  revision: '6rem',
  blockerProgress: '13rem',
}
const pageSizes = [10, 25, 50]
export function IssueTable(
  props: ListProps & {
    milestone?: boolean
    onSearch: (search: string) => void
    onRefusal: (message: string) => void
  },
) {
  const rows = createMemo(() =>
    props.store.list(
      {
        ...props.criteria,
        ...(props.milestone && { type: 'milestone' }),
        ...(props.criteria.userView === 'assigned' && {
          assignee: props.store.currentUser().id,
        }),
        ...(props.criteria.userView === 'created' && {
          createdBy: props.store.currentUser().id,
        }),
      },
      props.criteria.order ?? 'manual',
    ),
  )
  const table = useTable(
    rows,
    (props.milestone ? milestoneColumns : issueColumns).map((column) => ({
      ...column,
      enableGlobalFilter: column.id === 'number' || column.id === 'title',
    })),
    {
      globalFilterScope: 'all',
      state: {
        get globalFilter() {
          return props.criteria.search ?? ''
        },
      },
      onGlobalFilterChange: (update) =>
        props.onSearch(
          typeof update === 'function'
            ? update(props.criteria.search ?? '')
            : update,
        ),
    },
  )
  const hasDependency = () =>
    Boolean(props.criteria.blocks || props.criteria.blockedBy)
  const viewStorage = {
    ...views.storage,
    async list(signal: AbortSignal) {
      const dependency = untrack(hasDependency)
      const list = restoreViewSearch(await views.storage.list(signal))
      return dependency ? { ...list, defaultId: null } : list
    },
    subscribe(listener: (list: TableViewList) => void) {
      return views.storage.subscribe!((list) =>
        listener(restoreViewSearch(list)),
      )
    },
  }
  function move(id: string, step: -1 | 1) {
    const ids = table.getRowIds()
    const neighbor = ids[ids.indexOf(id) + step]
    if (!neighbor) return
    const result = props.store.move(id, neighbor, step < 0 ? 'before' : 'after')
    props.onRefusal(result.ok ? '' : result.message)
  }
  const selectedIds = () =>
    table.getRowIds().filter((id) => table.state.rowSelection[id])
  const groups = (ids: readonly string[]) =>
    issueActionGroups(props.store, ids, props.onRefusal)
  return (
    <RecordContext
      selector="tr[data-row]"
      id={(row) => row.getAttribute('data-row') ?? undefined}
      groups={(id) => groups([id])}
      onOpen={props.onIssue}
    >
      <ReadOnlyTable
        class="tracker-issues-table"
        table={table}
        title={props.milestone ? 'Milestones' : 'Issues'}
        selection
        rowSelection={{
          get selected() {
            return table.state.rowSelection
          },
          onChange: (next) => table.setRowSelection(next),
          selectAll: 'page',
        }}
        messages={{
          selectRow: (id) => `Select ${props.store.issue(id)?.number ?? id}`,
        }}
        bulkActions={
          <Show when={selectedIds().length}>
            <For each={groups(selectedIds())}>
              {(group) => (
                <ChoiceMenu
                  label={group.label}
                  choices={group.choices}
                  onChange={group.run}
                >
                  {group.label}
                </ChoiceMenu>
              )}
            </For>
            <ActionPalette
              label="Selected issue commands"
              groups={groups(selectedIds())}
            />
          </Show>
        }
        fill
        toolbarLayout="wrap"
        minWidth={props.milestone ? '156rem' : '143rem'}
        columnWidths={issueWidths}
        cellWrap="normal"
        controlsPlacement="left"
        defaultControlsCollapsed
        refreshEnabled={false}
        filterMode="live"
        clientPagination={{
          pageSizes,
          get resetKey() {
            return props.criteria
          },
        }}
        controls={{
          sorting: false,
          filtering: false,
          grouping: false,
        }}
        search={{ label: 'Search issues', placeholder: 'Number or title' }}
        extraFilters={
          <>
            <FiltersPane
              store={props.store}
              criteria={props.criteria}
              onCriteria={props.onCriteria}
              milestone={props.milestone}
            />
            <OrderPicker
              criteria={props.criteria}
              onCriteria={props.onCriteria}
            />
          </>
        }
        filtersActive={filterActive(
          props.milestone
            ? props.criteria
            : {
                ...props.criteria,
                includeClosed: !props.criteria.includeClosed,
              },
        )}
        onClearFilters={() =>
          props.onCriteria({
            order: props.criteria.order,
            includeClosed: !props.milestone,
          })
        }
        views={
          props.milestone
            ? undefined
            : {
                ...views,
                storage: viewStorage,
                get initialViewId() {
                  return hasDependency()
                    ? undefined
                    : props.criteria.userView === 'assigned'
                      ? views.initialViewId
                      : undefined
                },
                extraFilters: {
                  capture: () => readCriteria(props.criteria),
                  normalize: readCriteria,
                  restore: (value) =>
                    props.onCriteria({
                      ...readCriteria(value),
                      search: props.criteria.search,
                    }),
                },
              }
        }
        emptyResults={({ filtered, clearFilters }) => (
          <EmptyState>
            No issues match these filters.
            <Show when={filtered}>
              <Button onClick={clearFilters}>Clear filters</Button>
            </Show>
          </EmptyState>
        )}
        rowActions={(row) => {
          if (props.criteria.order === 'priority') return
          const ids = table.getRowIds()
          const index = ids.indexOf(row.id)
          return [
            {
              label: 'Move up',
              disabled: index <= 0,
              onSelect: () => move(row.id, -1),
            },
            {
              label: 'Move down',
              disabled: index < 0 || index === ids.length - 1,
              onSelect: () => move(row.id, 1),
            },
          ]
        }}
        renderCell={(cell) => {
          const value = () => cell.getValue()
          const column = cell.column.id
          if (column === 'number')
            return (
              <RecordLink
                path="issues"
                id={cell.row.id}
                label={cell.row.original?.title ?? String(value())}
                text={String(value())}
                onOpen={props.onIssue}
              />
            )
          if (column === 'type')
            return <TrackerBadge kind="type" code={String(value())} />
          if (
            column === 'status' ||
            column === 'priority' ||
            column === 'assignee'
          ) {
            const options =
              column === 'status'
                ? statusChoices
                : column === 'priority'
                  ? priorityChoices
                  : assigneeChoices
            const label = column[0]!.toUpperCase() + column.slice(1)
            return (
              <div class="record-cell-refusal">
                <PropertyPicker
                  label={label}
                  choices={options}
                  value={String(value())}
                  display={
                    column === 'assignee' ? undefined : (
                      <TrackerBadge kind={column} code={String(value())} />
                    )
                  }
                  save={(next) => {
                    const issue = props.store.issue(cell.row.id)
                    if (!issue)
                      return {
                        ok: false,
                        message: 'The issue could not be found.',
                      }
                    const patch =
                      column === 'status'
                        ? { status: next as Status }
                        : column === 'priority'
                          ? { priority: next as Priority }
                          : { assignee: next }
                    return props.store.editIssue(
                      issue.id,
                      issue.revision,
                      patch,
                    )
                  }}
                />
              </div>
            )
          }
          if (Object.hasOwn(dateFields, column))
            return <>{formatDate(String(value()))}</>
          return <>{value() === '' ? '—' : String(value())}</>
        }}
      />
    </RecordContext>
  )
}

const documentColumns: readonly NativeColumnDef<TrackerDocument>[] = [
  { id: 'title', accessorKey: 'title', header: 'Title', enableHiding: false },
  {
    id: 'archived',
    accessorKey: 'archived',
    header: 'State',
    enableGlobalFilter: false,
  },
  {
    id: 'updatedAt',
    accessorKey: 'updatedAt',
    header: 'Updated',
    enableGlobalFilter: false,
  },
]
export function DocumentsTable(props: {
  store: Tracker
  archived: boolean
  onArchived: (archived: boolean) => void
  onDocument: RecordAction
}) {
  const rows = createMemo(() =>
    props.store
      .documents()
      .filter((doc) => props.archived || !doc.archived)
      .sort(
        (first, second) =>
          first.title.localeCompare(second.title) ||
          first.id.localeCompare(second.id),
      ),
  )
  const table = useTable(rows, documentColumns)
  return (
    <ReadOnlyTable
      class="tracker-documents-table"
      table={table}
      title="Documents"
      selection
      fill
      toolbarLayout="wrap"
      minWidth="42rem"
      columnWidths={{ title: '24rem', archived: '8rem', updatedAt: '13.5rem' }}
      defaultControlsCollapsed
      clientPagination={{ pageSizes }}
      controls={{ filtering: false, sorting: false, grouping: false }}
      filterMode="live"
      search={{ label: 'Search document titles' }}
      filtersActive={props.archived}
      onClearFilters={() => props.onArchived(false)}
      extraFilters={
        <SwitchField
          label="Include archived"
          checked={props.archived}
          onChange={props.onArchived}
        />
      }
      emptyResults={() => <EmptyState>No matching documents</EmptyState>}
      renderCell={(cell) => {
        if (cell.column.id === 'title')
          return (
            <RecordLink
              path="documents"
              id={cell.row.id}
              label={String(cell.getValue())}
              text={String(cell.getValue())}
              onOpen={props.onDocument}
            />
          )
        if (cell.column.id === 'updatedAt')
          return <>{formatDate(String(cell.getValue()))}</>
        return <>{cell.getValue() ? 'Archived' : 'Active'}</>
      }}
    />
  )
}
