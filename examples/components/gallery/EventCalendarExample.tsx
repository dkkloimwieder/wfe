import { createMemo, createSignal, onCleanup, Show } from 'solid-js'
import {
  Button,
  CheckboxField,
  DatePicker,
  DateTimePicker,
  Field,
  FormGrid,
  Icon,
  IconButton,
  Input,
  Label,
  SelectField,
  Sheet,
  createUndoStack,
} from '@wfe/components'
import { iconRedo2, iconUndo2 } from '@wfe/components/icons'
import { nativeEvents } from '@wfe/components/events'
import { EventCalendar } from '@wfe/components/event-calendar'
import type {
  EventCalendarCreate,
  EventCalendarEvent,
  EventCalendarEdit,
  EventCalendarSpan,
  EventCalendarView,
} from '@wfe/components/event-calendar'
import { BlockNavigation, BlockShell } from './blocksParts'
import { ScheduleEventLabel } from './ScheduleEventLabel'
import {
  autumnEvents,
  bookingEvents,
  calendarDate,
  calendarEvents,
  calendarNow,
  denseCalendarEvents,
  denseWeekEvents,
  springEvents,
  workWeekEvents,
} from './eventCalendarFixture'

const editingHelp =
  'Double-click an event or press F2 to edit its details. Enter or typing renames the focused event. Drag it to move it, or drag an edge to resize it.'
const creationHelp =
  'Drag across empty time or press Enter on a selection to open the new event form. Tap or click one slot to use the selection bar.'

const recipes = [
  { value: 'live', label: 'Live schedule' },
  { value: 'loading', label: 'Loading' },
  { value: 'locale', label: 'French, first weekday Sunday' },
  { value: 'reject', label: 'Rejected navigation' },
  { value: 'compact', label: 'Compact month' },
  { value: 'admin', label: 'Admin schedule' },
  { value: 'busy-week', label: 'Busy work week' },
  { value: 'booking', label: 'One-day booking' },
  { value: 'phone-agenda', label: 'Phone agenda' },
  { value: 'spring', label: 'Spring clock change' },
  { value: 'autumn', label: 'Autumn clock change' },
  { value: 'dense', label: '2,000 events' },
  { value: 'dense-week', label: '300-event week' },
  { value: 'large-agenda', label: 'Large agenda' },
  { value: 'schedule', label: 'Edit the schedule' },
  { value: 'schedule-dense', label: 'Edit the 300-event week' },
]

type ScheduleRecord = {
  id: string
  created: boolean
  value: EventCalendarEvent | undefined
}

export function EventCalendarExample(props: { outlinedClean?: boolean }) {
  const [recipe, setRecipe] = createSignal('live')
  const [view, setView] = createSignal<EventCalendarView>('month')
  const [date, setDate] = createSignal(calendarDate)
  const [proposal, setProposal] = createSignal('')
  const [reject, setReject] = createSignal(true)
  const [event, setEvent] = createSignal<EventCalendarEvent>()
  const [visible, setVisible] = createSignal('')
  const [schedule, setSchedule] = createSignal<readonly EventCalendarEvent[]>(
    [],
  )
  const [selection, setSelection] = createSignal<EventCalendarSpan | null>(null)
  const [creation, setCreation] = createSignal<EventCalendarSpan>()
  const [acceptSelection, setAcceptSelection] = createSignal(true)
  const [selectionRequests, setSelectionRequests] = createSignal(0)
  const [creationRequests, setCreationRequests] = createSignal(0)
  const [creationInput, setCreationInput] =
    createSignal<EventCalendarCreate['input']>()
  const [selectionResult, setSelectionResult] = createSignal('')
  const [title, setTitle] = createSignal('')
  const [start, setStart] = createSignal<string>()
  const [end, setEnd] = createSignal<string>()
  const [result, setResult] = createSignal('')
  const [requests, setRequests] = createSignal(0)
  const [created, setCreated] = createSignal<readonly EventCalendarEvent[]>([])
  const [saving, setSaving] = createSignal(false)
  function readRecord(record: Pick<ScheduleRecord, 'id' | 'created'>) {
    return (record.created ? created() : schedule()).find(
      (item) => item.id === record.id,
    )
  }
  function writeRecord(record: ScheduleRecord) {
    const setRecords = record.created ? setCreated : setSchedule
    setRecords((records) => {
      const value = record.value
      if (!value) return records.filter((item) => item.id !== record.id)
      return records.some((item) => item.id === record.id)
        ? records.map((item) => (item.id === record.id ? value : item))
        : [...records, value]
    })
  }
  const history = createUndoStack<ScheduleRecord>({
    get disabled() {
      return saving() || Boolean(event() || creation())
    },
    apply: (next, previous, direction) => {
      if (readRecord(previous) !== previous.value) return false
      writeRecord(next)
      setResult(
        direction === 'undo'
          ? 'Schedule change undone.'
          : 'Schedule change redone.',
      )
    },
  })
  const editable = () =>
    recipe() === 'schedule' || recipe() === 'schedule-dense'
  const canCreate = () => recipe() === 'admin' || recipe() === 'schedule'
  let pending: ReturnType<typeof setTimeout> | undefined
  let nextId = 0
  onCleanup(() => clearTimeout(pending))
  const events = createMemo(() => {
    switch (recipe()) {
      case 'schedule':
      case 'schedule-dense':
        return [...schedule(), ...created()]
      case 'admin':
        return [...calendarEvents, ...created()]
      case 'busy-week':
      case 'phone-agenda':
        return workWeekEvents
      case 'booking':
        return bookingEvents
      case 'spring':
        return springEvents
      case 'autumn':
        return autumnEvents
      case 'dense':
      case 'large-agenda':
        return denseCalendarEvents()
      case 'dense-week':
        return denseWeekEvents()
      default:
        return calendarEvents
    }
  })
  let host: HTMLElement
  let opener: HTMLElement | undefined
  function seedFields(span: EventCalendarSpan, label: string) {
    setTitle(label)
    setStart(span.allDay ? span.start : span.start.toISOString())
    setEnd(span.allDay ? span.end : span.end.toISOString())
  }
  function activate(next: EventCalendarEvent) {
    opener = host.ownerDocument.activeElement as HTMLElement | undefined
    if (editable() && !next.readOnly) seedFields(next, next.label)
    setEvent(next)
  }
  function save(
    previous: EventCalendarEvent,
    next: EventCalendarSpan,
    label = previous.label,
  ) {
    const { id } = previous
    if (id === 'quality') {
      setResult(
        'Quality review stayed in place. The team rejected the request.',
      )
      return false
    }
    const location = {
      id,
      created: created().some((record) => record.id === id),
    }
    const accepted = readRecord(location)
    if (!accepted || accepted.readOnly) return false
    if (
      accepted.label === label &&
      accepted.allDay === next.allDay &&
      accepted.start.valueOf() === next.start.valueOf() &&
      accepted.end.valueOf() === next.end.valueOf()
    ) {
      setResult(`Saved ${previous.label}.`)
      return true
    }
    const before = { ...location, value: accepted }
    const after = { ...location, value: { ...accepted, ...next, label } }
    const accept = () => {
      writeRecord(after)
      history.record(before, after)
      setResult(`Saved ${previous.label}.`)
    }
    if (id === 'coverage') {
      setSchedule((records) =>
        records.map((record) =>
          record.id === id
            ? { ...record, label: `${record.label} (saving)`, readOnly: true }
            : record,
        ),
      )
      setResult(`Saving ${previous.label}.`)
      setSaving(true)
      pending = setTimeout(() => {
        accept()
        pending = undefined
        setSaving(false)
      }, 900)
    } else accept()
    return true
  }
  function edit(change: EventCalendarEdit) {
    setRequests((count) => count + 1)
    save(change.previous, change.next)
  }
  function requestSelection(span: EventCalendarSpan | null) {
    setSelectionRequests((count) => count + 1)
    if (acceptSelection()) {
      setSelection(span)
      setSelectionResult('')
    } else {
      setSelectionResult('Selection declined.')
    }
  }
  function draftEvent({ span, input }: EventCalendarCreate) {
    opener = host.ownerDocument.activeElement as HTMLElement | undefined
    setCreationRequests((count) => count + 1)
    setCreationInput(input)
    seedFields(span, '')
    setCreation(span)
  }
  const sheetSpan = () => {
    const record = event()
    return creation() ?? (editable() && !record?.readOnly ? record : undefined)
  }
  const newSpan = createMemo<EventCalendarSpan | undefined>(() => {
    const value = sheetSpan()
    const first = start()
    const last = end()
    if (!value || !first || !last) return undefined
    if (value.allDay)
      return first < last
        ? { allDay: true, start: first, end: last }
        : undefined
    const startsAt = new Date(first)
    const endsAt = new Date(last)
    return startsAt < endsAt
      ? { allDay: false, start: startsAt, end: endsAt }
      : undefined
  })
  function calendar(selected: string) {
    const spring = selected === 'spring'
    const autumn = selected === 'autumn'
    const localized = selected === 'locale'
    const edits = selected === 'schedule' || selected === 'schedule-dense'
    const creates = selected === 'admin' || selected === 'schedule'
    const timeZone = spring || autumn ? 'America/New_York' : 'UTC'
    const locale = localized ? 'fr-FR' : 'en-US'
    const clock = new Intl.DateTimeFormat(locale, {
      timeZone,
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    })
    const now = spring
      ? new Date('2026-03-08T07:15Z')
      : autumn
        ? new Date('2026-11-01T06:15Z')
        : calendarNow
    return (
      <EventCalendar.Root
        label="Release schedule"
        events={events()}
        date={date()}
        now={now}
        timeZone={timeZone}
        view={view()}
        onViewChange={(next) => {
          if (selected === 'reject' && reject()) {
            setProposal(`Declined ${next}`)
            return false
          }
          setView(next)
          setProposal('')
          return true
        }}
        locale={locale}
        firstDayOfWeek={localized ? 0 : 1}
        loading={selected === 'loading'}
        onDateChange={(next) => {
          if (selected === 'reject' && reject()) {
            setProposal(`Declined ${next}`)
            return false
          }
          setDate(next)
          setProposal('')
          return true
        }}
        onRangeChange={(range) =>
          setVisible(range.visible.start + ' to ' + range.visible.end)
        }
        onActivate={activate}
        onChange={edits ? edit : undefined}
        onRename={
          edits
            ? ({ previous, label }) => {
                if (label.trim()) save(previous, previous, label.trim())
              }
            : undefined
        }
        selection={selection()}
        onSelectionChange={creates ? requestSelection : undefined}
        onCreate={creates ? draftEvent : undefined}
        renderEvent={(event, info) =>
          props.outlinedClean &&
          (info.view === 'week' || info.view === 'day') &&
          !event.allDay &&
          +event.end - +event.start < 24 * 60 * 60_000 ? (
            <ScheduleEventLabel event={event} clock={clock} />
          ) : (
            event.label
          )
        }
      >
        <EventCalendar.Toolbar />
        <EventCalendar.Content />
      </EventCalendar.Root>
    )
  }

  return (
    <section
      class={['event-calendar-example', props.outlinedClean && 'ui-stack']}
      aria-label="Event calendar review"
      ref={[
        (node) => {
          host = node
        },
        nativeEvents({ keydown: history.onKeyDown }),
      ]}
    >
      <Show when={props.outlinedClean}>
        <header class="ui-action-bar">
          <output
            class="ui-action-bar-text ui-system-label"
            aria-label="Visible dates"
          >
            {visible()}
          </output>
          <Show when={editable() || canCreate()}>
            <IconButton
              aria-label="Undo"
              title="Undo"
              disabled={!history.canUndo()}
              onClick={history.undo}
            >
              <Icon glyph={iconUndo2} />
            </IconButton>
            <IconButton
              aria-label="Redo"
              title="Redo"
              disabled={!history.canRedo()}
              onClick={history.redo}
            >
              <Icon glyph={iconRedo2} />
            </IconButton>
          </Show>
        </header>
      </Show>
      <div class={['schedule-example-panel', props.outlinedClean && 'ui-card']}>
        <header class="event-calendar-example-controls">
          <SelectField
            label="Calendar recipe"
            choices={recipes}
            value={recipe()}
            onValueChange={(next) => {
              setDate(
                next === 'spring'
                  ? '2026-03-08'
                  : next === 'autumn'
                    ? '2026-11-01'
                    : calendarDate,
              )
              setView(
                next === 'busy-week' ||
                  next === 'dense-week' ||
                  next === 'schedule' ||
                  next === 'schedule-dense'
                  ? 'week'
                  : next === 'booking' || next === 'spring' || next === 'autumn'
                    ? 'day'
                    : next === 'phone-agenda' || next === 'large-agenda'
                      ? 'agenda'
                      : 'month',
              )
              setProposal('')
              setReject(true)
              clearTimeout(pending)
              pending = undefined
              setSaving(false)
              history.clear()
              setSelection(null)
              setAcceptSelection(true)
              setSelectionRequests(0)
              setCreationRequests(0)
              setCreationInput(undefined)
              setSelectionResult('')
              setCreated([])
              setResult('')
              setRequests(0)
              if (next === 'schedule')
                setSchedule(
                  workWeekEvents.map((item) =>
                    item.id === 'archive' || item.id === 'rollout'
                      ? { ...item, readOnly: true }
                      : item.id === 'coverage'
                        ? { ...item, resizable: false }
                        : item,
                  ),
                )
              if (next === 'schedule-dense') setSchedule(denseWeekEvents())
              setRecipe(next)
            }}
          />
          <Show when={recipe() === 'reject'}>
            <Button
              aria-pressed={reject() ? 'true' : 'false'}
              onClick={() => setReject((value) => !value)}
            >
              Reject navigation
            </Button>
            <output aria-label="Navigation result">{proposal()}</output>
          </Show>
          <Show when={!props.outlinedClean && editable()}>
            <p>{editingHelp}</p>
          </Show>
          <Show when={!props.outlinedClean && (editable() || canCreate())}>
            <Button disabled={!history.canUndo()} onClick={history.undo}>
              Undo
            </Button>
            <Button disabled={!history.canRedo()} onClick={history.redo}>
              Redo
            </Button>
          </Show>
          <Show when={canCreate()}>
            <Show when={!props.outlinedClean}>
              <p>{creationHelp}</p>
            </Show>
            <CheckboxField
              label="Accept range selections"
              checked={acceptSelection()}
              onCheckedChange={setAcceptSelection}
            />
          </Show>
          <Show when={!props.outlinedClean}>
            <output aria-label="Visible dates">{visible()}</output>
          </Show>
        </header>
        <div
          class="event-calendar-example-stage"
          data-compact={
            recipe() === 'compact' || recipe() === 'phone-agenda'
              ? ''
              : undefined
          }
        >
          <Sheet.Root
            open={Boolean(event() || creation())}
            onOpenChange={(open) => {
              if (!open) {
                setEvent(undefined)
                setCreation(undefined)
              }
            }}
          >
            <Show when={recipe()} keyed>
              {(selected) => (
                <Show when={selected === 'admin'} fallback={calendar(selected)}>
                  <BlockShell
                    title="Release operations"
                    fillTable
                    navigationLabel="Release sections"
                    navigation={(controls) => (
                      <BlockNavigation
                        title="Operations"
                        sections={['Schedule']}
                        value="Schedule"
                        onChange={() => controls.close()}
                        controls={controls}
                      />
                    )}
                  >
                    {calendar(selected)}
                  </BlockShell>
                </Show>
              )}
            </Show>
            <Sheet.Portal>
              <Sheet.Content
                size="wide"
                restoreFocus={() =>
                  opener?.isConnected
                    ? opener
                    : (host.querySelector<HTMLButtonElement>(
                        '[data-slot="event-calendar-prev"]',
                      ) ?? undefined)
                }
              >
                <Sheet.Title>
                  {creation() ? 'New event' : event()?.label}
                </Sheet.Title>
                <Sheet.Description>
                  Release operations schedule
                </Sheet.Description>
                <Show
                  when={sheetSpan()}
                  fallback={
                    <Sheet.CloseButton aria-label="Close event details">
                      Close event details
                    </Sheet.CloseButton>
                  }
                >
                  {(draft) => (
                    <FormGrid
                      as="form"
                      onSubmit={(submit) => {
                        submit.preventDefault()
                        const span = newSpan()
                        const label = title().trim()
                        if (!span || !label) return
                        const previous = event()
                        if (previous) {
                          if (save(previous, span, label)) setEvent(undefined)
                          return
                        }
                        const id = `created-${++nextId}`
                        const before = { id, created: true, value: undefined }
                        const after = {
                          ...before,
                          value: { ...span, label, id },
                        }
                        writeRecord(after)
                        history.record(before, after)
                        setCreation(undefined)
                      }}
                      footer={
                        <>
                          <Button
                            type="submit"
                            tone="primary"
                            disabled={!title().trim() || !newSpan()}
                          >
                            {creation() ? 'Add event' : 'Save event'}
                          </Button>
                          <Sheet.CloseButton aria-label="Close event details">
                            Cancel
                          </Sheet.CloseButton>
                        </>
                      }
                    >
                      <Field>
                        <Label>Event title</Label>
                        <Input
                          value={title()}
                          onInput={(event) =>
                            setTitle(event.currentTarget.value)
                          }
                          required
                        />
                      </Field>
                      <Show
                        when={draft().allDay}
                        fallback={
                          <>
                            <DateTimePicker
                              label="Start"
                              value={start()}
                              onValueChange={setStart}
                              timeZone="UTC"
                              required
                            />
                            <DateTimePicker
                              label="End"
                              value={end()}
                              onValueChange={setEnd}
                              timeZone="UTC"
                              required
                            />
                          </>
                        }
                      >
                        <DatePicker
                          label="First day"
                          value={start()}
                          onValueChange={setStart}
                          required
                        />
                        <DatePicker
                          label="End date (exclusive)"
                          value={end()}
                          onValueChange={setEnd}
                          required
                        />
                      </Show>
                    </FormGrid>
                  )}
                </Show>
              </Sheet.Content>
            </Sheet.Portal>
          </Sheet.Root>
        </div>
      </div>
      <Show when={props.outlinedClean || canCreate() || editable()}>
        <footer class="event-calendar-example-summary">
          <Show when={props.outlinedClean}>
            <div class="ui-action-bar">
              <div class="ui-action-bar-text ui-system-label">
                <span
                  class="ui-event-calendar-appearance"
                  data-appearance="outline"
                />{' '}
                Event{' '}
                <span
                  class="ui-event-calendar-appearance"
                  data-appearance="filled"
                />{' '}
                Emphasized{' '}
                <span
                  class="ui-event-calendar-appearance"
                  data-appearance="hatched"
                />{' '}
                Warning
              </div>
            </div>
          </Show>
          <Show when={canCreate()}>
            <output
              class={props.outlinedClean ? 'ui-help' : undefined}
              aria-label="Selection result"
              data-selection-requests={selectionRequests()}
              data-creation-requests={creationRequests()}
              data-creation-input={creationInput()}
            >
              {selectionResult()}
            </output>
          </Show>
          <Show when={editable()}>
            <output
              class={props.outlinedClean ? 'ui-help' : undefined}
              aria-label="Scheduling result"
              aria-live="polite"
              data-edit-requests={requests()}
            >
              {result()}
            </output>
          </Show>
          <Show when={props.outlinedClean && editable()}>
            <p class="ui-help">{editingHelp}</p>
          </Show>
          <Show when={props.outlinedClean && canCreate()}>
            <p class="ui-help">{creationHelp}</p>
          </Show>
        </footer>
      </Show>
    </section>
  )
}
