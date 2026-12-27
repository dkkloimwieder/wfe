# Inputs

These controls accept numbers, dates, colors, files, and choices. Each section explains how the control handles values and sends change requests.

Contents

- [Inline editing](#inline-editing)
- [Numeric inputs](#numeric-inputs)
- [Locale and direction](#locale-and-direction)
- [Date and time inputs](#date-and-time-inputs)
- [Calendar and date picker](#calendar-and-date-picker)
- [Calendar ranges](#calendar-ranges)
- [Color picker](#color-picker)
- [File selection](#file-selection)
- [Sliders and ranges](#sliders-and-ranges)
- [Toggles and groups](#toggles-and-groups)
- [Combobox matching](#combobox-matching)
- [Reference select](#reference-select)
- [One-time codes](#one-time-codes)

## Inline editing

Import `createInlineEdit` from `@wfe/components`. Supply `getText(item)`,
`onSave(item, text)` and `restoreFocus(item)`, with an optional
`canEdit(item)` predicate. The controller exposes its current `session`,
`start(item, text?)`, `onKeyDown(event, item)` and `cancel()`.
Use the accepted text as the initial draft or pass replacement text to
`start`. The key handler starts editing on Enter or a typed character.
Space remains available for drag and selection gestures by default.
Set `startOnSpace: true` to let a plain Space start a replacement draft.

Render an `Input` while a session is present, keyed by the session.
Set its `defaultValue` to `session.text` and create its input ref with
`edit.bindInput(session)` inside the editor's owner. The ref focuses the input. It selects existing text or places the caret after replacement text. Enter saves, Escape cancels, and blur saves.
Enter and Escape return focus through `restoreFocus`. The application
accepts changes by updating its records.

Table header names, Table cells, Kanban card titles and EventCalendar event
titles share this controller. See [range edits](tables.md#range-edits).

## Numeric inputs

NumberInput edits a controlled number through the shared text input.

### Import

Import `NumberInput` and `NumberInputProps` from `@wfe/components/number-input` or the package root.

### Example

```tsx
import { createSignal } from 'solid-js'
import { Field, Label, NumberInput } from '@wfe/components'

export function NumericAmount() {
  const [amount, setAmount] = createSignal<number | undefined>(undefined)
  return (
    <Field>
      <Label>Amount</Label>
      <NumberInput name="amount" value={amount()} onValueChange={setAmount} />
    </Field>
  )
}
```

### Behavior and options

By default, NumberInput accepts finite decimal numbers and exponents such as `-0.5`, `.25`, and `1e-7`. The default parser rejects hexadecimal values, thousands separators, `NaN`, and `Infinity`. Values use JavaScript numbers with up to 53 bits of binary precision.

The control keeps a local text draft. Incomplete text such as `-`, `1.`, or `1e-` stays visible and does not publish a value.
NumberInput and DecimalInput align their value at the end, as table cells align numbers.
Complete accepted edits preserve their spelling while the input retains focus.
After focus leaves, a valid draft returns to the accepted value's standard spelling. This also restores a complete edit that the application rejects.
Temporary focus loss during a field or panel move preserves its text and selection.
Invalid drafts remain visible after blur. Escape restores the accepted value, and an external change to that value replaces the draft. If there is no draft to restore, Escape reaches the parent, for example to close a popover.
An unchanged accepted value preserves the draft through unrelated parent updates.

The change callback receives a finite number or `undefined`. Empty text requests `undefined` by default.
Set `allowEmpty={false}` to retain empty text as an intrinsic error, an error that prevents a numeric value from forming.
Optional finite `min` and `max` constraints prevent typed updates outside their bounds. Typed values keep their precision.

#### Localized numbers

Set `locale` on the control or its nearest LocaleProvider to use localized editing. Set `format` to choose decimal, currency, percent, or unit display. Currency and unit display require a currency code or unit identifier. The format also accepts the `Intl.NumberFormat` fraction digit and symbol options.

While focused, the input shows an ungrouped draft with all accepted digits. It accepts localized digits, signs, and optional groups. The input reads valid text in its own locale first. If that reading fails, it accepts a period as the decimal separator when the rest of the text is valid. In German, `1.234` means 1234 and `12.5` means 12.5.

The display can round digits and add a currency, percentage, or unit symbol after blur. The form still submits the original accepted number. Percent values are fractions. For example, `0.25` displays as `25%`, and the user can type `25` or `25%`.

#### Stepping

Set `step` to enable keyboard stepping. ArrowUp and ArrowDown move by one step. Hold Shift with an arrow key to move by ten steps. PageUp and PageDown use `largeStep`, which defaults to ten steps. Home and End request `min` and `max` when the bound exists.

Steps follow a grid that starts at `min` or zero. Page steps use the nearest positive number of grid steps. Typing remains independent of the grid. The application can reject any step by retaining its previous value.

Set `stepOnWheel` to step with the mouse wheel while the input holds focus. Set `steppers` to show two buttons in the field frame. Set `incrementLabel` and `decrementLabel` to name those buttons. The buttons repeat while the user holds them. The input keeps keyboard focus and exposes the current value and bounds as a spinbutton.

The component inherits shared Field labels, help, errors, disabled state, readonly state, and native required attributes.
Native required validation remains separate from intrinsic numeric errors.
The visible input uses a decimal keyboard hint. A named hidden input serializes the accepted value, including its external form association.
Invalid numeric text sets native custom validity and `data-ui-invalid-input` on the visible input.
The optional `onValidityChange` callback reports intrinsic validity, including its initial state. Disabled and readonly controls report true.
Normal parent updates do not emit value changes. Owned input listeners stop callbacks after disposal.

#### Generated fields

`FormView` supports `control: 'number'` for fields whose type contains the full `number` type.
A nonnullable number defaults to `empty: 'reject'`. Blank local text then blocks submission while the accepted value remains unchanged.
An optional field requires `empty: 'undefined'`. A nullable field requires `empty: 'null'`.
A field that permits both empty values can select either policy.
Numeric literal unions require a custom control because arbitrary numeric edits cannot fit a fixed set of values.

```tsx
import type { FormDescription } from '@wfe/generator'

type NumericValues = {
  count: number
  quantity: number | undefined
  declaredValue: number | null
}

export const numericDescription = {
  id: 'numeric-editor',
  fields: [
    { field: 'count', label: 'Count', control: 'number' },
    {
      field: 'quantity',
      label: 'Quantity',
      control: 'number',
      empty: 'undefined',
    },
    {
      field: 'declaredValue',
      label: 'Declared value',
      control: 'number',
      empty: 'null',
    },
  ],
} as const satisfies FormDescription<NumericValues>
```

During native submission, `FormView` focuses the first intrinsic error and prevents a request with an older accepted number.
It uses the shared input marker, including markers inside custom fields. Disabled fields, readonly fields, and inputs associated with another form do not block.
Ordinary required checks and business validation still belong to the application when `FormView` uses `novalidate`.
Calling the application coordinator directly uses accepted values and bypasses this view-level draft guard.

The records example keeps its custom Quantity field as a thin wrapper around `NumberInput` to demonstrate extension and cleanup.
The dispatch example uses a generated nullable number for Declared value.

#### UI messages

NumberInput accepts `messages?: Partial<NumberInputMessages>` for required, invalid, minimum, and maximum errors.
Import `NumberInputMessages` and the English `numberInputMessages` defaults from `@wfe/components`.
Minimum and maximum message callbacks receive the numeric limit.
Messages do not change the numeric parser, accepted values, hidden form value, or input format.
Changing messages retains incomplete drafts and focus, updates native validation text, and does not repeat an unchanged validity callback or request a new value.

Overrides update per property. Omitted properties use the English defaults.
Validation reasons are independent of translated text. An empty translated error retains native invalidity by falling back to the English error for native validation.
Use matching initial messages for server rendering and hydration. No translation service or application policy is added.

### Application ownership

Supply the accepted number or `undefined`. Choose bounds and empty-value policy. Own business validation, units, and persistence.

### Gallery

Open `?gallery=numbers` for localized numbers, format examples, and accepted and rejected steps.

## Decimal input

`DecimalInput` stores decimal values as text. It keeps every digit without rounding.
Import `DecimalInput` and `DecimalInputProps` from `@wfe/components/decimal-input` or the package root.

Type digits with an optional minus sign and one period. For example, enter `-12.50` or `.5`.
The input rejects exponents, plus signs, group separators, spaces between digits, `NaN`, and `Infinity`.
Set `min` and `max` as decimal text. The input compares every digit.
Set `maxFractionDigits` to limit the digits after the period, including trailing zeros.
Use `InputGroup` to show a unit beside the input.

The input keeps a draft, the text that the user is editing.
A complete edit requests a value through `onValueChange(value, event)` and keeps its spelling while focused.
The request uses `0.5` for `.5` and removes extra leading zeros. It keeps trailing zeros.
When focus leaves, the input shows the accepted spelling with these same rules.
An unfinished draft such as `1.` requests `1` when focus leaves if the value fits the limits.
Invalid drafts stay visible. Press Escape to restore the accepted value. A new accepted value replaces the draft. If there is no draft to restore, Escape reaches the parent, for example to close a popover.

Empty text requests `undefined` by default. Set `allowEmpty={false}` to treat empty text as invalid.
Invalid text sets native custom validity and `data-ui-invalid-input`.
`onValidityChange` reports the initial state and later changes. Disabled and read-only controls report `true`.

The input inherits labels, help, errors, disabled state, read-only state, and native required validation from `Field`.
It uses a decimal keyboard hint. If you supply `name`, a hidden input submits the accepted text in a native form.
Open `?gallery=numbers` to try an exact decimal amount. [FormView](generator.md#forms)

## Locale and direction

Import `LocaleProvider` and `useLocale` from `@wfe/components/locale` or the package root. Set `locale` to a language tag such as `de-DE`. Set `dir` to `ltr` or `rtl`.

A control's own locale or direction takes precedence. A nested provider inherits each setting that it omits. Controls inherit direction from the DOM when no setting supplies it. Popup content carries the direction of its trigger when it opens.

The provider adds no HTML element. To set language and direction for ordinary text and controls, put `lang` and `dir` on a wrapper inside the provider. For example, put `<section lang="ar-EG" dir="rtl">…</section>` inside `<LocaleProvider locale="ar-EG" dir="rtl">`.

A provider locale sets the order of date fields, the preferred 12-hour or 24-hour clock, and the first day of the week. The existing format and week-start props override these settings. Date and time values keep their documented storage formats. Message props still supply labels and feedback.

Call `useLocale()` in a component to read the nearest settings. Its `locale()` and `dir()` functions return `undefined` for unset settings. Outside a Solid scope, pass an explicit locale to standalone formatters.

Open the gallery at `?gallery=locale-direction` to switch locale and direction and try a nested scope.

## Date and time inputs

The date and time controls edit a date, a time of day, or an instant.

### Import

Import `DatePicker`, `TimePicker`, `TimeClock`, and `DateTimePicker` from `@wfe/components`.

### Example

```jsx
import { createSignal } from 'solid-js'
import { TimePicker } from '@wfe/components'

export function StartTime() {
  const [time, setTime] = createSignal('09:00')
  return (
    <TimePicker label="Start time" value={time()} onValueChange={setTime} />
  )
}
```

### Behavior and options

#### Date input

`DatePicker` edits a Gregorian calendar date.
Its controlled value is `YYYY-MM-DD` or `undefined` for an empty field.
The value has no timezone and does not represent an instant.

`dateFormat` controls display and typed input.
The default is `yyyy-MM-dd`.
Numeric patterns contain `yyyy`, `MM`, and `dd` once each, with optional literal separators.
Each numeric part uses its stated width.
For example, `dd/MM/yyyy` shows `17/10/2026`.
Named months and non-Gregorian input calendars are outside this grammar.

`dateFormat="locale"` uses the supplied locale's numeric date order and separators.
This input uses Gregorian dates and Latin digits.
If no locale is supplied for this format, the control uses `en-US` for deterministic rendering.
Applications can supply the user's locale explicitly.
Changing format or locale updates presentation without a value callback.

Valid complete input requests a canonical date through `onValueChange`.
Incomplete or invalid text remains a local draft and does not change the accepted value.
An empty input requests `undefined`.
Blur restores the accepted display after valid input that the parent rejects.
Escape restores the accepted display and clears the local input error.
Calendar selection follows the same controlled value.

`min`, `max`, and `isDateDisabled` constrain selectable and typed dates.
The application supplies these constraints.
The control also rejects impossible dates and years outside 0001 through 9999.

The picker inherits disabled, readonly, required, and invalid states from `Field`.
It uses the shared input's label, help, error, and control registration.
A picker inside `Field` uses the external label.
A standalone picker renders its own label.
The `id` prop supports standard label integration.
The `name` prop serializes one hidden accepted ISO value, including an empty string when cleared.
Readonly fields retain this value, and disabled fields omit it.
The visible formatted input is unnamed.
Intrinsic draft errors set native input validity and notify optional `onValidityChange`.
Application-supplied errors do not change this intrinsic validity.
Readonly inputs remain focusable, but typing, calendar selection, and clearing do not request changes.

#### Time input

`TimePicker` edits a time of day without a date or timezone.
Its controlled `value` is `HH:mm`, `HH:mm:ss`, or `undefined` for an empty field.
`onValueChange` requests a canonical 24-hour value or `undefined` when cleared.

`timeFormat` accepts `HH:mm`, `HH:mm:ss`, `hh:mm a`, or `hh:mm:ss a`.
The default is `HH:mm`.
The 12-hour formats use the supplied `locale` for AM and PM text.
The input uses Latin digits.
Changing format or locale updates the display without requesting a value change.
`min` and `max` accept canonical times and include both endpoints.

Users can type a time or open the popup to choose hours and minutes.
The popup shows an analog clock by default.
The popup keeps its frame. Keyboard focus thickens the clock hand and applies the focus color to the hand and center dot.
`timeView="columns"` still selects scrollable time columns in both pickers and generated forms, but this setting is deprecated.
Formats with seconds also show a seconds choice.
The 12-hour formats add an AM or PM choice.
Incomplete or invalid input remains a local draft and leaves the accepted value unchanged.
Escape restores the accepted display.

The picker accepts `label`, `id`, `name`, and `decoration`.
It inherits disabled, readonly, required, and invalid states from `Field`.
A named picker submits the accepted canonical value through one hidden input.
Disabled controls omit that value, and readonly controls retain it.
Intrinsic draft errors block native form submission and notify `onValidityChange`.
`messages` accepts a partial `TimePickerMessages` catalog for control labels and errors.
`timePickerMessages` supplies the English defaults.

#### Standalone clock

`TimeClock` edits a `ClockValue` with numeric `hour`, `minute`, and `second` fields. It accepts `timeFormat`, `locale`, `label`, and partial `messages`. `disabled` and `readonly` stop requests. The owner applies bounds and accepts changes.
The disabled clock face uses the shared disabled colors. The read-only face keeps its normal colors and accepts focus.

#### Datetime input

`DateTimePicker` edits an instant through one combined date and time text field.
Its popup contains the shared calendar and time selection controls.
Its controlled value requires an ISO timestamp with `Z` or an explicit offset.
For example, `2024-02-29T09:15:16.123-05:00` represents the same instant as `2024-02-29T14:15:16.123Z`.
The callback requests a normalized UTC ISO timestamp, or `undefined` when cleared.
Values support up to millisecond precision.

`timeZone` defaults to `browser`.
The browser zone resolves after the control mounts or attaches to server markup.
Before that step, the visible input stays empty and disabled.
The server never guesses the user's zone from its own host.
An explicit IANA zone, such as `America/New_York` or `UTC`, renders on the server and client.
The application supplies its system timezone through this prop.
Changing the timezone or display format does not request a value change.
`compact` hides the time zone captions and the clear button beside the text input. Users can still clear the date by deleting the text.

`dateFormat` and `locale` follow the date-only input rules.
The input joins the formatted date and time with one space.
For example, `dd/MM/yyyy` with `HH:mm` displays `29/02/2024 14:15`.
`timeFormat` accepts `HH:mm`, `HH:mm:ss`, `hh:mm a`, or `hh:mm:ss a`.
The default is `HH:mm`.
The 12-hour formats use the supplied locale's AM and PM text.
All numeric input uses Latin digits.
Editing a format without seconds preserves accepted seconds and milliseconds.
Editing visible seconds preserves accepted milliseconds.

The control rejects nonexistent local times during daylight-saving changes.
It also rejects repeated local times by default.
`disambiguation="earlier"` or `disambiguation="later"` selects an occurrence of a repeated time.
These modes never shift a nonexistent time to another clock time.
An unchanged accepted instant in a repeated hour retains its known offset.
`min` and `max` constrain instants and require the same offset-bearing ISO grammar.

Complete valid typed input requests an instant immediately.
Invalid or incomplete date and time text remains local and blocks native form submission.
Escape restores the accepted display when the popup is closed.
A valid request that the parent rejects restores the accepted display when focus leaves the control.
Clearing the complete text requests `undefined`.
Removing only the time leaves an incomplete draft until the user completes or resets it.

The default popup opens on the calendar and moves to the clock after the user chooses a day.
The popup keeps the same width and anchor edge. Its height fits the current stage.
To edit only the time, click the selected day or press Enter on it.
Calendar and time choices remain local until the user selects Apply date and time.
Apply requests one complete instant and closes the popup.
Select the date above the time fields to return to the calendar.
The selected day keeps focus.
The hour, minute, and optional second fields above the clock also accept typed values.
Blur or Escape in these fields restores invalid or rejected text to the current staged value.
Cancel closes the popup and discards the pending selection.
Escape elsewhere in the popup also closes it.
The input uses `label`. The popup time selection uses `timeLabel`.
The control inherits `Field` state and serializes one canonical named value.
Its `onValidityChange` callback reports only intrinsic input validity.

When a pick or clear changes a date or time value, the picker sends a native `change` event that reaches its containing form.
If the action changes the visible text, the picker also sends an `input` event from the text field.

#### Generated forms

`FormView` accepts `control: 'date'`, `control: 'time'`, and `control: 'datetime'` for string fields.
All three controls use an empty string for an empty generated field.
The application maps other storage types through its adapter or a custom field binding.
Date descriptions accept `dateFormat`, `locale`, `min`, `max`, and `startOfWeek`.
`TimeControlDescription` accepts `timeFormat`, `timeView`, `locale`, `min`, and `max`.
Standalone time descriptions have no timezone.
Datetime descriptions also accept `timeFormat`, `timeView`, `timeZone`, `disambiguation`, and `compact`.
These descriptions contain data, not application callbacks.

The generated view blocks its DOM submit action while an editable date or time control contains an invalid draft.
It focuses that control and does not call application validation or submission.
Readonly, disabled, and removed fields release this local block.
Application validation errors remain the application's responsibility and do not prevent a retry.
A direct application call to `form.submit()` still submits accepted values.
It does not inspect drafts in a rendered view.

The [date example](../examples/generator/DateApp.tsx) shows these controls with application-owned values and callbacks.

#### Read-only output

Use `ValueDisplay` or `formatDisplayValue` for table cells, details, and summaries.
They share the numeric date/time grammar used by these inputs.
Read-only datetime output defaults to UTC.
Pass the same explicit application zone when input and output must match.
The component also supports the browser timezone after hydration.
Read [shared value formatting](tables.md#shared-value-formatting) for formats, examples, and raw-value ownership.

#### Shared validation and formatting

Date-only Calendar and DatePicker bounds share an inclusive comparison after
parsing. Either bound can be omitted. Their Gregorian YYYY-MM-DD values do not depend on the browser time zone. Datetime
normalization and instant bounds remain separate, including era validation and
conversion to the selected display timezone.

Calendar labels use a bounded Intl formatter cache keyed by locale and configuration. Locale changes update labels and preserve date buttons and accepted selection.

### Application ownership

Supply the accepted value, format, locale, and bounds. For instants, choose the display time zone and the policy for repeated local hours. Own scheduling and storage rules.

### Gallery

Open `?gallery=dates` for the pickers and standalone clock.

## Calendar and date picker

Calendar and DatePicker let users select a date without a time zone.

### Import

Import `Calendar` and `DatePicker` from `@wfe/components`.

### Example

```jsx
import { createSignal } from 'solid-js'
import { DatePicker } from '@wfe/components'

export function DeliveryDate() {
  const [date, setDate] = createSignal('2026-03-12')
  return (
    <DatePicker label="Delivery date" value={date()} onValueChange={setDate} />
  )
}
```

### Behavior and options

#### Values

Pass a valid `YYYY-MM-DD` string through `value`.
Use `undefined` for an empty value.
Handle accepted changes through `onValueChange`.
The application owns the accepted value and its persistence.

The picker keeps invalid text visible and leaves the accepted value unchanged.
Escape restores the accepted text when the calendar is closed.
The clear button requests an empty value and focuses the input. Calendar selection requests a date and closes the popup. The trigger receives focus if the calendar still owns it.

#### Calendar behavior

Arrow keys move between days or weeks.
Home and End move to the first and last days of a week.
Page Up and Page Down move between months.
Shift with Page Up or Page Down moves between years.
Keyboard movement skips disabled dates and stops after a bounded search.

Use `min`, `max`, and `isDateDisabled` to restrict available dates.
Use `locale` for calendar labels and `startOfWeek` for the first weekday.
The standalone calendar also accepts `direction` for left-to-right or right-to-left navigation.

Provide `initialMonth` for a deterministic initial view of an empty standalone calendar.
The standalone calendar defaults to January 1970 when no initial date exists.
An empty picker opens at the current browser-local calendar date unless the application supplies `initialMonth`.
An accepted `value` takes precedence over both defaults.
This default does not convert stored `YYYY-MM-DD` values into instants or change date bounds.
It chooses that default on opening, so server and client markup stay consistent.

#### Table use

The date range filter composes two instances of the shared picker.
Start and End remain optional, independent boundaries.
The application supplies inclusive comparisons for those boundaries.
The Table controls do not define timezone or server query rules.

Click the calendar heading to choose a month and enter a year. Press Escape to return to the day grid without selecting a date.

#### UI messages

Calendar, DatePicker, TimePicker, and DateTimePicker accept a reactive partial `messages` object.
Their exported types are `CalendarMessages`, `DatePickerMessages`, `TimePickerMessages`, and `DateTimePickerMessages`.
The date-picker catalog includes the calendar keys.
The datetime catalog includes the date-picker and time-picker keys.
The exported `calendarMessages`, `datePickerMessages`, `timePickerMessages`, and `dateTimePickerMessages` provide English defaults.
Omitted keys fall back individually. Existing explicit `label`, `clearLabel`, and `timeLabel` props retain precedence where supported.

Messages cover navigation, keyboard help, calendar titles, clear actions, invalid input, the time label, and the pending browser-timezone notice.
Date pickers forward their messages to the nested calendar.
Time picker messages also cover the hour, minute, second, period, and apply controls.
The combined datetime picker uses `openDateTimePicker`, `dateTimePickerTitle`, `backToDate`, `cancelDateTime`, and `applyDateTime` for its popup.
The `backToDate` message supplies the action text before the date in the button's accessible name. It defaults to “Change date”.
Use `openDateTimePicker` for the datetime trigger. Use `openCalendar` for the date-only trigger.
Changing messages updates visible errors and native validation text without requesting a new value or repeating an unchanged validity callback.
Invalid drafts, focused controls, selected dates, and open calendars remain in place.
If an error translation is empty, native validation uses the default error.

Message language is separate from `locale`, `dateFormat`, `timeFormat`, and `timeZone`.
Month and weekday names, full-date accessible labels, and input patterns remain date formatting, controlled by those existing props.
The actual timezone identifier remains a value, not translated UI text.
Use the same initial messages on the server and client when hydrating. Language can change after hydration without remounting controls.

### Application ownership

Accept date requests and supply bounds, date availability, and storage rules. Own Table date comparisons and server query criteria.

### Gallery

Open `?gallery=dates` for the date picker. Open `?gallery=calendar-ranges` for inline calendars and ranges.

## Calendar ranges

RangeCalendar and DateRangePicker select a date-only start and optional end.

### Import

Import `RangeCalendar` and `DateRangePicker` from `@wfe/components/calendar` or the package root.

### Example

```jsx
import { createSignal } from 'solid-js'
import { DateRangePicker } from '@wfe/components/calendar'

export function DateFilter() {
  const [range, setRange] = createSignal(undefined)
  return (
    <DateRangePicker
      label="Travel dates"
      value={range()}
      onValueChange={setRange}
    />
  )
}
```

### Behavior and options

`CalendarRange` contains a date-only `start` and an optional `end`.
Values use `YYYY-MM-DD` within years 0001 through 9999.
A complete range has ordered endpoints.
The first selection proposes a start. The second proposes ordered endpoints.
A selection after a complete range proposes a new start.
Rejection preserves the accepted selection.

`numberOfMonths` accepts 1, 2, or 3. The range default is 2.
Multiple months omit duplicate outside-month buttons and share one day in the tab sequence.
Arrow keys navigate dates. Home and End navigate the week.
Page Up and Page Down navigate months. Shift changes that movement to years.
The existing month and year chooser remains available.
`locale`, `startOfWeek`, and `direction` retain their calendar behavior.
UI messages remain separate from date formatting locale.

`min`, `max`, and `isDateDisabled` block unavailable endpoint actions.
Readonly inline calendars allow navigation and preserve selection.
Disabled calendars block navigation and selection.

`DateRangePicker` places the same calendar inside the shared Popover.
Its `label` names the trigger. Shared Field and HelpText provide state and descriptions.
An accepted complete range closes the popup and returns owned focus.
Rejected proposals keep the accepted dates and the popup open.
Readonly pickers block opening. The clear button proposes `undefined`.

A picker `name` submits two endpoint strings under the same key.
A partial range submits an empty end string. Empty and disabled pickers omit both values.
When an accepted pick or clear changes the range, one endpoint input sends a native `change` event to the containing form.

### Application ownership

Supply accepted endpoints and any date limits. Decide whether a range can contain unavailable days and whether a complete range is required.

### Gallery

Open `?gallery=calendar-ranges` for inline and popup selection, rejection, locale changes, and form values.

## Color picker

`ColorPicker` shows a text field and a swatch that opens the picker. `ColorPickerPanel` shows the same picker inline. Import either from `@wfe/components`.

### Example

```tsx
import { ColorPicker } from '@wfe/components'
import { createSignal } from 'solid-js'

export function ColorExample() {
  const [color, setColor] = createSignal('#3569c8')
  return (
    <ColorPicker
      label="Color"
      value={color()}
      onValueChange={setColor}
      presets={['tomato', { value: '#3569c8', label: 'Brand blue' }]}
    />
  )
}
```

### Behavior and options

| Prop                              | Behavior                                                                                                                                                                                                                                                                                                                                                                              |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `label`                           | Names the field or inline panel. It also supplies the default popup title.                                                                                                                                                                                                                                                                                                            |
| `value`                           | The color the application accepts. Use 3, 4, 6, or 8 hex digits after `#`, `rgb()`, `hsl()`, `oklch()`, `color(display-p3 …)`, or a CSS color name. An invalid application value throws a RangeError.                                                                                                                                                                                 |
| `onValueChange(value, details)`   | Receives an edit. Set `value` to accept it. Keeping the old value restores the accepted color.                                                                                                                                                                                                                                                                                        |
| `onValueCommit(value, details)`   | Runs once when an accepted drag, key press, text edit, format change, preset choice, or screen pick ends. Both callbacks give a reason and the event when available. Reasons are `drag`, `key`, `input`, `format`, `preset`, and `eyedropper`.                                                                                                                                        |
| `format`                          | Controls the output format. Choose `hex`, `rgb`, `hsl`, or `oklch`. Without this prop the picker remembers your choice. It starts with the input format, using hex for names and OKLCH for Display P3.                                                                                                                                                                                |
| `formats`                         | Limits the format choices. The first allowed format is used if the current format is unavailable. A single choice hides the format buttons.                                                                                                                                                                                                                                           |
| `onFormatChange(format)`          | Reports the chosen format. Changing format also requests the same color in that notation.                                                                                                                                                                                                                                                                                             |
| `alpha`                           | Defaults to true. Set false to hide opacity controls and write opaque colors. Hex output uses lowercase digits and adds an alpha byte for a translucent color.                                                                                                                                                                                                                        |
| `gamut`                           | Defaults to `srgb`. Choose `p3` for Display P3, or false to turn off gamut limits. During a drag past the boundary, the picker reduces chroma at the chosen lightness and hue. It writes the mapped color immediately, marks the parts with `data-out-of-gamut`, and moves the thumb to the boundary on release. Hex, RGB, and HSL output use sRGB. Choose OKLCH to keep wide colors. |
| `channelInputs`                   | Defaults to true. RGB uses 0–255. HSL uses degrees and percentages. OKLCH uses lightness from 0 to 1, chroma from 0 to 0.4, and hue in degrees. Opacity is a percentage. Hex uses the text input. Set false to hide the numeric row.                                                                                                                                                  |
| `presets`                         | An optional list of color strings or objects with `value` and `label`. The selected swatch matches the color across notations.                                                                                                                                                                                                                                                        |
| `id`, `aria-describedby`          | Identify the field or inline group and connect it to help text.                                                                                                                                                                                                                                                                                                                       |
| `name`, `form`                    | Submit the accepted color through a hidden input. Use `form` to identify a form elsewhere on the page.                                                                                                                                                                                                                                                                                |
| `disabled`, `readonly`, `invalid` | A surrounding Field can supply these states. Disabled controls and controls inside a disabled fieldset skip submission. Read-only controls keep their value and block edits. Read-only and disabled fields keep the popup closed. Invalid marks the control for assistive technology.                                                                                                 |
| `decoration`                      | Chooses the shared control decoration.                                                                                                                                                                                                                                                                                                                                                |
| `messages`                        | Overrides the opener, title, invalid text, part and format labels, channel names, and eyedropper feedback. Use `redChannel`, `greenChannel`, and `blueChannel` for RGB channel labels. `colorName(value)` names a swatch or area color. `areaValueText(horizontal, vertical, name)` describes the area. `numberInput` supplies numeric validation messages.                           |

### Editing

Press or drag in the area to change saturation across and brightness up. In OKLCH, move across for chroma and up for lightness. The clear part of the OKLCH area is outside the selected gamut. The hue stays available at gray, and black remembers saturation. A different color from the application starts a new selection.

The hue and opacity bars take pointer and keyboard input. The checkerboard shows transparency. The eyedropper appears in browsers that support screen picks. Canceling it keeps the color.

The popup text accepts any supported notation. Enter or blur applies the edit. Invalid text returns to the accepted value. In the outer field, a valid edit requests a change as you type. Incomplete text stays visible and blocks native form submission. Blur restores a rejected valid edit. Escape restores the accepted value.

### Keyboard

| Part                 | Keys                                                                                                                                                                                                                                                     |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Area                 | Left and Right move across by 1% of the range. Up and Down move brightness or lightness by 1%. Hold Shift for 10%. Page Up and Page Down move vertically by 10%. Home and End go to the horizontal ends. Horizontal arrows follow the reading direction. |
| Hue and opacity bars | Arrows change hue by one degree or opacity by one percentage point. Page Up and Page Down change ten steps. Home and End go to the limits.                                                                                                               |
| Format buttons       | Left and Right move focus. Home and End go to the first or last format. Enter or Space chooses it.                                                                                                                                                       |
| Text and channels    | Enter or blur applies the text. In numeric inputs, Up and Down change one step. Shift+Up/Down and Page Up/Down change ten. Home and End choose the limits.                                                                                               |
| Presets              | Tab enters the row once. Arrows move between swatches. Home and End move to the first or last. Enter or Space selects the focused color.                                                                                                                 |
| Popup                | Escape closes the popup and returns focus to its trigger.                                                                                                                                                                                                |

### Gallery

Open `?gallery=colors` for the field, inline panel, Display P3, opaque hex, and field states.

## File selection

FileInput selects, drops, and lists local files.

### Import

Import `FileInput` and `FileInputProps` from `@wfe/components/file-input` or the package root.

### Example

```tsx
import { createSignal } from 'solid-js'
import { Field, Label, HelpText } from '@wfe/components'
import { FileInput, type FileInputProps } from '@wfe/components/file-input'

export function Attachments() {
  const [files, setFiles] = createSignal<readonly File[]>([])
  return (
    <Field controlId="attachments" required>
      <Label>Attachments</Label>
      <FileInput
        label="Attachments"
        files={files()}
        onFilesChange={setFiles}
        accept=".txt,image/*"
        maxFileSize={1024 * 1024}
        multiple
      />
      <HelpText>Text or image files, up to 1 MiB each.</HelpText>
    </Field>
  )
}

// @ts-expect-error Selected files use files, not a native value string.
const invalid: FileInputProps['value'] = 'file.txt'
void invalid
```

### Behavior and options

Supply `files` and `onFilesChange`. There is no internal selected-file array.
The callback requests a replacement array. The application can reject the request by retaining its current array.
Application prop changes do not emit selection requests.

The picker and file drops follow the same rules.
Single mode replaces the selection. A single-mode batch with multiple files rejects the whole batch.
Multiple mode appends accepted files in order. A mixed batch appends valid files and reports rejected candidates separately.

The component does not deduplicate files. Distinct files can share names and other metadata.
Removal targets a list entry. It does not remove every file with the same name.

#### Constraints and feedback

`accept` uses comma-separated extensions, MIME types, and MIME wildcards such as `image/*`.
Matching ignores case. Files without a MIME type can still match a filename extension.
`maxFileSize` is a nonnegative safe integer in bytes. Zero permits only empty files.
The component applies these constraints to selection requests and current canonical files.

`onFilesRejected` receives the rejected file objects and a `type`, `size`, or `multiple` reason.
Local feedback retains names and reasons, without retaining rejected file objects.
Rejected candidates do not invalidate an existing valid selection.
Required-empty feedback appears after a selection attempt or invalid submission. Invalid canonical files show feedback immediately.
These selection constraints do not replace application or server validation.

#### Fields, forms, and access

The component consumes Field labels, descriptions, disabled state, readonly state, required state, and invalid state.
`label` supplies the accessible group and picker name. The visible browse button uses shared Button styling.
`browseLabel` and `removeLabel` customize action text.

Drag event handlers target the drop container. Preventing the drop default cancels selection.
Other native input attributes and `ref` target the picker. `class` and `style` target the enclosing component.
Keyboard users activate the visible browse button with Enter or Space.
Rejected selections appear in a live status region. Filenames retain their original case.
Invalid submission moves focus to the visible browse button.

Readonly and disabled fields block selection and removal. Locked file drops stay within the field instead of navigating the browser.
Ordinary text dragging stays unaffected.

The native picker stays nameless and clears after each change, so the same file can be selected again.
Canceling the picker keeps the canonical selection.
Required validity follows the canonical array rather than the cleared native file list.

A native form reset requests an empty array. Canceled resets do not request changes, and applications can reject reset requests.
Files remain separate from `@wfe/form` scalar values and generator descriptions.
Server rendering supports an empty selection. Applications supply browser files after attachment.
The browser attaches picker and drop behavior to retained server fields during hydration.

The native behavior follows the [file input documentation](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/input/file) and [file drop API](https://developer.mozilla.org/en-US/docs/Web/API/DataTransfer/files).

#### UI messages

FileInput accepts `messages?: Partial<FileInputMessages>` for its owned actions, empty state, byte counts, required hint, and validation or rejection feedback.
Import `FileInputMessages` and the English `fileInputMessages` defaults from `@wfe/components`.
Use `LocaleProvider.fileInputMessages` for shared translations. FileInput gives its own `messages` precedence.
Explicit `label`, `aria-label`, `browseLabel`, and `removeLabel` props retain precedence for their existing targets.
Filenames remain file values. The `fileSize(bytes)` callback formats the size label.
Changing messages retains selected File objects, focused controls, and rejection reasons without issuing selection or rejection callbacks.

Overrides update per property. Omitted properties use the English defaults.
Validation reasons are independent of translated text. An empty translated error retains native invalidity by falling back to the English error for native validation.
Use matching initial messages for server rendering and hydration. No translation service or application policy is added.

### Application ownership

Supply the accepted files. Own file validation, uploads, progress, storage, and failure handling. Build FormData from the accepted files on submission.

### Gallery

Open `?gallery=files` for selection constraints, rejection feedback, and file removal.

### Attachment previews

Import `AttachmentList` from `@wfe/components/attachment-list` or the package root.
Pass `items` with a stable ID, a File, and a state for each attachment.
Use `idle`, `uploading`, `done`, or `error` for the state.
An upload uses `progress` from 0 to 100. An error uses a `message`.

Use `onRemove` and `onRetry` to handle requests in the application.
Keep the same items to reject removal.
Use `renderRemove` or `renderRetry` to supply an action button.
The slot receives the item, a request function, and the disabled state.
The component creates temporary image URLs and releases them when each image leaves the list or changes.

Set `showFiles={false}` on FileInput when AttachmentList displays the same files.
Keep the accepted files in the application so FileInput can validate the selection.
Open `?gallery=attachments` to see upload progress, a failed upload, a retry, and file selection with cropping.

### Image crop

Import `ImageCrop`, `CropRectangle`, and `cropImage` from `@wfe/components/image-crop` or the package root.
Pass a URL or Blob as `src` and describe the image with `alt`.
Set `aspectRatio` to a positive width-to-height ratio to keep a fixed shape.

Drag the crop area to move it. Drag the corner button to resize it.
Focus the crop area and press the arrow keys to move it.
Hold Shift and press an arrow key to resize it.
On the corner button, press an arrow key to resize without Shift.
Coordinates start at the top left of the original image.

Set `value` and `onChange` to control the rectangle.
Keep the existing rectangle to reject a request.
For local state, pass `defaultValue` or start with the full image.
The rectangle contains `x`, `y`, `width`, and `height` in image pixels.

Call `cropImage` with a loaded image element or Blob and the crop rectangle.
The helper draws the rectangle on a canvas and returns a cropped Blob.
Use `type` and `quality` to request an output format and quality.
The browser must permit canvas access to the image.
Open `?gallery=image-crop` to move, resize, reject a change, and export a crop.

## Sliders and ranges

Slider edits one number, and RangeSlider edits two ordered endpoints.

### Import

Import `Slider` and `RangeSlider` from `@wfe/components/slider` or the package root.

### Example

```jsx
import { createSignal } from 'solid-js'
import { RangeSlider } from '@wfe/components/slider'

export function PriceRange() {
  const [range, setRange] = createSignal([20, 70])
  return (
    <RangeSlider
      value={range()}
      onValueChange={setRange}
      thumbLabels={['Minimum price', 'Maximum price']}
    />
  )
}
```

### Behavior and options

`Slider` accepts a numeric `value` and an `onValueChange` callback.
`RangeSlider` accepts an ordered pair and two `thumbLabels`.
The callback proposes a value. The application decides whether to accept it.
Rejected proposals preserve the accepted value, focus, and thumb nodes.

The default bounds are 0 and 100. The default step is 1.
Bounds must be finite and increasing. The step must be positive and usable within those bounds.
The controls clamp and snap displayed values without emitting a change request.
Range thumbs keep their order and expose their current dependent limits.

Arrow keys change one step. Home and End move to the allowed limits.
Page Up and Page Down change ten steps.
`direction="rtl"` reverses horizontal navigation. `orientation="vertical"` changes the track orientation.
`getValueText` supplies an accessible description of a numeric value.

`Field`, `Label`, and `HelpText` provide shared naming and state.
Otherwise, provide `aria-label` or `aria-labelledby`.
Disabled sliders leave the tab sequence. Readonly sliders retain focus and expose their value.
A `name` adds hidden form inputs. Ranges submit two values under the same name.
Disabled sliders omit those values from submission.

`onValueCommit` reports an accepted change after pointer release, key release, or keyboard focus departure.
Rejected changes do not commit.
Pointer cancellation retains the last accepted value without a commit callback.
Escape during a drag requests the value from the start of that gesture.
The application can reject that request.
The control measures its track once per pointer gesture.

The implementation follows the [WAI slider pattern](https://www.w3.org/WAI/ARIA/apg/patterns/slider/) and [multi-thumb pattern](https://www.w3.org/WAI/ARIA/apg/patterns/slider-multithumb/).
Touch assistive-technology acceptance requires a device review.

### Application ownership

Provide names, bounds, and accepted values. Decide whether to accept each request. Keep any storage or application rules outside the slider.

### Gallery

Open `?gallery=sliders` for rejected changes, form values, right-to-left navigation, and vertical sliders.

## Toggles and groups

Toggle controls one pressed state, and ToggleGroup controls a set of choices.

### Import

Import `Toggle` and `ToggleGroup` from `@wfe/components/toggle` or the package root.

### Example

```jsx
import { createSignal } from 'solid-js'
import { Toggle } from '@wfe/components/toggle'

export function PinAction() {
  const [pinned, setPinned] = createSignal(false)
  return (
    <Toggle pressed={pinned()} onPressedChange={setPinned}>
      Pin
    </Toggle>
  )
}
```

### Behavior and options

`Toggle` accepts `pressed` and `onPressedChange`.
The callback proposes the next state. The application decides whether to accept it.
The visible label stays the same in both states.
The pressed state uses the filled Button variant by default.
`variant` controls the unpressed appearance. `pressedVariant` controls the pressed appearance.

`ToggleGroup` accepts uniquely keyed `items` and a controlled `value`.
Single selection uses a string or `undefined`.
With `multiple`, the value is an array of strings.
`allowEmpty={false}` prevents removal of the final selected value.
Item values keep button nodes stable across record replacement and reordering.

Space and Enter activate the focused button.
Arrow keys, Home, and End move focus without selecting a value.
Disabled items leave that navigation sequence.
`orientation="vertical"` uses Up and Down.
Horizontal groups use the direction of their parent or document. In right-to-left text, Left and Right swap.
Supply `direction` to set the group direction explicitly.
`loop={false}` stops navigation at the ends.
Readonly buttons retain focus and expose an unavailable activation state.

A standalone toggle gets its accessible name from its children or `aria-label`.
Name a group with `aria-label`, `aria-labelledby`, or the shared Field and Label.
Provide an accessible name for each icon-only item.
A `name` adds hidden form values for accepted selections.
Disabled controls and disabled items omit their values from submission.
Readonly selections still submit their accepted values.

The implementation follows the [WAI toggle button pattern](https://www.w3.org/WAI/ARIA/apg/patterns/button/).

### Application ownership

Supply labels, stable item IDs, and accepted state. Handle the effect of a selection and any persistence in the application.

### Gallery

Open `?gallery=toggles` for toolbar buttons, single and multiple choices, and rejected requests.

## Combobox matching

Combobox offers local text filtering or accepts results ranked by the application.

### Import

Import `Combobox` from `@wfe/components` and `matchSorter` from `@wfe/components/search`.

### Example

This fragment shows how to pass ranked results to the root. Use the [gallery recipe](../examples/components/gallery/MatchingChoices.tsx) for the input, option, and popup parts.

```tsx
import { createMemo, createSignal } from 'solid-js'
import { Combobox } from '@wfe/components'
import { matchSorter } from '@wfe/components/search'

const [query, setQuery] = createSignal('')
const matches = createMemo(() => matchSorter(items, query(), { keys: ['label'] }))

<Combobox
  options={matches()}
  inputValue={query()}
  onInputChange={setQuery}
  optionValue="id"
  optionLabel="label"
  optionTextValue="label"
  defaultFilter={() => true}
/>
```

### Behavior and options

`Combobox` filters by `contains` unless the caller overrides `defaultFilter`.
Use `defaultFilter="startsWith"` for prefix matching or `defaultFilter="contains"` for matching anywhere in a label.
Both use the existing locale-aware comparison and ignore case at the default comparison strength.
`optionTextValue` selects the text to match for object options.

Select and Combobox keep the keyboard highlight when a list scrolls under a resting mouse pointer.

While an input method composes text, Combobox keeps the last committed filter.
`onInputChange` receives the text when composition ends. Enter keeps the current selection. Escape keeps the list open during composition.

`matchSorter` is a generic search utility from `@wfe/components/search`.
It ranks exact matches, prefixes, word prefixes, substrings, acronyms, and characters that appear in order.
It does not perform spelling correction.
Its default normalization removes common accents.
The utility returns a new array and retains the original item references.

The fuzzy recipe bypasses the second local filter because `matches()` already filters and ranks the options.
The utility also exports `rankings` and `matchSorterWithRankInfo` for thresholds and ranking metadata.

The owned [match-sorter capture](../packages/components/src/vendor/match-sorter/README.md) records exact versions, licenses, hashes, and local type adaptations.

### Application ownership

Supply options, accepted selection, and input state as needed. Own external search requests, loading, paging, and result data.

### Gallery

Open `?gallery=choices` for Contains, Starts with, and Fuzzy recipes.

## Reference select

Use `ReferenceSelect` to choose one record from search results that your application supplies. Import it from `@wfe/components/reference-select` or `@wfe/components`.

Pass the current results in `options`. Give each option a unique string `value` and a `label`. Pass the full selected option in `value`, even if it is outside the current results. Accept selection requests through `onValueChange`. The clear button sends `null`. If the user chooses the selected record again, it stays selected.

Supply the initial options for users to browse before they type. The control counts characters after it trims whitespace from both ends. The default minimum is 3 characters. Set `minSearchLength` to change it.

If the text is too short, the control skips the search, cancels any queued search, and shows a hint in place of the options. Set `searchHintLabel` or `messages.searchHint` to customize the hint. Both functions receive the minimum. If you supply both, the control uses `searchHintLabel`.

The default `pageSize` is 200 records. Set `pageSize` to a positive integer to change the limit. When the text meets the minimum, the control waits 150 milliseconds after the last edit. It then calls `onSearch(query, { limit })`. Set `searchDelay` to change the wait in milliseconds. If the user closes the list during the wait, the control cancels the search.

A click in the text or on the picker button opens the list and shows the supplied options. If there are no supplied options and the minimum is above `0`, the list shows the hint `Type 3 or more characters to search` with that minimum. The click also selects the current text, so typing replaces it. Keyboard focus does not open the list. The down and up arrow keys open it. If `minSearchLength` is `0`, it also requests results for an empty query. Replace the results when a new search returns.

Set `hasMore` when another page is available. Within one row of the end of the list, the control calls `onLoadMore({ offset, limit })`. The offset is the current number of options. Append the next page to the current results. Both callbacks can ignore the request argument.

Set `pending` during either request to pause paging. The control keeps the options visible during a refresh. It shows `Loading…` if the request is still pending after 180 milliseconds. While the search hint shows, paging pauses and the control hides the loading row. Your application handles request failures and decides which responses to accept. A completed search with no matches shows `No results.`. Set `messages.emptyResults` to localize it.

The same keyboard controls work as in `Combobox`. Use `Field`, `Label`, `HelpText`, and `FieldError` to provide a label and feedback. Set `name` to submit the selected string in a hidden input. The browser requires a selected option when the field is required. If a submit finds no selected option, the control shows the message below it.

See the [ReferenceSelect example and properties](components.md#referenceselect).
Open `?gallery=reference-select` to search records and load more results as you scroll.
For a generated form, use `control: 'reference'`. See [Generated forms](generator.md#forms).

## One-time codes

Import `OneTimeCodeInput` from `@wfe/components/one-time-code-input` or the package root.
Set `length` to a positive integer.
Use `type="alphanumeric"` for ASCII letters and digits.
The default type accepts ASCII digits.

```tsx
import { OneTimeCodeInput } from '@wfe/components/one-time-code-input'

export function VerificationCode() {
  return (
    <OneTimeCodeInput
      label="Verification code"
      name="code"
      length={6}
      groups={[3, 3]}
      description="Enter the six digits from your message."
    />
  )
}
```

The control uses one labeled input for typing, selection, autofill, and form submission.
The input and cells read left to right, even inside right-to-left text.
Use `groups` to add visual separators. The group lengths must add up to `length`.
Pasting removes spaces and hyphens. A full code replaces the current value. A paste with an invalid character leaves the value unchanged.

Set `defaultValue` for an initial local value, or set `value` for an application-owned value.
Return `false` from `onChange` to reject an edit. For a controlled value, store the requested code in the callback to accept it.
`onComplete` runs once for each distinct edit that reaches full length and takes effect. Initial values and external changes do not call it.
Set `disabled` to omit the field from form submission. Set `readOnly` to keep the field focusable and include its value in submission.

The application decides whether the code is correct. Set `invalid` and pass `error` to show its response. The application can keep or clear the code after a wrong answer.
Open `?gallery=one-time-code` to try both responses and paste a code.

## Markdown editor

Use `MarkdownEditor` when users need formatting controls and access to the Markdown source.
The editor opens in Rich text mode. Use the mode control to switch to Markdown.
An application can load `@wfe/components/markdown-editor` with a dynamic import when editing starts.

```tsx
import { Field, HelpText, Label } from '@wfe/components'
import { MarkdownEditor } from '@wfe/components/markdown-editor'
import { createSignal } from 'solid-js'

export function CommentField() {
  const [comment, setComment] = createSignal('')
  return (
    <Field>
      <Label>Comment</Label>
      <MarkdownEditor
        compact
        name="comment"
        value={comment()}
        onValueChange={(next) => {
          setComment(next)
        }}
      />
      <HelpText>Choose Markdown to edit the source.</HelpText>
    </Field>
  )
}
```

### Accepted text and drafts

Update `value` in `onValueChange` to accept an edit. Keep `value` to reject it.
Use `defaultValue` to let the editor manage its accepted text.
Use `mode` and `onModeChange` to control the view. Use `defaultMode` to set its initial view.

Rich text keeps the source of unchanged blocks. Raw HTML, unsupported syntax, and task markers that span multiple characters appear as locked source.
When Markdown cannot represent an edit, the editor marks the block and keeps its last accepted text.
The editor can still accept edits in other blocks. Undo or revise the marked block to clear it.

The `onDraftChange` callback reports changes in the marked state and upload counts.
Use `controlsRef` to receive the `focusMarked()` and `discardMarked()` methods.
The application decides when to close the editor or leave the page.
For example, it can offer a choice between returning to the draft and discarding it.

### Forms and presentation

A named editor submits the accepted Markdown. Native reset discards the marked draft and restores the accepted value.
For an uncontrolled editor, native reset restores its initial value.
Use `Field` to associate a label, help text, and invalid state. Use `readonly` to allow selection and copying.

Use `allowImage` to approve image loads. Select an image in Rich text and use the Edit image button to edit its description.
Use `LocaleProvider.markdownEditorMessages` to translate the controls and messages.
The editor uses the reading direction of the locale or the nearest ancestor with a direction.
The server renders an accessible text field. The browser mounts the editing surface after hydration.

### Image uploads

Pass `onImageUpload(file, upload)` to enable paste, drop, and the Add images button in both modes.
Set `imageAccept` to a FileInput accept list and `imageMaxFileSize` to a byte limit.
The default accept list is `image/*`. FileInput reports rejected selections through `LocaleProvider.fileInputMessages`.

The application owns each file and starts the upload.
While an upload is pending or failed, `value` and the form field include a Markdown link such as `[chart.png](#wfe-upload-6d9ca75efc3e420196f7458592d31a84)`.
This temporary marker identifies the image position. Keep its destination when you apply outside edits to a draft.
The mode buttons stay disabled while the draft contains a pending upload marker. The application can still change `mode`.
Start with both counts at zero and the marked state set to false.
Wait to Post or Save until `onDraftChange` reports `marked: false`, `pendingUploads: 0`, and `failedUploads: 0`.
Undo or Remove can delete a marker from the draft. The application still owns the attachment.

Call `upload.complete({ url })` with a web address or relative path to replace the marker.
If the upload fails, call `upload.complete({ error, retry })`.
If the user retries a failed upload, the editor passes a fresh upload handle with the same ID to `retry`.
The editor rejects blob and data URLs as Markdown destinations.
Use `imageSource` with `allowImage` if an approved image needs a local object URL for display.

If a completed upload's marker returns to the draft, the editor reports it in `failedUploads`.
Choose Retry to apply the saved image address. Choose Remove image to delete the marker.
The editor keeps the supplied draft when the marker returns. The failure clears when the marker leaves the draft.

If `complete` returns `false` after a success, the application can finish its own draft.
Import `finishMarkdownImageUpload(value, upload.id, url)` from `@wfe/components/markdown`.
Apply it to the latest draft. It leaves a deleted marker absent. Pass `null` to remove a marker.
The helper needs no editor runtime.

Open `?gallery=blocks-issue-tracker` for an example with description and comment editing, upload failures, and an attachment list.
The example loads the editor when editing starts. It asks before leaving a marked draft or a pending upload.

[Issue tracker recipe source](../examples/components/gallery/BlocksIssueTrackerDetail.tsx)

[Markdown editor gallery source](../examples/components/gallery/MarkdownEditorExample.tsx)
