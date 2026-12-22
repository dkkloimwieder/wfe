# Contributing

Keep each change focused on one Beads issue.
Read the issue's description, dependencies, and acceptance criteria before editing source.
Use generic components and application-owned rules.
Keep Table and its native engine inside the components package.
Use one shared implementation of each control and virtual renderer.
Keep Solid and Solid Primitives external to library bundles.

Update the Solid 2 runtime and compilers together for minor and patch releases.
Ask the owner before upgrading to a major Solid version.
Preserve upstream license text, attribution, original hashes, and documented local repairs.
Use shared styles and tokens with rem or em units. Use the shared border-width token for hairlines.
Sketchy alone uses state outlines. Other presets use fills, text, or glow.

## Development and checks

Use the Node range in `engines.node` and the pnpm version in `packageManager`. See the [root package manifest](package.json).
Library package manifests declare their own consumer engine requirements.
Package manifests, `pnpm-workspace.yaml`, and `pnpm-lock.yaml` define dependency and tool versions.
Use one copy of Rolldown for Vite and tsdown.
Use Oxlint for the lint gate.
Run `pnpm lint:types` for the separate type-aware pass with Oxlint Tsgolint.
From the repository root, install with `pnpm install --frozen-lockfile`.
Run `pnpm check:changed` while you work.
Pass file paths to limit the scope.
Add `--dry-run` to see the plan.

Before you commit, run `pnpm gate`.
See [the commit gate](docs/qualification.md#run-the-commit-gate) for its stages.

See the [qualification guide](docs/qualification.md) for browser setup.
See the [examples guide](examples/README.md) for build commands and preview URLs.

Use `pnpm check` for the format, lint, build, and repository test checks.
It type-checks every unit test with the package compiler rules.
It includes the unit suite and runs Node test files serially.
This gate includes server rendering and documentation contracts after the package build.
Run `pnpm test:qualification` for runtime, export, rendering, hydration, or vendor changes.
Classify new example runners and TypeScript documentation fences in `scripts/coverage-inventory.mjs`.
Run the relevant unit and browser suites.
Test behavior, accessibility, focus, retained state, and cleanup.
Do not assert exact colors, fonts, shadows, decoration, or cosmetic sizes in automated tests.
Review appearance in the browser. Keep containment and hit tests that protect interaction on different screen sizes.
Run source and built-package cases when exports or runtime behavior change.
Include rendering, hydration, accessibility, and cleanup checks when the change affects those contracts.
Run standalone qualification suites serially and keep first-failure reports.
Treat timings as advisory on a shared host.
Keep current review servers available until replacement previews pass.

## Scope and delivery

Component code owns presentation and generic interaction.
Applications own records, permissions, routing, validation rules, requests, caching, and persistence.
Keep WAMN imports within explicit integration adapters and fixture preparation.
Record source and destination references during migration.
Use focused commits and follow the user's instructions for pushing completed work.
Publish packages or open pull requests only when requested.
Do not synchronize a Beads remote unless requested.
Private workspace changes require no publication changeset.
Before making a package public, scope its release process separately.
