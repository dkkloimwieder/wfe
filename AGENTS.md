# Agent instructions

Read and follow CONTRIBUTING.md before analyzing or changing this repository.
Use Beads for task scope, dependencies, status, and durable handoff.
Run `bd prime` for repository context, then inspect and claim the ready issue.
The parent program is `wfe-w2y`.

This project uses only Solid. Keep package and directory names generic.
Solid and Solid Primitives remain external dependencies.
Keep Table inside the components package, including its native engine.
Use shared styles and one implementation of each control and virtual renderer.
Do not move application rules into components.
Preserve vendor licenses, provenance, local repairs, and supported public behavior.
Use one copy of Rolldown across the workspace for Vite and tsdown.
Use package manifests, pnpm-workspace.yaml, and the lockfile to define dependency and tool versions.
Use Oxlint for the lint gate.
Run type-aware lint separately with Oxlint Tsgolint.
Take Solid 2 minor and patch releases as one set for the runtime and compilers.
A major Solid version requires the owner's approval.
Run heavy tests serially and preserve the existing preview servers until cutover passes.
Follow user instructions for commits and pushes. Do not publish packages, open pull requests, or synchronize Beads remotes without instruction.
