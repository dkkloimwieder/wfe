# Adopt the components

The workspace sets the Solid runtime and compiler versions in [`pnpm-workspace.yaml`](../pnpm-workspace.yaml).
Find the Solid Vite plugin and testing library in the [root package manifest](../package.json).
The workspace uses stable Solid Primitives.

Use `@wfe/components` from the application workspace.
The package currently remains private.
Add the workspace dependency to the application package:

```json
{ "dependencies": { "@wfe/components": "workspace:*" } }
```

Use Solid with `@solidjs/web` and the Solid Vite plugin.
Keep the runtime and compiler versions aligned with this repository.
Include Vite client types in the application TypeScript configuration to type CSS imports.
Import `@wfe/components/styles.css` once in the application entry.
Wrap the application in `Theme` for the default Sketchy theme.
Use `<Theme mode="dark">` for dark mode.
Use `<Theme preset="vanilla">` for plain styling. Omit the preset for Sketchy.
The gallery and consumers use the same theme implementation.
See [Theme](theme.md#themes) for configuration and a minimal example.
Use `uiScope()` only for low-level density scopes without the Sketchy theme.
Provide the same density to fixed row geometry through `uiDensity(density).rowHeight`.
Component styles stay inside the UI scope.
Application CSS owns page height, layout, and available table space.

## Controlled values and records

A controlled value comes from application state.
A change callback requests a new value from that application.
The application can accept the request or retain the previous value.
Provide a value and callback for each controlled control.
Keep controlled and default-value modes stable for the life of the component.

This example uses public imports and application-owned records.
It supports field updates, checkbox keyboard interaction, and Table sorting.
The application HTML must contain `<div id="root"></div>`.
Place this code in the application entry that uses the Solid compiler:

```tsx
import '@wfe/components/styles.css'
import { createSignal } from 'solid-js'
import { render } from '@solidjs/web'
import { Checkbox, Field, HelpText, Input, Label, Theme } from '@wfe/components'
import { createTable, ReadOnlyTable } from '@wfe/components/table'

export function Records() {
  const [records, setRecords] = createSignal([
    { id: 'a', name: 'Ada' },
    { id: 'b', name: 'Grace' },
  ])
  const [included, setIncluded] = createSignal(true)
  const name = () => records().find((record) => record.id === 'a')!.name
  const rename = (value: string) =>
    setRecords((old) =>
      old.map((record) =>
        record.id === 'a' ? { ...record, name: value } : record,
      ),
    )
  const table = createTable({
    source: {
      ids: () => records().map((record) => record.id),
      get: (id) => records().find((record) => record.id === id),
    },
    columns: [
      {
        id: 'name',
        accessorKey: 'name',
        header: 'Name',
        sortFn: (a, b) => String(a).localeCompare(String(b)),
        filterFn: (value, filter) =>
          String(value).toLowerCase().includes(String(filter).toLowerCase()),
      },
    ],
  })
  return (
    <Theme>
      <Field controlId="record-name">
        <Label>Record name</Label>
        <Input id="record-name" value={name()} onValueChange={rename} />
        <HelpText>The application accepts or rejects this edit.</HelpText>
      </Field>
      <Checkbox checked={included()} onChange={setIncluded}>
        <Checkbox.Input />
        <Checkbox.Control>
          <Checkbox.Indicator />
        </Checkbox.Control>
        <Checkbox.Label>Include record</Checkbox.Label>
      </Checkbox>
      <ReadOnlyTable table={table} title="Records" />
    </Theme>
  )
}

render(() => <Records />, document.getElementById('root')!)
```

The small example uses array lookups.
For large datasets, provide an application index that reads records by stable ID.
The table reads caller-owned records and keeps display configuration.
It does not create an editing model or persistence service.

## Public exports

The root exports styled controls, display components, Table, and density helpers.
Control subpaths include `select`, `combobox`, `fields`, `checkbox`, `switch`, and `radio-group`.
Overlay subpaths include `dialog`, `alert-dialog`, `sheet`, `popover`, `dropdown-menu`, and `tooltip`.
The `display` and `toast` subpaths expose status and notification components.
Mount `ToastProvider` to show notifications from application code. [Toast notifications](display.md#toast-notifications)
The `table` subpath exports Table presentation, column controls, and the native engine.
The `virtual` subpath exports the shared virtual binding and renderer.
The `events` subpath exports owned native event binding.
The `density` subpath exports density values and scope helpers.

Use package imports rather than internal source paths.
The `solid` condition supplies preserved JSX for the application's Solid compiler.
The `node` condition supplies precompiled server components for direct Node consumers.
Components, Generator, and Shell include Solid's hydration keys in their server output.
Use `renderToString` for plain HTML or include Solid's hydration script when a client will adopt that HTML.
The hydrating client must render the same component composition and compile the `solid` exports with hydration enabled.
The repository uses `wfe-source` to select source for development and hot updates.
It does not require an application alias.
If Vite also builds the server, select the same source or preserved JSX on both sides.
Configure Vite's client and server resolution conditions together.
Use the [qualified fixture configuration](../examples/hydration/vite.config.ts) as the working reference.

## Build with Rolldown

`@wfe/components` loads some code on demand, including code for dragging table columns and calendar events.
If you use Rolldown to build one IIFE or UMD file, set `output.codeSplitting` to `false`.

## Ownership and callbacks

Applications own records, permissions, validation rules, requests, caching, and persistence.
Components own presentation, focus, keyboard behavior, and generic interaction.
Input supports native `onInput` and `onValueChange(value, event)` callbacks.
Checkbox and Switch request boolean changes through `onCheckedChange`. They also accept `onChange`.
Select and Combobox request options through `onValueChange` or `onChange`. Combobox uses `onInputChange` for the input text.
The application supplies stable option keys, labels, available options, and loading state.
Dialog and other overlays request open-state changes through `onOpenChange`.
Applications decide what custom row action callbacks do.
Keep backend commands and permission rules outside component implementations.

Native Table accepts an optional `state` object with live getters for controlled display values.
Pair each controlled value with its callback, such as `onSortingChange` or `onColumnVisibilityChange`.
Table callbacks receive a replacement value or an updater function that reads the previous value.
The application must apply accepted updates to its state.
`initialState` supplies a creation snapshot for values that the table controls internally.

Local sorting and filtering require application comparison and filter functions.
For server results, preserve server order and use the manual-processing contracts.
The application owns query requests, server paging, memory budgets, and export transport.
Server export receives the display labels and column order through the application callback.
The [analytics example](../examples/README.md#analytics) shows that composition.
The private `@wfe/form` package coordinates errors, submission, reset, and cancellation.
Applications own accepted values, validation rules, and requests.
Read [the form contract](forms.md#form-contract) for public imports and lifecycle rules.
The private `@wfe/generator` package composes these components from typed descriptions and application bindings.

## Cleanup and hydration

Create components and native tables inside a Solid owner.
The rendering host releases that owner when the view closes.
Fixtures call the disposer directly and call `flush()` after cleanup. See [fixture disposal](../examples/README.md#fixture-disposal).
Library listeners and overlay portals release with their owner.
Applications also cancel their own requests and reject stale responses.

The hydration fixture preserves server nodes for fields, checkboxes, Table cells, and buttons.
It tests parent updates, keyboard interaction, dialog focus, and disposal with an open overlay.
Repeated consumer tests mount six scopes without page navigation.
They require fresh records, cancelled requests, removed portals, and released background interaction locks.
Browser errors and accessibility warnings fail these cases.
See [qualification](qualification.md) for the commands and reports.

## Form rendering and hydration

Add `@wfe/form` as a workspace dependency when the application needs form coordination.
Import `createForm` and its types from that package.
Keep field controls and styles in `@wfe/components`.
The [form guide](forms.md#form-contract) includes a typed application example.

Create one form inside each rendered owner and supply the same initial values on the server and client.
The package does not validate or submit during initial rendering.
Applications call `submit()` only after an explicit user action.
The server and client use the same form implementation and their own Solid runtime conditions.
The [form fixture configuration](../examples/form-contract/vite.hydration.config.ts) aligns those conditions.

Fields and toggles establish automatic label and description associations on the server and client.
Custom control IDs can follow their labels, and help text can follow its control.
Conditional descriptions release their references when they leave the view.
Caller `aria-describedby` IDs remain part of the association.
Nonlabel tags do not receive a `for` attribute.

The [hydration runner](../examples/form-contract/run-hydration.mjs) preserves the form's original controls and rejects duplicate callbacks.
It tests errors, retry, cancellation, reset, and external values after attachment.
Six mount and disposal cycles require cancelled work, inert detached controls, and fresh application state.
The host removes retained server markup after it releases the hydrated owner.
The example shares that cleanup with its normal browser entry.

## Dependencies and updates

Solid, Solid Primitives, Floating UI, and internationalized number and date helpers remain external dependencies.
The component package owns selected Kobalte sources and the virtual engine.
Application examples own their Zod validation usage.
The component runtime does not import Zod or the legacy table-core engine.
Inspect the [component manifest](../packages/components/package.json) for exact versions.
Use [the vendor procedure](../packages/components/src/vendor/kobalte/README.md) to compare originals and replay repairs.
Run `pnpm test:qualification` after a runtime or vendor change.

## Described application shell

ShellView composes the shared layout and controls from navigation metadata.
Applications supply accepted IDs, hrefs, page components, and callbacks. They own history and address parsing.
The shell requests navigation only for ordinary primary clicks. Modified clicks retain native behavior.
Accepted route changes focus the page heading. Initial rendering and hydration retain the current focus.

```tsx
import { defineShell, ShellView } from '@wfe/shell'
import type { ShellBindings } from '@wfe/shell'

const description = defineShell({
  id: 'workspace',
  title: 'Workspace',
  audiences: [{ id: 'work', label: 'Work' }],
  routes: [{ id: 'records', label: 'Records', view: 'records' }],
})

export function Workspace(props: {
  bindings: ShellBindings<typeof description>
}) {
  return (
    <ShellView
      description={description}
      bindings={props.bindings}
      style={{ height: '100dvh' }}
    />
  )
}
```

A page component receives the accepted audience and route metadata.
The shell supplies the page heading and main landmark. Pages supply their content through existing public components.
The [shell guide](../packages/shell/README.md) describes guards, page identity, and optional layout slots.

The [shell example](../examples/README.md#shell) combines two audiences, six routes, generated tables, and generated forms.
Its application owns browser history and retains form values across page changes.

`GridDescription` supplies independent row/column metadata for boolean cells.
Its application bindings own accepted cell values and one change callback.
The grid does not create a form contract or a table engine.
Read the [generator contract](generator.md#generator-contract) for keyed metadata and controlled values.

## Controlled boolean grids

GridView uses the existing Checkbox and shared table styles.
Applications supply accepted values and decide whether to accept each request.
This one-cell example uses the same contract as a larger matrix:

```tsx
import { createSignal } from 'solid-js'
import { GridView } from '@wfe/generator'
import type { GridBindings, GridDescription } from '@wfe/generator'

export function CapabilityGrid() {
  const description = {
    id: 'capabilities',
    rows: [{ id: 'first', label: 'First record' }],
    columns: [{ id: 'read', label: 'Read' }],
  } as const satisfies GridDescription
  const [value, setValue] = createSignal(false)
  const bindings: GridBindings<typeof description> = {
    value: () => value(),
    onValueChange: (requested) => setValue(requested.value),
  }
  return <GridView description={description} bindings={bindings} />
}
```

The [grid example](../examples/README.md#grid) supplies 30 rows and five columns.
Its callbacks own accepted values. The generator owns no save or authorization policy.

StatusTile presents application-supplied values and explicit states through the existing display components.
TileRow reuses the responsive DashboardGrid. It adds no form coordinator or application controller.
Read the [tile guide](display.md#status-tiles) and [example](../examples/README.md#status-tiles) for read-only composition and formats.

Generated field labels default to their field keys when omitted.
Generated action and submit labels default to their operation IDs.
These presentation fallbacks preserve accepted values, callbacks, control identities, and existing table header aliases.

Generated fields and columns accept shared formats with separate display configuration.
FormView applies formats to read-only built-in fields that display raw values.
Reference fields display the selected label.
Editable controls retain their input configuration and raw values.
Custom fields and cell renderers retain their presentation.

FieldValue supplies a shared read-only output with field associations.
The short-hash format shows eight Unicode codepoints and exposes the full string through its title and accessible label.

Open `/?app=formats` on the generator preview for shared formats in generated forms and tables.
The example keeps the editable note intact while the application supplies formats and read-only flags.
Its server and browser cases use the same description and accepted values.

Generated forms support one-level repeated groups through the existing form contract.
Use `control: 'repeat'` with scalar child descriptions and `bindings.repeated[field]` for the application key function and row factory.
The application accepts each requested list through its value callback and supplies errors by stable row key.
Nested choices and custom fields use the repeated binding.
Row additions, removals, and edits never create a second submission callback.

The [repeated form example](../examples/generator/RepeatedApp.tsx) uses one full-height main panel.
Its rows stack on narrow screens and retain their controls through row and child-field reorders.

DetailDescription/DetailView compose one present read-only record with the shared formats, field layout, and application actions.
DeleteDescription/DeleteView compose the shared confirmation dialog for one key and one application callback.
Applications retain record ownership, deletion, asynchronous outcomes, and navigation.
See the [generator contract](generator.md#record-details) and [example](../examples/generator/DetailsApp.tsx).

## Growing record lists

Use `ReadOnlyTable.pagination` or `TableViewBindings.pagination` for application-owned pages. Use `ReadOnlyTable.clientPagination` for rows already in memory.
The application supplies accepted rows and handles page requests.
See the [pagination contract](tables.md#pagination-and-saved-views) and the [paged example](../examples/README.md#table-read-only).

Use `ReadOnlyTable.toolbarActions` for create or invite controls beside refresh and the controls toggle.
For generated tables, supply a stable application component through `TableViewBindings.toolbarActions`.
Use `EntryPanel` and `EntryPanelActions` from `@wfe/components/layout` for a centered entry form.
These components provide presentation. Applications retain navigation, requests, authentication, and validation rules.

## Drag and drop

Use `@wfe/components/dnd` for generic source/target scopes,
`@wfe/components/sortable` for controlled ordering, and
`@wfe/components/kanban` for board presentation. These exports use the
shared stylesheet and theme variables.

Create scopes and registrations inside Solid owners and pass reactive
options through getters. Applications retain accepted records, order,
validation, asynchronous outcomes and persistence. A completed gesture or
menu alternative emits an application request.
The [drag and drop guide](drag-and-drop.md#drag-and-drop) covers refs, handles, accessibility,
preview rendering, cancellation, and the generic and board gallery examples.

## Gantt

Import `Gantt` through `@wfe/components/gantt` and the
root component export. It supports controlled intervals, hierarchy, selection,
editing, baselines, milestones, and dependency lines. Applications retain
ownership of schedules, requests, and persistence. See the [Gantt guide](gantt.md).
