# Performance tools

Performance runs measure workloads outside the correctness gates. Host load affects elapsed times. Reports record the load and browser version.

Use the [accessor profile](../examples/README.md#accessor-profile) to compare native processing strategies. Use the [editing overhead example](../examples/README.md#editing-overhead) to measure the cost of editing state.

Example runners support optional heap captures. Use [inspect-heap.mjs](inspect-heap.mjs) to read existing heap artifacts.

## Agent benchmarks

Run `pnpm build` from the repository root before either benchmark.
The runners load the viewport, clock, seed, prompts, and limits from [config.json](agent/config.json).
Both use a fresh local DOM for each scored case. They run in series and write advisory results under `test-results/runs`.

### Page operation

```sh
node bench/agent/page-operation.mjs bench/agent/agents/oracle.mjs
node bench/agent/page-operation.mjs bench/agent/agents/careless.mjs
```

Pass a local JavaScript module to use another adapter. Export one default function.
The function receives `{ task: { id, goal }, turn, previous, limits }`.
The first turn is zero and `previous` is null.
Later turns receive `{ method, reply }` for the previous bridge call.
Return a call object, a promise for one, or null to finish.

| Method     | Call fields in addition to `method`                                                          |
| ---------- | -------------------------------------------------------------------------------------------- |
| `snapshot` | None                                                                                         |
| `query`    | `selector` with optional `id`, `kind`, or `name`                                             |
| `act`      | `targetId`, `action`, optional `args`, optional `options` with `revision`                    |
| `actBatch` | `steps`. Each step uses the `act` fields and adds an `id` and optional `dependsOn` step IDs. |

The runner waits for pending outcomes before it passes a reply to the adapter.
The checker reads the accepted draft, saved project, preview, and form feedback from the app.
The report counts accepted write outcomes, refusals and stale outcomes, and bridge calls.
It counts scalar values in each reply's `value` payload and tests every reply for the fixture password.
A batch counts as one call. Skipped steps count as neither writes nor refusals.
The runner stops a case if it detects a secret in a reply.

### Source generation

```sh
node bench/agent/source-generation.mjs bench/agent/reference
node bench/agent/source-generation.mjs bench/agent/reference required-name
```

Replace the reference folder with a folder that contains one `<prompt-id>.tsx` answer per prompt.
Use the common source instructions and the prompt files in the configuration for each run.
For a documentation comparison, set the model name in the configuration.
Use one documentation condition at a time.
Keep the model, prompts, limits, and fixture unchanged between conditions.

The runner scores imports against export maps and compiles each answer against built declarations.
It mounts, interacts with, and hydrates the answer in a local DOM emulator.
A skipped stage appears as null. A failed stage includes its diagnostic.
