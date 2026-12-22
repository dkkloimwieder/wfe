import type {
  DiagramEdge,
  DiagramNode,
  DiagramPort,
} from '@wfe/components/diagram'

export function withWorkflowOutputs<N>(
  nodes: readonly DiagramNode<N>[],
  edges: readonly DiagramEdge<string>[],
): DiagramNode<N>[] {
  return nodes.map((node) => {
    const outputs = edges.filter((edge) => edge.source.node === node.id)
    return {
      ...node,
      height: node.height + outputs.length * 24 + (outputs.length ? 8 : 0),
      ports: outputs.map((edge, index) => ({
        id: edge.id,
        label: edge.label,
        side: 'right' as const,
        offset: node.height + index * 24 + 12,
        direction: 'output' as const,
        showLabel: true,
      })),
    }
  })
}

const stages = [
  ['received', 'Order received', 'Record the order and customer details.'],
  ['validate', 'Validate order', 'Check required fields and item quantities.'],
  ['repair', 'Correct order', 'Ask the customer to correct missing details.'],
  ['classify', 'Classify order', 'Choose the order processing policy.'],
  ['standard', 'Standard policy', 'Apply normal pricing and service terms.'],
  ['express', 'Express policy', 'Reserve priority processing capacity.'],
  [
    'recurring',
    'Subscription policy',
    'Check the subscription and renewal terms.',
  ],
  ['digital', 'Digital policy', 'Confirm the digital license agreement.'],
  [
    'checks',
    'Start parallel checks',
    'Start risk, payment, and inventory checks.',
  ],
  ['risk', 'Assess risk', 'Choose a path from the risk assessment.'],
  [
    'risk-auto',
    'Automatic risk approval',
    'Record the automatic risk decision.',
  ],
  ['risk-manual', 'Manual risk review', 'Review identity and order evidence.'],
  [
    'risk-retry',
    'Request risk evidence',
    'Wait for additional identity evidence.',
  ],
  [
    'payment',
    'Choose payment method',
    'Choose the configured payment processor.',
  ],
  ['card', 'Card payment', 'Tokenize the card and request authorization.'],
  ['bank', 'Bank transfer', 'Match the incoming bank transfer.'],
  ['wallet', 'Wallet payment', 'Request authorization from the wallet.'],
  ['credit', 'Account credit', 'Check the available customer credit.'],
  [
    'authorize',
    'Authorize payment',
    'Accept or retry the payment authorization.',
  ],
  [
    'payment-retry',
    'Retry payment',
    'Wait before another authorization attempt.',
  ],
  ['inventory', 'Resolve inventory', 'Choose a supply path for each order.'],
  ['stock', 'Available stock', 'Confirm available warehouse quantities.'],
  ['backorder', 'Backorder items', 'Request supply from the vendor.'],
  [
    'substitute',
    'Offer substitutes',
    'Ask the customer to accept alternatives.',
  ],
  ['split', 'Split shipment', 'Separate available and delayed items.'],
  [
    'reserve',
    'Reserve inventory',
    'Reserve the accepted items for this order.',
  ],
  ['supplier', 'Confirm supplier', 'Confirm supply and the expected arrival.'],
  [
    'supplier-retry',
    'Retry supplier',
    'Wait before contacting the supplier again.',
  ],
  [
    'ready',
    'Join approved checks',
    'Wait for risk, payment, and inventory approval.',
  ],
  [
    'fulfillment',
    'Choose fulfillment',
    'Choose how the order will be prepared.',
  ],
  ['pack', 'Pick and pack', 'Pack the reserved physical items.'],
  ['compliance', 'Export documents', 'Prepare export and customs documents.'],
  ['assets', 'Prepare download', 'Create the licensed download bundle.'],
  [
    'pickup',
    'Prepare collection',
    'Prepare the items for customer collection.',
  ],
  ['dispatch', 'Dispatch order', 'Choose the final delivery route.'],
  [
    'domestic',
    'Domestic carrier',
    'Hand the shipment to the domestic carrier.',
  ],
  [
    'international',
    'International carrier',
    'Hand over the shipment and customs papers.',
  ],
  [
    'collection',
    'Customer collection',
    'Confirm collection at the service desk.',
  ],
  ['download', 'Deliver download', 'Send the customer a secure download link.'],
  [
    'tracking',
    'Confirm delivery',
    'Confirm delivery or request another attempt.',
  ],
  ['delivery-retry', 'Retry delivery', 'Arrange another delivery attempt.'],
  ['cancel', 'Cancel order', 'Release reservations and notify the customer.'],
  ['refund', 'Refund payment', 'Return the captured payment to the customer.'],
  ['complete', 'Complete order', 'Record the outcome and notify the customer.'],
  ['archive', 'Archive order', 'Store the final records and audit history.'],
] as const

const transitions = [
  ['received', 'validate', 'Submitted'],
  ['validate', 'classify', 'Valid'],
  ['validate', 'repair', 'Missing details'],
  ['validate', 'cancel', 'Invalid'],
  ['repair', 'validate', 'Corrected'],
  ['repair', 'cancel', 'Expired'],
  ['classify', 'standard', 'Standard'],
  ['classify', 'express', 'Express'],
  ['classify', 'recurring', 'Subscription'],
  ['classify', 'digital', 'Digital'],
  ['standard', 'checks', 'Policy ready'],
  ['express', 'checks', 'Policy ready'],
  ['recurring', 'checks', 'Policy ready'],
  ['digital', 'checks', 'Policy ready'],
  ['checks', 'risk', 'Risk check'],
  ['checks', 'payment', 'Payment check'],
  ['checks', 'inventory', 'Inventory check'],
  ['risk', 'risk-auto', 'Low risk'],
  ['risk', 'risk-manual', 'Review required'],
  ['risk', 'cancel', 'Blocked'],
  ['risk-auto', 'ready', 'Approved'],
  ['risk-manual', 'ready', 'Approved'],
  ['risk-manual', 'risk-retry', 'More evidence'],
  ['risk-manual', 'cancel', 'Rejected'],
  ['risk-retry', 'risk-manual', 'Evidence received'],
  ['payment', 'card', 'Card'],
  ['payment', 'bank', 'Bank transfer'],
  ['payment', 'wallet', 'Wallet'],
  ['payment', 'credit', 'Account credit'],
  ['card', 'authorize', 'Token ready'],
  ['bank', 'authorize', 'Transfer matched'],
  ['wallet', 'authorize', 'Wallet ready'],
  ['credit', 'authorize', 'Credit available'],
  ['authorize', 'ready', 'Authorized'],
  ['authorize', 'payment-retry', 'Temporary failure'],
  ['authorize', 'cancel', 'Declined'],
  ['payment-retry', 'authorize', 'Retry due'],
  ['inventory', 'stock', 'In stock'],
  ['inventory', 'backorder', 'Backorder'],
  ['inventory', 'substitute', 'Substitute'],
  ['inventory', 'split', 'Partial stock'],
  ['inventory', 'cancel', 'Unavailable'],
  ['stock', 'reserve', 'Confirmed'],
  ['backorder', 'supplier', 'Supply requested'],
  ['substitute', 'reserve', 'Accepted'],
  ['substitute', 'cancel', 'Declined'],
  ['split', 'reserve', 'Split accepted'],
  ['supplier', 'ready', 'Supply confirmed'],
  ['supplier', 'supplier-retry', 'No response'],
  ['supplier', 'cancel', 'Unavailable'],
  ['supplier-retry', 'supplier', 'Retry due'],
  ['reserve', 'ready', 'Reserved'],
  ['ready', 'fulfillment', 'All checks approved'],
  ['fulfillment', 'pack', 'Domestic goods'],
  ['fulfillment', 'compliance', 'Export goods'],
  ['fulfillment', 'assets', 'Digital goods'],
  ['fulfillment', 'pickup', 'Store collection'],
  ['pack', 'dispatch', 'Packed'],
  ['compliance', 'dispatch', 'Documents ready'],
  ['assets', 'dispatch', 'Bundle ready'],
  ['pickup', 'dispatch', 'Collection ready'],
  ['dispatch', 'domestic', 'Domestic'],
  ['dispatch', 'international', 'International'],
  ['dispatch', 'collection', 'Collection'],
  ['dispatch', 'download', 'Download'],
  ['domestic', 'tracking', 'Shipped'],
  ['international', 'tracking', 'Shipped'],
  ['collection', 'tracking', 'Collected'],
  ['download', 'tracking', 'Link delivered'],
  ['tracking', 'complete', 'Delivered'],
  ['tracking', 'delivery-retry', 'Retry required'],
  ['tracking', 'refund', 'Lost or returned'],
  ['delivery-retry', 'tracking', 'Attempt complete'],
  ['cancel', 'refund', 'Payment captured'],
  ['cancel', 'complete', 'No payment'],
  ['refund', 'complete', 'Refunded'],
  ['complete', 'archive', 'Recorded'],
] as const

export const largeWorkflowEdges: readonly DiagramEdge<string>[] =
  transitions.map(([source, target, label]) => ({
    id: `${source}-to-${target}`,
    label,
    source: { node: source },
    target: { node: target },
    data: `${label}: ${stages.find((stage) => stage[0] === source)![1]} → ${stages.find((stage) => stage[0] === target)![1]}.`,
  }))
export const largeWorkflow = withWorkflowOutputs(
  stages.map(([id, label, description], index) => ({
    id,
    label,
    x: Math.floor(index / 6) * 360,
    y: (index % 6) * 300,
    width: 220,
    height: 112,
    data: {
      description,
      status:
        index < 2 ? 'Complete' : id === 'checks' ? 'In progress' : 'Waiting',
    },
  })),
  largeWorkflowEdges,
)

// The gallery's smaller WAMN workflows use the same compact, captioned nodes
// and named connection endpoints as the editable workflow.
type WorkflowStage = readonly [
  id: string,
  label: string,
  caption: string,
  column: number,
  row: number,
  description: string,
]
type PortPlacement = readonly [
  side: 'left' | 'right' | 'top' | 'bottom',
  position?: number,
]
type WorkflowTransition = readonly [
  source: string,
  target: string,
  label: string,
  output?: PortPlacement,
  input?: PortPlacement,
]
type WorkflowRecord = { caption: string; description: string }
export type WorkflowScenario = {
  id: string
  label: string
  title: string
  description: string
  nodes: readonly DiagramNode<WorkflowRecord>[]
  edges: readonly DiagramEdge<string>[]
}

const compactWidth = 176
const compactHeight = 56
const columnPitch = compactWidth + 96
const rowPitch = compactHeight + 64
const rightUpper = ['right', 0.25] as const
const rightLower = ['right', 0.75] as const
const leftUpper = ['left', 0.25] as const
const leftLower = ['left', 0.75] as const
const left = ['left'] as const
const right = ['right'] as const
const top = ['top'] as const
const bottom = ['bottom'] as const

function compactWorkflow(
  metadata: Omit<WorkflowScenario, 'nodes' | 'edges'>,
  stages: readonly WorkflowStage[],
  transitions: readonly WorkflowTransition[],
): WorkflowScenario {
  const edges: DiagramEdge<string>[] = transitions.map(
    ([source, target, label]) => ({
      id: `${source}-to-${target}`,
      label,
      source: { node: source, port: `${source}-to-${target}-out` },
      target: { node: target, port: `${source}-to-${target}-in` },
      type: 'step',
      data: label,
    }),
  )
  const nodes: DiagramNode<WorkflowRecord>[] = stages.map(
    ([id, label, caption, column, row, description]) => ({
      id,
      label,
      x: column * columnPitch,
      y: row * rowPitch,
      width: compactWidth,
      height: compactHeight,
      data: { caption, description },
      ports: transitions.flatMap<DiagramPort>(
        ([source, target, transition, output = right, input = left]) => {
          const direction =
            source === id ? 'output' : target === id ? 'input' : undefined
          if (!direction) return []
          const [side, position = 0.5] = direction === 'output' ? output : input
          const span =
            side === 'left' || side === 'right' ? compactHeight : compactWidth
          return [
            {
              id: `${source}-to-${target}-${direction === 'output' ? 'out' : 'in'}`,
              label: transition,
              side,
              offset: span * position,
              direction,
            },
          ]
        },
      ),
    }),
  )
  return { ...metadata, nodes, edges }
}

export const workflowScenarios: readonly WorkflowScenario[] = [
  compactWorkflow(
    {
      id: 'purchase-order',
      label: 'Purchase approval',
      title: 'Purchase order approval',
      description:
        'WAMN Industries · PO-1048 for replacement motor bearings. Purchasing and finance review in parallel before D K releases the order.',
    },
    [
      [
        'po-request',
        'Submit PO-1048',
        'D K · REQUESTER',
        0,
        0,
        'D K requests 48 sealed motor bearings for the assembly line.',
      ],
      [
        'po-split',
        'Start reviews',
        'PARALLEL',
        0,
        1,
        'Send the request to purchasing and finance at the same time.',
      ],
      [
        'po-supplier',
        'Verify supplier',
        'PURCHASING',
        1,
        0,
        'Verify the approved supplier, quote, and delivery date.',
      ],
      [
        'po-budget',
        'Check budget',
        'FINANCE',
        1,
        2,
        'Confirm that the 4,800 USD request fits the maintenance cost center.',
      ],
      [
        'po-quote',
        'Confirm quote',
        'PURCHASING',
        2,
        0,
        'Record the accepted supplier quote Q-812.',
      ],
      [
        'po-funds',
        'Reserve funds',
        'FINANCE',
        2,
        2,
        'Reserve 4,800 USD against the purchase request.',
      ],
      [
        'po-join',
        'Join approvals',
        'JOIN · BOTH',
        3,
        1,
        'Wait for the accepted quote and reserved funds.',
      ],
      [
        'po-release',
        'Release PO-1048',
        'D K · BUYER',
        3,
        2,
        'Issue PO-1048 and request supplier acknowledgement.',
      ],
    ],
    [
      ['po-request', 'po-split', 'Submitted', bottom, top],
      ['po-split', 'po-supplier', 'Check supplier', rightUpper],
      ['po-split', 'po-budget', 'Check budget', rightLower],
      ['po-supplier', 'po-quote', 'Supplier verified'],
      ['po-budget', 'po-funds', 'Budget available'],
      ['po-quote', 'po-join', 'Quote accepted', right, leftUpper],
      ['po-funds', 'po-join', 'Funds reserved', right, leftLower],
      ['po-join', 'po-release', 'Both approved', bottom, top],
    ],
  ),
  compactWorkflow(
    {
      id: 'retry',
      label: 'Retry loop',
      title: 'Supplier acknowledgement retry',
      description:
        'WAMN Industries · Resend PO-1048 when the supplier gateway times out, after validating the current order revision.',
    },
    [
      [
        'retry-request',
        'Load PO-1048',
        'D K · BUYER',
        0,
        0,
        'Load the latest accepted purchase order.',
      ],
      [
        'retry-validate',
        'Verify revision',
        'VALIDATION',
        1,
        0,
        'Confirm the order is still open and its revision is current.',
      ],
      [
        'retry-send',
        'Send order',
        'SUPPLIER GATEWAY',
        2,
        0,
        'Submit the order to the supplier gateway.',
      ],
      [
        'retry-record',
        'Record accepted',
        'COMPLETE',
        3,
        0,
        'Save the supplier acknowledgement and delivery promise.',
      ],
      [
        'retry-wait',
        'Wait before retry',
        'RETRY · 5 MIN',
        2,
        1,
        'After a temporary gateway failure, wait five minutes and revalidate.',
      ],
    ],
    [
      ['retry-request', 'retry-validate', 'Order loaded'],
      ['retry-validate', 'retry-send', 'Revision valid'],
      ['retry-send', 'retry-record', 'Acknowledged'],
      ['retry-send', 'retry-wait', 'Temporary failure', bottom, top],
      ['retry-wait', 'retry-validate', 'Retry due', left, bottom],
    ],
  ),
  compactWorkflow(
    {
      id: 'decision',
      label: 'Three outcomes',
      title: 'Incoming material disposition',
      description:
        'WAMN Industries · D K inspects lot BRG-26041 and records one of three quality decisions.',
    },
    [
      [
        'quality-inspect',
        'Inspect bearing lot',
        'D K · INSPECTOR',
        0,
        1,
        'Measure the bearings and review the supplier certificate.',
      ],
      [
        'quality-decide',
        'Record disposition',
        'DECISION',
        1,
        1,
        'Decide whether the lot is acceptable, needs investigation, or must be returned.',
      ],
      [
        'quality-accept',
        'Accept material',
        'PASS',
        2,
        0,
        'Release the accepted lot for warehouse putaway.',
      ],
      [
        'quality-hold',
        'Quarantine lot',
        'REVIEW',
        2,
        1,
        'Hold the lot and open a quality investigation for uncertain results.',
      ],
      [
        'quality-reject',
        'Reject material',
        'FAIL',
        2,
        2,
        'Record the defect and request a supplier return authorization.',
      ],
      [
        'quality-stock',
        'Post stock',
        'WAREHOUSE',
        3,
        0,
        'Post the inspected quantity to available inventory.',
      ],
      [
        'quality-case',
        'Open quality case',
        'QUALITY',
        3,
        1,
        'Assign the investigation to the quality team.',
      ],
      [
        'quality-return',
        'Request return',
        'PURCHASING',
        3,
        2,
        'Send the rejection report to the supplier.',
      ],
    ],
    [
      ['quality-inspect', 'quality-decide', 'Results recorded'],
      ['quality-decide', 'quality-accept', 'Pass', rightUpper],
      ['quality-decide', 'quality-hold', 'Needs review'],
      ['quality-decide', 'quality-reject', 'Fail', rightLower],
      ['quality-accept', 'quality-stock', 'Released'],
      ['quality-hold', 'quality-case', 'Held'],
      ['quality-reject', 'quality-return', 'Rejected'],
    ],
  ),
  compactWorkflow(
    {
      id: 'escalation',
      label: 'Escalation lane',
      title: 'Production downtime escalation',
      description:
        'WAMN Industries · Work order WO-216. Maintenance follows the normal repair lane, with an escalation to operations after the response deadline.',
    },
    [
      [
        'down-report',
        'Report line fault',
        'D K · OPERATOR',
        0,
        0,
        'Report a stopped conveyor at assembly station A-04.',
      ],
      [
        'down-assign',
        'Assign technician',
        'MAINTENANCE',
        1,
        0,
        'Dispatch a technician with a 30-minute response target.',
      ],
      [
        'down-repair',
        'Repair conveyor',
        'MAINTENANCE',
        2,
        0,
        'Replace the failed drive component and test the conveyor.',
      ],
      [
        'down-resume',
        'Resume production',
        'D K · OPERATOR',
        3,
        0,
        'Confirm safe restart and record the downtime.',
      ],
      [
        'down-escalate',
        'Escalate overdue WO',
        'ESCALATION · 30 MIN',
        1,
        1,
        'Notify the operations supervisor when the response target expires.',
      ],
      [
        'down-backup',
        'Assign backup crew',
        'OPERATIONS',
        2,
        1,
        'Prioritize the stopped line and allocate a backup technician.',
      ],
    ],
    [
      ['down-report', 'down-assign', 'Fault recorded'],
      ['down-assign', 'down-repair', 'Technician assigned'],
      ['down-repair', 'down-resume', 'Repair verified'],
      ['down-assign', 'down-escalate', 'Response overdue', bottom, top],
      ['down-escalate', 'down-backup', 'Supervisor notified'],
      ['down-backup', 'down-repair', 'Backup assigned', top, bottom],
    ],
  ),
  compactWorkflow(
    {
      id: 'receiving',
      label: 'Receiving workflow',
      title: 'Receiving and material release',
      description:
        'WAMN Industries · Receipt GR-3187. Three independent checks feed a join; disposition branches reconnect in the second row of the workflow.',
    },
    [
      [
        'gr-receive',
        'Receive GR-3187',
        'D K · RECEIVING',
        0,
        1,
        'Register the incoming delivery of motor bearings.',
      ],
      [
        'gr-split',
        'Start receipt checks',
        'PARALLEL',
        1,
        1,
        'Start purchasing, warehouse, and quality checks concurrently.',
      ],
      [
        'gr-match',
        'Match PO-1048',
        'PURCHASING',
        2,
        0,
        'Match the packing list to PO-1048.',
      ],
      [
        'gr-terms',
        'Verify order terms',
        'PURCHASING',
        3,
        0,
        'Verify the supplier, prices, and delivery terms.',
      ],
      [
        'gr-count',
        'Count cartons',
        'WAREHOUSE',
        2,
        1,
        'Count physical cartons and record received quantities.',
      ],
      [
        'gr-lines',
        'Confirm quantities',
        'WAREHOUSE',
        3,
        1,
        'Reconcile the received count against the receipt lines.',
      ],
      [
        'gr-sample',
        'Sample bearing lot',
        'QUALITY',
        2,
        2,
        'Sample lot BRG-26041 according to the inspection plan.',
      ],
      [
        'gr-results',
        'Record inspection',
        'QUALITY',
        3,
        2,
        'Record measurements, certificate review, and defects.',
      ],
      [
        'gr-join',
        'Join receipt checks',
        'JOIN · ALL THREE',
        4,
        1,
        'Wait for the purchasing, warehouse, and quality results.',
      ],
      [
        'gr-document',
        'Prepare receipt',
        'RECEIVING',
        4,
        2,
        'Compile the quantity, price, and inspection records.',
      ],
      [
        'gr-review',
        'Review exceptions',
        'D K · RECEIVING',
        4,
        3,
        'Review discrepancies and material disposition requirements.',
      ],
      [
        'gr-decide',
        'Choose disposition',
        'DECISION',
        4,
        4,
        'Choose available stock, quality hold, or supplier return.',
      ],
      [
        'gr-stock',
        'Release stock',
        'WAREHOUSE',
        3,
        3,
        'Release conforming material for storage.',
      ],
      [
        'gr-putaway',
        'Confirm putaway',
        'WAREHOUSE',
        2,
        3,
        'Assign and confirm destination bin A-12.',
      ],
      [
        'gr-hold',
        'Move to quarantine',
        'QUALITY',
        3,
        4,
        'Move uncertain material to the quarantine area.',
      ],
      [
        'gr-case',
        'Create quality case',
        'QUALITY',
        2,
        4,
        'Create the quality investigation and link its evidence.',
      ],
      [
        'gr-reject',
        'Reject delivery',
        'PURCHASING',
        3,
        5,
        'Reject nonconforming material and notify the supplier.',
      ],
      [
        'gr-return',
        'Arrange return',
        'PURCHASING',
        2,
        5,
        'Create a return shipment with the supplier authorization.',
      ],
      [
        'gr-post',
        'Post outcome',
        'JOIN · ONE PATH',
        1,
        4,
        'Post the chosen disposition and its inventory movements.',
      ],
      [
        'gr-close',
        'Close receipt',
        'D K · RECEIVING',
        0,
        4,
        'Close GR-3187 and retain the receipt audit trail.',
      ],
    ],
    [
      ['gr-receive', 'gr-split', 'Receipt created'],
      ['gr-split', 'gr-match', 'Purchase check', rightUpper],
      ['gr-split', 'gr-count', 'Count check'],
      ['gr-split', 'gr-sample', 'Quality check', rightLower],
      ['gr-match', 'gr-terms', 'PO matched'],
      ['gr-count', 'gr-lines', 'Count recorded'],
      ['gr-sample', 'gr-results', 'Sample inspected'],
      ['gr-terms', 'gr-join', 'Terms verified', right, leftUpper],
      ['gr-lines', 'gr-join', 'Count confirmed'],
      ['gr-results', 'gr-join', 'Inspection recorded', right, leftLower],
      ['gr-join', 'gr-document', 'All checks recorded', bottom, top],
      ['gr-document', 'gr-review', 'Receipt prepared', bottom, top],
      ['gr-review', 'gr-decide', 'Exceptions reviewed', bottom, top],
      ['gr-decide', 'gr-stock', 'Accept', leftUpper, right],
      ['gr-decide', 'gr-hold', 'Hold', left, right],
      ['gr-decide', 'gr-reject', 'Reject', leftLower, right],
      ['gr-stock', 'gr-putaway', 'Stock released', left, right],
      ['gr-hold', 'gr-case', 'Lot held', left, right],
      ['gr-reject', 'gr-return', 'Return required', left, right],
      ['gr-putaway', 'gr-post', 'Putaway confirmed', left, rightUpper],
      ['gr-case', 'gr-post', 'Case created', left, right],
      ['gr-return', 'gr-post', 'Return arranged', left, rightLower],
      ['gr-post', 'gr-close', 'Outcome posted', left, right],
    ],
  ),
]
