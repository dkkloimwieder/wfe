# Describe a screen as JSON

Use version 1 for a form with named application bindings.
Use `@wfe/generator/screen.schema.json` to describe the JSON shape to your editor.
Call `validateScreenShape` first, then `resolveScreenBindings` with the application catalog.
The catalog lists permitted sources, fields, renderers, views, and actions.

Mount `ScreenView` from `@wfe/generator/screen` with the document and catalog.
It runs both passes before mounting the screen.
Read each error's path, code, and message.
Use [the component intent examples](intents.md#describe-a-form-as-json) for a complete minimal screen.

In the workspace, run the focused test for both passes and the mounted screen.

```sh
pnpm exec vitest run tests/unit/generator-screen.test.tsx
```
