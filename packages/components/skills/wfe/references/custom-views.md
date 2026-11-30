# Add a custom view

Write the view as a Solid component. Start with the [component intents](intents.md) or the [table and detail recipe](recipes.md#table-and-detail).
Keep its state and actions in the application.

For a JSON screen, register the component under a stable name in the catalog's `views` map.
Use that name in the document's `view` property.
Mount `ScreenView` from `@wfe/generator/screen` with the catalog.
For a custom field inside the form, register the renderer in `fields` and use its name in the field's `renderer`.

In the workspace, run the screen tests for allowed names, rejected bindings, and mount behavior.

```sh
pnpm exec vitest run tests/unit/generator-screen.test.tsx
```
