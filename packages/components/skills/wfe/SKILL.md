---
name: wfe
description: Build Solid 2 screens with wfe components, describe a screen as JSON, connect a runtime agent, or bind a custom view.
---

# Build a wfe screen

Start with the skill and manifest from the wfe version installed in the project.
In the workspace, open `packages/components/manifest.json`.
In an installed project, open `node_modules/@wfe/components/manifest.json`.
Use the manifest to find public entry points, component parts, and controlled properties.

| Request                              | Read next                                                                       | Run from the workspace root after `pnpm build`                                               |
| ------------------------------------ | ------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| Compose a Solid screen               | [Component intents](references/intents.md) and [Recipes](references/recipes.md) | `node scripts/test-contracts.mjs`                                                            |
| Describe a screen as JSON            | [JSON screens](references/json-screens.md)                                      | `pnpm exec vitest run tests/unit/generator-screen.test.tsx`                                  |
| Connect an agent to a running screen | [Runtime agent](references/runtime-agent.md)                                    | `pnpm exec vitest run tests/unit/agent-registry.test.ts tests/unit/generator-agent.test.tsx` |
| Add a custom view                    | [Custom views](references/custom-views.md)                                      | `pnpm exec vitest run tests/unit/generator-screen.test.tsx`                                  |

## Feature guides

In the workspace, use the following guides for component families and shared helpers. In an installed project, use the matching entries in the manifest.

| Request                                     | Workspace guide                                                                                                                                                                                                                                            |
| ------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Choose a chart, renderer, or scale          | [Charts](../../../../docs/charts.md) covers Cartesian, polar, geographic, statistical, hierarchy and flow charts, Canvas, zoom and pan.                                                                                                                    |
| Present a schedule or calendar              | [Gantt](../../../../docs/gantt.md) covers dependencies, hidden periods, compact bars, highlights, interactive details and title actions. [Event calendar](../../../../docs/gantt.md#show-a-schedule-with-eventcalendar) covers event creation and editing. |
| Display or edit a graph                     | [Diagrams](../../../../docs/diagrams.md)                                                                                                                                                                                                                   |
| Move records and edit spans                 | [Drag and drop](../../../../docs/drag-and-drop.md) covers the Solid Primitives engine, span editing, spatial focus and undo.                                                                                                                               |
| Edit cell values and titles                 | [Inline editing](../../../../docs/inputs.md#inline-editing) and [Table range edits](../../../../docs/tables.md#range-edits)                                                                                                                                |
| Arrange a table and title action            | [Table workspace](../../../../docs/tables.md#table-workspace)                                                                                                                                                                                              |
| Compose forms and choose colors             | [Form layout](../../../../docs/forms.md#form-layout) and [Color picker](../../../../docs/inputs.md#color-picker)                                                                                                                                           |
| Arrange a full-height sidebar and user menu | [Dashboard layout](../../../../docs/layout.md#dashboard-layout)                                                                                                                                                                                            |
| Select a preset or change tokens            | [Themes](../../../../docs/theme.md#themes) covers Sketchy, Vanilla, Vanilla Alt, Laser, Clean, Clean Alt and Clean UI.                                                                                                                                     |
| Follow application recipes                  | [Inventory trace](../../../../examples/README.md#inventory), [MRP](../../../../examples/README.md#mrp), [scheduling](../../../../examples/README.md#scheduling), and [shared example modules](../../../../examples/README.md#shared)                       |

See the [documentation index](../../../../docs/README.md) for the remaining guides.

## Rules

- Import through public package export maps. Use `@wfe/components/styles.css` once at the application entry.
- Use the shared layout and theme. Reuse the Admin layout for records. Use the component props, slots, and theme tokens that the manifest documents.
- Use shared styles with rem or em units. Use the shared border-width token for hairlines. Sketchy alone uses state outlines.
- Read props and signals in JSX, in memos, or in an effect's compute function. Keep reactive props on the props object. Pass a value in JSX unless the API asks for an accessor, which is a function that reads the current value.
- Use separate compute and apply functions with `createEffect`. Derive values in pure computations. Make writes from event handlers or deliberate side effects.
- Read the installed Solid skill at `node_modules/solid-js/skills/solid-2.0/SKILL.md`. Use its reactivity diagnostics guide if a warning names a diagnostic code.
- Treat a change callback as a request. Update the controlled prop only when the application accepts the change. Preserve the existing event arguments.
- Give every control an accessible name. Use a visible label for an input and an explicit name for an icon-only button. Give a dialog a title.
- Keep permissions, validation, and persistence in the application. Keep server rendering pure and use the same initial data when the browser attaches behavior.
