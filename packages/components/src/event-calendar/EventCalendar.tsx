import { useLocaleScope } from '../internal/locale'
import { localeWeekStart } from '../internal/dateLocale'
import {
  createContext,
  createEffect,
  createMemo,
  createSignal,
  createUniqueId,
  onSettled,
  Match,
  Switch,
  Show,
  untrack,
  useContext,
} from 'solid-js'
import type { Accessor } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { DatePicker } from '../components/DatePicker'
import { Spinner } from '../components/Display'
import { Icon } from '../components/Icon'
import { Button, IconButton } from '../components/NativeFields'
import { SelectField } from '../components/Select'
import { styledClasses } from '../internal/classes'
import {
  inspectComposition,
  warnControlIssues,
  warnMixedControlProps,
} from '../internal/controlDiagnostics'
import { resolveMessages } from '../internal/messages'
import { createTimeZone } from '../internal/timeZone'
import { dateValue, parseDate } from '../utils/date'
import { dateFormatter } from '../utils/intlFormat'
import { Agenda } from './Agenda'
import { TimeGrid } from './TimeGrid'
import { calendarPeriod, periodStart, periodLabel, stepPeriod } from './period'
import { MonthGrid } from './MonthGrid'
import { calendarMonth, civilDate, normalizeCalendarEvents } from './month'
import { spanIntersects } from './editSpan'
import type { EditPoint } from './editSpan'
import { createCalendarInteraction } from './interaction'
import type { CalendarInteraction } from './interaction'
import { CalendarEditTools } from './EditTools'
import { calendarSnapStep } from './time'
import type {
  EventCalendarEdit,
  EventCalendarEvent,
  EventCalendarEventInfo,
  EventCalendarMessages,
  EventCalendarPartProps,
  EventCalendarProps,
  EventCalendarSpan,
  EventCalendarToolbarProps,
  EventCalendarView,
} from './types'

const defaultMessages: Required<EventCalendarMessages> = {
  calendar: 'Event calendar',
  previous: 'Previous month',
  next: 'Next month',
  previousView: (view) =>
    view === 'agenda' ? 'Previous month' : `Previous ${view}`,
  nextView: (view) => (view === 'agenda' ? 'Next month' : `Next ${view}`),
  today: 'Today',
  goToDate: 'Go to date',
  month: 'Month',
  week: 'Week',
  day: 'Day',
  agenda: 'Agenda',
  time: 'Time',
  weekDays: 'Days of the week',
  differentTimeScales:
    'Local times change this week. Each day has its own time labels.',
  repeatedTime: (time, occurrence) => `${time}, ${occurrence}`,
  timeBand: (date, time) => `${date}, ${time}`,
  timeKeyboardHelp:
    'Use arrow keys for times and days, Home and End for the first and last time, and Page Up or Page Down to change the range. Tab or Enter opens the events for a time.',
  selectionHelp:
    'Press Space to start a selection. Hold Shift and use the navigation keys to extend it. Press Enter to commit or Escape to cancel.',
  editHelp:
    'To move an event, focus it and press Space. Use the arrow keys to choose a new time. Press Space to save the request or Escape to cancel. Press F2 to open event details. To resize a span, focus a resize handle and press Space or Enter to start or finish.',
  renameHelp:
    'Press Enter or type to edit the title. Press Enter to save or Escape to cancel.',
  editTitle: 'Edit event title',
  selectRange: 'Select range',
  clearSelection: 'Clear selection',
  create: 'Create event',
  cancel: 'Cancel',
  readOnly: 'Read only',
  move: 'Move',
  resizeStart: 'Resize start',
  resizeEnd: 'Resize end',
  editRequested: (label) => `Edit requested for ${label}.`,
  editRejected: (label) => `That time is unavailable for ${label}.`,
  editCanceled: (label) => `Edit canceled for ${label}.`,
  view: 'Calendar view',
  allDay: 'All day',
  timed: 'Timed event',
  continuesBefore: 'Continues from earlier',
  continuesAfter: 'Continues later',
  loading: 'Loading events',
  empty: 'No events',
  close: 'Close',
  keyboardHelp:
    'Use arrow keys for days, Home and End for the week, and Page Up or Page Down for months. Hold Shift for years. Press Enter or Space to open a day.',
  more: (count) => `+${count} more`,
  moreLabel: (count, date, hidden) =>
    `${count} more ${hidden === 1 ? 'event' : 'events'} on ${date}`,
  eventCount: (count) => `Events: ${count}`,
  picker: {},
}

const calendarViews = ['month', 'week', 'day', 'agenda'] as const

export interface EventCalendarNavigation {
  date: Accessor<string | undefined>
  view: Accessor<EventCalendarView>
  goToDate: (date: string) => void
  changeView: (view: EventCalendarView) => void
  previous: () => void
  next: () => void
  today: () => void
}

interface CalendarContext extends EventCalendarNavigation {
  todayDate: Accessor<string | undefined>
  now: Accessor<Date | undefined>
  enabledViews: Accessor<readonly EventCalendarView[]>
  period: Accessor<ReturnType<typeof calendarPeriod> | undefined>
  stepDate: (delta: number) => string | undefined
  canNavigate: Accessor<boolean>
  canChangeView: Accessor<boolean>
  canStep: (delta: number) => boolean
  month: Accessor<ReturnType<typeof calendarMonth> | undefined>
  title: Accessor<string | undefined>
  compactTitle: Accessor<string | undefined>
  locale: Accessor<string>
  zone: Accessor<string>
  weekdayHeader: Accessor<EventCalendarProps['weekdayHeader']>
  showAllDay: Accessor<boolean>
  firstDay: Accessor<number>
  snapStep: Accessor<number>
  direction: Accessor<'ltr' | 'rtl' | undefined>
  loading: Accessor<boolean | undefined>
  messages: Readonly<Required<EventCalendarMessages>>
  intervals: Accessor<ReturnType<typeof normalizeCalendarEvents>['intervals']>
  hasActivation: Accessor<boolean>
  hasRename: Accessor<boolean>
  rename: (event: EventCalendarEvent, label: string) => void
  editHelpId: string
  renameHelpId: string
  edits: Accessor<boolean>
  readOnly: Accessor<boolean>
  displayedSelection: Accessor<EventCalendarSpan | null>
  interaction: Accessor<CalendarInteraction | undefined>
  selectedCell: (point: EditPoint) => boolean | undefined
  preview: Accessor<EventCalendarEdit | undefined>
  previewIntervals: Accessor<
    ReturnType<typeof normalizeCalendarEvents>['intervals'] | undefined
  >
  activate: (event: EventCalendarEvent) => void
  renderEvent: (
    event: EventCalendarEvent,
    info: EventCalendarEventInfo,
  ) => JSX.Element
}

const CalendarContext = createContext<CalendarContext>()

export function useCalendarContext() {
  const context = useContext(CalendarContext)
  if (!context)
    throw new Error('EventCalendar parts require EventCalendar.Root.')
  return context
}

/** Use the same accepted navigation operations from a custom toolbar. */
export function useEventCalendar(): EventCalendarNavigation {
  return useCalendarContext()
}

export function EventCalendarRoot<TData>(props: EventCalendarProps<TData>) {
  warnMixedControlProps(
    'EventCalendar',
    props,
    ['date', 'defaultDate'],
    ['view', 'defaultView'],
    ['selection', 'defaultSelection'],
  )
  const inspect = inspectComposition('EventCalendar', {
    name: true,
    parts: [['event-calendar-content', 'EventCalendar.Content']],
    uniqueParts: [['event-calendar-content', 'EventCalendar.Content']],
  })
  const messages = resolveMessages<Required<EventCalendarMessages>>(
    defaultMessages,
    () => props.messages,
  )
  const scope = useLocaleScope()
  const direction = () => props.direction ?? scope.dir()
  const editHelpId = createUniqueId()
  const renameHelpId = createUniqueId()
  let root: HTMLElement | undefined
  const [fallbackNow, setFallbackNow] = createSignal<Date>()
  const [documentLocale, setDocumentLocale] = createSignal<string>()
  onSettled(() => {
    setDocumentLocale(
      root?.closest('[lang]')?.getAttribute('lang') || undefined,
    )
  })
  createEffect(
    () => props.now === undefined,
    (live) => {
      if (!live) return
      setFallbackNow(new Date())
      const timer = setInterval(() => setFallbackNow(new Date()), 60_000)
      return () => clearInterval(timer)
    },
  )
  const now = () => props.now ?? fallbackNow()
  const locale = createMemo(() => {
    for (const value of [props.locale, scope.locale(), documentLocale()]) {
      if (!value) continue
      try {
        return Intl.getCanonicalLocales(value)[0] ?? 'en-US'
      } catch {
        // Fall through to the document language or the shared picker default.
      }
    }
    return 'en-US'
  })
  const zoneInput = createMemo(() => {
    const requested = props.timeZone ?? 'UTC'
    try {
      if (/^[+-]/.test(requested)) return undefined
      dateFormatter('en-US', { timeZone: requested })
      return requested
    } catch {
      return undefined
    }
  })
  const resolvedZone = createTimeZone(() => zoneInput() ?? 'UTC', 'UTC')
  const zone = () => resolvedZone() ?? 'UTC'
  const firstDay = () =>
    props.firstDayOfWeek ??
    (scope.localizedDefaults() ? localeWeekStart(locale()) : 1)
  const snapStep = () => calendarSnapStep(props.snapStep)
  const weekLength = () => {
    const length = props.weekLength ?? 7
    return Number.isInteger(length) && length >= 1 && length <= 7 ? length : 7
  }
  const todayDate = createMemo(() => {
    const instant = now()
    if (!instant || !Number.isFinite(instant.getTime())) return undefined
    const value = civilDate(instant, zone())
    return parseDate(value) ? value : undefined
  })
  const [localDate, setLocalDate] = createSignal(
    untrack(() => props.defaultDate),
  )
  const [localView, setLocalView] = createSignal(
    untrack(() => props.defaultView),
  )
  const requestedDate = () => props.date ?? localDate()
  const date = createMemo(() => {
    const value = requestedDate()
    return parseDate(value) ? value : todayDate()
  })
  const enabledViews = createMemo(() =>
    [...new Set(props.enabledViews ?? calendarViews)].filter((view) =>
      calendarViews.includes(view),
    ),
  )
  const requestedView = () =>
    props.view ??
    localView() ??
    (enabledViews().includes('month')
      ? 'month'
      : (enabledViews()[0] ?? 'month'))
  const view = createMemo(() =>
    enabledViews().includes(requestedView())
      ? requestedView()
      : (enabledViews()[0] ?? 'month'),
  )
  const canChangeView = () =>
    enabledViews().length > 1 &&
    (props.view === undefined || props.onViewChange !== undefined)
  const canNavigate = () =>
    enabledViews().length > 0 &&
    (props.date === undefined || props.onDateChange !== undefined)
  const stepDate = (delta: number) => {
    const anchor = parseDate(date())
    if (!anchor) return undefined
    const target = dateValue(stepPeriod(anchor, view(), delta))
    return parseDate(target) ? target : undefined
  }
  function goToDate(next: string) {
    if (!canNavigate() || !parseDate(next) || date() === next) return
    if (props.onDateChange?.(next) !== false && props.date === undefined)
      setLocalDate(next)
  }
  function changeView(next: EventCalendarView) {
    if (!canChangeView() || !enabledViews().includes(next) || view() === next)
      return
    if (props.onViewChange?.(next) !== false && props.view === undefined)
      setLocalView(next)
  }
  function step(delta: number) {
    const next = stepDate(delta)
    if (next) goToDate(next)
  }
  const periodKey = createMemo(() => {
    const anchor = parseDate(date())
    return anchor ? +periodStart(anchor, view(), firstDay()) : undefined
  })
  const month = createMemo(() => {
    const start = periodKey()
    return view() === 'month' && enabledViews().length && start !== undefined
      ? calendarMonth(new Date(start), firstDay(), zone())
      : undefined
  })
  const period = createMemo(() => {
    const currentView = view()
    const start = periodKey()
    return currentView !== 'month' && start !== undefined
      ? calendarPeriod(new Date(start), currentView, zone(), weekLength())
      : undefined
  })
  const coverage = createMemo(() => month()?.range ?? period()?.range, {
    equals: (a, b) =>
      a === b ||
      Boolean(
        a &&
        b &&
        a.view === b.view &&
        a.timeZone === b.timeZone &&
        a.visible.start === b.visible.start &&
        a.visible.end === b.visible.end &&
        a.active.start === b.active.start &&
        a.active.end === b.active.end,
      ),
  })
  const title = createMemo(() => {
    const current = month() ?? period()
    return current
      ? periodLabel(view(), current.start, current.end, locale())
      : undefined
  })
  const compactTitle = createMemo(() => {
    const current = period()
    return current && current.range.view !== 'agenda'
      ? periodLabel(
          current.range.view,
          current.start,
          current.end,
          locale(),
          true,
        )
      : undefined
  })
  const records = createMemo(() => normalizeCalendarEvents(props.events))
  const [localSelection, setLocalSelection] = createSignal(
    untrack(() => props.defaultSelection ?? null),
  )
  const selection = createMemo(() => {
    const value =
      props.selection === undefined ? localSelection() : props.selection
    if (!value) return null
    if (value.allDay)
      return parseDate(value.start) &&
        parseDate(value.end) &&
        value.start < value.end
        ? value
        : null
    return Number.isFinite(+value.start) &&
      Number.isFinite(+value.end) &&
      value.end > value.start
      ? value
      : null
  })
  const selects = () => props.onSelectionChange !== undefined
  const creates = () => props.onCreate !== undefined
  const edits = () => props.onChange !== undefined && !props.readOnly
  const features = createMemo(() => selects() || creates() || edits())
  const editRecords = createMemo(() =>
    edits()
      ? records().intervals.map(({ event, start, end }) => [
          event,
          event.label,
          event.tone,
          event.data,
          event.readOnly,
          event.resizable,
          start,
          end,
        ])
      : undefined,
  )
  const revision = createMemo(() => [
    coverage(),
    date(),
    view(),
    records(),
    editRecords(),
    zone(),
    direction(),
    snapStep(),
    selects(),
    creates(),
    edits(),
    props.canEdit,
  ])
  const interaction = createMemo(() =>
    features()
      ? createCalendarInteraction({
          root: () => root,
          view,
          zone,
          snapStep,
          revision,
          intervals: () => records().intervals,
          messages,
          selection,
          selects,
          creates,
          edits,
          requestSelection(span) {
            props.onSelectionChange?.(span)
            if (props.selection !== undefined) return false
            setLocalSelection(span)
            return true
          },
          create: (request) => props.onCreate?.(request),
          change: (request) =>
            props.onChange?.(request as EventCalendarEdit<TData>),
          canEdit: (request) =>
            props.canEdit?.(request as EventCalendarEdit<TData>) ?? true,
        })
      : undefined,
  )
  const displayedSelection = createMemo<EventCalendarSpan | null>(
    () => interaction()?.selectionDraft() ?? selection(),
  )
  const preview = () => interaction()?.candidate()
  const previewIntervals = createMemo(() => {
    const proposal = preview()
    if (proposal)
      return normalizeCalendarEvents(
        records().intervals.map(({ event }) =>
          event.id === proposal.id ? { ...event, ...proposal.next } : event,
        ),
      ).intervals
    return undefined
  })
  warnControlIssues('EventCalendar', () => {
    const issues = [...records().issues]
    const anchor = requestedDate()
    if (anchor !== undefined && !parseDate(anchor))
      issues.push(`Invalid date "${anchor}".`)
    if (!enabledViews().length) issues.push('No calendar views are enabled.')
    else if (!enabledViews().includes(requestedView()))
      issues.push(
        `View "${requestedView()}" is unavailable. Showing ${view()}.`,
      )
    if (zoneInput() === undefined)
      issues.push(`Invalid time zone "${props.timeZone}". Using UTC.`)
    return issues
  })
  createEffect(coverage, (range) => {
    if (range) props.onRangeChange?.({ ...range, date: untrack(date)! })
  })
  const context: CalendarContext = {
    date,
    view,
    goToDate,
    changeView,
    todayDate,
    now,
    enabledViews,
    period,
    stepDate,
    canNavigate,
    canChangeView,
    zone,
    firstDay,
    weekdayHeader: () => props.weekdayHeader,
    showAllDay: () => props.showAllDay !== false,
    snapStep,
    month,
    title,
    compactTitle,
    locale,
    messages,
    previous: () => step(-1),
    next: () => step(1),
    today: () => {
      const next = todayDate()
      if (next) goToDate(next)
    },
    canStep: (delta) => canNavigate() && stepDate(delta) !== undefined,
    loading: () => props.loading,
    direction,
    intervals: () => records().intervals,
    hasActivation: () => props.onActivate !== undefined,
    hasRename: () => props.onRename !== undefined,
    rename: (event, label) =>
      props.onRename?.({
        id: event.id,
        previous: event as EventCalendarEvent<TData>,
        label,
      }),
    editHelpId,
    renameHelpId,
    edits,
    readOnly: () => props.readOnly === true,
    displayedSelection,
    interaction,
    selectedCell: (point) => {
      const span = displayedSelection()
      return span || selects() || creates()
        ? spanIntersects(span, point, zone(), view() === 'month')
        : undefined
    },
    preview,
    previewIntervals,
    activate: (event) => props.onActivate?.(event as EventCalendarEvent<TData>),
    renderEvent: (event, info) =>
      props.renderEvent
        ? props.renderEvent(event as EventCalendarEvent<TData>, info)
        : event.label,
  }
  return (
    <CalendarContext value={context}>
      <section
        data-ui=""
        data-slot="event-calendar-root"
        data-view={enabledViews().length ? view() : undefined}
        dir={direction()}
        role="region"
        aria-label={
          props['aria-labelledby']
            ? undefined
            : (props.label ?? messages.calendar)
        }
        aria-labelledby={props['aria-labelledby']}
        class={styledClasses('ui-event-calendar', props.class)}
        style={props.style}
        ref={(node) => {
          root = node
          inspect?.(node)
        }}
      >
        <Show when={edits()}>
          <p id={editHelpId} class="sr-only">
            {messages.editHelp}
          </p>
        </Show>
        <Show when={context.hasRename() && !context.readOnly()}>
          <p id={renameHelpId} class="sr-only">
            {messages.renameHelp}
          </p>
        </Show>
        {props.children ?? (
          <>
            <EventCalendarToolbar />
            <EventCalendarContent />
          </>
        )}
      </section>
    </CalendarContext>
  )
}

export function EventCalendarToolbar(props: EventCalendarToolbarProps) {
  const calendar = useCalendarContext()
  const { messages } = calendar
  return (
    <div
      class={styledClasses(
        'ui-event-calendar-toolbar table-workspace-header',
        props.class,
      )}
      style={props.style}
      data-slot="event-calendar-toolbar"
    >
      <div class="table-workspace-title">
        <div
          class="table-workspace-title-face ui-button"
          data-variant="outline"
          data-tone="neutral"
        >
          <div class="table-workspace-title-text">
            <h2
              data-slot="event-calendar-title"
              aria-label={
                calendar.compactTitle() ? calendar.title() : undefined
              }
              data-compact-title={calendar.compactTitle() ? '' : undefined}
            >
              <span>{calendar.title()}</span>
              <Show when={calendar.compactTitle()}>
                {(compact) => <span aria-hidden="true">{compact()}</span>}
              </Show>
            </h2>
          </div>
        </div>
        {props.resultsHeaderAction}
      </div>
      <div class="ui-event-calendar-actions table-workspace-header-actions">
        <div class="ui-event-calendar-navigation">
          <IconButton
            type="button"
            aria-label={
              calendar.view() === 'month'
                ? messages.previous
                : messages.previousView(
                    calendar.view() as Exclude<EventCalendarView, 'month'>,
                  )
            }
            data-slot="event-calendar-prev"
            disabled={!calendar.canStep(-1)}
            onClick={calendar.previous}
          >
            <Icon name="chevron-left" />
          </IconButton>
          <Button
            type="button"
            data-slot="event-calendar-today"
            disabled={!calendar.canNavigate() || !calendar.todayDate()}
            onClick={calendar.today}
          >
            {messages.today}
          </Button>
          <IconButton
            type="button"
            aria-label={
              calendar.view() === 'month'
                ? messages.next
                : messages.nextView(
                    calendar.view() as Exclude<EventCalendarView, 'month'>,
                  )
            }
            data-slot="event-calendar-next"
            disabled={!calendar.canStep(1)}
            onClick={calendar.next}
          >
            <Icon name="chevron-right" />
          </IconButton>
          {props.children}
        </div>
        <div class="ui-event-calendar-fields">
          <div
            data-slot="event-calendar-go-to-date"
            class="ui-event-calendar-jump"
          >
            <DatePicker
              label={messages.goToDate}
              locale={calendar.locale()}
              direction={calendar.direction()}
              startOfWeek={calendar.firstDay()}
              messages={messages.picker}
              value={calendar.date()}
              required
              disabled={!calendar.canNavigate()}
              onValueChange={(day) => {
                if (day) calendar.goToDate(day)
              }}
            />
          </div>
          <Show when={calendar.enabledViews().length}>
            <div data-slot="event-calendar-view-switcher">
              <SelectField
                label={messages.view}
                disabled={!calendar.canChangeView()}
                value={calendar.view()}
                choices={calendar
                  .enabledViews()
                  .map((view) => ({ value: view, label: messages[view] }))}
                onValueChange={(view) =>
                  calendar.changeView(view as EventCalendarView)
                }
              />
            </div>
          </Show>
        </div>
      </div>
    </div>
  )
}

export function EventCalendarContent(props: EventCalendarPartProps) {
  const calendar = useCalendarContext()
  const help = createUniqueId()
  return (
    <div
      class={styledClasses('ui-event-calendar-content', props.class)}
      style={props.style}
      data-slot="event-calendar-content"
      data-calendar-interactive={calendar.interaction() ? '' : undefined}
      data-view={calendar.enabledViews().length ? calendar.view() : undefined}
      aria-busy={calendar.loading() ? 'true' : undefined}
    >
      <div
        data-slot="event-calendar-announcer"
        class="sr-only"
        aria-live="polite"
        aria-atomic="true"
      >
        {calendar.title()}
      </div>
      <p class="sr-only" id={help}>
        {calendar.view() === 'month'
          ? calendar.messages.keyboardHelp
          : calendar.messages.timeKeyboardHelp}
        <Show when={calendar.interaction()?.canSelect()}>
          {' '}
          {calendar.messages.selectionHelp}
        </Show>
      </p>
      <Show when={calendar.loading()}>
        <div class="ui-event-calendar-loading" role="status">
          <Spinner />
          {calendar.messages.loading}
        </div>
      </Show>
      <Switch>
        <Match when={calendar.month()}>
          {(month) => (
            <MonthGrid month={month()} help={help} calendar={calendar} />
          )}
        </Match>
        <Match
          when={calendar.period()?.range.view === 'agenda' && calendar.period()}
        >
          {(period) => <Agenda days={period().days} calendar={calendar} />}
        </Match>
        <Match when={calendar.period()}>
          {(period) => (
            <Show when={period().range.view} keyed>
              {(_view) => (
                <TimeGrid
                  days={period().days}
                  help={help}
                  calendar={calendar}
                />
              )}
            </Show>
          )}
        </Match>
      </Switch>
      <Show when={calendar.interaction()} keyed>
        {(interaction) => (
          <CalendarEditTools calendar={calendar} interaction={interaction} />
        )}
      </Show>
    </div>
  )
}

export const EventCalendar = /* @__PURE__ */ Object.assign(EventCalendarRoot, {
  Root: EventCalendarRoot,
  Toolbar: EventCalendarToolbar,
  Content: EventCalendarContent,
})
