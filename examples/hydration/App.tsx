import { EventCalendar } from '@wfe/components/event-calendar'
import { MarkdownView } from '@wfe/components/markdown'
import { MarkdownEditor } from '@wfe/components/markdown-editor'
import type {
  EventCalendarEvent,
  EventCalendarView,
} from '@wfe/components/event-calendar'
import hydrationCatDrawing from '../shared/appearance/cat-drawing.svg'
import { scalarText } from '../shared/scalarText'
import { GanttControls } from '../shared/controls/GanttControls'
import { DragBoardControls } from '../shared/controls/DragBoardControls'
import {
  CompoundFieldControls,
  compoundFieldLifecycle,
} from '../shared/controls/CompoundFieldControls'
import { iconSearch } from '@wfe/components/icons'
import { ContextControls } from '../shared/controls/ContextControls'
import {
  PagedRecords,
  paginationLifecycle,
} from '../shared/controls/PagedRecords'
import { MatchingCombobox } from '../shared/controls/MatchingCombobox'
import { ThemeConsumer } from '../shared/appearance/ThemeConsumer'
import { ButtonLinkControls } from '../shared/controls/ButtonLinkControls'
import { FileControls, fileLifecycle } from '../shared/controls/FileControls'
import {
  ResizableControls,
  resizableLifecycle,
} from '../shared/controls/ResizableControls'
import {
  AccordionControls,
  accordionLifecycle,
} from '../shared/controls/AccordionControls'
import {
  BreadcrumbControls,
  breadcrumbLifecycle,
} from '../shared/controls/BreadcrumbControls'
import { TabsControls, tabsLifecycle } from '../shared/controls/TabsControls'
import {
  NumberControls,
  numberLifecycle,
} from '../shared/controls/NumberControls'
import {
  CollapsibleControls,
  collapsibleLifecycle,
} from '../shared/controls/CollapsibleControls'
import { StructuredClasses } from '../shared/controls/StructuredClasses'
import '@wfe/components/styles.css'
import { createSignal, For, onCleanup } from 'solid-js'
import {
  Button,
  Command,
  CommandPalette,
  ContextMenu,
  Slider,
  RangeSlider,
  Toggle,
  ToggleGroup,
  RangeCalendar,
  DateRangePicker,
  Toast,
  StatusTile,
  Checkbox,
  Dialog,
  Sheet,
  Field,
  HelpText,
  Icon,
  Input,
  Label,
  LogViewport,
  AttachmentList,
  ImageCrop,
  ValueDisplay,
} from '@wfe/components'
import type { ValueFormat, CalendarRange } from '@wfe/components'
import {
  EntryPanel,
  EntryPanelActions,
  DashboardShell,
} from '@wfe/components/layout'
import {
  createTable as createNativeTable,
  ReadOnlyTable,
  TableFilter,
  TableDateFilter,
  TableColumnFilter,
  TableFormatting,
} from '@wfe/components/table'
import type {
  TableColumnFilterValue,
  TableDateRange,
  NativeTableState,
} from '@wfe/components/table'

export const lifecycle = {
  commandSelections: 0,
  commandOpenRequests: 0,
  compound: compoundFieldLifecycle,
  pagination: paginationLifecycle,
  files: fileLifecycle,
  resizable: resizableLifecycle,
  accordion: accordionLifecycle,
  breadcrumb: breadcrumbLifecycle,
  tabs: tabsLifecycle,
  number: numberLifecycle,
  collapsible: collapsibleLifecycle,
  reads: 0,
  cleanups: 0,
  changes: 0,
  filterChanges: 0,
  formatChanges: 0,
  applyChanges: 0,
  rename: (_value: string) => {},
  configure: (_value: {
    name?: string
    checked?: boolean
    open?: boolean
  }) => {},
}

const calendarHydrationEvents: readonly EventCalendarEvent[] = [
  {
    id: 'rollout',
    label: 'Pilot rollout',
    allDay: true,
    start: '2026-11-09',
    end: '2026-11-17',
  },
  {
    id: 'training',
    label: 'Staff training',
    allDay: true,
    start: '2026-11-12',
    end: '2026-11-13',
  },
  {
    id: 'review',
    label: 'Release review',
    allDay: false,
    start: new Date('2026-11-12T16:00Z'),
    end: new Date('2026-11-12T17:00Z'),
  },
]
const calendarHydrationNow = new Date('2026-11-12T01:00Z')

function EventCalendarHydration() {
  const [count, setCount] = createSignal(0)
  return (
    <>
      <output id="event-calendar-range-count">{count()}</output>
      <div id="event-calendar-hydration" style={{ height: '400px' }}>
        <EventCalendar
          label="Hydrated schedule"
          defaultDate="2026-11-12"
          now={calendarHydrationNow}
          timeZone="America/New_York"
          locale="en-US"
          events={calendarHydrationEvents}
          onRangeChange={() => setCount((value) => value + 1)}
        />
      </div>
    </>
  )
}

function CalendarEditHydration() {
  const [requests, setRequests] = createSignal(0)
  const event: EventCalendarEvent = {
    id: 'server-edit',
    label: 'Server edit',
    allDay: true,
    start: '2026-11-12',
    end: '2026-11-14',
  }
  return (
    <div id="calendar-edit-hydration" style={{ height: '400px' }}>
      <output>{requests()}</output>
      <EventCalendar
        label="Hydrated scheduling"
        defaultDate="2026-11-12"
        now={calendarHydrationNow}
        locale="en-US"
        events={[event]}
        onChange={() => setRequests((count) => count + 1)}
      />
    </div>
  )
}

const calendarHydrationViews: readonly EventCalendarView[] = [
  'month',
  'week',
  'day',
  'agenda',
]
const calendarHydrationZones = [
  { zone: 'UTC', date: '2026-11-12', instant: '2026-11-12T09:30Z' },
  {
    zone: 'America/New_York',
    date: '2026-11-01',
    instant: '2026-11-01T06:30Z',
  },
  {
    zone: 'Australia/Lord_Howe',
    date: '2026-10-04',
    instant: '2026-10-03T15:45Z',
  },
]

function EventCalendarHydrationMatrix() {
  return (
    <div data-calendar-matrix="">
      <For each={calendarHydrationZones}>
        {({ zone, date, instant }) => {
          const start = new Date(instant)
          const records: EventCalendarEvent[] = [
            {
              id: 'matrix',
              label: 'Server booking',
              allDay: false,
              start,
              end: new Date(+start + 30 * 60_000),
            },
          ]
          return (
            <For each={calendarHydrationViews}>
              {(view) => (
                <div style={{ height: '240px', width: 'min(100%, 800px)' }}>
                  <EventCalendar
                    label={`${zone} ${view}`}
                    defaultDate={date}
                    defaultView={view}
                    now={start}
                    timeZone={zone}
                    locale="en-US"
                    events={records}
                  />
                </div>
              )}
            </For>
          )
        }}
      </For>
    </div>
  )
}

function MarkdownHydration() {
  const [value, setValue] = createSignal(
    '# Agenda\n\n[Jump](#agenda)\n\n- [ ] Read the agenda\n\n| A | B |\n| - | - |\n| 1 | 2 |',
  )
  return (
    <>
      <section id="adopt-markdown" aria-label="Hydrated agenda">
        <MarkdownView
          value={value()}
          anchors
          onValueChange={(next) => {
            setValue(next)
          }}
        />
      </section>
      <form id="adopt-markdown-editor" aria-label="Hydrated editor form">
        <MarkdownEditor
          label="Review notes"
          name="notes"
          defaultValue="Draft"
          compact
        />
      </form>
    </>
  )
}

export default function App() {
  const [appliedFilters, setAppliedFilters] = createSignal<
    NativeTableState['columnFilters']
  >([])
  const [formats, setFormats] = createSignal<Record<string, ValueFormat>>({
    active: 'boolean-symbol',
    created: 'date-iso',
    amount: 'number-plain',
  })
  const formatColumns = [
    { id: 'active', label: 'Hydrated boolean format', kind: 'boolean' },
    { id: 'created', label: 'Hydrated date format', kind: 'date' },
    { id: 'amount', label: 'Hydrated number format', kind: 'number' },
  ] as const
  const [textMatch, setTextMatch] = createSignal<
    TableColumnFilterValue | undefined
  >({ operator: 'contains', value: 'Ada' })
  const [statusMatch, setStatusMatch] = createSignal<
    TableColumnFilterValue | undefined
  >({ operator: 'in', values: ['Open'] })
  const [numberMatch, setNumberMatch] = createSignal<
    TableColumnFilterValue | undefined
  >({ operator: 'between', min: 0, max: 12.5 })
  const [booleanFilter, setBooleanFilter] = createSignal('false')
  const [dateFilter, setDateFilter] = createSignal<TableDateRange | undefined>({
    start: '2026-01-01',
    end: '2026-01-02',
  })
  const [name, setName] = createSignal('Ada')
  const [navigationDraft, setNavigationDraft] = createSignal('Persistent draft')
  const [contextActions, setContextActions] = createSignal(0)
  const [calendarRange, setCalendarRange] = createSignal<CalendarRange>({
    start: '2026-01-05',
  })
  const [pickerRange, setPickerRange] = createSignal<CalendarRange>()
  const [rangeRequests, setRangeRequests] = createSignal(0)
  const [togglePressed, setTogglePressed] = createSignal(false)
  const [toggleView, setToggleView] = createSignal<string | undefined>('list')
  const [toggleRequests, setToggleRequests] = createSignal(0)
  const [sliderValue, setSliderValue] = createSignal(30)
  const [sliderRange, setSliderRange] = createSignal<[number, number]>([20, 80])
  const [sliderRequests, setSliderRequests] = createSignal(0)
  const [checked, setChecked] = createSignal(true)
  const [open, setOpen] = createSignal(false)
  lifecycle.rename = setName
  lifecycle.configure = (value) => {
    if (value.name !== undefined) setName(value.name)
    if (value.checked !== undefined) setChecked(value.checked)
    if (value.open !== undefined) setOpen(value.open)
  }
  onCleanup(() => lifecycle.cleanups++)
  const record = {
    get name() {
      lifecycle.reads++
      return name()
    },
  }
  const table = createNativeTable({
    manualFiltering: true,
    state: {
      get columnFilters() {
        return appliedFilters()
      },
    },
    source: { ids: () => ['a'], get: () => record },
    columns: [
      {
        id: 'name',
        accessorKey: 'name',
        header: 'Name',
        sortFn: (a, b) => String(a).localeCompare(String(b)),
      },
    ],
  })
  const view = table.createRowView('a')
  return (
    <DashboardShell
      header={<h1 id="adopt-layout-header">Workspace</h1>}
      navigation={() => (
        <Input
          id="adopt-layout-draft"
          aria-label="Navigation draft"
          value={navigationDraft()}
          onInput={(event) => setNavigationDraft(event.currentTarget.value)}
        />
      )}
    >
      <div style={{ height: '240px' }}>
        <EntryPanel size="container" id="adopt-entry-panel">
          <Input id="adopt-entry-input" aria-label="Entry draft" />
          <EntryPanelActions id="adopt-entry-actions">
            <Button>
              <Icon glyph={iconSearch} />
              Continue entry
            </Button>
            <Button>Cancel entry</Button>
          </EntryPanelActions>
        </EntryPanel>
      </div>
      <div id="adopt-matching">
        <MatchingCombobox mode="fuzzy" />
      </div>
      <ThemeConsumer />
      <section aria-label="Hydrated context menu">
        <ContextMenu>
          <ContextMenu.Trigger
            id="adopt-context-menu"
            aria-label="Hydrated record"
          >
            Server-rendered record
          </ContextMenu.Trigger>
          <ContextMenu.Portal>
            <ContextMenu.Content>
              <ContextMenu.Item
                onSelect={() => setContextActions((count) => count + 1)}
              >
                Inspect hydrated record
              </ContextMenu.Item>
            </ContextMenu.Content>
          </ContextMenu.Portal>
        </ContextMenu>
        <output id="adopt-context-actions">{contextActions()}</output>
      </section>
      <section id="adopt-sliders" aria-label="Hydrated sliders">
        <Field>
          <Label>Hydrated volume</Label>
          <Slider
            id="adopt-slider"
            value={sliderValue()}
            onValueChange={(next) => {
              setSliderRequests((count) => count + 1)
              setSliderValue(next)
            }}
          />
          <HelpText>Accepted server value</HelpText>
        </Field>
        <RangeSlider
          id="adopt-range-slider"
          aria-label="Hydrated range"
          thumbLabels={['Minimum', 'Maximum']}
          value={sliderRange()}
          onValueChange={(next) => {
            setSliderRequests((count) => count + 1)
            setSliderRange(next)
          }}
        />
        <output id="adopt-slider-requests">{sliderRequests()}</output>
      </section>
      <section id="adopt-toggles" aria-label="Hydrated toggles">
        <Toggle
          id="adopt-toggle"
          pressed={togglePressed()}
          onPressedChange={(next) => {
            setToggleRequests((count) => count + 1)
            setTogglePressed(next)
          }}
        >
          Hydrated pin
        </Toggle>
        <ToggleGroup
          id="adopt-toggle-group"
          aria-label="Hydrated view"
          items={[
            { value: 'list', label: 'List' },
            { value: 'board', label: 'Board' },
          ]}
          value={toggleView()}
          onValueChange={(next) => {
            setToggleRequests((count) => count + 1)
            setToggleView(next)
          }}
        />
        <output id="adopt-toggle-requests">{toggleRequests()}</output>
      </section>
      <section aria-label="Hydrated calendar ranges">
        <div id="adopt-calendar-range">
          <RangeCalendar
            label="Hydrated inline range"
            value={calendarRange()}
            initialMonth="2026-01-01"
            onValueChange={(next) => {
              setRangeRequests((count) => count + 1)
              setCalendarRange(next)
            }}
          />
        </div>
        <form id="adopt-range-form">
          <DateRangePicker
            id="adopt-range-picker"
            label="Hydrated booking"
            name="window"
            value={pickerRange()}
            initialMonth="2026-01-01"
            numberOfMonths={1}
            onValueChange={(next) => {
              setRangeRequests((count) => count + 1)
              setPickerRange(next)
            }}
          />
        </form>
        <output id="adopt-range-requests">{rangeRequests()}</output>
      </section>
      <DragBoardControls />
      <GanttControls />
      <EventCalendarHydration />
      <CalendarEditHydration />
      <MarkdownHydration />
      <LogViewport
        label="Hydrated message history"
        entries={['First message', 'Second message']}
        getKey={(entry) => entry}
        estimateSize={24}
        announce
      >
        {(entry) => entry}
      </LogViewport>
      <AttachmentList label="Hydrated attachments" items={[]} />
      <ImageCrop
        src={hydrationCatDrawing}
        alt="A drawing of a cat"
        defaultValue={{ x: 20, y: 20, width: 90, height: 90 }}
      />
      <EventCalendarHydrationMatrix />
      <CompoundFieldControls />
      <ButtonLinkControls />
      <FileControls />
      <ResizableControls />
      <ContextControls embedded />
      <PagedRecords />
      <AccordionControls />
      <section hidden>
        <StructuredClasses />
      </section>
      <Checkbox
        id="adopt-check"
        checked={checked()}
        onChange={(value) => {
          lifecycle.changes++
          setChecked(value)
        }}
      >
        <Checkbox.Input id="adopt-check-input" />
        <Checkbox.Control>
          <Checkbox.Indicator />
        </Checkbox.Control>
        <Checkbox.Label>Include record</Checkbox.Label>
      </Checkbox>
      <Field controlId="adopt-name">
        <Label>Record name</Label>
        <Input
          id="adopt-name"
          value={name()}
          onInput={(event) => {
            lifecycle.changes++
            setName(event.currentTarget.value)
          }}
        />
        <HelpText id="adopt-help">The application owns this value.</HelpText>
      </Field>
      <table aria-label="Native cell">
        <tbody>
          <tr>
            <td id="name">{view.getVisibleCells()[0]?.getValue()}</td>
          </tr>
        </tbody>
      </table>
      <section id="adopt-table">
        <ReadOnlyTable
          table={table}
          title="Hydrated records"
          onApplyFilters={(criteria) => {
            lifecycle.applyChanges++
            setAppliedFilters(criteria.columnFilters)
          }}
          formatting={
            <section id="adopt-value-formats">
              <TableFormatting
                columns={formatColumns}
                value={formats()}
                onValueChange={(id, format) => {
                  lifecycle.formatChanges++
                  setFormats((old) => ({ ...old, [id]: format }))
                }}
              />
              <output id="adopt-formatted-boolean">
                <ValueDisplay value={false} format={formats().active!} />
              </output>
              <output id="adopt-formatted-date">
                <ValueDisplay value="2024-02-29" format={formats().created!} />
              </output>
              <output id="adopt-formatted-number">
                <ValueDisplay value={0} format={formats().amount!} />
              </output>
            </section>
          }
          controls={{
            filtering: true,
            search: false,
            grouping: false,
            columnReordering: false,
          }}
        />
      </section>
      <output id="applied-table-filters">
        {scalarText(appliedFilters()[0]?.value)}
      </output>
      <section id="adopt-filters">
        <TableFilter
          kind="boolean"
          label="Active filter"
          clearLabel="Clear active filter"
          value={booleanFilter()}
          onValueChange={(value) => {
            lifecycle.filterChanges++
            setBooleanFilter(value)
          }}
        />
        <TableDateFilter
          label="Created range"
          startLabel="Created start"
          endLabel="Created end"
          clearStartLabel="Clear created start"
          clearEndLabel="Clear created end"
          value={dateFilter()}
          onValueChange={(value) => {
            lifecycle.filterChanges++
            setDateFilter(value)
          }}
        />
        <output id="filter-values">
          {booleanFilter()}|{dateFilter()?.start ?? ''}|
          {dateFilter()?.end ?? ''}
        </output>
      </section>
      <section id="adopt-extra-filters">
        <TableColumnFilter
          label="Hydrated text"
          clearLabel="Clear hydrated text"
          config={{ kind: 'text', empty: true }}
          value={textMatch()}
          onValueChange={(value) => {
            lifecycle.filterChanges++
            setTextMatch(value)
          }}
        />
        <TableColumnFilter
          label="Hydrated status"
          clearLabel="Clear hydrated status"
          config={{
            kind: 'multi-select',
            choices: [
              { value: 'Open', label: 'Open' },
              { value: 'Closed', label: 'Closed' },
            ],
          }}
          value={statusMatch()}
          onValueChange={(value) => {
            lifecycle.filterChanges++
            setStatusMatch(value)
          }}
        />
        <TableColumnFilter
          label="Hydrated amount"
          clearLabel="Clear hydrated amount"
          config={{ kind: 'number-range', empty: true }}
          value={numberMatch()}
          onValueChange={(value) => {
            lifecycle.filterChanges++
            setNumberMatch(value)
          }}
        />
        <output id="extra-filter-values">
          {JSON.stringify([textMatch(), statusMatch(), numberMatch()])}
        </output>
      </section>
      <DisplayMessagesReview />
      <CommandReview />
      <BreadcrumbControls />
      <TabsControls />
      <NumberControls />
      <CollapsibleControls />
      <Button
        id="rename"
        variant={name() === 'Ada' ? 'filled' : 'inverted'}
        tone={name() === 'Ada' ? 'primary' : 'neutral'}
        type="button"
        onClick={() => setName('Grace')}
      >
        Rename
      </Button>
      <Dialog id="adopt-dialog" open={open()} onOpenChange={setOpen}>
        <Dialog.Trigger
          as={Button}
          id="adopt-trigger"
          variant={name() === 'Ada' ? 'filled' : 'inverted'}
          tone="primary"
        >
          View record
        </Dialog.Trigger>
        <Dialog.Portal>
          <Dialog.Overlay />
          <Dialog.Content>
            <Dialog.Title>Record preview</Dialog.Title>
            <Dialog.Description>
              The current application value is {name()}.
            </Dialog.Description>
            <Dialog.CloseButton as={Button} variant="ghost" tone="primary">
              Close preview
            </Dialog.CloseButton>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog>
      <Sheet forceMount>
        <Sheet.Trigger>Open sheet to resize</Sheet.Trigger>
        <Sheet.Content
          id="adopt-sheet-content"
          side="bottom"
          snapPoints={[0.4, 1]}
          swipeToDismiss
        >
          <Sheet.Title>Hydrated record sheet</Sheet.Title>
          <Sheet.CloseButton>Close record sheet</Sheet.CloseButton>
        </Sheet.Content>
      </Sheet>
    </DashboardShell>
  )
}

function DisplayMessagesReview() {
  const [french, setFrench] = createSignal(false)
  return (
    <section id="display-messages-review">
      <ValueDisplay
        value={true}
        format="boolean-symbol"
        messages={{ yes: french() ? 'Oui' : 'Sí' }}
      />
      <StatusTile
        label="Caller label"
        value={null}
        state="unknown"
        messages={{
          unknown: french() ? 'Inconnu' : 'Desconocido',
          emptyValue: french() ? 'Vide' : 'Vacío',
        }}
      />
      <Toast.Region
        messages={{
          regionLabel: french() ? 'Avis français' : 'Avisos',
          close: french() ? 'Fermer' : 'Cerrar',
          dismissLabel: french() ? 'Fermer avis' : 'Cerrar aviso',
        }}
      >
        <Toast defaultOpen persistent>
          <Toast.Title>Caller notification</Toast.Title>
          <Toast.CloseButton />
        </Toast>
      </Toast.Region>
      <Button onClick={() => setFrench(true)}>
        Translate display messages
      </Button>
    </section>
  )
}

function CommandReview() {
  const [query, setQuery] = createSignal('')
  const [open, setOpen] = createSignal(false)
  const [selection, setSelection] = createSignal('None')
  const items = [
    { id: 'report', label: 'Open hydrated report', group: 'Records' },
    {
      id: 'disabled',
      label: 'Disabled hydrated action',
      group: 'Records',
      disabled: true,
    },
    { id: 'create', label: 'Create hydrated record', group: 'Records' },
  ]
  return (
    <section id="command-hydration-review">
      <Command
        label="Hydrated commands"
        items={items}
        query={query()}
        onQueryChange={setQuery}
        onSelect={(item) => {
          lifecycle.commandSelections++
          setSelection(item.id)
        }}
      />
      <CommandPalette
        title="Hydrated command palette"
        label="Palette commands"
        items={items}
        trigger="Open hydrated commands"
        shortcut
        open={open()}
        onOpenChange={(value) => {
          lifecycle.commandOpenRequests++
          setOpen(value)
        }}
        onSelect={(item) => {
          lifecycle.commandSelections++
          setSelection(item.id)
        }}
      />
      <output id="command-hydration-selection">{selection()}</output>
    </section>
  )
}
