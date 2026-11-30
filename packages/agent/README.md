# Agent bridge

`@wfe/agent` gives an application a registry for the targets that an agent can read and operate.

## Scope and reads

Create one registry per application or screen with `createAgentRegistry()`.
Use `AgentFormView` to register a generated form. See the [generator guide](../../docs/generator.md#agent-access-to-a-form).

In a hand-written Solid component, call `registry.register(target)` in the component body.
Provide an ID, a kind, a name, a state reader, and the allowed actions.
Supply a separate value reader for the accepted value.
The registry removes the target when its Solid owner ends.
You can also call the disposer that `register` returns.

`snapshot()` returns the registered targets as a tree and includes a revision number.
`query({ id, kind, name })` accepts any of those properties and matches supplied properties exactly.
You can call both functions in an effect without subscribing to their results.
Use `subscribe(listener)` to receive change notifications.
A server registry stays empty.

## Writes and batches

Call `act(targetId, action, args, { revision, agent, reason })` from an event handler or another imperative caller.
Omit `args` for an action with no arguments.
Pass the revision from a snapshot to refuse a write if its target changes after that snapshot.
The registry validates arguments and checks current permissions before it calls the action.
Actions can recheck live state before they apply a queued write.

| Outcome     | Meaning                                                     |
| ----------- | ----------------------------------------------------------- |
| `accepted`  | The application accepted a change or completed an action.   |
| `unchanged` | The application already held the requested value.           |
| `refused`   | The request failed. Read its code and message.              |
| `pending`   | Wait for the `settled` promise.                             |
| `stale`     | The target changed. Take another snapshot before you retry. |

The first two outcomes carry the accepted value. They use `null` when the action has no value.

Call `actBatch(steps)` to run steps in order.
Give each step a unique ID and an optional list of earlier IDs in `dependsOn`.
A submit depends on earlier field steps in its form.
The batch gives pending work one event-loop turn to settle.
If a dependency fails or stays pending, the batch marks the dependent step and all following steps as `skipped`.
Each skipped outcome names the blocking step.
An independent step before that stop can still run.

## Draft journal and undo

Pass a positive `journalLimit` to opt in with a maximum number of entries.
`journal()` returns accepted draft changes in sequence order.
Each entry gives the target, previous value, new value, and source.
An agent can include a label and reason in the action options.

Call `undo()` to reverse the last eligible agent edit through the registered field action.
If the field now holds a different value, undo returns `stale`.
A successful form submission closes those entries for undo.
A saved record requires a separate reversal operation that the application owns.
