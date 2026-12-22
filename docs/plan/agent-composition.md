# Agent-composable screens

Applications can supply Solid source, JSON form descriptions, and scoped runtime actions.

## Compose a screen

Use the [wfe skill](../../packages/components/skills/wfe/SKILL.md) to find public imports and compositions. Read the [component reference](../components.md) for parts, props, callbacks, and states.

Use the shipped `@wfe/components/manifest.json` to find a component or helper. The manifest lists named public entries and compositions. The contract checks compile those compositions against the built packages.

## Describe a screen

Use the [JSON screen format](../generator.md#json-screens) for a form that the application stores as data. Bind named actions and custom views from the application catalog. The generator validates descriptions before it mounts a form.

The [starter example](../../examples/README.md#starter) includes a composed form, a table and detail recipe, and a JSON preview.

## Operate a mounted screen

Use the [runtime agent contract](../../packages/agent/README.md) for opted-in targets, actions, and draft history. The application creates the registry and controls permissions. The target owns registration and cleanup.

Use the optional agent console in the starter to operate a registered form.
