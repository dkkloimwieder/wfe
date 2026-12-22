# Generator

The generator composes views from typed descriptions and application bindings. This guide covers composition, validation, and messages.

Contents

- [Generator contract](#generator-contract)
- [JSON screens](#json-screens)
- [Descriptor validation and compatibility](#descriptor-validation-and-compatibility)
- [Messages for generated views and shells](#messages-for-generated-views-and-shells)

## Generator contract

Import `createFormView` and its field renderers from `@wfe/generator/form` when the application needs only a generated form.

### Agent access to a form

Import `AgentFormView` from `@wfe/generator/agent` to expose a generated form to a local agent.
Pass a registry from `createAgentRegistry()` and the usual `description` and `bindings` props.
Use a form controller from `createForm()` so that the bridge can report accepted draft values.
Use `FormView` for forms outside the registry scope.

The registry uses the description ID and field keys as target IDs.
For form `project`, field `name` has ID `form/project/field/name`.
Named actions use `form/project/action/<action>`.
Repeated fields use the application's row keys for the child IDs.
The group reports the accepted row count, and each child reports its own value.
Use public values for IDs and row keys.

Text, number, checkbox, switch, and select fields expose a `set` action.
The action schema includes number bounds and enabled select choices when the description supplies them.
A date, time, datetime, or custom field gets a write action when the app supplies a `fieldRule(targetId)`.
Pass an argument schema and, when needed, a `validate(value)` function.

Use `control: 'password'` for a password.
Set `secret: true` on any field that holds sensitive data.
The bridge shows these fields and their state flags.
It omits their values, error text, write actions, and journal entries.
Keep sensitive data out of public labels and errors for other fields.

Named actions use `run` with no arguments.
The submit action uses `submit` with no arguments.
The button and the bridge use the same application callback.
Use `disabled` or `hidden` in an action binding to limit access.
Use `submitDisabled` or `submitHidden` for the submit button.
Pass `hidden` to `AgentFormView` to hide its whole scope from agent access.

Open [the agent fixture](../examples/README.md#generator-routes) to try query, act, and undo.
See the [agent package guide](../packages/agent/README.md) for outcomes, batches, and draft history.

`@wfe/generator` defines typed descriptions and application bindings for forms, tables, boolean grids, dashboard layouts, charts, record details, and delete confirmations.

### Import

This private package exports `FormView`, `TableView`, `GridView`, `LayoutView`, `DetailView`, and `DeleteView` through its public entry.
The chart subpath exports ChartView.
These functions compose existing components from typed descriptions and bindings.
They do not create another form coordinator or table engine.

### Example

#### Register field renderers

A field renderer supplies the control for a field. Import `createFormView` and the renderers you need from `@wfe/generator`.
For a form with text fields, call `createFormView({ text: textField })` at module scope. Use the returned component with the usual `description` and `bindings` props.
If the app uses only registered forms, a production build can omit unused renderers.

Register each control that your descriptions use. For a repeated group, register `repeat: repeatField` and each control that the rows use.
For a custom field, register `custom: customField` and supply its component through the usual field binding.
A missing renderer raises an error that names the field and control type.

Use the same registrations on the server and client for hydration, when Solid connects server-rendered HTML to the app.
The returned component uses the same native form submission and controls as `FormView`. The `FormView` export includes all field renderers.

#### Repeated form example

Open `/?app=repeated` in the generator preview.
The [example](../examples/generator/RepeatedApp.tsx) supplies accepted rows, stable keys, a row factory, validation, and submission callbacks.
Save the initial form to show an application error for the second row.
Change that row's name and save again.
Add row and Remove row request complete lists through the same form contract.
The example also tests rejected requests, locked groups, retained numeric drafts, narrow screens, hydration, and disposal.

#### Independent application adapters

The generator example contains separate records and dispatch applications.
Their applications own accepted values.
Their providers own distinct records, validation rules, and save behavior.
The dispatch application computes a route column and formats cents through a custom cell.
Its nullable amount uses the generated number control with an explicit null policy and shared Field context.
The two applications use the same public views without changes to generic packages.

An adapter supplies stable field, action, column, and panel identities.
It can update labels, order, aliases, and action callbacks within those identities.
It must remount a view when it replaces the form, table, or custom component identity.
Applications must guard publication after asynchronous work with the supplied abort signal.
Providers must also guard their own disposal when used outside the form coordinator.
The coordinator rejects stale replies, but it cannot undo records already published by an application.

Removing a view disposes its mounted controls.
The application still owns any coordinator or provider created outside that view.
The dispatch removal action explicitly cancels its form before removing the editor.
Whole-application disposal aborts the coordinator and prevents provider publication.
The tests settle late replies after both operations and require unchanged records and errors.

### Behavior and options

See the [descriptor validation matrix](#descriptor-validation-and-compatibility) for deliberate differences between views, runtime guard scope, and compatibility rules.

#### Descriptions and bindings

Descriptions contain stable identities, text, control choices, actions, and layout references.
Bindings provide existing form and table instances, callbacks, current choices, presentation values, and custom components.
Use literal descriptions with `as const satisfies` to retain field, action, renderer, and view identities in their types.
Avoid widening a description to a general interface before deriving its bindings.
That widening loses the literal names needed to require specific bindings.

Use `FormDescription<T>` and `FormViewBindings<T, D>` for one form with scalar fields and repeated groups.
Use `TableDescription` and `TableViewBindings<Row, Meta, D>` for one table.
Use `LayoutDescription<ViewId>` and `LayoutViewBindings<D>` for a dashboard composition.
`D` is the type of the particular description.
The [compile examples](../tests/contracts/generator-contract.ts) cover two unrelated record shapes and layouts.
Missing bindings for actions, choices, reference sources, custom renderers, and views produce type errors.
The tests also reject incompatible field controls, choice values, aliases, and layout references.

#### Forms

A field's record key is its identity.
Labels and help text do not define identity.
Field labels are optional. An omitted label defaults to the field key.
Action and submit labels are optional and default to the operation ID.
Explicit labels and existing table header-alias precedence remain unchanged.
The field list defines display order unless named groups or field columns provide that order.
Optional [form layout](forms.md#form-layout) metadata supplies named groups, columns, and field spans.
Set `layout.fieldColumns` to two nonempty lists of scalar field keys to place those fields in side-by-side columns before the remaining fields.
List each key once. The columns follow the listed order, including when they stack.
They use `--ui-field-min-width` and `--ui-field-max-width` for sizing and stack when the available width cannot fit two minimum-width columns and the field gap.
A textarea alone in its column fills the height alongside the other column.
Inside a wide form panel (`data-form-panels="wide"`), the fields from both columns flow into one wrapping row. Multiline fields can grow wider than the other fields.
Use `layout.columns` and field spans to lay out the remaining fields. Use `fieldColumns` on forms without named `layout.groups`.
Remount the form to move an existing field between columns or into or out of the column layout.
An optional description title names the form and appears as its heading.
Without a title, the form uses the description ID as its accessible name. Pass `aria-label` to supply a different name.
Pass `aria-labelledby` with the ID of an existing heading, such as a Sheet title, to name the form from that element.
The form then omits its own title heading and `aria-label`.
A blank value is a configuration error. In development, FormView warns when an ID names no element.
Pass `id` to associate an external submit button with the form. Set `spacing="sections"` for shared section spacing. Pass `footer` to replace the generated actions.
An application supplies one existing `FormContract<T>` from `@wfe/form`.
That contract supplies accepted values, errors, pending state, reset, cancellation, and submission.
Its original application bindings still own value acceptance, defaults, validation, and submission callbacks.
The generator does not create another coordinator or copy canonical values.

Text and textarea controls require a full string type.
Select controls accept typed string choices, including string unions.
Checkbox and switch controls require a full boolean type.
A literal boolean requires a custom control because a toggle requests both values.
Select bindings supply current typed choices through accessors.
An accessor is a function that reads the current value.
Numeric fields use the shared [numeric input](inputs.md#numeric-inputs) through `control: 'number'`.

Use `control: 'decimal'` on a string field to keep exact decimal digits.
Set `min` and `max` as decimal text. Set `maxFractionDigits` to limit the digits after the period.
Use a custom field for decimal edits if the field type lists fixed string values. [Decimal input](inputs.md#decimal-input)

Set an explicit empty policy for a number or decimal field that accepts `undefined` or `null`.
If the field allows `undefined`, use `empty: 'undefined'`. If the field allows `null`, use `empty: 'null'`.
If the field requires a string or number, the policy defaults to `empty: 'reject'`.
A decimal field of type `string` can set `empty: 'blank'`. Empty text then stores `''` and shows no input error, so `bindings.validation` decides when a required value is missing.
Invalid drafts block FormView submission before application validation.

Decimal controls work in repeated rows. Read-only decimal fields show the accepted value through `FieldValue`.

Use `control: 'reference'` on a field of type `string` to choose a record from server results.
Use nonempty record IDs. The form stores an empty string when the user clears the selection.
A required reference field must have a selection before FormView calls application validation.

Set `bindings.references[field]` to a `FormReferenceSource` object or an accessor that returns one.
Supply `options`, `onSearch(query, { limit })`, and `onLoadMore({ offset, limit })`.
Replace `options` when a new search returns.
Append the results when a request for the next page returns.
Set `pending` during a request. Set `hasMore` when another page exists.
Set `pageSize`, `minSearchLength`, and `searchDelay` on the source to override the [ReferenceSelect defaults](inputs.md#reference-select).
Supply the accepted option in `selected` even when it falls outside the current results.
If `selected` does not match the accepted ID, the field shows the ID.
A read-only field shows the selected label through `FieldValue`.
The application owns requests and decides which results to accept. [Reference select](inputs.md#reference-select)

Custom field props preserve the field's value type and request changes through the existing contract.
The surrounding field supplies labels, help, errors, and accessibility associations.
Custom controls must honor the supplied DOM identity and existing Field context.

A submit description explicitly enables the form's existing submission operation.
Its label and ID remain presentation data.
The enabled submit button and native form submission call the same bound operation.
Applications can supply `bindings.submitDisabled: () => boolean` to disable submission through FormView.
The button and native form submission, including Enter and `requestSubmit()`, honor this value before validation starts.
Pending validation or submission also disables both paths, regardless of the application value.
The binding does not disable fields or described actions, cancel existing work, or change validation rules.
Direct calls to `bindings.form.submit()` remain under application control and bypass this view-level guard.
This control does not replace authorization or validation in the application or service.
Without a submit description, the form prevents native submission.
Extra actions use application callbacks keyed by their described IDs.
Applications supply an icon component through `ActionBinding.icon` or `FormViewBindings.submitIcon`.
Set `ActionDescription.iconOnly: true` to omit visible label text when an icon is present.
The button keeps its accessible name and title from the label, or the action ID when the label is absent.
Without an icon, the button shows its label even when `iconOnly` is true.
Icons are decorative and inert. Supply a component that contains no interactive controls.
Changing the icon or label mode preserves the button and its focus. Replacing an icon component disposes the previous icon.
The shared button retains its variant, tone, disabled state, and submit behavior.

FormView uses `FormActions` to place submit first, then described actions in order, in one final `.ui-form-actions` row after alerts and status.
The shared row wraps at the available width and retains natural button widths.
Forms without submit or actions omit the row.
Submit retains `type="submit"`. Described actions retain `type="button"`.
EntryPanel forms retain their separate full-width `EntryPanelActions` layout.
Applications handle asynchronous extra actions and supply their own pending or error presentation.
Disabled and read-only bindings remain application decisions.
A required flag supplies field semantics and does not replace application validation.

Set `bindings.validation` to an accessor that returns `FormErrors` for the current values.
FormView uses these errors to decide when each message shows:

- A field error shows after the user leaves that field. Focus that moves to a popup outside the form or to a form action does not count.
- Submit shows every field, row, and form error, focuses the first invalid field, and does not call the form.
- A form error shows after a submit attempt, in the shared error alert above the form actions.
- A successful submission hides the messages again until the user leaves a field or submits.

Errors that `validate` or `onSubmit` returns show at once and take precedence over bound errors for the same field.
Put each message on the field that the user must change. Use the form error only for a problem that belongs to no field.

#### Tables

An application supplies one configured `NativeTable<Row, Meta>`.
There is no alternate generator path that accepts raw rows and creates another table.
The supplied instance owns access to application rows and the existing engine configuration.
Accessors, comparisons, filtering, grouping, and controlled updates remain on that instance.
Current column ordering and visibility remain in its existing state and callbacks.
Applications still own server operations through the existing table and refresh bindings.

The column map supplies presentation by stable column ID.
Its property order does not define column order.
Computed column IDs are arbitrary strings and do not need to match record properties.
Static labels belong to the description.
Current header aliases belong to the application binding and override those labels.
Bindings also supply optional existing filter, grouping, alignment, refresh, and collapse contracts.
The renderer passes the same table to `ReadOnlyTable` and uses its existing slots.
The optional `toolbarActions` binding is a stable application component for persistent header actions.
The application supplies each action and its icon. Actions follow the built-in controls and refresh buttons.
Set `controlsEnabled: false` to omit the configuration button and panel from mounting.
Set `refreshEnabled: false` to omit the refresh button.
Set `headerEnabled: false` to omit the title, actions, and configuration pane. Column headings remain mounted.
Set `footerEnabled: false` to omit the summary and pagination controls.
These bindings default to enabled for top-level tables.
The same properties are available on `ReadOnlyTable`.
The renderer constructs the action component when the header mounts and disposes it when the header unmounts.
Keep reactive labels, availability, and callbacks inside that component.
Remount the view to replace or add the component binding.
Existing described actions remain in the controls pane.
Custom cell bindings receive the raw value, native column, and native row.
The row supplies its stable ID and a live `original` getter for the application record.
These bindings do not change sorting or filtering data.
Applications use this context for row actions and inline editors.
The application still owns validation, permissions, requests, drafts, and save behavior.
The shared table supplies one `renderCell` slot per mounted native cell.
That slot receives the native cell with its reactive `getValue` method.
The generator uses it to preserve custom components across record changes.
Existing `formatValue` callbacks remain available for ordinary stateless formatting.
Group labels and aggregate values use the shared table presentation.

The current `NativeTable` type does not encode its configured column IDs.
TypeScript cannot prove that a described column exists on that particular instance.
The renderer must report unknown column IDs at runtime before rendering.
It must also report unknown alias keys, duplicate field, action, and panel identities, and missing dynamic bindings.
The renderers report these errors with a `Generator:` prefix.
An application can use Solid `Errored` to present a rejected description.

#### Row-dependent actions

Custom cells can show, disable, or relabel actions from the current row record.
See [row-dependent actions](tables.md#row-dependent-actions) for a typed example and the application ownership rules.

#### Layout and identity

`LayoutView.style` forwards CSS properties to its dashboard shell.
Use it to apply a shared sizing profile or override shell dimensions without changing the description.

Layout panels have stable IDs and reference view bindings by name.
The same view mechanism accepts ordinary components and generator compositions.
Main panels and optional navigation use the existing dashboard shell, grid, and panels.
Panel lists define order within their region.
Columns, scrolling, titles, and navigation labels remain presentation choices.
A main panel with `fill` makes the grid occupy the available main height.
Its record contents do not determine the panel height.
The existing child scroller handles content that exceeds this assigned space.
Without a main fill panel, the grid follows its content height.
Navigation fill does not change the main grid height.

Labels, aliases, field order, panel order, callbacks, choices, loading, and errors can change without replacing form or table ownership.
Form and table instances remain fixed for a mounted view.
Replacing either instance requires a new view identity.
Changing a field's control family or a custom component's identity also requires an explicit remount.
A layout view callback defines a component and retains its identity while its panel remains mounted.
Changing that callback requires a new panel identity.
Action callbacks can change without replacing their buttons.
Moving a panel between navigation and main content requires a new panel identity.
These boundaries keep application state separate from DOM lifetime.
The renderer tests cover these updates and dispose removed fields, cells, and panels.

#### Focus during reordering

Keyed field and panel moves keep a retained control's focus and selection.
The renderer restores focus after a DOM move only within the view that owns that control.
A later focus move wins over restoration.
Removed, disabled, hidden, inert, or disposed controls do not regain focus.
The browser suite exercises native inputs, textareas, and custom fields in both reorder directions.

#### Workspace regions

`LayoutDescription` supports `navigation`, `context`, `panels`, and `footer` regions.
All region arrays use `PanelDescription` and share one namespace for panel IDs.
Each declared view requires a binding. A panel needs a new ID to move between regions.
Context and footer views retain their local state during relabels and reorders.

An omitted footer removes its band. An empty `footer: []` reserves an empty band.
Main panels use the shared panel frame. Auxiliary regions use unframed groups so the shell owns their outer padding.
Applications own menu links and permissions. The generator owns region composition and stable view identities.

Table selection is a runtime binding through `TableViewBindings.selection`.
Descriptions stay serializable and contain no controllers or clipboard callbacks.
See [table selection](tables.md#table-selection) for application-owned IDs and copy text.

#### Described shell composition

ShellView lives in the separate `@wfe/shell` package and composes the existing dashboard frame.
Application page bindings can render FormView and TableView through their existing contracts.
Shell metadata does not create a form coordinator, table engine, router, or data client.
`ShellView.header` replaces the default header. `ShellView.navigation` replaces the menu or removes its pane with `false`.
Undefined overrides retain the defaults. Navigation callbacks receive the owning dashboard controls.
Accepted route changes close the drawer. With a custom header, the application owns heading focus.
These props do not add description metadata, routing rules, or permission logic.
Use LayoutView for a described dashboard composition when a separate shell frame is not required.
Read the [shell guide](../packages/shell/README.md) for navigation bindings and page lifetime.

The [shell example](../examples/README.md#shell) combines two audiences, six routes, generated tables, and generated forms.
Its application owns browser history and retains form values across page changes.

#### Boolean grid metadata

`GridDescription` describes stable row and column IDs with labels.
Rows accept an optional `disabled` flag. Columns accept an optional `readOnly` flag.
Both axes retain their declared order and can be empty.
The grid ID identifies a mounted view. Labels never define identity.

`GridBindings<D>` supplies `value(row, column)` and one `onValueChange` callback.
The getter returns the accepted boolean for that cell.
A change request contains `{ row, column, value }` with literal row and column IDs.
The application accepts or rejects each request and owns saves, validation, and permissions.
A read-only column supplies presentation metadata, not an authorization rule.
Descriptions contain no records, callbacks, transport, or permission decisions.

`GridView` renders a semantic table with shared Checkbox controls and shared table styles.
Every checkbox takes its accessible name from its row and column headers.
Read-only cells remain focusable. Disabled rows prevent interaction.
The renderer reads accepted booleans and never copies them into another cell store.
It reports malformed metadata, missing bindings, and nonboolean values with a `Generator:` error.

Row and column reordering preserves retained cell owners and focus.
Label changes update accessible names without replacing inputs.
Remount the grid to replace its description ID.
The table fills its assigned width and scrolls inside its region on narrow screens.
Set a definite parent height when the grid must fill a page.
Applications use normal Tab navigation. The grid does not add spreadsheet keyboard commands.
The [30 by 5 example](../examples/README.md#grid) demonstrates keyboard and pointer changes, controlled rejection, reordering, and hydration.
The [type contract](../tests/contracts/grid-contract.ts) rejects unknown row/column IDs and nonboolean values.

StatusTile presents application-supplied values and explicit states through the existing display components.
TileRow reuses the responsive DashboardGrid. It adds no form coordinator or application controller.
Read the [tile guide](display.md#status-tiles) and [example](../examples/README.md#status-tiles) for read-only composition and formats.

#### Display formats

Fields and columns accept the shared `ValueFormat` names through `format`.
These include `date`, `datetime`, `boolean-symbol`, and `short-hash`.
Optional `formatOptions` supplies `locale`, `dateFormat`, `timeFormat`, and `timeZone` through the existing shared contract.
Fields and detail fields also accept `align` with `start` or `end` for the value display. Numbers and number formats align at the end without it.
Runtime descriptions reject unknown configuration keys and nontext configuration values.
Date-only values retain their calendar day. Datetime values use the configured zone, with UTC as the default.
The `browser` zone resolves after hydration through the existing timezone helper.

TableView formats ordinary cells. A custom cell renderer takes precedence over the declared format.
FormView applies formats to read-only built-in fields that display raw values.
Reference fields display the selected label.
Editable fields retain their controls, draft handling, and raw values.
A custom field component retains ownership of its presentation.
Input date patterns remain on the date control description. Display patterns belong to `formatOptions`.
Changing display metadata preserves editable inputs and mounted read-only outputs.
Changing between editable and read-only presentation replaces the control inside the existing field.

The shared FieldValue output retains its label, help, error, and invalid associations.
It disables implicit live announcements. Applications can request announcements through its native `aria-live` property.
The `short-hash` format shows the first eight Unicode codepoints of a string.
It does not calculate a hash or define record identity.
The full string remains available through the displayed span's title and accessible label.
Shorter strings remain complete. Missing values remain empty, and other scalar values retain their text.

Formats do not replace engine data, validation snapshots, or submission values.
Sorting, filtering, grouping, and application exports continue to use their configured raw values.
Native text selection copies the displayed text, including a shortened prefix.
An application can supply raw copy text through the existing table selection binding.
There is no separate clipboard mechanism for formatted values.

The [generated formats example](../examples/generator/FormatsApp.tsx) shows optional labels and formats in both generated views.
Open `/?app=formats` on the generator preview.
Its application supplies read-only flags and submits the original values through one callback.
Browser tests cover label and format updates, retained controls, native prefix selection, server output, hydration, narrow screens, and disposal.

#### Repeated form foundation

The form coordinator accepts one-level arrays of scalar records and typed row errors.
Snapshots copy and freeze the arrays and rows without freezing application records.
Equal arrays with equal scalar row contents preserve pending work.
Accepted edits, additions, removals, or row reordering cancel pending attempts.
FormView renders repeated groups through the same scalar controls as ordinary fields.
The [form contract](forms.md#repeated-record-snapshots) defines snapshot and row-error ownership.

#### Repeated groups

Use `control: 'repeat'` for an array field, with a scalar `fields` list for each row.
Repeated fields accept optional labels, help, spans, and one to three columns per row.
Labels default to field keys, including the group field.
Nested repeated groups are outside this contract.

Set `layout: 'compact'` on the repeat description to put each row on one line in a wide container.
FormView shows the field labels once as column headings. Each control keeps its own label for screen readers.
Each row starts with its number and a Remove row icon button when removal is available.
Set `layout: 'inline'` to put the Remove row button after the fields in a wide container.
One framed surface holds the headings, rows, and Add row button.
The Remove row button stays visible and becomes disabled when removal is unavailable.
Add row appears below the list when available.
Field and row errors appear below the controls.

Below a container width of `36rem`, FormView uses the stacked layout with each field's label visible.
The stacked layout is the default. It uses `columns` and field spans.

Set `scrollInline: true` on an inline repeat to keep its fields side by side. The headings and fields scroll together and stop at the panel's inner padding edge. The round add and remove buttons stay `--ui-form-repeat-action-edge` (by default `0.75em`) from the panel's inline-end outline. Reference fields use `--ui-form-repeat-reference-min-width`, and other fields use `--ui-form-repeat-field-min-width`. A group error appears below the group label. Field and row errors sit under their controls, above the horizontal scrollbar. The Add row button stays below the scrolling area on forms without an entry draft.

Supply `bindings.repeated[field]` with `rowKey`.
The key function supplies a nonempty unique string for each accepted row.
Use stable keys. Changing a row's key replaces its controls and drafts.

Supply `createRow` to show Add row. FormView calls it when the user adds a row.
Set `maxRows` to disable Add row when the accepted list reaches that length. Set `scrollOnAdd` to scroll the first control of a new row into view.
Use `removeEnabled(row)` to control which rows the user can remove.
If it returns `false`, FormView disables the action in the inline layout.
The compact and stacked layouts hide the action for that row.

Set `entryRow: true` with `layout: 'inline'` to show a draft above the accepted rows.
FormView puts the group label above the first panel. This panel contains the column headings and the draft with its Add row icon.
A second panel appears when the user adds rows. It contains the accepted rows.
The columns stay aligned, and both panels scroll sideways together when space is limited.
In Clean Alt and Clean UI, a generated form inside a `FormGrid` marked `data-form-panels` uses one panel for the whole inline repeated section. The draft and accepted rows keep their aligned layout inside that panel.
Supply `entry` in the repeated field binding to manage the draft.
Use `value` to supply the draft and `onValueChange` to accept edits.
Use `errors` to supply field or row messages after an add attempt.

FormView calls `onAdd` when the user activates the icon or presses Enter in a draft field.
The callback receives `true` if a control has invalid text that it cannot accept.
Validate the draft in `onAdd`.
If validation fails, return `false`.
If validation passes, append the row to the form and reset the draft.
Return `true` so FormView focuses the first editable draft field.

FormView submits only the accepted rows and skips entry draft errors during submission.
Keep the draft in application state outside the form values.

Use `readOnly(field, row)` and `disabled(field, row)` to set state for individual fields.
FormView reads both functions with the current accepted row.
Read-only fields use the shared FieldValue output.
Reference fields show the selected label. Other fields use their declared format, if present.
Custom fields and password controls keep their own display.
Other fields in the row keep their controls, drafts, and focus.

Supply `choices[field](row)` for a select field inside a row.
The function receives the current accepted row and can also take no arguments.
If the selected value leaves the choice list, the field keeps showing it until the application changes the value.
Custom fields in a repeated group receive the current accepted record as `CustomFieldProps.row`.

Set `bindings.repeated[group].references[field]` to a source object or a function that returns one.
FormView passes the current accepted row to the function.
Use that row in the search and paging callbacks to request results for the row.

Add, remove, and scalar edits request a new list through the existing `form.setValue` path.
The application accepts or rejects that request through its existing value callback.
The renderer has no second coordinator or row submission operation.
Disabled and read-only groups prevent row changes and factory calls.
Row edits resolve the current accepted list by key rather than a captured position.
Reordering or inserting rows retains controls, drafts, and focus for unchanged keys.
Removing controls releases their handlers, and disposed callbacks cannot change another row.

Use `errors.fields[field]` for a group message and `errors.rows[field][rowKey]` for row messages.
A row's `fields` map supplies scalar errors. Its `row` property supplies the row message.
Native fieldsets name groups and rows. Existing Field controls associate labels, help, and scalar errors.
Row fieldsets also reference their row message.
The form guard blocks submission for invalid numeric and date drafts or missing required references.
Accepted additions focus the new row when focus remains on Add row.
After an accepted removal, FormView restores focus if the removed action had focus and the user stayed in place.
If Add row is present, it receives focus even at the limit. Otherwise, focus goes to the group.
Rejected changes retain the accepted controls and focus.

Open `?gallery=repeated-fields` to pick a customer, edit exact decimals, or try fixed and capped lists.

#### Record details

`DetailDescription<T>` describes one read-only record through field keys, optional labels, shared formats, help text, columns, spans, and actions.
`DetailViewBindings<T, D>` supplies the present record through `record()` and application callbacks for described actions.
An omitted field label defaults to its key. An omitted action label defaults to its ID.
DetailView composes Field, Label, FieldValue, FormGrid, and the existing action and status presentation.
It creates no form contract, editable draft, validation rules, or data request.
Fields retain their outputs through immutable record changes and metadata reorders.
Applications conditionally mount the view when a record exists.
Applications own empty states, loading policy, permissions, navigation, and asynchronous action results.
The shared format behavior and full-value accessibility match generated read-only forms.

#### Delete confirmation

`DeleteDescription` supplies one identity, a title, confirmation text, and optional trigger, confirm, and cancel labels.
The default labels are Delete, Delete, and Cancel.
`DeleteViewBindings<Key>` supplies `recordKey()`, one `onConfirm(key)` callback, and optional disabled and status accessors.
A key is a nonempty string or a finite number, including zero.
DeleteView composes the existing AlertDialog and its shared buttons, focus behavior, and portal cleanup.
Opening captures the current key. Cancellation and Escape invoke no callback.
A changed key or a new disabled state invalidates the open confirmation.
Confirmation re-reads the key and disabled state, consumes the captured target, and closes before the callback.
Repeated clicks during that confirmation cannot invoke the callback twice.
Disposal invalidates stale confirmation handlers and releases the existing dialog.
The callback can immediately unmount the view or start application-owned asynchronous work.
The view does not await results, delete records, infer errors, retry, or change routes.
Applications supply any pending or failure presentation and prevent new operations through the disabled binding.

The [detail and delete example](../examples/generator/DetailsApp.tsx) uses public imports and records stored in application memory.
Open `/?app=details` in the generator preview.
Its tests cover formats, actions, cancellation, target changes, exactly one confirmation callback, narrow screens, focus, hydration, and disposal.

#### Row details and sub-tables

`TableViewBindings.rowDetails` accepts `TableRowDetails` from `@wfe/components/table`.
`ReadOnlyTable` accepts the same binding as a prop.
The application supplies `expanded(id)`, `onExpandedChange(id, expanded)`, and `render(id)`.
The component requests expansion and waits for the application to accept it.
Optional `canExpand`, `disabled`, and `label` callbacks control each row button.

Keep the `render` function stable for the mounted table.
Remount the table to replace this function or add or remove the binding.
Expanded content retains its component state through sorting, column visibility changes, and updates to other bindings.
Collapse removes the content and restores focus when focus remains inside that content.
Keep state outside the renderer when it must survive collapse.
Applications own child records, requests, loading states, errors, caching, and permissions.

The renderer can return another `TableView`, a form, or other content.
Nested tables have a left inset and retain their title header by default.
Their configuration pane, refresh button, and footer do not mount by default.
Set `controlsEnabled`, `refreshEnabled`, or `footerEnabled` to `true` to enable each feature independently.
Applications can load child records through the expansion callback.
An enabled refresh button calls the same application callback as a top-level table.
Nested tables keep separate columns, sorting, filters, and selection.
This contract does not flatten child records into a single tree of rows.
`TableDetailToggle` and `TableDetailRow` expose the same presentation for custom row adapters.
The editing example uses these components with its existing application model.
The gallery includes a Sub-tables example with populated and empty child tables.

#### Table pagination

`TableViewBindings.pagination` forwards `TablePaginationProps` to the shared read-only table.
Pagination is a runtime binding, not serializable table metadata.
The application supplies accepted rows, previous/next availability, callbacks, optional status text, and optional page-size configuration.
The UI does not fetch records, interpret cursors, infer totals, slice rows, or reset pages when criteria change.
Use the native table's `manualProcessing` mode when the server owns sorting and filtering.

A pending page request disables page and page-size controls while accepted rows remain visible.
Refresh remains available. The application decides how refresh interacts with a pending request.
Supply `totalRows` for the footer count, such as `3/8`. Omit it when the total is unknown.
Without a total, the footer shows only the current row count.
See the [pagination contract](tables.md#pagination-and-saved-views) for the shared properties.

#### Column controls

Set `columns.actions.sortable: false` and `columns.actions.filterable: false` for an Actions column.
`TableView` passes these independent presentation flags to `ReadOnlyTable`.
A non-sortable column has a plain heading. A non-filterable column has no filter input.
Omitted flags preserve the existing controls. Global `controls.sorting` and `controls.filtering` still disable their respective controls.
Direct `ReadOnlyTable` consumers supply `sortable(column)` and `filterable(column)` predicates.

Manual sorting and manual processing keep sort buttons active without a local comparator.
The buttons update table sort state through the existing callbacks. The application owns requests and returned row order.
Client sorting still requires the column comparator.
Changing presentation flags leaves application-owned sort and filter state unchanged.
The `?app=column-controls` example demonstrates client sorting, server sorting, and omitted Actions controls.

Generated views accept caller-owned reactive UI messages. See [view messages](#messages-for-generated-views-and-shells) for scope, table forwarding, and explicit-label precedence.

### Application ownership

The API creates runtime UI from descriptions and bindings.
It does not define a serialized metadata format, a source emitter, or a service client.
Applications keep their data, validation rules, requests, and persistence.
The generator supplies composition over the existing components and their styles.

### Gallery

Use the [generator example](../examples/README.md#generator) to start a preview and open the fixture routes.

#### Qualification

From the repository root, run `pnpm build` before `pnpm test:contracts`.
The contract command compiles the documentation and positive and negative generator examples against the built package declarations.
Run `pnpm check` before committing.
The [public example](../examples/generator/App.tsx) composes all three views without a backend.
Its browser and hydration suites use source, distribution, and development builds.

## JSON screens

Import `ScreenView`, `validateScreenShape`, and `resolveScreenBindings` from `@wfe/generator/screen`.
Use the `ScreenDocument` type for TypeScript-authored documents.
Use [the version 1 schema](../packages/generator/screen.schema.json) for JSON files.
The package exports the schema at `@wfe/generator/screen.schema.json`.

A document describes one form and can name one custom view.
Use the same field and action names when the screen changes so that their target IDs stay stable.

```json
{
  "version": 1,
  "id": "project",
  "form": {
    "source": "projectDraft",
    "fields": [
      { "name": "title", "type": "text", "label": "Title", "required": true }
    ],
    "actions": [
      { "name": "save", "label": "Save project", "binding": "saveProject" }
    ]
  }
}
```

Version 1 supports text, textarea, password, number, checkbox, switch, select, date, time, datetime, and custom fields.
Each field needs a name, type, and label. Use `help` for plain text under a field.
Use `choices` for select entries with `value`, `label`, and optional `disabled`.
Use `min` and `max` for number and date or time bounds.
Use ISO dates, 24-hour times, or UTC instants for the corresponding date or time field.
Set `empty` on a number field to `null` or `undefined` if the source accepts an empty number.
Use `renderer` for a custom field and `view` for an additional app view outside the form.

Supply a `ScreenBindingCatalog` from application code. Use own data properties for binding entries.
List the allowed built-in controls in `fieldTypes`.
Each named source supplies `fields` by name and an optional `validate` function. Each field has a `type` and an initial `value`.
An action's `name` identifies it in the form. Its `binding` names an entry in the catalog's `actions`.
A named action has kind `submit` or `action`.
Submit uses the form coordinator. An ordinary action receives the draft values and the reset and cancel functions.
The form can use one submit action. The application owns permissions, record validation, and persistence.
Pass named custom fields in `fields` and custom views in `views`.

Pass the parsed document and catalog to `ScreenView`.
It runs both passes before it mounts the form or a custom view.
The built-in report includes error paths and codes in development and shows a generic message in production.
Pass a component as `fallback` to supply a report. It receives the structured errors in `props.errors`.
An error path is a JSON Pointer, such as `/form/fields/1/type`.
For repair tools, call the two validation functions directly.
If the shape result has `ok: true`, pass its `value` to the binding pass.

The validator limits a form to 64 fields and 16 actions.
It limits a select field to 32 choices, general strings to 512 characters, and names to 64 characters.
It also limits the whole document to eight levels below its root and 10,000 values. Each object can hold at most 32 properties.
Apply an input size limit before parsing JSON from an untrusted source.
The format defines only data properties and rejects unknown keys. Labels and help are plain text.

Pass `agent={{ registry }}` to register the screen with the same bridge as `AgentFormView`.
The screen ID, field names, and action names form the target IDs.
Use the source field's `secret` flag to redact sensitive values. Password fields are always redacted.
The bridge registers targets on the client and removes them when the screen unmounts.

The [generator preview](../examples/README.md#generator-routes) includes the JSON screen at `?app=screen`.

## Descriptor validation and compatibility

Descriptions select generic UI presentation. Bindings provide current values, component implementations, and callbacks.

### Behavior and options

Use literal descriptions with `as const satisfies`. Derive bindings from their exact type. A widened interface cannot retain specific action, view, field, or formatter names. Runtime guards also protect descriptions loaded from JavaScript or changed reactively. They are configuration checks, not a schema for untrusted application data.

#### Contract matrix

| View       | Labels                                                                                                                                                                                   | Current availability                                                                                                                         | Runtime unknown-key policy                                                                                                              |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| FormView   | Scalar and repeated field labels default to field keys. Action labels default to action IDs. Named group titles are required.                                                            | `bindings.disabled(field)` and `bindings.readOnly(field)` control field availability. Submit and action availability have separate bindings. | Additional description keys are ignored. Described fields, groups, controls, formats, and binding references are validated.             |
| TableView  | Column labels are optional. An accepted header alias overrides the description label. An omitted label uses the underlying column heading. Supplied labels and aliases must be nonblank. | The existing table and application bindings control current capabilities and actions.                                                        | Additional description keys are ignored. Unknown column IDs, alias IDs, renderer references, formats, and supported flags are rejected. |
| DetailView | Field labels default to field keys. Action labels default to IDs.                                                                                                                        | Fields are read-only by definition. Actions have availability bindings.                                                                      | Additional description keys are ignored. Fields, formats, layout spans, and actions are validated.                                      |
| DeleteView | Title and confirmation are required. Optional action labels have existing English defaults.                                                                                              | The caller supplies the record key, disabled state, and confirmation callback.                                                               | Additional description keys are ignored. Identity, required text, labels, callback presence, and record-key shape are validated.        |
| LayoutView | Titles and region labels are optional. Action labels default to IDs.                                                                                                                     | View components and actions come from bindings.                                                                                              | Additional description keys are ignored. Panel IDs, view references, layout options, and actions are validated.                         |
| GridView   | Row and column labels are required. The optional title must be nonblank when supplied.                                                                                                   | Row `disabled` and column `readOnly` belong to reactive grid metadata. Accepted cell values remain in bindings.                              | Own enumerable string keys outside the description, row, and column allowlists are rejected.                                            |
| ChartView  | `ariaLabel` is required. Optional title and axis labels must be nonblank.                                                                                                                | Data and callbacks come from bindings. There are no form-editing permissions.                                                                | Own enumerable string keys outside the chart and axis allowlists are rejected.                                                          |
| ShellView  | Audience and route labels are required.                                                                                                                                                  | The application supplies available routes, accepted navigation, and replacement header/navigation content.                                   | Own enumerable string keys outside the shell, audience, and route allowlists are rejected.                                              |

These differences are retained deliberately. A grid describes the availability of a row/column matrix. A form reads field availability from its existing controller bindings. Required chart accessibility text and destructive confirmation text do not use record-key fallbacks. Optional FormView, TableView, and LayoutView titles keep their existing empty-title behavior. DetailView rejects an explicitly blank title.

The permissive descriptions do not expose arbitrary extra properties to DOM elements. They do not interpret extra keys as application metadata. TypeScript still checks unknown keys on fresh literals. Do not rely on unknown keys as extension points. Format options have a separate strict allowlist shared by forms, tables, and detail fields.

#### Validation order

FormView first checks all scalar and repeated-field descriptor metadata. It then mounts custom field components and asks repeated bindings for row keys. This includes later fields and children of repeated groups. Live accepted values, choices, and row identities are checked when their controls read them. Accessors must remain safe reads. These guards do not suppress ordinary application reads or replace application validation.

TableView checks supplied column labels and accepted header aliases before custom cells mount. It also checks them before the initial toolbar component mounts. Undefined aliases still fall back to the description label, then to the existing heading. An empty string or whitespace-only label is a configuration error. This also applies when another label takes precedence. Valid reactive label changes retain existing cells.

Other view guards keep their existing validation order. A configuration error prevents the associated action from rendering or running. Accessors can still run before the error occurs. Rendering custom components is distinct from submitting forms, confirming deletion, or running actions. Those operations remain explicit application callbacks.

#### Chart formatter bindings

`ChartView` renders line, area, bar, scatter, ordered Cartesian layers, and pie or donut descriptions through the shared chart entry. It uses shared mark defaults, the popup portal and palette. Multiple shapes of one field share a color and a legend item. Pie slices use the record key or row position. The shared legend highlights the rendered series. Set `tooltip: false` in a description to disable the popup.

`ChartViewBindings<Row, D>` derives formatter keys from the literal description. Named Cartesian axis and layer formatters, or pie value formatters, require corresponding own callable bindings. The second generic is optional. `ChartViewBindings<Row>` and `ChartView<Row>` retain the broad formatter dictionary, as do descriptions with widened formatter names. Descriptions without named formatters use the shared chart formatting and do not require a formatter map.

Supply `renderTooltipDetails(context)` in the bindings to show application data below the shared rows while pinned. Selection, focus and pinned details expose the original records, including records transformed into pie slices. The application owns records, status, accepted changes and data requests. Keep the description ID stable for the lifetime of the view. See [generated chart views](charts.md#generated-views).

#### Callback and root conventions

`ActionBinding.run` is the existing operation callback. Form submission remains on the form controller. DeleteView uses `onConfirm`. Value, selection, and navigation requests use their existing `on…` callbacks. These names are retained for compatibility rather than adding aliases for different operations.

FormView, TableView, GridView, and ChartView use `data-generator-view`. DetailView uses `data-generator-detail`. DeleteView uses `data-generator-delete`. LayoutView composes DashboardShell and marks its panels. These attributes identify generated content for inspection. They are not a shared root-attribute forwarding API.

ShellView forwards the documented DashboardShell presentation props, including structured `class` and `style`. Generated views do not accept a universal `class` or arbitrary HTML attribute bag. Use their existing component/layout contracts or an application-owned surrounding element. Do not add application behavior through DOM selectors.

Form, repeated-row, and detail layouts share the same column-count and span
predicates. Repeated-row metadata rejects an explicit null column count. Validation remains a
preflight step before custom field renderers or row-key callbacks run.

Grid and Chart share only non-array object, text and allowed-key guard machinery.
Each view has its own allowed keys and descriptor rules. Grid allows an empty row or column list. Shell requires at least one route and audience.

Generated detail, delete and repeated-row actions use the same FormActions row
as FormView. Button order, native button types and full-span repeated-row action
placement follow their separate contracts. The row wraps natural-width buttons. The application owns actions, validation, confirmation, and requests.

### Application ownership

Neither layer adds application permissions, requests, or persistence rules.

## Messages for generated views and shells

Generated views and shells accept messages that the application can change.

### Import

Import `generatorMessages` from `@wfe/generator` for the current English defaults.
Import `shellMessages` from `@wfe/shell` for English defaults.

### Behavior and options

Generated views accept a reactive partial `messages` prop with the `GeneratorMessages` type.
Each omitted or undefined property falls back separately.
Changing messages updates text without replacing view identities, accepted values, drafts, or focused controls.

The catalog covers loading status, form-action failure, default delete and cancel labels, repeated-row actions and titles, and the grid row heading.
LayoutView also uses it for its navigation and context controls.
Explicit delete labels and layout region labels in descriptions take precedence.
Action labels, field labels, record values, application errors, and panel content remain application-owned text.
A LayoutView does not translate the application-provided views inside its panels.

TableView uses its `messages` prop for its own generated status text.
Its `bindings.messages` property forwards a partial `TableMessages` catalog to ReadOnlyTable.
Those table messages control filtering, selection, pagination, and other table-owned text.
Neither catalog changes filtering, requests, or application validation.

ShellView accepts a reactive partial `messages` prop with the `ShellMessages` type.
Its catalog covers Audience, Breadcrumbs, and the navigation and context controls.
Existing `audienceLabel`, navigation labels, and context labels take precedence over these defaults.
Authored route and audience labels remain application-owned values.
Custom header and navigation replacements keep their existing ownership and behavior.

Use the same initial messages on the server and client when hydrating.
Language can change after hydration without remounting the page.
Messages supply text. They do not install a translation service or change formatting locale.

Import the public `resolveMessages(defaults, overrides)` helper from `@wfe/components/locale`.
It reads each property lazily from the current overrides accessor.
An own override property wins unless its value is null or undefined.
Otherwise, that property uses its default.
Defaults can be frozen. Resolved catalogs retain their own keys for property checks, spreads, and layered catalogs.
The helper preserves each property's type, adds no global state, and does not parse external configuration.

#### Nested standard controls

FormView, DetailView, and TableView accept `controlMessages?: GeneratorControlMessages` for their standard child controls.
Import this type and `GeneratorControlMessageProps` from `@wfe/generator`.

The optional catalog keys are `datePicker`, `timePicker`, `dateTimePicker`, `numberInput`, and `valueDisplay`.
Each key accepts a partial catalog with the existing message type of its component.
These catalogs are separate from `messages`, which supplies generated status and action text.
They are also separate from `TableViewBindings.messages`, which supplies text for the table controls.

FormView forwards the appropriate catalog to direct fields and each repeated row.
Read-only formatted fields use `valueDisplay`.
DetailView forwards `valueDisplay` to FieldValue.
TableView forwards it to standard formatted cells and forwards `datePicker` to configured date filters.
The application owns custom field and cell components.
Those components receive their existing props unchanged.

FieldValue accepts `messages?: Partial<ValueDisplayMessages>` from both the package root and the fields subpath.
Its empty unformatted values also use `emptyValue`.
Nonempty raw values remain unchanged.
Formatted values continue to validate format options before applying an empty-value message.

ReadOnlyTable, TableColumnFilter, TableHeaderFilter, and TableDateFilter accept `datePickerMessages?: Partial<DatePickerMessages>`.
This prop supplies messages to both boundary pickers and their calendar controls.
Explicit boundary and clear labels take precedence over child defaults.
These explicit labels include labels from the table's own catalog.
Header filters retain their existing legacy and configured value contracts.

Language changes update existing controls.
They preserve focused drafts, accepted raw values, formatter locale, timezone, and application errors.
The components do not install a translator or shared state provider.
The date example includes a generated form with repeated rows, a detail view, and a configured table.
It demonstrates message forwarding in server and hydrated rendering.

Generated file controls remain outside the form contract because file arrays are not FormScalar values.
Use an existing custom field component to present the file UI.
The application owns its selected files, validation, and upload requests.
Supply that component's file messages directly.
