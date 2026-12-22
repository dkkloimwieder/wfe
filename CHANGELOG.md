# Changelog

## Unreleased

- Inventory Trace Timeline uses shared Gantt inventory rows, instant cards, and dependency arrows. Sequential uses equal transaction-time columns and Actual uses the shared elapsed-time axis with regular time ticks and range navigation. Cards show spawned-record details or changes and full transaction detail on hover and focus.

- Diagram fits the measured canvas with the shared layout inset and supports refitting when the application changes `fitKey`. Node tooltips align to the start of the node and tall tooltips scroll within the viewport.

- Inventory Trace starts in All directions and has a shared Backward, Forward and All toggle for every view. The tree and flat table show each reached transaction once with detail for the reached records. Graph nodes show full detail for new inventory and changed fields for existing inventory. Transaction lines have one label and unlabeled split or merge branches. The shared diagram supports junctions and full transaction detail on hover and keyboard focus of line labels. Flat table rows expand to show the same detail. All detail labels are muted and uppercase. Transaction date/time and Recorded date/time identify the two ledger timestamps.

- Vanilla Alt (`vanilla-alt`) adds a plain dashboard style with neutral surfaces, rounded borders, gray state fills, the system UI font, uppercase system labels, 0.75rem body text, 2.25rem controls and 2.75rem table rows in light, dark and monochrome modes.

- Charts use rounded inferred domains, consistent Cartesian and facet guides, labeled color ramps, solid box outliers, measured polar guides and fitted tapered-row labels. The gallery uses one WAMN operations data module, readable compact charts, a closed region map and a warehouse plan with rack occupancy and aisle-only moves.

- The Charts menu groups examples by chart question, from Bar charts through Chart descriptions. Generated charts and the platform dashboard use shared colors, legend and popup defaults. `ChartViewBindings.renderTooltipDetails` shows application-owned details for the original pinned record. Chart qualification retains controlled-update, keyboard, popup, disposal and hydration coverage outside the gallery. The sequential chart ramp replaces the unused legacy heatmap tokens.

- The Bar charts, Line and area charts, and Parts of a whole galleries use WAMN Industries operations data. Charts share record popups with units, comparison and interval marks, tapered rows, calendar coordinates, and measured center labels. Grid lines use a subtler theme color, grouped bars pack around the band center, and color legends have a responsive maximum width.

- The chart gallery includes distributions, scatter and relation, polar coordinates, material and inventory flow, and maps and floor plans. Geographic projections support the shared zoom and pan control. Canvas scatter composites overlapping translucent points, and chart and diagram navigation buttons use the normal toolbar size.

- Charts use eight shared series colors, sequential and diverging ramps, common mark sizes, measured value and series labels, and static or toggle legends with series highlighting. The shared popup opens by default and supports pinned details. Statistics, hierarchy, flow, spatial and geographic primitives have separate package entries.

- Charts support controlled zoom, pan and range or box selection, an opt-in Canvas renderer, source-row reduction and indexed point focus. The Large data and zoom gallery includes a 200,000-row time series, Canvas scatter and density plots, and a live line.

- A click in the text of Combobox and ReferenceSelect opens the list. A ReferenceSelect with no options yet shows how many characters to type.

- Vanilla marks hover, focus, pressing and selection with neutral gray fills in place of accent and primary outlines. Checkboxes, radios, switches, slider thumbs, color and crop areas, and scroll regions keep a thin gray keyboard focus outline.

- Sketchy decoration paints in full on table links, row actions, table footers, the sidebar switcher, Gantt bars and calendar events. Table cells that hold a control no longer clip it, and the row action column is as wide as its button and padding. Tooltips leave the same gap as menus around the button. `pnpm check:decoration` finds cut decoration on demand.

- Diagram uses local path and viewport geometry. Drag-and-drop, sortable lists, boards and table columns share the Solid Primitives drag engine and adapter. Diagram port wiring, Gantt and event calendar editing use the same adapter.

- Clean, Clean Alt and Clean UI use fills and text for hover, focus, pressing and selection. Sketchy also paints its state outlines. Clean headers and popups use white and black pane surfaces.

- The Gantt and Event calendar galleries in Clean Alt and Clean UI use the Week scheduler's page layout, neutral item faces, diagonal hatch and compact action buttons. Schedule fields share one outlined panel with the grid, Gantt progress uses the hatch, and dependency lines use the diagram edge paint.

- Both Open inventory pages leave twice the layout inset around a centered column capped at 100rem. Transaction date, Reason, and Memo share a wrapping row. Transaction date hides the time zone and inline clear button. Item and Location have a 12rem minimum, and the other Lines fields have an 8rem minimum. Lines and Transaction date each use one framed panel with the same padding. Fields scroll up to the inner padding edge. The round 1.5rem add and remove buttons sit 0.75em from the Lines panel outline. Both glyphs are bold, and a soft panel-colored halo fades the fields beside them. The borderless remove button has a black cross in light mode and a white cross in dark mode. Clean Alt and Clean UI use the two-layer panel shadow for these buttons, popups, page sections, and the bottom Preview, Edit, and Post buttons. Validation messages sit above the scrollbar. Lot and Note are optional and appear in preview. The preview omits section headings, and the bottom actions align with the panel edge.

- Inventory detail forms use separate framed sections on the page background in every preset, with full-width tabs and tables. Unused table space shows the page background and pattern.

- EventCalendar and Gantt share span-edit previews, snapping and cancellation. The Week scheduler gallery demonstrates ten-minute bookings, overlaps, inline titles, undo and booked hours.

- Kanban cards and Diagram nodes support spatial arrow-key focus. Diagram supports node moves, port connections and link removal, with undo, redo and a simulated run in the Workflow gallery.

- Shared inline editing supports Table cells, Kanban card titles and EventCalendar titles. Table range edits request paste, clear, cut and fill as one batch, with one-step undo in the Spreadsheet gallery.

- `createUndoStack` supports accepted edits and move batches with Undo, Redo and scoped keyboard shortcuts. The Task board gallery demonstrates a two-card limit and simulated task progress.
- The Clean UI (`clean-ui`) preset uses the ui-sdk neutral palette in light and dark modes with the shared Clean styles and WFE color choices.
- Theme supports adjustable page patterns with spacing, width and darkness, and Clean Alt pages use faint dots by default, with a Clean Alt preview in the gallery.
- ColorPicker and the inline ColorPickerPanel support opacity, OKLCH, Display P3, numeric channels, presets, and keyboard editing.

- Inventory posting forms open in Edit mode. Preview validates the form and shows the entered transaction details and lines. Edit returns to the draft, and Post confirms it.

- Laser frames are plain border-color lines at rest. Hover, selection, open and focus add a full-color stroke with two tight neon halos. Icon actions, text links and sidebar items never get a frame: their text or glyph turns accent on hover and primary when current or selected, and glows.

- FormView supports clamped, responsive `layout.fieldColumns`. Inventory posting drawers put Date and Reason beside Memo and stack them in that order in narrow panels.

- Text actions use the shared minimum width. Icon actions, including collapsed sidebar groups, use square controls. Embedded controls keep their layout sizing.

- Calendar day rings stay visible on all sides. Select the date above the clock to return to the calendar.
- `ReferenceSelect` requests 200 records per page by default. Set `pageSize` to change the request limit.
- Table rows use background shading for hover and selection. Main list cells truncate to one line. Table titles stay centered on the control row as the workspace narrows, and selection commands use the action palette.
- Form action bars align at the end, with secondary actions followed by the filled primary action. Required empty numeric inputs show validation feedback after interaction.
- Time picker and date-time picker clocks show keyboard focus with a thicker hand. The popup keeps its frame.
- Sketchy Select and ReferenceSelect match Clean Alt spacing and keep their rings outside the options.
- Select, Combobox and ReferenceSelect lists grow to fit their longest option, up to 30em, and align to the field’s start edge when there is room in the viewport.
- DashboardShell places the sidebar beside the main header and content. The gallery, inventory, and issue tracker use a sidebar account menu for Appearance and user actions. One full-width app footer sits below the sidebar and main content. Its sidebar column holds the collapse button and its main column holds the application label. Panel frames use the shared panel radius. Vanilla Alt breadcrumbs use the body size.

## v0.0.23 (2026-12-13)

- Shared state styles live in `states.css`, `decoration.css` and `disclosure.css`. Controls are neutral at rest, primary when selected, and accent on hover and focus. `scripts/check-theme.mjs --strict` fails when a component sets its own decoration, disclosure or choice-row paint.
- Select, Combobox, multi-select, Command, menus, the tree and sidebar links use one choice-row rule.
- The temporary Clean Alt preset uses a black and gray palette with 1px borders. Light and dark modes share seven neutral roles, and light mirrors dark. Selected rows are inverted, row hover is a fill, checkboxes and carets use the text color, and every caret is one triangle.
- Table sort is two small triangles at the end of the header cell in every preset. Disabled actions look disabled at rest.
- Invalid fields show the error color at the same width on all four sides.
- `ReferenceSelect` searches when the list opens and closes after a pick. It shows the search hint when the query is too short.
- `DateTimePicker` can show the time zone inside the field. Repeat fields show the line number and an icon button to remove a line.
- `Table` grouping adds the `aggregationLabel` and `groupFixedAggregateLabel` options. The column filter puts search first.
- The FormView submit button is filled primary by default.
- The inventory example adds tree, timeline and graph trace views and a simpler posting drawer. Its header shows breadcrumbs and a separate account menu. The issue tracker adds a Kanban board.
- Runners retry a case once when a network change breaks a page load or a module download.

## v0.0.22 (2026-12-11)

- Run `pnpm gate` before a commit. It runs `pnpm check`, three gallery shards, and the inventory, issue tracker and dashboard cases at the same time, and it finishes in under 10 minutes.
- Theme Explorer is not part of `pnpm gate`, `pnpm check:changed` or default qualification. Run it for milestone releases with `node examples/theme-explorer/run.mjs` or `pnpm test:qualification --milestone`.
- Runners take no screenshots and compare no images or static text. They check interface behavior only.
- A change to a shared variant style, such as `decoration.css`, runs three gallery cases in `pnpm check:changed`.
- Runners reuse a running preview only if it serves this checkout in the needed mode.
- The event calendar month grid keeps focus on the More button after Escape closes the overflow popup.
- Breadcrumbs no longer overflow by 4px on narrow screens.

## v0.0.21 (2026-12-11)

- Toasts use a close icon button in the upper corner. The icon is neutral at rest and uses the hover color on hover and keyboard focus.
- Pass a nonblank `aria-labelledby` to `FormView` to name the form from an existing heading, such as a Sheet title. The form then shows no title heading of its own. A blank value is a configuration error. In development, an ID that names no element shows a warning.
- Each inventory posting form takes its name from its Sheet title.
- Find the saved view picker and view actions only in the table controls pane. The table header no longer shows a view picker.
- `TablePaneViews` no longer has `toolbar`, and `actions` is required. A custom `bindViews` feature from `TableFeatureSlots` no longer renders content in the table header.
- Table headers give their actions the free width and place the title at the end, with or without saved views.
- `ReferenceSelect` and `Select` lists share one option spacing rule, so both have the same row pitch and edge spacing. `ReferenceSelect` measures that spacing as part of each row, so keyboard focus and the list end use the real row positions. The next page loads when you scroll to within one row of the list end.
- Sidebar rails with section groups keep edges equal to the section gap in decorated presets.
- Select and reference lists fit 10 rows with their option spacing before they scroll.
- `LogViewport` and other measured virtual lists keep the visible row in place when rows above it measure after older rows load.
- In the light Clean preset, success and error text use darker colors (`#336b47` and `#c2001d`) that keep 4.5:1 contrast on the Clean canvas.
- In the light Clean preset, the main background is lighter. Surface 1 changes from `#dcdcdb` to `#eeeeed`.
- In the light Clean preset, surface 4 changes from `#efefed` to `#f4f4f3`. Row hover, selected rows, menu items, the selected sidebar link and disabled fills use this color. It stays between the white panes and the main background.
- Clean fields paint an opaque fill. Each field mixes the `--ui-field-rest-tint` and `--ui-field-hover-tint` colors into the surface of its own layer, such as the content, a pane, a popup or a Sheet. The field keeps the same contrast on every layer, and no layer shows through it. Clean no longer sets `--ui-field-rest-fill` or `--ui-field-hover-surface`. Set them to use one fill on every layer.
- In decorated presets, table header action rings tilt like other action rings.
- In decorated presets, every ring paints whole and on top. A shown ring rises above its neighbors, with its own face cut out. The theme measures each tilted ring and pulls in only the sides that a clipping edge or a painted layer would cut or cover, such as a cell, a sticky header, a band, a scroll area or a drawer edge. It measures again after layout, content and scroll changes, and on hover and focus.
- In decorated presets, menu items, options, sidebar links and buttons inside fields use the same tilted ring as buttons. A context trigger that wraps other controls gets no ring and does not light the fields inside it.
- In decorated presets, the tilt moves the side of a tall ring by at most 1px and the end of a wide ring by at most 3px, so large rings fit the gap around them. Buttons and one-line fields keep their tilt. Sidebar section rings extend 2px past the section, inside the 4px rail.
- In decorated presets, the time clock face shows a round ring on hover and focus. Event calendar dates, row detail toggles and diagram node titles fill their cell or node, so they show a flat ring inside it, as small calendar days do.
- In decorated presets, a fieldset section ring covers the whole fieldset when the fieldset is taller than its content. A ring whose control is out of view keeps its full size until the control shows again.
- In decorated presets, an entry panel of content size keeps 8px of room around its surface for the surface ring.
- In decorated presets, hover and keyboard focus show the ring in the accent color, and a selected or pressed control, such as a toggle or the current tab, shows it in the primary color without an extra box outline. Hover and focus take precedence over selection. A checked table row shows no ring at rest.
- The default accent color is Yellow and the default secondary color is Dark blue. The example apps use the same defaults.
- Kobalte sources update from 2.0.0-alpha.4 to `@kobalte/core` 2.1.0 and Utils 2.0.0. Local repairs that 2.1.0 now covers are removed, such as the read-only Select trigger, Menu and Select hover focus, collection focus and scrolling, and Combobox announcements.
- Run `pnpm check:changed` to check only changed files: formatting, lint, related unit tests, the package type check and the matching browser cases. Add `--dry-run` to print the plan.
- The unit and Node test suites keep one short test per public behavior. They drop from about 1,700 tests in 251 files to about 115 tests in 35 files.
- Read-only field values and native selects center one line of text in the control height, as inputs do.
- Set `bindings.validation` on `FormView` to supply errors from the current values. A field shows its error after the user leaves the field or tries to submit. Submit shows every error, focuses the first invalid field, and does not call the form. Form-level errors use the shared error alert.
- Set `empty: 'blank'` on a decimal field of type `string` to store empty text as `''` without an input error.
- Inventory posting forms require a reason, a transaction date/time, and the action value. Each error shows under its field after the user leaves the field or presses Post. Quantities start blank.
- In the Clean preset, an open field and the summary of an active collapsible section show the pressed fill. An invalid toggle group shows the field error underline, and a disabled slider thumb uses the disabled fill.
- In `NumberInput` and `DecimalInput`, Escape restores a changed draft first. If there is no draft to restore, Escape reaches the parent, for example to close a table filter popover.
- Set `controls: true` on the `cellSelection` feature to add the selection section to the controls pane and the selection count to the footer. A table core registers `cellSelection` to draw cell selection on drag.
- The inventory, transaction, effects, and posting preview tables use cell selection again. A drag draws the selection outline and no longer selects page text.
- Inventory records open on Details, with posting actions at the end of the tab strip. The app header and the History, Trace, and Effects tables no longer show posting commands. Open inventory is the first item in the Inventory table’s Actions menu and needs no row selection.
- Trace inventory runs the trace before the table controls open. A status after the button names the result, or says that no related records were found. Trace shows the traced record first and then records by distance, with Depth and Direction after Inventory number.
- In the plain presets, a framed field such as an input with buttons, a number input or a date picker has the same height as a select or a value display. The frame border is part of the control height.
- A `Select` trigger inside a compound control, such as a table filter field, is a part of that control. Only the outer frame paints the field border and decoration.
- A field error sits directly under its control. Help text, such as the time zone of a date and time picker, follows the error. Repeated rows use the same order.
- `NumberInput` and `DecimalInput` align their value at the end. `FieldValue` aligns numbers and number formats at the end, and its new `align` prop sets the alignment. Set `align` on a generator field or detail field to align its value display.
- A cell range selects a hidden copy of the selected cell text for the browser Copy command. It no longer selects the visible text of the rows between the cells.
- In the plain presets, sidebar links keep 4px from the section edges and 4px between links. The link text lines up with the section title.
- Breadcrumbs line up the first crumb with a plain page title.
- Clock hour and minute inputs use the field font size.
- The table page size select has the table control height in every preset.
- The issue tracker record page shows a breadcrumb trail. New issue and inline edit forms show a field error for an empty title instead of the browser message.
- An unknown inventory number on an operator screen is an error on the scan field instead of a notification.

## v0.0.20 (2026-12-09)

- Import `createTableCore` and `DisplayTable` from `@wfe/components/table/core` for display-only tables.
- Add features through separate Table entry points such as `table/sort`, `table/column-filters`, `table/controls-pane`, and `table/grouping`.
- Start with the table controls pane closed.
- Open the table controls pane to find the saved view picker and view actions.
- Show system views in uppercase with a lock icon.
- Use multi-select `ReferenceSelect` filters to match record columns by ID.
- Pick values directly in choice filters without an Is operator.
- Show Any for an empty choice filter.
- Show up to 10 rows in select and reference lists before they scroll.
- Place group columns at the left edge of the table.
- Use Add summary to choose a column to summarize.
- Choose Sum, Min, Max, Mean, or Median for number columns.
- Choose Earliest, Latest, or Range for date columns.
- Use Distinct count for other columns.
- Keep the selected summaries in saved views.
- Align number cells, headers, and totals to the right.
- Show the open controls pane with a primary-colored toggle icon.
- Browse inventory records and transactions in the inventory example.
- The inventory production build uses four JavaScript chunks.
- Load inventory posting tools on demand.
- Import Dashboard, Icon, FormLayout, and other components from their own package entry points.
- Use `createFormView` from `@wfe/generator/form` to include only the field renderers that a form uses.
- Add an accessible icon to a select option with `SelectChoice.icon`.
- Import dropdown menu parts by name.

`pnpm check` passed. The full unit suite passed 2,048 tests in 209 files. The Chromium dashboard runner passed all 33 cases with zero Solid diagnostics, console warnings, or errors.

## v0.0.19 (2026-12-07)

- Add `DecimalInput` for exact decimal text. It keeps trailing zeros and applies bounds without rounding.
- Use `control: 'decimal'` in `FormView` to edit decimal text in standalone fields and repeated rows.
- Make `createRow` optional for fixed lists. Use `removeEnabled` to hide Remove row for specific rows and `maxRows` to limit additions.
- Use `readOnly` and `disabled` to set field state for each repeated row.
- Supply choices from the current row. Custom fields in repeated rows receive that row through `CustomFieldProps.row`.
- Use `layout: 'compact'` to show each repeated row on one line. Fields stack in narrow containers.
- Add `ReferenceSelect` for record search. By default, it requires three characters and waits 150 ms after typing stops. It loads more results on scroll and shows when a request is pending.
- Use `control: 'reference'` in `FormView` to select a record in standalone fields and repeated rows.
- Add `ToastProvider` and `useToaster` to show, update, and dismiss notifications from application code.
- Use `loadMore` in `Table` and `ReadOnlyTable` to request more rows near the end of the list.
- Add gallery entries for decimal and repeated fields, `ReferenceSelect`, toast notifications, and loading more table rows. The Numbers entry also shows `DecimalInput`.

On the final source, `pnpm check` passed. The full unit suite passed 2,031 tests in 208 files. Six Chromium gallery cases for the new entries passed with no Solid warnings or console errors. The toast and generator bundles grew by 10 to 18 percent, and the size baseline records the new sizes.

## v0.0.18 (2026-12-07)

- Update development tools and runtime dependencies. Vite and tsdown share one Rolldown version.
- Rebase the Solid Primitives patches to preserve immediate focus detection and the shared scroll registry.
- The guides link to package manifests for version numbers. The editing-overhead benchmark finds the built Table engine through the package export.
- Clean and Sketchy share font sizes and weights with the other presets at every density.
- `KanbanItem` puts the title and actions menu on one row, with an optional description and `meta` footer. With `onOpen`, you can click the card or focus it and press Enter to open the record. Boards use 8 px at the edges and between columns and cards by default.
- Clean uses borderless controls and docked surfaces, with one outline per floating container. Hover and selection share a fill across the full row. The main surface is darker.
- Tags and badges keep a 1 px neutral or tone outline in every preset.
- Clean table header controls share a borderless style, including the saved view selector and the view actions menu.
- The [issue tracker mockup](examples/README.md#issue-tracker) keeps sample data in memory and includes a Kanban board, milestones, and documents. The Board puts labeled filters in the left pane.
- The Issues table defaults to open issues assigned to the current user. The Activity table shows who changed each issue and lists the old and new values.
- On wide screens, the record detail page puts the body on the left and a narrow column of attributes on the right. The drawer serves only as a quick view. The tracker asks for confirmation before it removes attachments or links.
- The gallery tracker uses the same detail layout and Activity table.
- `DateTimePicker` accepts `triggerText` to replace the text field with a button and hide the time zone hint. Users can clear the value inside the popup.

On the final source, `pnpm check` passed. It covered types, lint, format, unit tests, and integrity. Earlier runs passed 7 tracker and 4 gallery Chromium cases, 3 store tests, and 77 focused unit tests. No separate review ran on the last tracker layout round.

## v0.0.17 (2026-11-30)

- Restore the accepted NumberInput value in the active locale when the form resets.
- Use the gallery pane color beside the 320 px phone preview in Sketchy.
- NumberInput native validity follows the current input when `steppers` replaces the element.
- Controls, tables, Gantt, charts, and gallery recipes read narrower parts of their state. Select and the table source still publish fresh arrays so that changed records stay visible.

On the final source, types, unit types, example types, lint, format, integrity, the vendor audit, and the component reference check passed. The same source passed 271 unit tests in 25 files, the package build, all 12 public export tests, server rendering, and package consumer checks. One Chromium stress repeat covered ten gallery entries with no page errors or failed requests. It logged 21 Solid diagnostics apart from `HOT_SCOPE_TIME`, with 17 from accepted unstable outputs of Select and the table source. The review covered the changes before the last repair pass. After v0.0.15, the test runs did not repeat the full unit suite, hydration suites, contracts, or the full browser stages.

## v0.0.16 (2026-11-30)

- The Clean preset from v0.0.15 now uses blue as its default primary color in light and dark modes. Black and white mode keeps black as the default primary. With a blue primary, the third chart series uses the text color. Set `primary="neutral"` to restore the former default. Gantt resize handles in Clean use the neutral focus ring for every primary.
- Disable the MarkdownEditor mode buttons while the draft contains a pending upload marker.
- Report restored markers from completed uploads as failures. Retry restores the image from its saved address. Remove image deletes the marker.

For `5be58db`, the package build, types, unit types, example types, lint, format, integrity, and the component reference check passed on the final source. On that source, 46 focused unit tests in seven files and three focused Chromium gallery cases passed. A demo loaded once. For `4bba0c4`, types, unit types, lint, integrity, the four Markdown unit files, and four Chromium cases passed. After v0.0.15, the test runs did not repeat the full unit suite, consumer checks, server rendering and hydration suites, contracts, or the full browser stages.

## v0.0.15 (2026-11-30)

- MarkdownEditor accepts image uploads through paste, drop, and file choice in both modes. The issue tracker shows application-owned uploads and in-place Markdown editing.

- Add MarkdownEditor with Rich text and Markdown modes, native form submission, and draft controls.
- Add MarkdownView for CommonMark and GFM, with task changes that the application can accept or reject.
- Add the Clean theme preset with square controls and light, dark, and monochrome modes.
- Use Clean chart tokens to distinguish generated series fields. Sketchy, Vanilla, and Laser keep their released layer colors.
- Slider, Tabs, and Calendar now inherit right-to-left direction from the document by default.
- Add optional swipe dismissal to Sheet and preset heights for bottom sheets. The grip stays visible while the content scrolls.

- Add optional locale formatting, decimal input, and keyboard, wheel, and button stepping to NumberInput.
- Add LocaleProvider for scoped formatting and reading direction. Carry the settings into popup content.
- Keep LogViewport and the calendar edit recipe from shifting surrounding controls. Announce accepted keyboard changes to an image crop.

- Add AttachmentList previews, upload states, and file actions. Add ImageCrop with keyboard and pointer controls.
- Add LogViewport for chat history and streaming logs with reader-controlled following.
- Move focus to the log viewport before hiding or disabling its Jump to latest button.
- Restore Popover trigger focus when Escape arrives before the popup takes focus.
- Fit DateTimePicker popup height to each stage and cap DateRangePicker at the shared field width.
- Keep the DateTimePicker popup aligned with its trigger when switching between the calendar and clock.
- Move calendar events with Space on the event. Keep Gantt and calendar labels fully visible.

- DateTimePicker, TimePicker, and generated forms now use the clock for time entry by default and still accept the deprecated `timeView="columns"` option.
- Add range selection and event creation requests to EventCalendar. Drag empty time or press Enter on a selection to request creation directly. Edit mode supports double-click activation, move, and resize.
- Put timed overflow controls near their events. Show the all-day label in clock-change weeks and distinguish times from titles in event lists.
- Add week, day, and agenda views to EventCalendar. The time grid shows real slots on clock-change days. The agenda keeps date headings in view as you scroll.
- Align calendar event labels and continuation marks. Fit the phone toolbar on two rows and keep its date field required.

- Add EventCalendar with month navigation, event overflow, and a compact day list.
- Keep the native one-time-code input over its cells in Sketchy.

- Add a one-time-code input with one native field, grouped cells, and whole-code paste.
- Add Avatar image fallbacks and keyboard-accessible HoverCard link previews.
- Keep FormGrid footer buttons attached during hydration.
- Model viewport scrolling in modal unit tests.
- Add offline benchmarks for runtime agent actions and Solid source answers.
- Ship an agent skill with a generated component intent table and two runnable recipes.
- Use gallery appearance settings and inline validation alerts in the Solid starter.
- Define the agent composition plan for Solid source, JSON screens, and runtime actions.
- Generate an indexed component reference and ship a versioned JSON manifest at `@wfe/components/manifest.json`.
- Add control slots, action descriptions, and composition warnings in application development builds.
- Add a Solid starter and a preview for local JSON screens and application bindings.
- Add a versioned JSON screen format with catalog validation, a generated schema, and an optional agent bridge.
- Include Agent in the package inventory and align the console and generated form with the Admin layout.
- Add a scoped agent bridge for opted-in generated forms.
- Report agent step outcomes and add opt-in journal and undo for draft edits.
- Give Admin section tables the full content area and show every table title in its header.
- Update TanStack DB to `1.0.0-rc.1.6` and DB IVM to `1.0.0-rc.1.4`.
- Keep Tooltip explanations open when users click an `aria-disabled` trigger.
- Generate distinct IDs for dropdown, context, and submenu triggers. Keep IDs that callers supply.
- Match menu typeahead against visible item labels and skip hidden or decorative text.
- Inherit text direction for Tree and ToggleGroup arrow keys unless the caller supplies a direction.
- Send native form events after users pick or clear a date, range, datetime, or time.
- Use shared disabled colors on the standalone TimeClock face.
- Restore focus after tenant selection so Escape closes the Admin drawer at tablet width.
- Keep submenus open when keyboard navigation reaches them before the root menu sets focus.
- Close only the submenu when Escape reaches its trigger during opening.
- Return focus to Select and Combobox after close unless focus moves to another control.
- Keep table header filters open when a nested choice returns focus to its trigger.
- Keep hydration keys stable so table column filters work after server rendering.
- Focus the new gallery heading after navigation from a compact sidebar flyout.
- Move focus to the main content when Dashboard removes a context panel with a focused popup.
- Keep Table demo row edits open when a choice popup closes.
- Report Chromium network-change retries in browser runs.
- Keep short Admin tables within their height limits and scroll long lists inside the tables.
- Keep nested controls open and focused when users reopen them immediately in a Sheet or Dialog.
- Expose retained popups to assistive technology when they open inside a Sheet or Dialog.
- Keep nested choices clickable in a modal opened from a native popover.
- Document `nativeEvents` as a supported API for direct browser listeners with owner cleanup.
- Add Solid hydration keys to the precompiled Node entries for Components, Generator, and Shell.
- Report size per built package export and check for gzip growth in the consumer gate.
- Add an opt-in gallery smoke list for Chromium, Firefox, and WebKit.
- Reduce duplicate reactive subscriptions when controls track native event names.
- Dispose example fixtures directly on Solid 2.0.4.

For `9b2f977`, types, lint, format, integrity, and the package build passed on the final source. Unit types, server-side rendering, contracts, tooling tests, and most stage reruns (Theme Explorer, table editing, layout, dashboard, and distribution hydration) ran before the last repairs. The Components source and date picker stages ran before the last change to DateTimePicker and SidebarContextSwitcher. The date picker source stage, source and development hydration stages, and failed Components cases ran after that change. After the repairs, the test runs did not repeat the full unit suite, consumer checks, or example type checks.

## v0.0.14 (2026-11-28)

- Add a User application to the [gallery](examples/README.md#components) with Home, Support, Notifications, Account, and Preferences in one shell.
- Ignore keydown events without a key in typeahead, Tree, and the Command shortcut.
- Keep the last committed Combobox and Command search during text composition.
- Preserve the Select and Combobox keyboard highlight under a resting mouse pointer.
- Skip hidden and inert entries during Menu and Tabs keyboard navigation.
- Restore popup focus near a removed or unavailable trigger.
- Request popup closure when its anchor stops rendering.
- Retain uncontrolled Menu radio choices across close and reopen.
- Remove idle Tooltip timers and Menu order observers from closed rows.

Checks for `a255ddf`: every stage of `pnpm check` passed. The release skipped the qualification browser stages.

## v0.0.13 (2026-11-27)

- The package APIs are the same as in v0.0.12.
- The user Blocks and Integrations in the [gallery](examples/README.md#components) use the Admin application layout: a page header with one primary action, a section sidebar, one main table per section, and details in the wide Sheet.
- The documentation has 53 files, down from 133. Component guides merge by type, release notes live in this file, and the [documentation index](docs/README.md) links each guide once.

Checks for `37efce7`: every stage of `pnpm check` passed. The release skipped the qualification browser stages.

## v0.0.12 (2026-11-27)

- Save [table views](docs/tables.md#pagination-and-saved-views) through application storage and keep system views read-only.
- Use TimeClock, Meter, StepList, SummaryList, ActivityList, SidebarLink, and custom Tree toggle glyphs. Explore user and admin Blocks in the [gallery](examples/README.md#components).
- Use the AlertDialog buttons or Escape to close it. Laser icon-only buttons glow on the icon, and Sketchy tree toggles use the dot-filled glyph.
- The workspace pins the Solid runtime to 2.0.4 and the compilers to 2.0.3.

Checks for implementation `09abbc5`: `pnpm check` and focused source, vendor, and browser checks passed with fixes included in the tag. The release skipped the qualification browser stages.

## v0.0.11 (2026-11-18)

- Use stable Solid 2 with the components package. Diagrams keep their read-only renderer and use `@xyflow/system` 1.0.0.
- Sync handles the new collection `crashed` status and reports it as `error` through `syncStatus`. Table filters, overlay focus, and keyboard drag targets received fixes.
- Development moved to TypeScript 7.0.2, Vitest 5.1.0, Vite 8.3.8, tsdown 0.23.5, Rolldown 1.2.19, and Oxlint 1.94.0.

Checks for `3b553b1`: `pnpm check` and all 152 qualification stages passed.

## v0.0.10 (2026-11-11)

- Use read-only workflow and ERD diagrams, Tree, calendar ranges, sliders, toggles, and context menus.
- Charts gained layered, polar, transformed, financial, statistical, and time-series examples. Themes share configurable choice roles.
- Forms serialize same-turn edits before submission. Sync cancels confirmation waits with `AbortError` on disposal and keeps durable outbox entries for replay.
- The workspace moved the Solid runtime and compilers to `2.0.0-rc.21`.

Checks for `a643231`: `pnpm check` passed. Focused builds and 86 gallery cases per mode passed after the final CSS guards.

## v0.0.9 (2026-10-27)

- Use drag and drop, sortable controls, Kanban boards, and a controlled Gantt view.
- Use command lists, a command palette, keyboard shortcuts, date and time fields, and a color picker.
- Sketchy, Vanilla, and Laser share theme variables and appearance controls. Package exports provide declarations, preserved JSX, compiled code, and server code where applicable.
- The release includes Sync and pins the Solid runtime and compilers to `2.0.0-rc.18`.

Checks recorded at tag commit `a2e038e`: all `pnpm check` stages passed across the initial run and focused reruns. Ten focused browser cases passed against the package build.

## v0.0.8 (2026-10-22)

- Override the ShellView header and navigation, or hide the navigation pane and toggle.
- Decorate inputs and form sections by color role. Import individual icons through the icons subpath.
- Explore decoration geometry, form actions, and row actions in the gallery.

Checks for runtime `7c75de6`: focused lint, types, unit, browser, and hydration checks passed. The `pnpm check` pass preceded the final lifecycle fix.

## v0.0.7 (2026-10-21)

- FormView and FormActions share a final row with buttons at their natural widths. Generated forms can disable submission separately and use accessible icon-only actions.
- Set sorting and filtering separately for each table column. Manual sorting delegates row order to the application.

Checks for `0a0d130`: `pnpm check` and focused source and package browser and hydration checks passed.

## v0.0.6 (2026-10-21)

SidebarContextSwitcher adds searchable context choices, an optional parent action, and compact navigation.

Checks for `87a5ebc`: `pnpm check` and focused browser and hydration checks passed.

## v0.0.5 (2026-10-21)

- Tables support application-owned pagination and header actions. Applications can hide table chrome and load child rows on expansion.
- EntryPanel centers forms. The examples demonstrate shared Combobox matching and text-only sidebar groups.
- The workspace moved the Solid runtime and compilers to `2.0.0-rc.16`.

Checks for the Solid upgrade in `04ce711`: unit checks and serial browser and hydration runs passed after repairs. The record has no tag-wide pass.

## v0.0.4 (2026-10-20)

The shared theme refined borders, dots, icons, and spacing, and removed surface shadows. The gallery renders examples directly. Nested tables use a left inset and show Apply for pending filters.

Testing for tag commit `1f3718d`: the qualification guide records no release result.

## v0.0.3 (2026-10-20)

Consumers and the gallery share the Default theme.

Testing for tag commit `afa1e63`: the qualification guide records no release result.

## v0.0.2 (2026-10-19)

This release includes the approved default appearance, consistent component styles, sidebar navigation, and appearance controls.

Testing for tag commit `264f926`: the qualification guide records no release result.

## v0.0.1 (2026-10-19)

Use described shells, controlled boolean grids, status tiles, default field labels, and shared display formats. Generated forms support repeated scalar groups. Generated record views show details and confirm deletion.

Checks for `b88fb46`: Beads records a passing `pnpm check` for the release documentation and focused source, package, browser, and server checks for the implementation.
