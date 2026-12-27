import { helpPages } from '../shared/workspace/Help'
import { group, PlanningWorkspace } from '../shared/planning/PlanningWorkspace'
import {
  calendars,
  policyRow,
  revisionRow,
  sourceRow,
} from '../shared/planning/catalogRows'
import {
  allocations,
  forecasts,
  lineRow,
  workRow,
} from '../shared/planning/orderRows'
import { catalog, ops } from '../shared/planning/references'
import { current } from './plan'
import { firmRows, runRows } from './rows'
import { planPages, recordPage, table } from './Records'

import { live } from '../shared/planning/data'
import { EmptyItems, GenerateDemand } from './Demo'
import { canLeaveForecast } from './forecast'
import { Forecasts } from './Forecasts'
import { RunMrp } from './Actions'
const planning = planPages(current, RunMrp)
const groups = [
  group(
    'Planning',
    'navigation',
    [
      planning.orders,
      planning.timeline,
      planning.needs,
      planning.messages,
      table('Firm orders', 'planning#firm-orders', () => firmRows),
      table('Runs', 'planning#runs', () => runRows, undefined, RunMrp),
    ],
    planning.orders,
  ),
  group('Demand', 'people', [
    table(
      'Sales orders',
      'demand#sales-orders',
      () => ops.sales_order_line.map(lineRow),
      undefined,
      GenerateDemand,
    ),
    live
      ? { label: 'Forecasts', render: Forecasts }
      : table('Forecasts', 'demand#forecasts', () => forecasts),
  ]),
  group('Supply', 'grid', [
    table('Purchase orders', 'supply#purchase-orders', () =>
      ops.purchase_order_line.map(lineRow),
    ),
    table('Work orders', 'supply#work-orders', () =>
      ops.work_order.map(workRow),
    ),
    table('Transfers', 'supply#transfers', () =>
      ops.transfer_order_line.map(lineRow),
    ),
    table('Allocations', 'supply#allocations', () => allocations),
  ]),
  group('Setup', 'controls', [
    live && !catalog.item.length
      ? { label: 'Items', render: EmptyItems }
      : table('Items', 'setup#items', () =>
          catalog.item_planning_policy.map(policyRow),
        ),
    table('Sources', 'setup#sources', () => catalog.item_source.map(sourceRow)),
    table('Bills of materials', 'setup#bills-of-materials', () =>
      catalog.bom_revision.map(revisionRow),
    ),
    table('Calendars', 'setup#calendars', () => calendars),
  ]),
]

const help = helpPages(
  ['Overview', 'Planning', 'Pegging', 'Demand', 'Supply', 'Setup', 'Glossary'],
  import.meta.glob<string>('./help/*.md', {
    query: '?url',
    eager: true,
    import: 'default',
  }),
)

export function App() {
  return (
    <PlanningWorkspace
      id="mrp"
      label="Material planning"
      role="Material planner"
      groups={groups}
      help={help}
      canLeave={live ? canLeaveForecast : undefined}
      recordPage={recordPage}
    />
  )
}
