// Generated from built declarations by tests/consumers/generate.mjs.
// Resolve only public package exports through the workspace node_modules links.
import type {
  SankeyAlignment,
  SankeyAlignmentNode,
  sankeyDiagram,
  SankeyDiagramContext,
  SankeyDiagramOptions,
  SankeyEndpointContext,
  sankeyFlow,
  SankeyFlowOptions,
  SankeyInset,
  SankeyLayoutValue,
  SankeyLink,
  SankeyLinkComparator,
  SankeyLinkContext,
  SankeyNode,
  SankeyNodeAligner,
  SankeyNodeComparator,
  SankeyNodeContext,
} from '@wfe/components/chart/flow'
import type { AllTyped, Assert } from '../../assertions.js'

export type ExportedTypes = Assert<
  AllTyped<{
    SankeyAlignment: SankeyAlignment
    SankeyAlignmentNode: SankeyAlignmentNode<
      { id: string; value: number },
      { source: string; target: string; value: number }
    >
    sankeyDiagram: typeof sankeyDiagram
    SankeyDiagramContext: SankeyDiagramContext<unknown, unknown>
    SankeyDiagramOptions: SankeyDiagramOptions<
      { id: string; value: number },
      { source: string; target: string; value: number },
      'id',
      'source',
      'target',
      'value',
      readonly [import('@wfe/components/chart').ChartMark]
    >
    SankeyEndpointContext: SankeyEndpointContext<unknown>
    sankeyFlow: typeof sankeyFlow
    SankeyFlowOptions: SankeyFlowOptions<unknown, unknown>
    SankeyInset: SankeyInset
    SankeyLayoutValue: SankeyLayoutValue<unknown>
    SankeyLink: SankeyLink<unknown, unknown>
    SankeyLinkComparator: SankeyLinkComparator<unknown, unknown>
    SankeyLinkContext: SankeyLinkContext<unknown, unknown>
    SankeyNode: SankeyNode<unknown, unknown>
    SankeyNodeAligner: SankeyNodeAligner<
      { id: string; value: number },
      { source: string; target: string; value: number }
    >
    SankeyNodeComparator: SankeyNodeComparator<unknown>
    SankeyNodeContext: SankeyNodeContext<unknown>
  }>
>
