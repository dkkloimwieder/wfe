# Diagrams

`Diagram` displays a graph of nodes and connections with optional controlled editing.

Import `Diagram` and `layoutDiagram` from `@wfe/components/diagram`.

## Example

```jsx
import { Diagram } from '@wfe/components/diagram'

;<Diagram
  label="Request workflow"
  layout="auto"
  nodes={[
    { id: 'request', label: 'Request', width: 160, height: 64, data: null },
    { id: 'review', label: 'Review', width: 160, height: 64, data: null },
  ]}
  edges={[
    {
      id: 'send',
      label: 'Send for review',
      source: { node: 'request' },
      target: { node: 'review' },
      data: null,
    },
  ]}
/>
```

## Behavior and options

Manual layout uses node `x` and `y` coordinates. Automatic layout arranges connected nodes in columns. Set `layout={{ nodeGap: 48, rankGap: 120 }}` to change spacing. `layoutDiagram` returns positioned copies in input order.

Diagram owns edge path and viewport geometry.

Edges connect node IDs and optional named ports. Edge types are `straight`, `bezier`, and `step`. Set `showArrowheads={false}` to hide arrows. Use `showEdgeLabels={false}` to hide visible labels while keeping accessible relationship descriptions. An empty edge label leaves the connector unlabeled. Set `junction: true` on a node to render a small non-interactive point for joining or splitting branches. Its dimensions are measured from the theme when omitted. Named ports specify a side and offset. Use `showLabel` to show a port label inside its node.

The canvas supports pan, zoom, fit, and keyboard navigation. Its default height is 420 CSS pixels. Set `height` to choose another value. The initial fit uses the measured canvas and theme layout inset. Fit stops at 100% zoom. Manual zoom can still enlarge the diagram. Changing `fitKey` restores automatic fit. Focus a node or its title and press an arrow key to focus a nearby node. A disclosure lists nodes and edges as text. An application can provide `selection` and accept or reject `onSelectionChange` requests. A request to clear selection passes `null`.

`renderNode` receives a reactive positioned node through `context.node`. A stable renderer retains its content when the node ID survives an update. Set `fitContent: true` to measure content height in the browser. Use `initialWidth` and matching node dimensions for server rendering and hydration.

Set `controlsPosition="after"` to move navigation and help below the canvas.
`nodeCaption` supplies a label above the title. `nodeStatus` supplies an active or complete state. `nodeKind` supplies a semantic styling hook.

`renderNodeTitle` customizes the node title. `renderNodeSummary` adds non-interactive content to a node button. `renderNodeTooltip` shows details for a node button on hover and keyboard focus. `renderEdgeTooltip` adds a focusable label to each labeled edge and shows details beside it on hover and keyboard focus. Automatic layout makes room for the measured label.

## Editing

Set `onNodeMove` to enable pointer dragging in manual layout. Edges follow the preview position. The callback receives `{ nodeId, x, y }` in graph coordinates when the pointer drops inside the canvas. Accept the move by updating the node coordinates.

To enable wire editing, give named ports `direction: 'input'` or `direction: 'output'` and supply `onConnect`. Drag an output to an input to preview and request a connection. With an output node focused, press C to start a wire. Use arrows to choose an eligible input port and Enter to request the connection. Press C again to cycle through the node's outputs. Escape cancels the preview. The request contains `source` and `target`, each with a `node` ID and `port` ID. Supply `canConnect(connection)` to restrict eligible targets, and add the edge to the accepted records in `onConnect`.

Supply `onDisconnect(selection)` to request removal of the selected edge or all links of the selected node with Delete. Select a node or edge with a click or Enter before deleting. The application owns the edge IDs and decides which records to remove.

The feature entry point also exports `createNodeMove` and `createPortConnection` for custom diagram renderers. The helpers take accepted nodes or ports, a client-to-graph coordinate conversion, a request callback and optional `disabled` and `revision` values. A changed revision cancels a gesture. Register node or port elements using `register`, and attach `createNodeMove`'s `surfaceRef` to the canvas. Render their reactive `preview` values and use `createPortConnection.onKeyDown(event, nodeId)` for keyboard connections. Both helpers use the shared drag engine for pointer gestures.

Use `createUndoStack` from `@wfe/components` to record accepted moves, connections and disconnections as immutable before/after values. See [undo and redo](drag-and-drop.md#undo-and-redo).

## Application ownership

Supply stable IDs, labels, dimensions, records, and relationship endpoints. Accept selections in application state. Automatic layout positions the display. Applications own accepted positions, connection validity and persistence, relationship records, and workflow execution.

## Gallery

Open `?gallery=workflow` to move steps, connect Prepare response to Send response, undo or redo edits, and run the connected workflow. The simple and large diagram views are available from the same gallery. Open `?gallery=erd` for entity relationships.
