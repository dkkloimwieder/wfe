import { createEffect, createMemo, createSignal, For, Show } from 'solid-js'
import {
  Button,
  ButtonLink,
  EmptyState,
  Meter,
  SelectField,
} from '@wfe/components'
import {
  createRecordNavigation,
  recordState,
} from '../../shared/navigation/recordNavigation'
import type { CalendarRange } from '@wfe/components'
import { DashboardGrid, DashboardPanel } from '@wfe/components/layout'
import type { NativeColumnDef, TableViewValue } from '@wfe/components/table'
import { localTableViews } from '../../shared/controls/tableViewStorage'
import {
  blockCellText,
  blockSectionHash,
  BlockDate,
  BlockDateRange,
  BlockNavigation,
  BlockShell,
  BlockStatus,
  BlockTable,
  createBlockTable,
  viewChoice,
  viewFields,
  viewRange,
} from './blocksParts'
import {
  buildTicketDetail,
  choicesFor,
  inDateRange,
  initialTickets,
  tenants,
  ticketAgent,
  ticketAssignees,
  ticketChannels,
  ticketIsResolved,
  ticketPriorities,
  ticketSlaState,
  ticketSnapshot,
  ticketStatuses,
} from './blocksData'
import type { Ticket } from './blocksData'
import { ActivityTable } from '../../shared/issue-workflow/Activity'
import type { ActivityRow } from '../../shared/issue-workflow/Activity'
import {
  ActionPalette,
  ChoiceMenu,
  CurrentPerson,
  CreateDialog,
  PropertyPicker,
  RecordContext,
} from '../../shared/issue-workflow/Workflow'
import { createIssueImageUploads } from './issueImageUploads'
import {
  defaultAcceptance,
  defaultDescription,
  ticketActionGroups,
  ticketProperty,
  TicketDetailView,
  TicketSheet,
} from './BlocksIssueTrackerDetail'
import type {
  TicketActivityChange,
  TicketPatch,
} from './BlocksIssueTrackerDetail'

export const supportTableSections = ['Tickets', 'Activity', 'Feedback'] as const
const [ticketsSection, activitySection, feedbackSection] = supportTableSections
const satisfactionSection = 'Customer satisfaction'
export const supportSections = [
  ...supportTableSections,
  satisfactionSection,
] as const
const queueViews = localTableViews('ticket-queue', {
  initialViewId: 'queue-my-open',
  systemViews: [
    {
      id: 'queue-my-open',
      name: 'Assigned to me',
      state: {
        version: 1,
        extraFilters: { scope: 'Active tickets', userView: 'assigned' },
      },
    },
    {
      id: 'queue-all',
      name: 'All open',
      state: { version: 1, extraFilters: { scope: 'Active tickets' } },
    },
    {
      id: 'queue-unassigned',
      name: 'Unassigned',
      state: {
        version: 1,
        extraFilters: {
          scope: 'Active tickets',
          filters: { assignee: 'Unassigned' },
        },
      },
    },
    {
      id: 'queue-risk',
      name: 'SLA at risk',
      state: { version: 1, extraFilters: { scope: 'SLA at risk' } },
    },
    {
      id: 'queue-waiting',
      name: 'Waiting on customer',
      state: {
        version: 1,
        extraFilters: { filters: { status: 'Pending customer' } },
      },
    },
    {
      id: 'queue-created',
      name: 'Created by me',
      state: { version: 1, extraFilters: { userView: 'created' } },
    },
  ],
})
const supportPeople = ticketAssignees
  .filter((name) => name !== 'Unassigned')
  .map((name) => ({ id: name, name }))
const seedTickets = new Map(initialTickets.map((ticket) => [ticket.id, ticket]))
const seedHistory: ActivityRow[] = initialTickets
  .map((ticket) => ({
    id: ticket.id,
    issue: ticket.id,
    issueLabel: ticket.id,
    issueTitle: ticket.id,
    time: ticket.created,
    person: ticket.contact,
    field: 'Created',
    oldValue: '',
    newValue: ticket.subject,
  }))
  .sort((a, b) => b.time.localeCompare(a.time))
const queueScopes = ['All tickets', 'Active tickets', 'SLA at risk'] as const
const queueFilters = [
  {
    key: 'status',
    label: 'Status',
    choices: ['All statuses', ...ticketStatuses],
  },
  {
    key: 'priority',
    label: 'Priority',
    choices: ['All priorities', ...ticketPriorities],
  },
  {
    key: 'channel',
    label: 'Channel',
    choices: ['All channels', ...ticketChannels],
  },
  {
    key: 'assignee',
    label: 'Assignee',
    choices: ['All assignees', ...ticketAssignees],
  },
  {
    key: 'tenant',
    label: 'Tenant',
    choices: ['All tenants', ...tenants.map(({ name }) => name)],
  },
] as const
type QueueFilter = (typeof queueFilters)[number]['key']
type QueueUserView = 'assigned' | 'created' | ''

const ticketColumns: readonly NativeColumnDef<Ticket>[] = [
  { id: 'id', header: 'ID', accessorKey: 'id', enableHiding: false },
  { id: 'subject', header: 'Subject', accessorKey: 'subject' },
  {
    id: 'customer',
    header: 'Customer',
    accessorFn: ({ customer, contact }) => `${customer} / ${contact}`,
  },
  { id: 'tenant', header: 'Tenant', accessorKey: 'tenant' },
  { id: 'status', header: 'Status', accessorKey: 'status' },
  { id: 'priority', header: 'Priority', accessorKey: 'priority' },
  { id: 'slaDue', header: 'SLA due', accessorKey: 'slaDue' },
  { id: 'channel', header: 'Channel', accessorKey: 'channel' },
  { id: 'assignee', header: 'Assignee', accessorKey: 'assignee' },
  { id: 'lastResponse', header: 'Last response', accessorKey: 'lastResponse' },
  { id: 'updated', header: 'Updated', accessorKey: 'updated' },
]
const ticketColumnWidths = {
  id: '9rem',
  subject: '13rem',
  customer: '9rem',
  tenant: '7.5rem',
  status: '9.5rem',
  priority: '7.5rem',
  slaDue: '8.5rem',
  channel: '7.5rem',
  assignee: '8rem',
  lastResponse: '10rem',
  updated: '8.5rem',
}

function queueViewFilters(value: TableViewValue) {
  const stored = viewFields(value)
  const filters = viewFields(stored.filters ?? null)
  const userView: QueueUserView =
    stored.userView === 'assigned' || stored.userView === 'created'
      ? stored.userView
      : ''
  return {
    scope: viewChoice(stored.scope, queueScopes) ?? queueScopes[0],
    userView,
    filters: Object.fromEntries(
      queueFilters.flatMap(({ key, choices }) => {
        const choice = viewChoice(filters[key], choices.slice(1))
        return choice ? [[key, choice]] : []
      }),
    ),
    range: viewRange(stored.range),
  }
}

export function BlocksIssueTracker(props: {
  contentOnly?: boolean
  visible?: boolean
  section?: string
  onActivityLocation?: (url: URL) => void
}) {
  const [section, setSection] = createSignal<string>(ticketsSection)

  const [data, setData] = createSignal({
    tickets: initialTickets,
    activity: new Map<string, TicketActivityChange>(),
    now: ticketSnapshot,
    history: seedHistory,
    creators: new Map<string, string>(),
  })
  const [person, setPerson] = createSignal<string>(ticketAgent)
  const [userView, setUserView] = createSignal<'assigned' | 'created' | ''>(
    'assigned',
  )
  const [scope, setScope] = createSignal<string>('Active tickets')
  const [creating, setCreating] = createSignal(false)
  const [activityPage, setActivityPage] = createSignal(0)
  let nextTicket = 0
  const [filters, setFilters] = createSignal<
    Partial<Record<QueueFilter, string>>
  >({})
  const [range, setRange] = createSignal<CalendarRange>()
  function readTicketLocation() {
    if (typeof window === 'undefined')
      return { id: null, page: false, activity: null }
    const url = new URL(location.href)
    return {
      id: url.searchParams.get('ticket'),
      page: url.searchParams.get('ticketView') === 'page',
      activity: url.searchParams.get('ticketActivity'),
    }
  }
  const [ticketLocation, setTicketLocation] = createSignal(readTicketLocation())
  const activeSection = () =>
    props.section ??
    (ticketLocation().activity !== null ? activitySection : section())
  const navigation = createRecordNavigation(() =>
    setTicketLocation(readTicketLocation()),
  )
  const activeTicket = createMemo(() =>
    data().tickets.find(({ id }) => id === ticketLocation().id),
  )
  const pageId = () => ticketLocation().page && activeTicket()?.id
  const [uploadFails, setUploadFails] = createSignal(false)
  const images = createIssueImageUploads(uploadFails, (id, file) => {
    const ticket = data().tickets.find((entry) => entry.id === id)
    if (!ticket) return
    const row = activityRow(ticket, now(), 'Attachment', '', file.name)
    setData((current) => ({ ...current, history: [row, ...current.history] }))
  })
  const started = Date.now()
  const sampleTime = Date.parse(ticketSnapshot)
  let ticketTrigger: HTMLElement | undefined
  let ticketTable: HTMLElement | null | undefined

  const filtered = createMemo(() =>
    data().tickets.filter(
      (ticket) =>
        (scope() === 'All tickets' ||
          (!ticketIsResolved(ticket.status) &&
            (scope() === 'Active tickets' ||
              ticketSlaState(ticket, data().now) !== 'On track'))) &&
        (userView() !== 'assigned' || ticket.assignee === person()) &&
        (userView() !== 'created' ||
          data().creators.get(ticket.id) === person()) &&
        queueFilters.every(
          ({ key }) => !filters()[key] || filters()[key] === ticket[key],
        ) &&
        inDateRange(ticket.updated, range()),
    ),
  )
  const table = createBlockTable(filtered, ticketColumns, {
    globalFilterScope: 'all',
  })
  const selectedIds = () =>
    table.getRowIds().filter((id) => table.state.rowSelection[id])
  const clearSelection = () => table.setRowSelection({})
  createEffect(() => table.state.globalFilter, clearSelection, { defer: true })

  function clearFilters() {
    setScope(queueScopes[0])
    setUserView('')
    setFilters({})
    setRange(undefined)
    clearSelection()
  }

  function now() {
    return new Date(sampleTime + Date.now() - started).toISOString()
  }
  function activityRow(
    ticket: Ticket,
    time: string,
    field: string,
    oldValue: string,
    newValue: string,
  ): ActivityRow {
    return {
      id: crypto.randomUUID(),
      issue: ticket.id,
      issueTitle: ticket.id,
      issueLabel: ticket.id,
      time,
      person: person(),
      field,
      oldValue,
      newValue,
    }
  }
  function updateTickets(
    ids: readonly string[],
    patch: TicketPatch,
    makeActivity?: (time: string) => TicketActivityChange,
  ) {
    const selected = new Set(ids)
    const time = now()
    const addition = makeActivity?.(time)
    const actorRows: ActivityRow[] = []
    setData((current) => {
      const activity = new Map(current.activity)
      const tickets = current.tickets.map((ticket) => {
        if (!selected.has(ticket.id)) return ticket
        const previous = activity.get(ticket.id)
        const row = (field: string, oldValue: string, newValue: string) => {
          if (oldValue !== newValue)
            actorRows.push(activityRow(ticket, time, field, oldValue, newValue))
        }
        const before = actorRows.length
        for (const key of [
          'status',
          'priority',
          'assignee',
          'subject',
          'application',
        ] as const) {
          const value = patch[key]
          if (value !== undefined)
            row(
              key === 'subject'
                ? 'Title'
                : key[0]!.toUpperCase() + key.slice(1),
              ticket[key],
              value,
            )
        }
        if (addition?.description !== undefined)
          row(
            'Description',
            previous?.description ??
              (seedTickets.has(ticket.id)
                ? defaultDescription(seedTickets.get(ticket.id)!)
                : ''),
            addition.description,
          )
        const original = seedTickets.get(ticket.id)
        if (addition?.acceptance !== undefined)
          row(
            'Acceptance criteria',
            previous?.acceptance ??
              (original ? defaultAcceptance(original) : ''),
            addition.acceptance,
          )
        for (const { text } of addition?.messages ?? [])
          row('Comment', '', text)
        for (const { text } of addition?.notes ?? [])
          row('Internal note', '', text)
        for (const { name } of addition?.attachments ?? [])
          row('Attachment', '', name)
        for (const id of addition?.removedAttachments ?? []) {
          const attachment = [
            ...(original ? buildTicketDetail(original).attachments : []),
            ...(previous?.attachments ?? []),
          ].find((entry) => entry.id === id)
          if (attachment && !previous?.removedAttachments?.includes(id))
            row('Attachment', attachment.name, '')
        }
        const editedEntry = (
          key: 'messageEdits' | 'noteEdits',
          index: number,
        ) => {
          const seeded = original && buildTicketDetail(original)
          const entries =
            key === 'messageEdits'
              ? [
                  ...(seeded?.messages.slice(1) ?? []),
                  ...(previous?.messages ?? []),
                ]
              : [...(seeded?.notes ?? []), ...(previous?.notes ?? [])]
          return previous?.[key]?.[index] ?? entries[index]?.text ?? ''
        }
        for (const [key, label] of [
          ['messageEdits', 'Comment'],
          ['noteEdits', 'Internal note'],
        ] as const) {
          for (const [index, value] of Object.entries(addition?.[key] ?? {}))
            row(label, editedEntry(key, Number(index)), value)
        }
        if (before === actorRows.length) return ticket
        activity.set(ticket.id, {
          description: addition?.description ?? previous?.description,
          acceptance: addition?.acceptance ?? previous?.acceptance,
          messageEdits: {
            ...previous?.messageEdits,
            ...addition?.messageEdits,
          },
          noteEdits: { ...previous?.noteEdits, ...addition?.noteEdits },
          messages: [
            ...(previous?.messages ?? []),
            ...(addition?.messages ?? []),
          ],
          notes: [...(previous?.notes ?? []), ...(addition?.notes ?? [])],
          removedAttachments: [
            ...(previous?.removedAttachments ?? []),
            ...(addition?.removedAttachments ?? []),
          ],
          attachments: [
            ...(previous?.attachments ?? []),
            ...(addition?.attachments ?? []),
          ],
        })
        const status = patch.status ?? ticket.status
        const replied = Boolean(addition?.messages?.length)
        return {
          ...ticket,
          ...patch,
          resolvedAt: ticketIsResolved(status)
            ? (ticket.resolvedAt ?? time)
            : undefined,
          firstResponse: ticket.firstResponse || (replied ? time : ''),
          lastResponse: replied ? time : ticket.lastResponse,
          updated: time,
        }
      })
      return {
        ...current,
        tickets,
        activity,
        now: time,
        history: [...actorRows.reverse(), ...current.history],
      }
    })
  }

  function createTicket(
    subject: string,
    description: string,
    patch: TicketPatch,
  ) {
    const time = now()
    const ticket: Ticket = {
      id: `TKT-NEW-${++nextTicket}`,
      subject,
      status: 'New',
      priority: 'Normal',
      assignee: 'Unassigned',
      customer: '',
      contact: '',
      email: '',
      tenant: tenants[0].name,
      application: '',
      channel: 'Web form',
      created: time,
      updated: time,
      firstResponse: '',
      lastResponse: '',
      slaDue: '',
      tag: '',
      ...patch,
    }
    const history = [activityRow(ticket, time, 'Created', '', subject)]
    setData((current) => ({
      ...current,
      tickets: [ticket, ...current.tickets],
      now: time,
      activity: new Map(current.activity).set(ticket.id, { description }),
      creators: new Map(current.creators).set(ticket.id, person()),
      history: [...history, ...current.history],
    }))
    return ticket.id
  }

  function ticketUrl(id?: string, page = false, activity?: string | null) {
    if (typeof window === 'undefined') return '?gallery=blocks-issue-tracker'
    const url = new URL(location.href)
    if (id) url.searchParams.set('ticket', id)
    else url.searchParams.delete('ticket')
    if (page) url.searchParams.set('ticketView', 'page')
    else url.searchParams.delete('ticketView')
    if (activity !== undefined) {
      if (activity === null) url.searchParams.delete('ticketActivity')
      else url.searchParams.set('ticketActivity', activity)
    }
    return url.pathname + url.search + url.hash
  }
  function openTicket(
    id: string,
    page: boolean,
    origin?: HTMLElement,
    replace = false,
  ) {
    if (origin) {
      ticketTrigger = origin
      ticketTable = origin.closest('.ui-table')
    }
    navigation.write(ticketUrl(id, page), { ticketReturn: true }, replace)
  }
  function closeTicket() {
    if (recordState().ticketReturn) navigation.back()
    else navigation.write(ticketUrl(), null, true)
  }
  function activityUrl(id: string) {
    const url = new URL(ticketUrl(undefined, false, id), location.href)
    if (props.contentOnly)
      url.hash = blockSectionHash('Support', activitySection)
    return url
  }
  function showActivity(id: string) {
    setActivityPage((page) => page + 1)
    const url = activityUrl(id)
    navigation.write(url.pathname + url.search + url.hash, null)
    props.onActivityLocation?.(url)
  }
  const ticketLink = (id: string) => (
    <ButtonLink
      href={ticketUrl(id, true)}
      variant="ghost"
      aria-label={`Open ${id}`}
      onClick={(event) => {
        if (
          event.button ||
          event.metaKey ||
          event.ctrlKey ||
          event.shiftKey ||
          event.altKey
        )
          return
        event.preventDefault()
        openTicket(id, false, event.currentTarget)
      }}
    >
      {id}
    </ButtonLink>
  )
  const bulkGroups = () =>
    ticketActionGroups((patch) => {
      updateTickets(selectedIds(), patch)
      clearSelection()
    })
  const record = (id: string) =>
    data().tickets.find((ticket) => ticket.id === id)!
  const detailProps = (id: string) => ({
    get original() {
      return seedTickets.get(id)
    },
    get ticket() {
      return record(id)
    },
    get changes() {
      return data().activity.get(id)
    },
    get now() {
      return data().now
    },
    get person() {
      return person()
    },
    get uploadFails() {
      return uploadFails()
    },
    onUploadFails: setUploadFails,
    onActivity: () => showActivity(id),
    images,
    onChange: (
      patch: TicketPatch,
      makeActivity?: (time: string) => TicketActivityChange,
    ) => updateTickets([id], patch, makeActivity),
  })

  const resolved = createMemo(() =>
    data().tickets.filter(({ status }) => ticketIsResolved(status)),
  )
  const ratings = createMemo(() =>
    data()
      .tickets.flatMap((ticket) =>
        ticket.feedback
          ? [
              {
                id: ticket.id,
                customer: ticket.customer,
                ...ticket.feedback,
              },
            ]
          : [],
      )
      .sort((a, b) => b.date.localeCompare(a.date)),
  )
  const feedbackTable = createBlockTable(ratings, [
    { id: 'id', header: 'Ticket', accessorKey: 'id', enableHiding: false },
    { id: 'customer', header: 'Customer', accessorKey: 'customer' },
    {
      id: 'rating',
      header: 'Rating',
      accessorKey: 'rating',
      sortFn: (a, b) => Number(a) - Number(b),
    },
    { id: 'comment', header: 'Comment', accessorKey: 'comment' },
    { id: 'date', header: 'Date', accessorKey: 'date' },
  ])
  const percent = (count: number) =>
    Math.round((count / (resolved().length || 1)) * 100)

  return (
    <BlockShell
      title={activeSection()}
      fillTable={!pageId() && activeSection() !== satisfactionSection}
      contentOnly={props.contentOnly && !pageId()}
      visible={props.visible}
      navigationLabel="Support navigation"
      header={
        <Show
          when={pageId()}
          fallback={
            <Show when={activeSection() === ticketsSection}>
              <Button tone="primary" onClick={() => setCreating(true)}>
                New issue
              </Button>
            </Show>
          }
        >
          <Button onClick={closeTicket}>Back to {activeSection()}</Button>
        </Show>
      }
      navigation={
        props.contentOnly
          ? undefined
          : (controls) => (
              <>
                <CurrentPerson
                  people={supportPeople}
                  value={person()}
                  compact={controls.compact()}
                  onChange={(id) => {
                    setPerson(id)
                    clearSelection()
                  }}
                />
                <BlockNavigation
                  title="Work"
                  icon="people"
                  sections={supportSections}
                  value={activeSection()}
                  onChange={(next) => {
                    setSection(next)
                    navigation.write(
                      ticketUrl(
                        undefined,
                        false,
                        next === activitySection ? '' : null,
                      ),
                      null,
                    )
                  }}
                  controls={controls}
                />
              </>
            )
      }
    >
      <div
        hidden={Boolean(pageId())}
        class={pageId() ? undefined : 'gallery-example-unframed'}
      >
        <Show when={activeSection() === ticketsSection}>
          <RecordContext
            selector="tr[data-row]"
            id={(row) => row.getAttribute('data-row') ?? undefined}
            groups={(id) =>
              ticketActionGroups((patch) => updateTickets([id], patch))
            }
            onOpen={(id, origin) => openTicket(id, false, origin)}
          >
            <BlockTable
              table={table}
              title="Ticket queue"
              minWidth="94rem"
              columnWidths={ticketColumnWidths}
              controls={{ filtering: false, grouping: true }}
              search={{ label: 'Search tickets' }}
              filterMode="live"
              views={{
                ...queueViews,
                extraFilters: {
                  capture: () => ({
                    scope: scope(),
                    userView: userView(),
                    filters: filters(),
                    range: range(),
                  }),
                  normalize: queueViewFilters,
                  restore: (value) => {
                    const next = queueViewFilters(value)
                    setScope(next.scope)
                    setUserView(next.userView)
                    setFilters(next.filters)
                    setRange(next.range)
                    clearSelection()
                  },
                },
              }}
              pageScope={[scope(), filters(), range(), userView(), person()]}
              filtersActive={
                userView() !== '' ||
                scope() !== queueScopes[0] ||
                Object.values(filters()).some(Boolean) ||
                Boolean(range())
              }
              onClearFilters={clearFilters}
              extraFilters={
                <>
                  <SelectField
                    label="Queue scope"
                    value={scope()}
                    choices={choicesFor(queueScopes)}
                    onValueChange={(value) => {
                      setScope(value)
                      clearSelection()
                    }}
                  />
                  <For each={queueFilters}>
                    {({ key, label, choices }) => (
                      <SelectField
                        label={label}
                        value={
                          filters()[key] ??
                          (key === 'assignee' && userView() === 'assigned'
                            ? person()
                            : choices[0])
                        }
                        choices={choicesFor(choices)}
                        onValueChange={(value) => {
                          if (key === 'assignee' && userView() === 'assigned')
                            setUserView('')
                          setFilters((current) => ({
                            ...current,
                            [key]: value === choices[0] ? undefined : value,
                          }))
                          clearSelection()
                        }}
                      />
                    )}
                  </For>
                  <BlockDateRange
                    label="Updated"
                    value={range()}
                    onValueChange={(next) => {
                      setRange(next)
                      clearSelection()
                    }}
                  />
                </>
              }
              emptyResults={({ filtered, clearFilters }) => (
                <EmptyState>
                  <div role="status">No tickets match these filters.</div>
                  <Show when={filtered}>
                    <Button onClick={clearFilters}>Clear filters</Button>
                  </Show>
                </EmptyState>
              )}
              rowSelection={{
                selected: table.state.rowSelection,
                onChange: (next) => table.setRowSelection(next),
                selectAll: 'page',
              }}
              bulkActions={
                <>
                  <For each={bulkGroups()}>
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
                    groups={bulkGroups()}
                  />
                  <Button onClick={clearSelection}>Clear selection</Button>
                </>
              }
              messages={{
                pageRecordCount: (count) =>
                  `${count} of ${data().tickets.length} tickets`,
                selectPageRows: 'Select tickets on this page',
                selectRow: (id) => `Select ${id}`,
              }}
              renderCell={(cell) => {
                const value = () => blockCellText(cell.getValue())
                const ticket = () => cell.row.original
                const property = ticketProperty(cell.column.id)
                if (property)
                  return (
                    <PropertyPicker
                      label={property.label}
                      choices={property.choices}
                      value={value()}
                      display={
                        property.key === 'assignee' ? undefined : (
                          <BlockStatus value={value()} />
                        )
                      }
                      save={(next) => {
                        updateTickets([cell.row.id], { [property.key]: next })
                        return { ok: true }
                      }}
                    />
                  )
                switch (cell.column.id) {
                  case 'id':
                    return ticketLink(cell.row.id)
                  case 'customer':
                    return (
                      <>
                        {ticket()?.customer}
                        <br />
                        {ticket()?.contact}
                      </>
                    )
                  case 'slaDue':
                    return (
                      <Show when={ticket()}>
                        {(item) => (
                          <>
                            <BlockDate value={value()} time />
                            <br />
                            <BlockStatus
                              value={ticketSlaState(item(), data().now)}
                            />
                          </>
                        )}
                      </Show>
                    )
                  case 'lastResponse':
                  case 'updated':
                    return <BlockDate value={value()} time />
                  default:
                    return <>{value()}</>
                }
              }}
            />
          </RecordContext>
        </Show>
        <Show
          when={activeSection() === activitySection && activityPage() + 1}
          keyed
        >
          <ActivityTable
            rows={data().history}
            issue={ticketLocation().activity ?? ''}
            issues={data().tickets.map(({ id, subject }) => ({
              value: id,
              label: `${id} · ${subject}`,
            }))}
            viewKey="ticket-activity"
            issueHref={(id) => ticketUrl(id, true)}
            onIssue={(id, origin) => openTicket(id, false, origin)}
            onFilter={(id) => {
              if (ticketLocation().activity !== id)
                navigation.write(ticketUrl(undefined, false, id), null, true)
            }}
          />
        </Show>
        <Show when={activeSection() === satisfactionSection}>
          <DashboardPanel title={satisfactionSection} titleAs="h3">
            <DashboardGrid minPanelWidth="11rem">
              <Meter
                label="Average rating"
                value={Number(
                  (
                    ratings().reduce((sum, row) => sum + row.rating, 0) /
                    (ratings().length || 1)
                  ).toFixed(1),
                )}
                max={5}
              />
              <Meter
                label="Response rate"
                value={percent(
                  resolved().filter(({ feedback }) => feedback).length,
                )}
                max={100}
                messages={{ valueOfMaximum: (value) => `${value}%` }}
              />
              <Meter
                label="Solved in SLA"
                value={percent(
                  resolved().filter(
                    (ticket) => ticketSlaState(ticket, data().now) === 'Met',
                  ).length,
                )}
                max={100}
                messages={{ valueOfMaximum: (value) => `${value}%` }}
              />
            </DashboardGrid>
          </DashboardPanel>
        </Show>
        <Show when={activeSection() === feedbackSection}>
          <BlockTable
            table={feedbackTable}
            title="Ticket feedback"
            minWidth="40rem"
            columnWidths={{
              id: '9rem',
              customer: '10rem',
              rating: '5rem',
              date: '7rem',
            }}
            renderCell={(cell) => {
              const value = blockCellText(cell.getValue())
              if (cell.column.id === 'id') return ticketLink(cell.row.id)
              if (cell.column.id === 'date') return <BlockDate value={value} />
              if (cell.column.id === 'rating') return `${value} / 5`
              return value
            }}
          />
        </Show>
      </div>
      <Show when={pageId()} keyed>
        {(id) => <TicketDetailView {...detailProps(id)} />}
      </Show>
      <Show when={!ticketLocation().page && activeTicket()?.id} keyed>
        {(id) => (
          <TicketSheet
            {...detailProps(id)}
            onClose={closeTicket}
            onPage={() => openTicket(id, true, undefined, true)}
            restoreFocus={() =>
              ticketTrigger?.isConnected
                ? ticketTrigger
                : (ticketTable ?? undefined)
            }
          />
        )}
      </Show>
      <Show when={creating()}>
        <NewTicket
          onClose={() => setCreating(false)}
          onCreate={createTicket}
          onOpen={(id) => {
            setCreating(false)
            openTicket(id, true)
          }}
        />
      </Show>
    </BlockShell>
  )
}

function NewTicket(props: {
  onClose: () => void
  onCreate: (title: string, description: string, patch: TicketPatch) => string
  onOpen: (id: string) => void
}) {
  return (
    <CreateDialog
      label="New issue"
      submitLabel="Create issue"
      onClose={props.onClose}
      onCreated={props.onOpen}
      draft={() => {
        const [fields, setFields] = createSignal<TicketPatch>({
          assignee: 'Unassigned',
          priority: 'Normal',
          status: 'New',
        })
        const keys = {
          Assign: 'assignee',
          Status: 'status',
          Priority: 'priority',
        } as const
        const chips = ticketActionGroups((patch) =>
          setFields((current) => ({ ...current, ...patch })),
        ).map((group) => ({
          ...group,
          get value() {
            return fields()[keys[group.label]] ?? ''
          },
        }))
        return {
          chips,
          save(title, description) {
            const subject = title.trim()
            if (!subject) return { ok: false, message: 'Enter a title.' }
            return {
              ok: true,
              id: props.onCreate(subject, description, fields()),
            }
          },
        }
      }}
    />
  )
}
