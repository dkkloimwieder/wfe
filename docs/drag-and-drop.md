# Drag and drop components

The drag and drop API supports generic targets, sortable lists, and boards. These components share one engine, and applications decide which moves to accept.

Contents

- [Drag and drop](#drag-and-drop)
- [Spatial focus](#spatial-focus)
- [Undo and redo](#undo-and-redo)
- [Span editing](#span-editing)
- [Drag-and-drop engine](#drag-and-drop-engine)

## Drag and drop

Drag and drop registers sources and targets and requests moves between them.

### Import

Import generic dragging from `@wfe/components/dnd`, controlled sorting from `@wfe/components/sortable`, and board components from `@wfe/components/kanban`.

### Example

```jsx
import {
  createDragDrop,
  createDraggable,
  createDroppable,
  DragHandle,
} from '@wfe/components/dnd'

export function MoveRecord(props) {
  const scope = createDragDrop({ onDrop: props.onDrop })
  const source = createDraggable(scope, {
    id: 'record',
    label: 'Record',
    data: null,
  })
  const target = createDroppable(scope, {
    id: 'archive',
    label: 'Archive',
    data: null,
  })
  return (
    <>
      <div ref={source.ref}>
        <DragHandle drag={source} label="Move record" />
      </div>
      <div ref={target.ref}>Archive</div>
    </>
  )
}
```

### Behavior and options

#### Generic scopes

Call `createDragDrop` inside a Solid owner. Register sources with
`createDraggable` and destinations with `createDroppable`. Each registration
receives an application ID, an accessible label, and arbitrary application
data. Attach the returned `ref` to the element. Attach a source's `handleRef`
to its separate handle, or use `DragHandle` with that registration.
Keep editable content and ordinary actions outside the handle.

Source IDs must be unique within the source registry. Destination IDs must
be unique within the destination registry. The two registries are separate.
Use stable primitive IDs. Supply changing options through reactive getters.
The scope's `disabled` option stops movement. Its `revision` token lets the
application invalidate a gesture when relevant data or layout changes.
Droppable `accepts` callbacks decide whether that source can target them.

`operation` exposes the current source, optional target, input method and
pointer coordinates. The scope emits start, over, drop and cancel callbacks.
`subscribe` observes those lifecycle events and returns an unsubscribe
function. Dispose subscriptions with their owner. Registrations and the
scope dispose their engine resources with their Solid owner.

A completed drop emits one request. Cancellation emits none. If a callback throws, the error propagates and gesture cleanup still runs.

`requestDrop(sourceId, targetId)` is the non-drag alternative. Use it from
buttons or menu items. It validates the same registered source and target.
Its boolean result reports whether a valid request was dispatched, not
whether the application accepted or persisted the request.

#### Spatial focus

`createSpatialFocus` from `@wfe/components` moves focus to the nearest supplied focus stop in the direction of an unmodified arrow key, favoring aligned items. Supply `items()` to return the enabled elements within a region, and pass its `onKeyDown` to the region's key handler. Set `disabled` during a gesture or inline edit. An optional `focus(element)` callback can reveal elements in a transformed viewport. Kanban cards and Diagram nodes use this behavior before pickup or connection.

#### Keyboard and presentation

Space or Enter picks up a focused handle. Arrow keys select an eligible
target. Space or Enter requests the drop. Escape cancels. Generic scopes
use spatial navigation by default. Supply `navigate` when application
layout requires a different target order. Sortable lists use their accepted
order and orientation. Existing table column keyboard commands remain
immediate moves, alongside the existing move menu.

During an active pointer drag or Gantt resize, a transparent interaction layer
blocks unrelated hover, clicks, wheel input, and keyboard actions. Escape cancels
only the gesture. Edge scrolling and drop targets remain active beneath the layer.
Drop, cancellation, and disposal restore normal interaction. Keyboard drags keep
the controls described above.

`DragDropFeedback` supplies an optional live region and keyboard instructions.
Pass `instructionsId` and connect a handle through `aria-describedby`.
Use `message` to provide localized lifecycle messages. Its default drop
message says that a move was requested. It does not announce acceptance.

`DragPreview` renders a pointer preview in a portal. By default it renders
only the source label. It never clones the source element or copies form
controls and IDs. Its optional child callback receives a reactive operation
accessor. A custom renderer must supply display-only content, with no reused
source nodes, IDs, inputs, focus stops, or application field subscriptions.
The preview wrapper is inert, hidden from assistive technology, and excluded
from pointer hit testing. It follows the nearest shared portal/theme scope.
`mount` can supply a different portal root. A transformed ancestor can still
establish a containing block, so choose an appropriate mount for such layouts.

The preview does not render for keyboard gestures.
`DropIndicator` supplies a caller-positioned insertion marker. Preview and
indicator accept neutral, primary, secondary, and accent theme roles. `DragHandle`
uses the shared Button and its existing appearance and decoration options.
The presentation helpers do not animate, including under reduced motion.

#### Controlled sorting

`createSortable` receives accepted containers with ordered item IDs and an
`onMove` callback. Container IDs must be unique, and each item ID must occur
once across all containers. Register list roots with `createSortableContainer`
and items with `createSortableItem`. The returned item registration provides
both an element ref and a separate handle ref.

The final move identifies the item, its source container and index, and a
destination container and `beforeId`. A null `beforeId` means the end of the
destination. `moveSortableItem` is an immutable helper that applies a valid
request to accepted arrays. It leaves arrays unchanged when IDs or the recorded
source position no longer match. The application can use its own update logic
instead.

`preview` describes a temporary insertion destination. Hovering does not
reorder application arrays or move existing DOM nodes optimistically.
`requestMove` provides the same final-request contract to menus and buttons.
`canMove` restricts candidate moves before dispatch. A changed accepted
membership/order, disabled scope, removed source, or invalidated target
cancels the active gesture. A rejected request leaves accepted order intact.

#### Undo and redo

Import `createUndoStack` from `@wfe/components`. Create one stack per application
region. Supply an `apply(value, previous, direction)` callback that applies an
immutable recorded value to the application's records. Return `false` to decline
replay and keep the history position. The direction is `undo` or `redo`.

After accepting a move in `onMove`, call `record(before, after)` once with the
accepted order before and after the change. Use the same contract for a batch of
changes. Record after an asynchronous save succeeds. Skip recording previews,
cancellations and rejected requests. Identical values by `Object.is` are ignored.
A new accepted change clears the redo history. Call `clear()` when replacing the
record set or starting a new session.

Bind shared buttons to `undo` and `redo` and disable them using `canUndo()` and
`canRedo()`. Attach `onKeyDown` to the containing region to handle Ctrl+Z, Cmd+Z,
Shift+Ctrl+Z, Shift+Cmd+Z and Ctrl+Y. Text editing keeps its own shortcuts. The
reactive `disabled` option pauses replay during a drag or an outstanding save.
The replay callback is synchronous and can validate its expected previous value.

#### Span editing

Import `createSpanEdit` from `@wfe/components` to share a move or resize
session. Supply a `destination` accessor, a `propose(session, point, step)`
function that converts the destination to a requested span, and `onChange`
to receive the completed proposal. The optional `snapStep` specifies a
positive whole increment in the adapter's coordinate units. Read `step()`
when creating the adapter's snap points.

Call `begin(session)` when the drag engine picks up the item, then use
`preview()` to display the candidate. If supplied, `canEdit` filters the
proposal. Call `commit(point)` on a valid drop or `cancel()` on Escape or
an invalid drop. Both clear the preview. A changed `revision` accessor or
snap step invalidates the current proposal, and the drag engine can cancel
the gesture. Keep accepted records and undo history in the application.
EventCalendar converts dates into zoned time slots, and Gantt converts
timeline movement into elapsed milliseconds or calendar days.

#### Board composition

`KanbanBoard`, `KanbanColumn`, and `KanbanItem` provide layout, shared Card
presentation, handles, and indicators. The caller supplies titles, records,
counts, actions, empty states and accepted item order. A separate horizontal
sorter can control column order. Card content and application actions remain
ordinary components. The board does not define issue status or persistence.

`autoScroll` controls edge scrolling independently of sorting orientation. It
accepts `"both"` (default), `"horizontal"`, `"vertical"`, or `false`, on both
`createDragDrop` and `createSortable`. Changing it cancels the active drag.
Table column scopes use horizontal scrolling, so column dragging does not trigger
vertical edge scrolling. Board scopes keep both axes.

#### Board presentation options

Set `--ui-kanban-column-width` on the board to choose the preferred minimum
column width. Columns still grow to fill available space and the board scrolls
when needed. The Task board gallery uses narrower columns to show four lanes.

`KanbanItem` puts `title` on the left and `actions` on the right in one header
row. The title shows up to two lines. The optional `description` slot shows up
to two lines of small, muted text. Use `children` for custom content.

Pass badges and other details to `meta` for a footer row that wraps. Add
`data-kanban-footer-end` to the last DOM element to align it to the end of the row.
Use `ui-kanban-item-id` for a muted identifier with evenly spaced digits.

With a card or its move handle focused, use the arrow keys to focus nearby cards before picking one up.

| Mode                                  | Keys before a drag                                                                                                                                         |
| ------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `dragSurface="card"` with `onOpen`    | Focus the card. Press Enter to open it or Space to pick it up.                                                                                             |
| `dragSurface="card"` without `onOpen` | Focus the card. Press Space or Enter to pick it up.                                                                                                        |
| `dragSurface="handle"` (default)      | Focus the move handle in the header. Press Space or Enter to pick up the card. If the card has `onOpen`, focus the card itself and press Enter to open it. |

During a drag, use the arrow keys to move the card. Press Space, Enter, or Tab
to drop it. Press Escape to cancel. To replace the default drag instructions,
pass the ID of your own instructions as `instructionsId`. Match the text to the
mode in the table.

Pass `onOpen(card)` to open a record from a click on the card body or Enter on
the focused card. Use the card element to restore focus after closing the
record. Controls inside the card keep their own behavior. To cancel opening
from Enter, call `preventDefault()` in `onKeyDown`.

Pass `onRename(title)` to enable inline title editing. The focused card
starts editing on Enter or a typed character. Enter saves, Escape cancels,
and both return focus to the card. Space still starts a drag when the card
is the drag surface. If the card also has `onOpen`, click or press F2 to
open its details. Update the accepted label and title in the application.
Read-only cards cannot be renamed. Try title editing in `?gallery=kanban`.

Cards accept the shared `decoration` color roles (`primary`, `secondary`,
`neutral`, `true` for primary, or `false` to disable). `decorationHover` and
`decorationFocusWithin` default to true. `decorationAlways` keeps decoration
visible. `decorationActive` lets the application keep it visible during editing
or another selected state. These reuse the Theme's decoration geometry.

Columns accept the same options with the `headerDecoration` prefix, including
`headerDecorationAlways`. `frameless` removes the column frame and surface so
its header and cards can sit on the surrounding canvas. Stage colors and the
meaning of each stage remain application choices.

Read about the [shared engine](#drag-and-drop-engine) for adapter behavior.

### Application ownership

Supply source and target IDs, labels, data, accepted order, and drop rules. Own record updates, permissions, asynchronous requests, and persistence.

### Gallery

Open `?gallery=drag-and-drop` for generic targets and sorting. Open `?gallery=kanban` for a board with card actions and move menus. Open `?gallery=task-board` to move jobs between Research, Code, Review and Done. Run or pause simulated work, try the two-card Code limit, and undo or redo accepted moves. Simulated completions in one tick form one history entry.

## Drag-and-drop engine

Generic drop targets, sortable lists, table columns, Kanban, Diagram, Gantt, and EventCalendar editing share one engine.

### Import

The Solid adapter exposes the [public drag and drop API](#drag-and-drop). It keeps engine types inside the package.

### Behavior and options

The adapter uses `@solid-primitives/drag-drop` for pointer tracking and collision detection. Registrations bind to mounted elements, and their Solid owners dispose gesture listeners, observers and subscriptions. Table column dragging uses the same scope and sortable registrations.

The shared adapter supplies activation constraints, pointer capture, nearest-container edge scrolling, directional keyboard navigation, announcements and a display-only preview. Sortable hover computes a temporary destination, preferring a card or item under the pointer within its container. Diagram port connections require a pointer intersection. A completed drop requests one move, and the application supplies the accepted order.

### Application ownership

Applications keep their records, order, permissions, and persistence.
