# Connect a runtime agent

Create one registry at the application boundary with `createAgentRegistry` from `@wfe/agent`.
Mount `AgentFormView` from `@wfe/generator/agent` with the registry and the application's existing form.
For a JSON screen, pass that registry in the `agent` prop of `ScreenView` from `@wfe/generator/screen`.

Use `snapshot` or `query` to discover stable IDs and actions.
Use `act` for a single request and `actBatch` for related requests.
Use the last observed revision when a write depends on that view of the data.
Read the result before continuing. A pending result can settle later.
Use the accepted state to decide whether the goal is complete.

Keep secrets out of observations. Use the same permissions and accepted-update path as the human control.
Access the bridge only on the client. Dispose a hand-written registration when its owning view unmounts.

In the workspace, run the focused tests for accepted writes, refusals, redaction, and cleanup.

```sh
pnpm exec vitest run tests/unit/agent-registry.test.ts tests/unit/generator-agent.test.tsx
```
