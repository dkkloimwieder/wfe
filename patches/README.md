# Dependency patches

Pnpm applies these repairs to external dependencies during installation.
When a patched package version changes, read the new release.
If the repair is still missing, apply it to the new version.
Update `provenance.json` and this page to match the installed patches.
Preserve the upstream license.

## Interaction focus timing

`solid-primitives-interaction-1.1.0.patch` registers the focus handler immediately.
Upstream still registers it inside the pointer timer.
The pointer handler retains its opening delay.
If the element moves to another document before the pointer timer runs, the focus handler follows it.
Both handlers retain their existing disposal cleanup.
This prevents a popup from missing focus that leaves before the pointer timer runs.
The repair closes Beads `wfe-w2y.23`.

## Shared scroll registry

`solid-primitives-scroll-3.1.0.patch` creates the shared scroll stack outside a component owner.
Upstream still creates the stack under the first component owner.
This preserves the registry when its first consumer closes.

## Integrity evidence

`provenance.json` records the exact patch bytes, original archive integrity,
original and repaired target hashes, and unchanged license hashes.
Both archives matched the npm registry's SHA-512 integrity values before extraction.
Applying the patches to those archives reproduced the installed files.
Both licenses matched the hashes from the previous versions.

The integrity gate compares the patch files, workspace configuration, lockfile, and installed files with the recorded evidence.
It runs offline.
Archive retrieval and runtime tests run separately.
