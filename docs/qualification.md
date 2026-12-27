# Qualification

Run these commands from the repository root. Use the Node range in `engines.node` and the pnpm version in `packageManager`. See the [root package manifest](../package.json). Each library package manifest declares its own Node range in `engines.node`.

## Install the tools

```sh
pnpm install --frozen-lockfile
pnpm exec playwright install chromium
```

Package manifests, `pnpm-workspace.yaml`, and `pnpm-lock.yaml` define dependency and tool versions.
Vite and tsdown share one copy of Rolldown.
Update the Solid runtime and compilers together for minor and patch releases.
The lint gate uses Oxlint for syntax checks.
It runs `pnpm lint:types` as a separate pass with Oxlint Tsgolint.
You can also run `pnpm lint:types` on its own.

## Package builds

Run `pnpm build` to rebuild all six packages in dependency order. JSX packages expose declarations, preserved JSX, and server and client output. Agent, Form, and Sync expose declarations and JavaScript. If pnpm invokes a package's `prepare` script, the script reuses existing output only when its input hash matches. The hash covers package source, configuration, declared build inputs, and workspace dependency hashes. Run an explicit build after changing source if a repeat install skips prepare.

### Package sizes

Run `node scripts/report-sizes.mjs` after `pnpm build`.
The report lists raw, minified, and gzip bytes for each public entry and export condition.
Rolldown bundles each JavaScript target separately. The bundle uses all exports from that target and removes unused code from its dependencies.
The bundle excludes Solid, Solid Primitives, and the package's peer dependencies. It includes other dependencies that the target uses.
The `solid` target keeps JSX, while `node` and `default` use the built JavaScript.
The report adds the gzip bytes of each minified chunk, including chunks loaded on demand.

The `types` rows measure local declaration files and use the gzip size of each minified file.
CSS rows measure the bundled stylesheet and its local assets. JSON rows measure the asset as published and after removing whitespace.

`pnpm test:consumers` runs the report with `--check`.
The size gate fails if an export's gzip total grows by more than 10 percent and more than 1,000 bytes.
If you accept a size change, run `node scripts/report-sizes.mjs --update` after the build.
This command records the current sizes in `tests/size-baseline.json`.

## Run the commit gate

```sh
pnpm gate
```

The gate runs the repository checks below and the Chromium suites for the gallery, inventory, MRP, scheduling, the issue tracker, the platform console, and the dashboard.
Run `pnpm check` for the repository checks alone.

| Command               | Coverage                                                                |
| --------------------- | ----------------------------------------------------------------------- |
| `pnpm format:check`   | Repository formatting.                                                  |
| `pnpm lint`           | Oxlint syntax rules, followed by the separate type-aware pass.          |
| `pnpm test:integrity` | Theme tokens, controls, imports, generated icons, and vendor integrity. |
| `pnpm build`          | Workspace package output.                                               |
| `pnpm test:consumers` | Package size limits, exports, and strict external consumers.            |
| `pnpm types`          | Package type checks.                                                    |
| `pnpm types:unit`     | Unit test type checks.                                                  |
| `pnpm types:examples` | Type checks for example projects in the inventory.                      |
| `pnpm test:unit`      | Unit behavior in Vitest. The gate sets `NODE_ENV=test`.                 |
| `pnpm test:ssr`       | Server rendering.                                                       |
| `pnpm test:contracts` | TypeScript examples in Markdown and separate type contracts.            |
| `pnpm test`           | Node repository and tooling tests. Node runs these files one at a time. |

Formatting, lint, and integrity checks run together. The package build runs next. The remaining repository checks run alongside the browser stage. Each browser runner stops at its first failure, and the other runners continue.

The gate builds the gallery and dashboard once each, after the package build. Three gallery shards share the gallery build. Each shard runs a separate process with its own Chromium browser and local server port. Inventory, the issue tracker, and the dashboard run in parallel with the gallery. Inventory and the issue tracker use local previews if available.

To rerun a gallery shard, use an existing gallery build from the gate.
Set `BENCH_SHARD=i/N`, where `N` is the number of shards and `i` starts at 1.
Cases cycle through the shards in registration order.

```sh
NODE_ENV=production BENCH_SHARD=2/3 node examples/components/run.mjs --gate
```

Run Theme Explorer for milestone releases with `node examples/theme-explorer/run.mjs` or include it in serial qualification with `pnpm test:qualification --milestone`.

The coverage inventory lists example runners, type projects, Markdown fences, and type contracts. Its test detects missing entries and changed fence counts. The documentation compiler reports each source path and fence number. [Coverage inventory](../scripts/coverage-inventory.mjs)

## Run serial qualification

Run qualification for changes to runtime behavior, exports, rendering, hydration, or vendor code. Hydration attaches client behavior to server-rendered HTML.

```sh
pnpm test:qualification
```

Inspect the stage plan without running the checks.

```sh
node scripts/qualify.mjs --plan
```

| Stage group                           | Coverage                                                                                                                                               |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Commit gate                           | Starts with `pnpm check`, which already includes the unit suite.                                                                                       |
| Standalone checks                     | Run the direct source tests, analytics server tests, Theme browser tests, import guards, and vendor bundle audit.                                      |
| Example builds and browser tests      | Cover source, built-package, and development modes where the inventory classifies them as required.                                                    |
| Popup disposal heap                   | Runs the focused popup disposal case and measures objects retained after 200 editing cycles.                                                           |
| Hydration                             | Test retained server markup, state updates, focus, interaction, and cleanup.                                                                           |
| Live components and preview isolation | Test hot updates, browser interaction, diagnostics, and concurrent preview servers.                                                                    |
| Optional WAMN                         | Run prepared integration inputs with `pnpm test:qualification --wamn`. Prepare the inputs with the [fixture instructions](../examples/README.md#wamn). |

`components-popup-disposal-heap` uses the development build of the components example. It selects the case that removes popup portals and aborts pending saves. The stage enables the workload with `BENCH_WORKLOAD=1` and writes heap captures to its own directory under the run. A heap capture records the objects that remain in browser memory.

The runner compares application objects at cycles 10, 100, and 200. After disposal, it expects the shared scroll registry signal to remain. All other tracked application objects must be gone. The runner writes its results to `components-popup-disposal-heap.json`.

The runner executes stages one at a time and stops at the first failure. It clears inherited case selectors, preview URLs, and performance flags. It preserves `BENCH_EXECUTABLE_PATH` for a specific Chromium executable. Set `PLAYWRIGHT_BROWSERS_PATH` to use an existing browser installation.

On Linux, Chromium can abort page requests when the host adds or removes a network interface address. Docker can trigger this when it creates or removes a virtual network link. Browser runners use `loadPage` to retry a load up to twice after `net::ERR_NETWORK_CHANGED`. The run report records the count, case name, URL, and error for each retry. Diagnostic listeners collect errors during every attempt.

The Node boundary jobs run the commit gate and direct source test. See the [CI workflow](../.github/workflows/check.yml) for the Node versions used by those jobs and the browser qualification job.

## Review run artifacts

Each qualification run creates a directory under `test-results/runs/qualification` for its logs, browser reports, and stage summary. Set `QUALIFICATION_OUTPUT` to select a different parent directory. Each invocation still creates a separate run directory.

Shared browser runners create `manifest.json` and `report.json` under `test-results/runs`. The manifest records revision, execution settings, runtime and browser information, and outcome. The runner stores requested heap captures in the same directory. Sync uses its own report writer. Choose a fresh path for any explicit capture destination because the runner rejects an existing file.

GitHub Actions uploads `test-results/runs` after qualification, including on failure. Local runs keep earlier reports.

## Run focused diagnostics

Use the [example instructions](../examples/README.md) for individual browser runners. Performance runs use separate [benchmark tools](../bench/README.md). The native-tab and disposal reproductions also run separately from the gates.

```sh
node scripts/reproduce-native-tab.mjs
node scripts/reproduce-action-disposal.mjs
```

### Find cut Sketchy decoration

Run this check on demand after a style change. The standard checks and gates do not run it.

```sh
pnpm check:decoration
pnpm check:decoration --app inventory --page /transactions
pnpm check:decoration --app gallery --popups
pnpm check:decoration --state focus --scheme dark
```

The theme shrinks a ring that a clipping edge or another layer covers, so a cut ring causes no error. The check hovers or focuses the outermost visible controls of each kind in the gallery, the inventory application, and the issue tracker. It reads how far the theme pulled each ring inward and lists every kind that loses more than one pixel. It ignores a control beside an edge that can still scroll. `--popups` also opens up to eight menus, dialogs, and sheets on each page. The check uses the running previews or starts its own servers. The command exits with an error when it finds a cut ring. [Check source](../scripts/check-decoration.mjs)

Set `NATIVE_TAB_MODE` to `loopback`, `fetch`, or `fulfill` to compare how Chromium opens a native link. Use `BENCH_OUTPUT` for a fresh report path. Use `DISPOSAL_OUTPUT` for a fresh directory for the disposal reproduction.

### Browser smoke matrix

The `browser-smoke` list runs 25 focus and keyboard cases against the component gallery.
It covers overlays, choice controls, Tabs, date and time pickers, Table header filters, and the Admin and User applications.
It runs separately from `pnpm check`. The smoke list leaves out Chromium protocol, heap, and performance cases.

If Firefox is missing, install it with `pnpm exec playwright install firefox`.
With the gallery running on port 7792, run the list with this command.

```sh
BENCH_BROWSER=firefox BENCH_URL=http://localhost:7792/ BENCH_DEVELOPMENT=1 node examples/components/run.mjs --browser-smoke
```

The shared runner uses Chromium by default. Set `BENCH_BROWSER=webkit` to run the list on a host with a working WebKit installation.
Set `BENCH_CONTINUE=1` to record all failures in one run.

The vendor integrity stage compares captured files and installed patches with recorded hashes and import boundaries. See [vendor repair replay](vendor-repair-replay.md) and the [dependency patch records](../patches/README.md).

## Agent benchmarks

Run these commands from the repository root after `pnpm build`.
The first command scores page operations with the scripted oracle.
The second scores ten hand-written source answers.

```sh
node bench/agent/page-operation.mjs bench/agent/agents/oracle.mjs
node bench/agent/source-generation.mjs bench/agent/reference
```

To run a model later, supply a local adapter module or a folder of candidate TSX files.
The runs are serial and advisory. Reports go under `test-results/runs`.
The regular gate tests the scripted agents, reference answers, and two failing source answers.
[Adapter and scoring instructions](../bench/README.md#agent-benchmarks)
