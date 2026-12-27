# Gantt

Gantt displays a schedule with grouped rows, intervals, and dependencies.

Import `Gantt` and schedule types from `@wfe/components/gantt`. Import `@wfe/components/styles.css` once.

Pass an optional `resultsHeaderAction` to `Gantt` for a control directly after the title.
It sits outside the title face, just as in `ControlsPane`. Use `toolbar` for controls beside the time navigation buttons.

Pass `renderWorkspace` at mount to wrap the chart in a custom layout such as `ControlsPane`.
The function receives `title`, `titleAction`, `toolbar` and `children`.
Place the title and its action in the header. The toolbar includes the time controls.
Render `children` in the results area for the axis and rows.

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
Dependencies connect one interval's end to another interval's start. Set
`dependencyArrows` to show arrowheads on timed bars. Instant cards show them
by default. Pass a set of edge IDs in `highlightedDependencyIds` to emphasize
those connectors and mute the rest. Connectors stay behind the bars.
Set a row's `summary` to a range to draw a thin overview even while the row
is collapsed. The overview takes no lane and has no editing or selection target.

`onChange` receives `intervalId`, `kind`, `input`, `start`, and `end`.
The kind is `move`, `resize-start`, or `resize-end`. The input is `pointer` or
`keyboard`. The callback proposes dates. Accept them by replacing the interval
array, as above. Reject them by leaving the accepted array unchanged. The
component never commits a proposed edit to the supplied records.
Omit `onChange` to make the whole schedule read-only. Bars keep their normal
appearance. In an editable schedule, set `readOnly` on an individual interval
to mark it as locked. Only those bars show a lock icon and read-only styling.
Applications own pending, failure, and rejection messages.

Labels use the bar's text color and sit directly on the bar. When the full
label does not fit, Gantt places it just after the bar if there is room
before the next interval in the lane. Set `compactBars` for closely spaced
segments. Timed bars then use their scaled width without a minimum, and
labels that do not fit stay hidden. Placement updates
when the scale, available width or label changes.

Bar details open below and to the left, meeting the visible bar at its bottom
left corner. They flip to the right when space is tight on the left and above
the bar when space is tight below. Instant cards prefer the right side.

For read-only bars with links in `renderIntervalTooltip`, set `interactiveDetails`.
Hover or focus a bar to open the preview. Tab enters its links and Escape
closes it. The pointer can cross to the preview diagonally. `onPreviewChange`
receives the open interval ID, or `undefined` on close. Use
`highlightedIntervalIds` and `highlightedDependencyIds` to emphasize related
bars and arrows independently of selection.

Set `shadedRanges` on a row to paint background spans on the time scale.
Each span has a `start` and an exclusive `end` date. The spans use
`--ui-chart-focus-band` and take no lane or pointer input. Applications supply
the ranges. Instant cards ignore them.

### Omit periods from the time axis

Pass `hiddenPeriods` as an array of `{ start, end }` ranges with finite dates
and exclusive ends. Gantt merges overlapping and adjacent ranges. The caller
chooses which periods to omit and keeps required time visible. Leave the array empty or omit it for an elapsed-time axis. Instant
cards ignore this option.

Each omitted period between visible spans becomes a thin separator in the rows.
Gantt draws no separators when they outnumber the axis labels. The first
tick of a visible day in `timeZone` takes priority over nearby hour labels.
A custom `formatTime(date, dayStart)` can show the date when `dayStart` is true.
Bars that cross a separator remain single intervals. A fully hidden bar has
no visible width. Row shading, baselines, summaries and dependencies follow
the same scale.

Set `range` to the real endpoints to fit a period. Its visible time fills
the track. Pan and zoom count visible milliseconds and `onRangeChange`
returns real dates. Supply hidden periods across the navigation horizon,
including dates outside the current view. Applications can use nonworking hours, weekends, or other closed periods. A range with no visible time
shows an empty track.

Timed moves preserve visible duration. Snapping, keyboard steps and pointer
deltas use visible milliseconds. At a separator, starts map to the end of
the omitted period and exclusive ends map to its beginning. Date-only
keyboard edits skip fully hidden days and retain calendar-day units.

### Interaction and display

Drag an editable interval to move it. Drag its start or end handle to resize it.
Focus an editable interval or resize handle, then press Space or Enter to pick it
up. Left and Right adjust the proposal. Space or Enter requests the change.
Escape cancels it. `keyboardStep` is the increment in milliseconds, with a default
of one hour for timed intervals. Pass `snapStep` in milliseconds to round timed
pointer movement and resizing to that increment relative to the original
interval. If supplied, it also becomes the timed keyboard increment unless
`keyboardStep` is set. Set `dateOnly` on an interval to edit calendar
days instead. Each keyboard step then moves one calendar day in `timeZone`,
including days with daylight-saving transitions. Date-only endpoints represent
zoned calendar dates and proposals normalize them to zoned midnight. A milestone can move but has no duration to resize.

`onActivate` receives the interval for application-owned details. Press F2 or double-click an
interval to activate it. Enter also activates a read-only interval.
Press S to select an interval, or Shift+S to add or remove it from the selection.
Selection and activation do not open a built-in detail view.

Hover or focus a bar to see its dates, time zone, progress, baseline, and editing status.
The details close during an edit and on Escape.
Individually locked bars in editable schedules have a lock marker. Locked milestones use a neutral fill. Progress uses the shared schedule paint.

`onRangeChange` receives a requested visible range. The caller accepts it by
updating `range`. The application can use this callback to load records. Keep request cancellation, stale responses, and cache
policy in the application.

`timeZone` controls display and defaults to UTC. `locale` overrides the nearest locale scope, with `en-US` as the fallback.
Changing the display zone does not change stored instants. On the elapsed-time
axis, moving timed intervals preserves elapsed duration. Set `dateOnly` for dates that follow calendar
days in `timeZone`. Pointer edits snap to the nearest local midnight. Each
keyboard increment moves one calendar day. Date-only moves preserve the number
of calendar days across daylight-saving changes. Supply local-midnight instants
for date-only records. Pass the same range, data, and formatting choices for
server rendering and hydration.
`renderRow` and `renderInterval` receive the original record for custom content.

### Instant cards

Set `cardScale="sequential"` for read-only cards in equal columns, one column per distinct start time. Set `cardScale="actual"` for cards placed on the elapsed-time scale. Supply equal start and end dates for each card. Use a range that includes the card instants. Actual mode uses the same regular time ticks as the schedule axis and `onRangeChange` for pan and zoom. Sequential mode scrolls horizontally when its columns need more room.

The interval label is the card title. `renderInterval` supplies its body. The shared theme sizes the cards and Gantt measures their content to fit the rows. Overlapping cards occupy separate lanes. Dependencies use arrows from the previous card to the next. `renderIntervalTooltip` supplies the shared hover and keyboard-focus tooltip. Set `formatTime` to format the axis and card time labels, and `rowHeading` to label the row column.

### Large datasets

The shared virtualizer mounts visible rows and a buffer. The timeline clips offscreen content and draws connectors that cross the viewport. The supplied records and their indexes still occupy memory.

Accepted edits scan the interval array. Rows with changed intervals repeat lane packing. Unchanged row heights retain virtual measurements. The default height is 480 CSS pixels. Set `rowHeight` and `labelWidth` to change the initial row and label geometry.
The defaults are 40 and 200 CSS pixels. The label column shrinks with the viewport. Use `height="auto"` inside a parent with definite height.

## Application ownership

Supply accepted dates, rows, range, expansion, selection, and relationships. Own scheduling rules, working calendars, critical paths, validation, loading, and persistence. Summary intervals come from the application.

## Gallery

Open `?gallery=gantt` for an editable hierarchy, overlapping intervals, and a selectable 10,000-row fixture.

In Clean Alt and Clean UI, the Gantt and Event calendar galleries use a single
outlined schedule panel containing the fields and grid. Summary, actions,
legend and help sit on the page, as in the Week scheduler. Schedule items share
its neutral outlines, inverted faces, diagonal hatch and compact time labels.
Gantt progress uses the hatch, and dependency lines use the diagram edge paint.
Selection and keyboard focus use fills and text cues.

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

Pass an optional `resultsHeaderAction` to `EventCalendar.Toolbar` for a control immediately after the date range.
It uses the shared table title styles. Toolbar children stay with the navigation controls.

The toolbar offers Month, Week, Day, and Agenda. Use `enabledViews` to limit the choices. The calendar uses the first enabled choice if the requested view is unavailable. It shows no view if the list is empty. Use `useEventCalendar()` for the same navigation operations in a custom toolbar.

`onRangeChange` reports the initial coverage and each accepted change to the view, boundaries, or time zone. Month reports all 42 civil dates in `visible` and the named month in `active`. A civil date is a date without a time zone. Agenda reports the named month in both fields. Week and day report their own period in both fields. Each range includes zoned boundary instants in `timed`. An instant is a point on the timeline.

Use the accepted range to load records and expand recurring events in the application. Set `loading` while a request is pending. Previous and next step by the current view. Agenda steps by month. The toolbar keeps the anchor date when you switch views.

Week and day use 30-minute slots by default. The grid skips missing clock times and labels both copies of repeated times. In a week with a clock change, each day shows its own scale. The view starts at the first timed event on the anchor day. If the anchor day has no timed events, the view starts at 08:00 or at the earliest timed event on another visible day, whichever is earlier.

All-day records and timed events of at least 24 elapsed hours appear in the all-day strip. The strip uses two event lanes. Timed events that cross midnight appear as separate fragments. The calendar keeps each record’s original endpoints. A timed more button lists a group of hidden events and the visible events that overlap it.

Use the arrow keys to move between slots and days. Use Home or End to reach the first or last slot. Use Page Up or Page Down to change the displayed period. Use Tab or Enter to reach events in the current slot. Press Escape to return from an event or close its overflow list.

Agenda shows the days that have events in the anchor month. Its date headings stay visible while you scroll. It renders a window of rows and moves focus as the window changes. Use the arrow keys to move between events. Use Home or End to reach the first or last event.

The default time zone is UTC. Pass `locale` and `firstDayOfWeek` to customize the labels and week order. Sunday is 0. The default is Monday. Set `weekLength={5}` with Monday as the first day for a work week.
Set `weekdayHeader="weekday"` for weekday names alone. Set `showAllDay={false}` to hide the empty all-day strip.
An event can set `appearance` to `outline`, `filled`, or `hatched` for monochrome presentation. Week displays the requested number of consecutive days, from one through seven. Navigation advances by seven days. If you omit the locale, the browser reads the nearest language declaration when it attaches. Supply the same locale and `now` instant on the server and client for matching initial labels and markers. If you omit `now`, the browser starts the clock after it attaches. If you also omit the anchor, the browser chooses the date at that time.

Give the root a height through its parent to fill an application page. At phone width, Month shows the chosen day’s list under the grid. Below a container width of 600 px, Week shows one day with buttons for the days in the week. Use `defaultView="agenda"` for a phone schedule that opens as a list. Use `onActivate` to open details when the user clicks a display or read-only event. Week, Day, and Agenda use focusable text in those modes if you omit that callback. Use `renderEvent` to customize the contents of an event.

### Select dates and request events

Pass `selection` to supply the accepted span. Pass `null` to keep the selection empty. If you omit `selection`, `defaultSelection` sets its initial value. `onSelectionChange` receives a proposed span or `null` when the user clears it. To decline a controlled request, keep supplying the current value.

Press Space on a date or slot to start a selection. Hold Shift and use the navigation keys to extend it. Press Enter to commit the selection. Press Escape to discard the draft. You can also tap a date or slot, then use the selection controls.

Pass `onCreate` to receive an `EventCalendarCreate` request. Its `span` contains the selected endpoints, and its `input` identifies the input method.

Drag across empty times or all-day dates, then release to request creation. With the keyboard, press Enter to request creation from the draft. Press Escape during either gesture to cancel it. The calendar calls `onSelectionChange` first if you supply it. For a controlled selection, the application must accept the span before the calendar requests creation.

Tap or click a single empty date or slot to open the selection bar. If you supply both callbacks, use Select range to commit the span. Then use Create event to request creation. The application can open a Sheet and add the event after the user saves.

### Accept moves and resizes

Import EventCalendar from `@wfe/components/event-calendar`.
Pass `onChange` to enable editing.
Set `readOnly` on the calendar or a record to prevent edits.
Set `resizable={false}` on a record to permit moves only.

The `EventCalendarEdit` request contains the ID, the previous record, the proposed span, the edit kind, and the input method. The input method is `pointer` or `keyboard`. If `canEdit` returns `false`, the calendar declines that candidate.

To accept an edit, supply the new record in `events`. The calendar clears its preview at the end of the gesture. During a save, the application can supply a pending record and make it read-only. The application can apply an adjusted span or keep the original record.

Use `createUndoStack` from `@wfe/components` to record the previous and accepted
event values after a move, resize or event form save succeeds. Record a creation
as one change from an absent record to the new event. Disable replay during a
pending save and keep temporary saving records and selection previews out of
history. The Edit the schedule gallery recipe includes Undo and Redo buttons
and shortcuts for accepted event changes. See the
[undo stack contract](drag-and-drop.md#undo-and-redo).

In Month, move all-day and timed events by date. In Week and Day, move events in the all-day strip by date. Both moves keep the local start time and elapsed duration of timed events. If the destination clock time is missing, the calendar declines the move.

Month supports both resize edges for all-day events. In Week and Day, dragging a strip edge by date keeps that endpoint’s local time. Dragging a timed edge into the time grid uses the destination slot. An edit preserves the record’s all-day or timed form.

In edit mode, double-click or double-tap an event to call `onActivate`. A single click gives the event focus. Use `onActivate` to open an editor with date and time fields. Press Enter or F2 on the event to open that editor when inline title editing is disabled.

Drag the event body to move it. Drag a start or end handle to resize it. On a touch screen, hold the event or handle before you drag.

Set `snapStep` in whole minutes to choose the timed grid and edit increment.
The default is 30 minutes. For example, `snapStep={10}` gives ten-minute
selection, pointer and keyboard steps. Slot boundaries follow the calendar's
time zone, including missing and repeated local times during clock changes.

Focus an event and press Space to start a move. Use the arrow keys to choose a new time. Press Space to send the request. Press Escape to cancel. Press F2 to open the editor. Use Tab to reach the start and end handles if the event has them. On a resize handle, press Space or Enter to start or finish.

### Edit event titles

Pass `onRename` to request inline title changes. Its `EventCalendarRename`
request contains the event ID, previous event and proposed label. Focus the
event and press Enter or type a character to begin editing. Enter saves the
draft and Escape cancels it. Focus returns to the event. F2 or double-click
opens event details when `onActivate` is supplied. Space starts a move as
before. The calendar and individual event read-only flags apply to title
editing. Update the event's label in `events` to accept the request.

The Edit the schedule gallery recipe records accepted renames in its existing
undo history.

The Week scheduler gallery (`?gallery=week-scheduler`) demonstrates a five-day
work week with ten-minute snapping, overlapping bookings, inline titles, Undo
and Redo. The example's application accepts bookings between 08:00 and 18:00
with a minimum duration of 30 minutes. Its booked-hours total sums accepted
booking durations, including overlapping bookings, and excludes time away.
