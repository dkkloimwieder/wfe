# wfe

wfe is a frontend library for Solid applications. It provides shared controls, tables, layouts, and tools to compose application screens. Applications own their records, rules, and requests.

| Package                                          | Purpose                                                                      |
| ------------------------------------------------ | ---------------------------------------------------------------------------- |
| [@wfe/agent](packages/agent/README.md)           | Runtime actions and draft history for opted-in views.                        |
| [@wfe/components](packages/components/README.md) | Controls, Table, layout, charts, and shared styles.                          |
| [@wfe/form](packages/form/README.md)             | Form errors, submission, reset, and cancellation.                            |
| [@wfe/generator](packages/generator/README.md)   | Views built from typed descriptions and application bindings.                |
| [@wfe/shell](packages/shell/README.md)           | Application navigation and pages built from typed descriptions.              |
| [@wfe/sync](packages/sync/README.md)             | Collection synchronization and offline support through application adapters. |

The workspace packages are private.

See [development and checks](CONTRIBUTING.md#development-and-checks) for the required tools.

From the repository root, install the dependencies and run the checks.

```sh
pnpm install --frozen-lockfile
pnpm check
```

Read the [documentation index](docs/README.md) for guides by component type and the generated component reference. Use the [example index](examples/README.md) to start a preview or run browser cases. See the [changelog](CHANGELOG.md) for release notes.
