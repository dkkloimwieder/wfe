# Display

These components present values and status. They share styling and accessibility conventions across views.
Use `FieldValue` with `multiline` for wrapping text or `renderValue` for custom unformatted content. Set `framedValues` on SummaryList to frame its values.

Contents

- [Status tiles](#status-tiles)
- [Toast notifications](#toast-notifications)
- [Status and display messages](#status-and-display-messages)
- [Tooltips](#tooltips)
- [Avatars](#avatars)
- [Hover cards](#hover-cards)

## Status tiles

StatusTile presents a labeled value and an explicit status.

### Import

Import `StatusTile` and `TileRow` from `@wfe/components`.

### Example

```tsx
import { StatusTile, TileRow, uiScope } from '@wfe/components'
import '@wfe/components/styles.css'

export function Summary() {
  return (
    <section {...uiScope()}>
      <TileRow>
        <StatusTile
          label="Available records"
          value={1250}
          format="number-grouped"
          detail="Current snapshot"
          state="ok"
        />
        <StatusTile label="Queue" value={12} state="warning" />
        <StatusTile label="Snapshot" value={undefined} state="unknown" />
      </TileRow>
    </section>
  )
}
```

### Behavior and options

The supported states are `ok`, `warning`, and `unknown`.

TileRow uses the existing DashboardGrid implementation.
Its columns wrap as the available width decreases.
The existing `--ui-panel-min-width` variable controls the minimum preferred width.
Children retain their natural content height and share each grid row's height.

StatusTile composes the existing Card, Badge, and ValueDisplay.
It uses Card's border, padding, radius, and surface.
It reads the existing `--ui-panel-shadow` role, with no shadow when that role is absent.
Badge supplies the existing success, warning, and neutral tones.
Visible state text preserves meaning when colors are unavailable.
No new palette belongs to these components.

#### Values and text

Without a format, StatusTile renders the value as text.
Null, undefined, and empty strings use `messages.emptyValue`, which defaults to empty text. Zero and false remain values.
The optional format uses the existing ValueDisplay contract.
Locale, date pattern, time pattern, and timezone use its existing properties.
Read [display formatting](tables.md#shared-value-formatting) and [date formats](inputs.md#date-and-time-inputs) for those contracts.
Formatting does not change the raw value.

Long values wrap inside the card.
Labels and detail occupy one visual line with an ellipsis when space is insufficient.
Their full text remains in the DOM and native title attributes.
Omitted or empty detail renders no paragraph.
System labels and state text use the shared uppercase style. Values and detail preserve their normal text.

Each tile is a named group by default.
The label supplies its accessible name through a generated DOM association.
Native Card properties preserve caller roles, accessible naming, IDs, classes, events, styles, and refs.
The application decides whether to add live announcements.
TileRow supplies layout only. When naming the row, also supply an appropriate native role.

The [example](../examples/README.md#status-tiles) covers all states, formats, missing detail, long text, shared themes, and narrow layouts.

### Application ownership

Supply the value, state, and optional detail. Own thresholds, requests, polling, persistence, and any live announcements.

### Gallery

Open `?gallery=dashboard-layout` for tiles in a responsive row.

## Toast notifications

A toast is a notification that leaves the rest of the page usable.

Import `ToastProvider` and `useToaster` from `@wfe/components/toast` or `@wfe/components`. Mount one `ToastProvider` around the part of the app that sends notifications. Call `useToaster()` in a child component. Call its methods from client event handlers or pass them to other client code. [Toast example](components.md#toast)

| Method                | Behavior                                                   |
| --------------------- | ---------------------------------------------------------- |
| `show(notification)`  | Adds a toast and returns its ID.                           |
| `update(id, changes)` | Changes the supplied fields on a visible or waiting toast. |
| `dismiss(id)`         | Removes a visible or waiting toast.                        |

Supply a text `title`. You can add a `description` and choose `neutral`, `success`, `warning`, or `danger` for `tone`. The default tone is `neutral`. An optional `action` contains a button `label` and an `onClick` callback. The action leaves the toast open unless the callback dismisses it.

The provider shows up to `maxVisible` toasts. The default limit is three. Toasts wait in the order that you add them. The timer starts when the toast appears and defaults to 5,000 milliseconds. Set `duration` to choose a different time. Set `persistent: true` to keep the toast open until dismissal.

Hover or focus pauses the timer for that toast. Changes to its duration or persistent setting reset its timer. Press Escape while focus is inside a toast to dismiss it. The stack appears and disappears without animation.

A live region prompts screen readers to announce text changes. The provider uses one to announce the title and description of each visible toast.

Pass `messages` to change the region label and close button text. The application supplies the title, description, and action label. Use `Toast` and its parts when your application controls each notification through JSX.

## Status and display messages

Display message overrides replace owned labels and status text.

### Import

Import `Toast`, `AlertDialog`, `ValueDisplay`, and `StatusTile` from `@wfe/components`.

### Example

```jsx
import { ValueDisplay } from '@wfe/components'

export function ActiveStatus() {
  return (
    <ValueDisplay
      value={true}
      format="boolean-symbol"
      messages={{ yes: 'Active', no: 'Inactive' }}
    />
  )
}
```

### Behavior and options

| Component    | Message type and defaults                      | Keys                                                   |
| ------------ | ---------------------------------------------- | ------------------------------------------------------ |
| Toast        | `ToastMessages`, `toastMessages`               | `regionLabel`, `dismissLabel`, `close`                 |
| AlertDialog  | `AlertDialogMessages`, `alertDialogMessages`   | `cancel`                                               |
| ValueDisplay | `ValueDisplayMessages`, `valueDisplayMessages` | `yes`, `no`, `emptyValue`                              |
| StatusTile   | `StatusTileMessages`, `statusTileMessages`     | `ok`, `warning`, `unknown`, plus the ValueDisplay keys |

These exports are available from `@wfe/components`. AlertDialog also exports its contract from `@wfe/components/alert-dialog`.

`ToastProvider` passes its messages to the shared `Toast.Region`. `Toast.Region` supplies messages to the toasts inside it. Each `Toast` can override those messages. `Toast.CloseButton` can override them again. Explicit `aria-label` and button children take precedence.

AlertDialog supplies its cancel message to AlertDialog.Cancel. The trigger and outside pointer input leave an open alert dialog in place. Escape targets Cancel, or the close button when Cancel is absent. It activates the target only if the button is enabled. The cancel part also accepts a partial messages override. Explicit cancel children and `aria-label` keep their existing precedence. The application supplies the alert title, description, and action text. Generic Dialog.CloseButton has no default label to translate.

When AlertDialog closes, its default focus return tries the trigger, a nearby focusable control, then the containing region. [Overlay focus contract](contracts.md#overlay-button-presentation).

ValueDisplay uses `yes` and `no` for boolean text and the accessible name of a boolean symbol. `emptyValue` replaces null, undefined, or empty-string values. It defaults to an empty string. StatusTile forwards these messages to formatted values and uses `emptyValue` for an empty unformatted value. Unformatted nonempty values remain caller content.

Messages do not select number or date formats. Continue to supply `locale`, date/time formats, and timezone separately. The low-level `formatDisplayValue` helper returns English boolean text. Use ValueDisplay to translate that text.

### Application ownership

Supply message overrides and application content. Choose formatting locale and time zone separately from the message language. Own notification titles and alert actions.

### Gallery

Open `?gallery=display` for display controls and notifications. Open `?gallery=dialogs` for AlertDialog.
Open `?gallery=toast-provider` to show notifications in four tones and update or dismiss the latest one.

## Tooltips

A focusable Tooltip trigger with `aria-disabled="true"` can explain why an action is unavailable.
Clicking that trigger keeps its tooltip open. The application controls whether the action runs.

Open `?gallery=overlays` for Tooltip examples.

## Avatars

Import `Avatar` from `@wfe/components/avatar` or the package root.
Pass `src` and `name` to show a photo and use the person's initials as the fallback.
Pass text or a decorative node to `fallback` to replace the initials.

```tsx
import { Avatar } from '@wfe/components/avatar'

export function ProfilePhoto() {
  return <Avatar name="Nadia Chen" src="/profile.webp" />
}
```

The fallback remains visible until the image loads and returns if the image fails.
The avatar reserves the same space in both states.
Choose `small`, `medium`, or `large` to use the theme's table control, control, or row height.
The default shape is square. Set `shape="circle"` for a round image.

Set `alt` to override the accessible name. If nearby text already names the person, set `alt=""` to make the avatar decorative.
Open `?gallery=avatar` to switch between a photo and its fallback.

## Hover cards

Import `HoverCard` from `@wfe/components/hover-card` or the package root.
Give the trigger an `href`. Give the preview a `label` and supply its `content`.
The link follows its normal destination on click, Enter, or a touch tap.

```tsx
import { HoverCard } from '@wfe/components/hover-card'

export function PersonLink() {
  return (
    <HoverCard
      href="/people/nadia"
      label="Nadia Chen preview"
      content={<a href="/people/nadia/contact">Contact Nadia</a>}
    >
      Nadia Chen
    </HoverCard>
  )
}
```

The preview opens after a pointer pause and opens as soon as the link receives keyboard focus.
Focus stays on the link when the preview opens. Press Tab to enter the preview and continue to its actions.
If the preview has no actions, Tab focuses the preview itself.
Press Shift+Tab from the first action to return to the link. Press Escape to close the preview and return from the card.
The card stays open while the pointer crosses into it. It closes when the pointer leaves or focus moves outside.

Use `open` and `onOpenChange` to control the state. To accept a request, update `open` in the callback.
Return `false` to reject a request. Use `defaultOpen` for an initial local state.
`placement` sets the preferred side and alignment. `openDelay` sets the hover delay in milliseconds.

Open `?gallery=hover-card` to preview a person, use the actions, and reject an open request.

## Message and log viewport

Import `LogViewport` and `LogViewportProps` from `@wfe/components/log-viewport` or the package root.

Pass the ordered `entries`, a unique and stable `getKey` function, and a row renderer as children.
Supply an `estimateSize` in pixels or a function that estimates each row.
The viewport measures rendered rows and keeps a visible entry in place when earlier entries arrive.

The viewport follows new entries at the bottom by default.
Scroll up to pause following. The jump button shows how many entries arrived during the pause.
Press Home to reach the start. Press End or use the jump button to return to the latest entry.
Use `onReachStart` to request earlier entries. The application owns loading and retention.

Pass `follow` with `onFollowChange` to control following.
Keep the current property value to reject a request.
Without `follow`, set `defaultFollow` for the initial state.
Return `false` from the callback to reject a local update.
Use `jumpLabel` and `jumpCountLabel` to change the button text.

Give the viewport a `label` or `aria-labelledby` for its accessible name.
Set `announce` for polite chat announcements.
Leave it off for log streams that produce frequent entries.

Open `?gallery=log-viewport` for chat history, a stream with 50,000 entries, and rejected follow requests.

## Markdown

Import `MarkdownView` and its types from `@wfe/components/markdown`. It shows CommonMark, task lists, tables, strikethrough, and automatic links. Raw HTML appears as text. Input over a display limit shows a message and a source excerpt.

Pass the current source as `value`. If a task can change, pass `onValueChange`. The callback receives the proposed source and the index of the changed marker. To accept the request, update `value`. To decline it, keep the current value.

A task marker that spans several source characters stays read-only.

```tsx
import { createSignal } from 'solid-js'
import { MarkdownView } from '@wfe/components/markdown'

export function ReviewChecklist() {
  const [value, setValue] = createSignal('- [ ] Review the draft')
  return (
    <MarkdownView
      value={value()}
      onValueChange={(next) => {
        setValue(next)
      }}
    />
  )
}
```

Links use the built-in URL policy. Use `allowLink` to reject more links. Use `baseUrl` to resolve relative destinations against a trusted HTTP or HTTPS address. Images load only when `allowImage` accepts the destination. Otherwise, the image description appears as a link if the link policy permits it.

After `allowImage` approves a destination, `imageSource` can supply another address for display.
For example, an application can return a local object URL for an uploaded issue attachment.
The application releases that URL when it no longer needs the preview. The Markdown source keeps the attachment address.

Pass `anchors` to enable links to headings in the same view. Use `headingOffset` to fit the document into the page's heading levels. Pass translated labels through `LocaleProvider` with `markdownMessages`.

Open `?gallery=markdown` to see a live viewer and a checklist with accepted and rejected requests.
