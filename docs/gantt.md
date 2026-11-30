# Gantt

Gantt displays a schedule with grouped rows, intervals, and dependencies.

Import `Gantt` and schedule types from `@wfe/components/gantt`. Import `@wfe/components/styles.css` once.

## Example

```tsx
import { createSignal } from 'solid-js'
import {
  Gantt,
  type GanttChange,
  type GanttInterval,
} from '@wfe/components/gantt'
import '@wfe/components/styles.css'

export function Schedule() {
  const [intervals, setIntervals] = createSignal<GanttInterval[]>([
    {
      id: 'draft',
      rowId: 'writing',
      label: 'Draft',
      start: new Date('2026-06-01T09:00:00Z'),
      end: new Date('2026-06-03T17:00:00Z'),
      progress: 0.5,
      baseline: {
        start: new Date('2026-06-01T09:00:00Z'),
        end: new Date('2026-06-02T17:00:00Z'),
      },
    },
    {
      id: 'ready',
      rowId: 'review',
      label: 'Ready',
      start: new Date('2026-06-05T12:00:00Z'),
      end: new Date('2026-06-05T12:00:00Z'),
    },
  ])
  const [range, setRange] = createSignal({
    start: new Date('2026-06-01T00:00:00Z'),
    end: new Date('2026-06-08T00:00:00Z'),
  })
  const [expanded, setExpanded] = createSignal<string[]>(['preparation'])
  const [selected, setSelected] = createSignal<string[]>([])

  function accept(change: GanttChange) {
    setIntervals((current) =>
      current.map((interval) =>
        interval.id === change.intervalId
          ? { ...interval, start: change.start, end: change.end }
          : interval,
      ),
    )
  }

  return (
    <Gantt
      label="Preparation schedule"
      rows={[
        { id: 'preparation', label: 'Preparation' },
        { id: 'writing', label: 'Writing', parentId: 'preparation' },
        { id: 'review', label: 'Review', parentId: 'preparation' },
      ]}
      intervals={intervals()}
      dependencies={[{ id: 'draft-ready', from: 'draft', to: 'ready' }]}
      range={range()}
      onRangeChange={setRange}
      expandedIds={expanded()}
      onExpandedChange={setExpanded}
      selectedIds={selected()}
      onSelectionChange={setSelected}
      onChange={accept}
      timeZone="UTC"
      height={480}
    />
  )
}
```

## Behavior and options

### Rows and intervals

Rows and intervals have stable string IDs. `parentId` connects a row to its
parent. `rowId` places an interval in a row. Multiple overlapping intervals in
one row occupy separate lanes. `expandedIds` contains row IDs. `selectedIds`
contains interval IDs. Their callbacks request replacement arrays.

Use valid `Date` objects for instants. An interval ends at its exclusive `end`.
Equal start and end values display a milestone. The visible `range` must have a
start before its end. `progress` is a fraction from 0 to 1. `baseline` supplies
comparison dates. `critical` is an application-supplied display flag.
Dependencies connect one interval's end to another interval's start.

`onChange` receives `intervalId`, `kind`, `input`, `start`, and `end`.
The kind is `move`, `resize-start`, or `resize-end`. The input is `pointer` or
`keyboard`. The callback proposes dates. Accept them by replacing the interval
array, as above. Reject them by leaving the accepted array unchanged. The
component never commits a proposed edit to the supplied records.
Omit `onChange` to make the schedule read-only, or set `readOnly` on an individual
interval. Applications own pending, failure, and rejection messages.

### Interaction and display

Drag an editable interval to move it. Drag its start or end handle to resize it.
Focus an editable interval or resize handle, then press Space or Enter to pick it
up. Left and Right adjust the proposal. Space or Enter requests the change.
Escape cancels it. `keyboardStep` is the increment in milliseconds, with a default
of one hour for timed intervals. Set `dateOnly` on an interval to edit calendar
days instead. Each keyboard step then moves one calendar day in `timeZone`,
including days with daylight-saving transitions. Date-only endpoints represent
zoned calendar dates and proposals normalize them to zoned midnight. A milestone can move but has no duration to resize.

`onActivate` receives the interval for application-owned details. Press F2 or double-click an
interval to activate it. Enter also activates a read-only interval.
Press S to select an interval, or Shift+S to add or remove it from the selection.
Selection and activation do not open a built-in detail view.

Hover or focus a bar to see its dates, time zone, progress, baseline, and editing status.
The details close during an edit and on Escape.
Read-only bars have a lock marker and neutral outline. Read-only milestones use a neutral fill.
Progress uses dots in the primary color across the completed portion of the bar.

`onRangeChange` receives a requested visible range. The caller accepts it by
updating `range`. The application can use this callback to load records. Keep request cancellation, stale responses, and cache
policy in the application.

`timeZone` controls display and defaults to UTC. `locale` defaults to `en-US`.
Changing the display zone does not change stored instants. For timed intervals,
moving preserves elapsed duration. Set `dateOnly` for dates that follow calendar
days in `timeZone`: pointer edits snap to the nearest local midnight, and each
keyboard increment moves one calendar day. Date-only moves preserve the number
of calendar days across daylight-saving changes. Supply local-midnight instants
for date-only records. Pass the same range, data, and formatting choices for
server rendering and hydration.
`renderRow` and `renderInterval` receive the original record for custom content.

### Large datasets

The shared virtualizer mounts visible rows and a buffer. The timeline clips offscreen content and draws connectors that cross the viewport. The supplied records and their indexes still occupy memory.

Accepted edits scan the interval array. Rows with changed intervals repeat lane packing. Unchanged row heights retain virtual measurements. Give the viewport a fixed height or use `height="auto"` inside a parent with definite height.

## Application ownership

Supply accepted dates, rows, range, expansion, selection, and relationships. Own scheduling rules, working calendars, critical paths, validation, loading, and persistence. Summary intervals come from the application.

## Gallery

Open `?gallery=gantt` for an editable hierarchy, overlapping intervals, and a selectable 10,000-row fixture.

## Show a schedule with EventCalendar

Use EventCalendar to display records by day. An all-day record uses Gregorian dates in `YYYY-MM-DD` form. A timed record uses native `Date` values. The end is exclusive in both forms. The field `label` holds the event title, as it does in Gantt. Treat the input records and their dates as immutable.

```tsx
import { EventCalendar } from '@wfe/components/event-calendar'

export function Schedule() {
  return (
    <EventCalendar.Root
      label="Release schedule"
      defaultDate="2026-11-12"
      now={new Date('2026-11-12T16:00:00Z')}
      events={[
        {
          id: 'pilot',
          label: 'Pilot rollout',
          allDay: true,
          start: '2026-11-09',
          end: '2026-11-17',
          tone: 'success',
        },
      ]}
    >
      <EventCalendar.Toolbar />
      <EventCalendar.Content />
    </EventCalendar.Root>
  )
}
```

Pass `date` for application-owned navigation. Accept a request from `onDateChange` by supplying the new date. To decline, keep the current date. For local navigation with `defaultDate`, return `false` to decline a request. The `view`, `defaultView`, and `onViewChange` props follow the same rules.

The toolbar offers Month, Week, Day, and Agenda. Use `enabledViews` to limit the choices. The calendar uses the first enabled choice if the requested view is unavailable. It shows no view if the list is empty. Use `useEventCalendar()` for the same navigation operations in a custom toolbar.

`onRangeChange` reports the initial coverage and each accepted change to the view, boundaries, or time zone. Month reports all 42 civil dates in `visible` and the named month in `active`. A civil date is a date without a time zone. Agenda reports the named month in both fields. Week and day report their own period in both fields. Each range includes zoned boundary instants in `timed`. An instant is a point on the timeline.

Use the accepted range to load records and expand recurring events in the application. Set `loading` while a request is pending. Previous and next step by the current view. Agenda steps by month. The toolbar keeps the anchor date when you switch views.

Week and day show fixed 30-minute slots. The grid skips missing clock times and labels both copies of repeated times. In a week with a clock change, each day shows its own scale. The view starts at the first timed event on the anchor day, or at 08:00 if the day has none.

All-day records and timed events of at least 24 elapsed hours appear in the all-day strip. The strip uses two event lanes. Timed events that cross midnight appear as separate fragments. The calendar keeps each record’s original endpoints. A timed more button lists a group of hidden events and the visible events that overlap it.

Use the arrow keys to move between slots and days. Use Home or End to reach the first or last slot. Use Page Up or Page Down to change the displayed period. Use Tab or Enter to reach events in the current slot. Press Escape to return from an event or close its overflow list.

Agenda shows the days that have events in the anchor month. Its date headings stay visible while you scroll. It renders a window of rows and moves focus as the window changes. Use the arrow keys to move between events. Use Home or End to reach the first or last event.

The default time zone is UTC. Pass `locale` and `firstDayOfWeek` to customize the labels and week order. Sunday is 0. The default is Monday. If you omit the locale, the browser reads the nearest language declaration when it attaches. Supply the same locale and `now` instant on the server and client for matching initial labels and markers. If you omit `now`, the browser starts the clock after it attaches. If you also omit the anchor, the browser chooses the date at that time.

Give the root a height through its parent to fill an application page. At phone width, Month shows the chosen day’s list under the grid. Below a container width of 600 px, Week shows one day with seven day buttons. Use `defaultView="agenda"` for a phone schedule that opens as a list. Use `onActivate` to open details when the user clicks a display or read-only event. Week, Day, and Agenda use focusable text in those modes if you omit that callback. Use `renderEvent` to customize the contents of an event.

### Select dates and request events

Pass `selection` to supply the accepted span. Pass `null` to keep the selection empty. If you omit `selection`, `defaultSelection` sets its initial value. `onSelectionChange` receives a proposed span or `null` when the user clears it. To decline a controlled request, keep supplying the current value.

Press Space on a date or slot to start a selection. Hold Shift and use the navigation keys to extend it. Press Enter to commit the selection. Press Escape to discard the draft. You can also tap a date or slot, then use the selection controls.

Pass `onCreate` to receive an `EventCalendarCreate` request. Its `span` contains the selected endpoints, and its `input` identifies the input method.

Drag across empty times or all-day dates, then release to request creation. With the keyboard, press Enter to request creation from the draft. Press Escape during either gesture to cancel it. The calendar calls `onSelectionChange` first if you supply it. For a controlled selection, the application must accept the span before the calendar requests creation.

Tap or click a single empty date or slot to open the selection bar. If you supply both callbacks, use Select range to commit the span. Then use Create event to request creation. The application can open a Sheet and add the event after the user saves.

### Accept moves and resizes

Pass `onChange` to enable editing. The calendar loads its drag code when editing starts. Import it from `@wfe/components/event-calendar`, because the package root does not export it. If you build a calendar into one IIFE or UMD file, set `output.codeSplitting` to `false` in Rolldown. Set `readOnly` on the calendar or a record to keep that record in read-only mode. Set `resizable={false}` on a record to permit moves only.

The `EventCalendarEdit` request contains the ID, the previous record, the proposed span, the edit kind, and the input method. The input method is `pointer` or `keyboard`. If `canEdit` returns `false`, the calendar declines that candidate.

To accept an edit, supply the new record in `events`. The calendar clears its preview at the end of the gesture. During a save, the application can supply a pending record and make it read-only. The application can apply an adjusted span or keep the original record.

In Month, move all-day and timed events by date. In Week and Day, move events in the all-day strip by date. Both moves keep the local start time and elapsed duration of timed events. If the destination clock time is missing, the calendar declines the move.

Month supports both resize edges for all-day events. In Week and Day, dragging a strip edge by date keeps that endpoint’s local time. Dragging a timed edge into the time grid uses the destination slot. An edit preserves the record’s all-day or timed form.

In edit mode, double-click or double-tap an event to call `onActivate`. A single click gives the event focus. Use `onActivate` to open an editor with date and time fields. Press Enter or F2 on the event to open that editor.

Drag the event body to move it. Drag a start or end handle to resize it. On a touch screen, hold the event or handle before you drag.

Focus an event and press Space to start a move. Use the arrow keys to choose a new time. Press Space to send the request. Press Escape to cancel. Press Enter or F2 to open the editor. Use Tab to reach the start and end handles if the event has them. On a resize handle, press Space or Enter to start or finish.
