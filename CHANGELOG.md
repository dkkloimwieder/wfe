# Changelog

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
