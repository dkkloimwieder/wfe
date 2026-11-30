# Agent-composable building blocks

Beads issue `wfe-w2y.70` tracks this plan.
The design takes selected ideas from Vercel Labs UI SDK 0.1.0-beta.19 (Apache-2.0, reference checkout `76b19dd`).

## Goal

An agent must be able to write Solid TSX with wfe components and operate a running wfe screen.
The reference screen is a workflow editor with a list, a diagram, and an inspector.
Components provide generic presentation and interaction. The application owns records, permissions, validation, and persistence.

## Current state

| Area            | wfe                                                                       | UI SDK beta.19                                                                               |
| --------------- | ------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| Parts and state | Compound parts, props, and render props. State attributes vary by family. | Named slots, roles, and state attributes from the primitive definition.                      |
| Changes         | Value, event, and callback contracts vary by family.                      | Change callbacks receive a value and details with a reason, source, and cancellation method. |
| Reference       | Public declarations, contract tests, and the gallery catalog.             | Web metadata, versioned package documentation, and a runtime primitive schema.               |
| Screen assembly | Solid TSX and typed generator descriptions with app bindings.             | Framework compositions and HTML assembly through Web components.                             |
| Runtime         | A scoped form registry for `snapshot`, `query`, and `act`.                | A registry for `snapshot`, `query`, and `act`, with WebMCP registration.                     |
| Data views      | Table, Chart, Diagram, Gantt, Kanban, and Tree.                           | Controls and layout primitives.                                                              |

## Two assembly paths

Start with composed source. An agent writes Solid TSX that imports wfe components.
For screens that the application stores as data, an agent writes a versioned JSON description for `@wfe/generator`.
A description can refer to a composed view through a named custom view binding.
UI SDK's Web HTML assembly is a separate approach. The wfe preview uses Solid and the same generator and app bindings as the application.

## Layer 1. Manifest, reference, and skill

Generate [components.md](../components.md) and `packages/components/manifest.json` from the public export maps and declarations, owned composition metadata, and gallery catalog.
The versioned manifest ships with `@wfe/components`. Agents in application projects can import `@wfe/components/manifest.json` with the JSON import attribute.
The metadata supplies facts the declarations cannot express, such as required parts, runtime defaults, and state attributes.

The reference index lists each family by import path and purpose. Each family shows its smallest working composition, required parts, props, and controlled pairs.
It also lists callbacks, state attributes, and the gallery ID and preview source when available. Preview paths start at the repository root.
The contract gate makes sure that the outputs are fresh, each import resolves through the export maps, and each composition compiles against built packages.
A coverage test accounts for each exported component.

Use `llms.txt` as an index to the compact reference and deeper guides.
The [wfe skill](../../packages/components/skills/wfe/SKILL.md) routes requests for Solid, JSON, runtime access, and custom views.
The components package ships it under `skills/wfe`, using one folder per skill like Solid.
Its intent table takes public paths and examples from the manifest.
The contract gate checks the generated files and compiles both recipe files and all their TypeScript examples.
The starter mounts the form and the table-to-detail recipe for browser tests.
A later recipe can show an editor with an inspector.
The [Solid starter](../../examples/README.md#starter) includes an editable page and a JSON preview.
The preview uses the gallery's appearance and loads named local files through Vite.
Open its optional console to operate a validated screen through the agent bridge.

## Layer 2. Parts, state, and actions

Keep the owned Kobalte subset and one implementation per control.
Take individual ideas from UI SDK. The branches `feat/agent-poc` through `feat/agent-poc-6` are reference code only.

Add `data-slot="<family>-<part>"` to each rendered part in scope.
Use `<family>-root` for a root that renders an element. For a context-only root, mark the rendered trigger, content, and other parts directly.
Existing classes and attributes stay in place.
A part owns the state that applies to it. For example, put expanded state on the trigger and selected state on the item.
Start with open, closed, checked, unchecked, disabled, readonly, invalid, selected, and highlighted states where the control already exposes them.
The reference lists each part and the states it can expose. Optional parts and attributes appear only when their conditions apply.

Development builds of the application report missing names, missing required parts, and conflicts between a controlled prop and its default.
Production builds omit these diagnostics. Server rendering stays silent.

Keep existing props, aliases, callback order, and native events.
Keep the existing second event argument, including `InputEvent` on Input and NumberInput.
If a later task needs change details, it can add them after the existing arguments.

Describe each action, its argument type, and the callback or event that reports the result.
An application opts in to runtime actions at its boundary and assigns a stable target ID.
The registry associates each ID with its mounted instance.
A built consumer makes sure that the default form import omits the bridge modules.

## Layer 3. Versioned JSON screens

Version 1 describes one form and an optional named view.
`@wfe/generator/screen` makes a bounded copy and validates shape before it resolves the application catalog.
Errors include a JSON Pointer, code, message, and expected value or allowed names.
`ScreenView` mounts the existing form renderer after both passes.
The screen can register its fields and actions with the same agent bridge as `AgentFormView`.
The contract tests cover invalid input, server rendering, and hydration.
The [generator guide](../generator.md#json-screens) describes the format, public API, and validation limits.

Next, connect a records view and its detail view with a named ID channel.
The application resolves IDs to records and supplies table fields, data, and actions as bindings.
An action can name its target channel and receive channel values in a context argument. Existing zero-argument action bindings stay valid.
Extend the format to tabs, split panes, tree, diagram, kanban, gantt, dialog, sheet, toolbar, status tiles, and empty state after these cases pass.

## Layer 4. Runtime agent bridge

The optional `@wfe/agent` bridge runs at the application boundary.
`AgentFormView` registers the generated form and its fields and actions with a scoped registry.
The bridge uses stable description keys and follows the form's Solid owner.
It reads accepted values without tracking them in the caller and excludes secret values.

`act(targetId, action, args, options)` checks permissions and argument rules before it calls the registered handler.
The caller can supply a snapshot revision to refuse a write to a changed target.
A step returns accepted, unchanged, refused, pending, or stale.
A pending step provides a promise for its settled outcome.

`actBatch(steps)` returns one result per step.
A failed or pending dependency blocks its dependent step and skips later steps.
A submit depends on earlier edits to the same form.
The application can also declare step dependencies.

An optional bounded journal records accepted draft changes and their source.
Undo uses the registered draft edit path if the field still holds the value that the agent set.
The application owns reversal of saved records.
See the [agent guide](../../packages/agent/README.md) and the [generator integration](../generator.md#agent-access-to-a-form).

A later task can add approval flows, a reveal action, and WebMCP support.
The application must recheck permissions and target state after approval.

## Agent benchmarks

The offline harnesses use the project setup fixture and a shared Solid theme boundary.
Page operation reuses the generator bridge example. It compares the application's accepted draft, preview, save, and validation state.
Source generation mounts each answer, then attaches client behavior to separately rendered server markup.
The test makes sure that hydration retains the server controls and reports no diagnostics.

The [benchmark configuration](../../bench/agent/config.json) fixes the seed, clock, viewport, prompts, and call limits.
It names two source documentation inputs for a later comparison, `current-guides` and `reference-and-skill`.
Run the commands in [Qualification](../qualification.md#agent-benchmarks).
For a later model run, supply the model name and a local next-call adapter or candidate source folder.
The runs are serial and advisory. The regular gate runs the deterministic scoring tests.

## Acceptance milestones

1. Run the scripted agent and source scores with the project fixture.
2. Run the focused agent fixture in the browser. It saves a project through the bridge and makes sure that unmount removes every target.
3. Compare models with the same prompts, fixture, and scoring rules.
4. Build the workflow editor reference screen with the validated description and composed views.

If the owner later selects a behavior pilot, apply the same registry contract to one pilot primitive and one owned data view.
Test focus recovery when a focused part leaves the page.
Capture virtual screen reader transcripts for compound controls.
Test validation, server rendering, and hydration on the reference screen.
Diagram editing remains a separate feature issue.
