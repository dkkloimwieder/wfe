import type { JSX } from '@solidjs/web'
import {
  idField,
  section,
  tables,
  type Tab,
  type RecordPage,
} from '../shared/planning/PlanningWorkspace'
import { reference, text } from '../shared/planning/fields'
import { dateText, proposalType, shortId } from '../shared/planning/format'
import {
  billComponents,
  billOperations,
  componentRow,
  operationRow,
  itemFields,
  policyFields,
  revisionRow,
  sourceRow,
  stockRow,
} from '../shared/planning/catalogRows'
import {
  lineRow,
  orderFields,
  workRow,
  type Order,
} from '../shared/planning/orderRows'
import {
  bomItem,
  catalog,
  items,
  ops,
  orderTarget,
  purchases,
  revisions,
  sales,
  transfers,
  work,
} from '../shared/planning/references'
import type {
  BomRevision,
  Item,
  MrpRequirement,
  MrpRun,
} from '../shared/planning/types'
import {
  converted,
  current,
  firm,
  isFirm,
  lineIds,
  mrp,
  plans,
  proposalTarget,
  published,
  runs,
  runTarget,
  type DocumentRef,
  type Plan,
  type Proposal,
} from './plan'
import {
  frozenRow,
  messageRow,
  needRow,
  pegRow,
  plannedRows,
  proposalDates,
  proposalRow,
  requirements,
  runRow,
} from './rows'
import { Pegging, Structure } from './Graphs'
import { proposalAction } from './Actions'
import { EmptyState } from '@wfe/components/display'
import { PlanningPane } from '../shared/planning/Presentation'
import { Timeline } from './Timeline'

export const table = tables({
  'Planned orders': { sortBy: ['Release'] },
  Requirements: { sortBy: ['Need date'] },
  'Order requirements': { sortBy: ['Need date'], hidden: ['Demand'] },
  Forecasts: { sortBy: ['Bucket date'] },
  'Sales orders': { sortBy: ['Status', 'Promised'] },
  'Purchase orders': { sortBy: ['Status', 'Promised'] },
  'Work orders': { sortBy: ['Status', 'Planned start'] },
  Transfers: { sortBy: ['Status', 'Delivery'] },
  Lines: { hidden: ['Order number', 'Customer', 'Vendor', 'Issued'] },
})
const pegging = (plan: Plan, roots: DocumentRef[]): Tab => ({
  label: 'Pegging',
  render: () => <Pegging plan={plan} roots={roots} />,
})

export function planPages(plan: Plan, toolbar?: () => JSX.Element) {
  return {
    orders: table(
      'Planned orders',
      'planning#planned-orders',
      () => plannedRows(plan),
      undefined,
      toolbar,
    ),
    needs: table('Requirements', 'planning#requirements', () =>
      requirements(plan),
    ),
    messages: table('Action messages', 'planning#action-messages', () =>
      plan.messages.map(messageRow),
    ),
    timeline: {
      label: 'Timeline',
      render: () =>
        plan.proposals.size ? (
          <Timeline plan={plan} />
        ) : (
          <PlanningPane title="Timeline" help="planning#timeline">
            <EmptyState>No orders found.</EmptyState>
          </PlanningPane>
        ),
    },
  }
}

function runPage(run: MrpRun): RecordPage {
  const fields = runRow(run).fields
  return {
    title: runTarget(run).label,
    sections: [
      section('Run', 'planning#run', [
        idField(run.id),
        ...fields.map((f) => ({ ...f, to: undefined })),
      ]),
    ],
    tabs: Object.values(planPages(plans.get(run.id)!)),
  }
}

function proposalPage(order: Proposal, plan: Plan): RecordPage {
  const fixed = isFirm(order)
  const type = proposalType(fixed)
  const fields = proposalRow(order).fields
  // Once converted, the operational document owns this supply in later runs.
  const doc = (fixed && converted(order)) || proposalTarget(order)
  const ids = lineIds(doc)
  const roots = ids.map(
    (id) =>
      [...plan.sources.values()].find((ref) => ref.id === id) ?? {
        id,
        to: doc,
      },
  )
  const covered = plan.links.filter((link) => ids.includes(link.source.id))
  const components = [...plan.needs.values()].filter((r) =>
    ids.includes(plan.demands.get(r.id)!.id),
  )
  const messages = plan.messages.filter(
    (m) =>
      ids.includes(plan.sources.get(m.supply_id ?? '')?.id ?? '') ||
      components.some((r) => r.id === m.requirement_id) ||
      covered.some((l) => l.need.id === m.requirement_id),
  )
  const dates = proposalDates.flatMap((label) =>
    fields.filter((f) => f.label === label),
  )
  const other = fields.filter((f) => f.label !== 'ID' && !dates.includes(f))
  if (fixed && plan !== current)
    other.push({
      ...reference('Run', runTarget(runs.get(plan.runId)!)),
      hidden: true,
    })
  return {
    action: proposalAction(order),
    title: type + ' ' + shortId(order.id),
    sections: [
      section(type, fixed ? 'planning#firm-order' : 'planning#planned-order', [
        idField(order.id),
        ...other.filter((f) => !f.hidden),
      ]),
      section('Dates', 'planning#dates', dates),
      section(
        'Planning',
        'planning#order-planning',
        other.filter((f) => f.hidden),
      ),
    ],
    tabs: [
      table('Demand covered', 'planning#demand-covered', () =>
        covered.map((link) => pegRow(link, 'demand')),
      ),
      table(
        'Components',
        'planning#components',
        () => components.map(needRow),
        'Order requirements',
      ),
      table(
        'Messages',
        'planning#messages',
        () => messages.map(messageRow),
        'Action messages',
      ),
      pegging(plan, roots),
      ...(fixed
        ? [
            table('Frozen lines', 'planning#frozen-lines', () =>
              mrp.mrp_firm_planned_order_line
                .filter((l) => l.firm_planned_order_id === order.id)
                .map(frozenRow),
            ),
          ]
        : []),
    ],
  }
}
function requirementPage(need: MrpRequirement): RecordPage {
  const p = plans.get(need.mrp_run_id)!
  const links = p.links.filter((l) => l.need.id === need.id)
  const fields = needRow(need).fields.map((f) =>
    f.label === 'Need date' ? { ...f, to: undefined } : f,
  )
  return {
    title:
      'Requirement · ' +
      items.get(need.item_id)!.number +
      ' · ' +
      dateText(need.need_date),
    sections: [
      section('Requirement', 'planning#requirement', [
        idField(need.id),
        ...fields.filter((f) => !f.hidden),
      ]),
      section(
        'Planning',
        'planning#requirement-planning',
        fields.filter((f) => f.hidden),
      ),
    ],
    tabs: [
      table('Coverage', 'planning#coverage', () =>
        links.map((l) => pegRow(l, 'supply')),
      ),
      pegging(p, [p.demands.get(need.id)!]),
      table(
        'Messages',
        'planning#messages',
        () =>
          p.messages
            .filter(
              (m) =>
                m.requirement_id === need.id ||
                links.some((l) => l.peg.supply_id === m.supply_id),
            )
            .map(messageRow),
        'Action messages',
      ),
    ],
  }
}

function orderPage(order: Order, plan: Plan, line?: string): RecordPage {
  const header = orderFields(order)
  const target = header.number.to!
  const lines =
    'customer_id' in order
      ? ops.sales_order_line.filter((l) => l.sales_order_id === order.id)
      : 'vendor_id' in order
        ? ops.purchase_order_line.filter(
            (l) => l.purchase_order_id === order.id,
          )
        : 'dispatch_at' in order
          ? ops.transfer_order_line.filter(
              (l) => l.transfer_order_id === order.id,
            )
          : []
  lines.sort((a, b) => a.line_number - b.line_number)
  const run = plan === current ? undefined : plan.runId
  const roots = lines.length
    ? lines.map((l) => ({
        id: l.id,
        to: { ...orderTarget(target.path, order, l), run },
      }))
    : [{ id: order.id, to: { ...target, run } }]
  if (line) roots.sort((a, b) => Number(b.id === line) - Number(a.id === line))
  const operations = ops.work_order_operation
    .filter((o) => o.work_order_id === order.id)
    .sort((a, b) => a.line_number - b.line_number)
  const origin = mrp.mrp_firm_planned_order.find(
    (f) => converted(f)?.id === order.id,
  )
  const job = 'built_quantity' in order
  const detailsHelp = job
    ? 'supply#work-order'
    : 'customer_id' in order
      ? 'demand#sales-order'
      : 'vendor_id' in order
        ? 'supply#purchase-order'
        : 'supply#transfer'
  const fields = job
    ? workRow(order).fields.slice(1)
    : [
        ...header.party,
        ...header.site,
        ...header.dates,
        header.status,
        ...header.more,
      ]
  return {
    title: order.number,
    sections: [
      section('Order', detailsHelp, [
        idField(order.id),
        text('Order number', order.number),
        ...fields,
        reference('Firm order', origin ? proposalTarget(origin) : undefined),
        reference(
          'Run',
          plan === current ? undefined : runTarget(runs.get(plan.runId)!),
        ),
      ]),
    ],
    tabs: [
      ...(job
        ? [
            table(
              'Operations',
              'supply#work-operations',
              () => operations.map(operationRow),
              'Work operations',
            ),
            table(
              'Components',
              'supply#work-components',
              () =>
                operations
                  .flatMap((o) =>
                    ops.work_order_operation_line.filter(
                      (l) => l.work_order_operation_id === o.id,
                    ),
                  )
                  .map(componentRow),
              'Work components',
            ),
          ]
        : [
            table(
              'Lines',
              'customer_id' in order
                ? 'demand#sales-lines'
                : 'vendor_id' in order
                  ? 'supply#purchase-lines'
                  : 'supply#transfer-lines',
              () =>
                lines.map((l) => {
                  const row = lineRow(l)
                  return {
                    ...row,
                    fields: row.fields.map((f) =>
                      f.to?.path === target.path
                        ? { ...f, to: { ...f.to, run } }
                        : f,
                    ),
                  }
                }),
              target.path + ' lines',
            ),
          ]),
      pegging(plan, roots),
    ],
  }
}

function itemPage(item: Item): RecordPage {
  const policies = catalog.item_planning_policy
    .filter((r) => r.item_id === item.id)
    .map(policyFields)
  const revisions = catalog.bom_revision.filter(
    (r) => bomItem(r.bom_id) === item.id,
  )
  return {
    title: item.number,
    sections: [
      section('Item', 'setup#item', [
        idField(item.id),
        text('Number', item.number),
        text('Name', item.name),
        ...itemFields(item),
      ]),
      ...policies.map((r) =>
        section('Planning policy', 'setup#planning-policy', [
          ...r.visible,
          ...r.extra,
        ]),
      ),
    ],
    tabs: [
      table('Sources', 'setup#sources', () =>
        catalog.item_source.filter((r) => r.item_id === item.id).map(sourceRow),
      ),
      table('Stock', 'setup#stock', () =>
        ops.inventory.filter((r) => r.item_id === item.id).map(stockRow),
      ),
      table(
        'Bill of materials',
        'setup#bills-of-materials',
        () => revisions.map(revisionRow),
        'Bills of materials',
      ),
      table('Planned orders', 'planning#planned-orders', () =>
        [...current.orders.values()]
          .filter((o) => o.item_id === item.id)
          .map(proposalRow),
      ),
      table('Requirements', 'planning#requirements', () =>
        [...current.needs.values()]
          .filter((r) => r.item_id === item.id)
          .map(needRow),
      ),
    ],
  }
}

function billPage(revision: BomRevision): RecordPage {
  return {
    title: revision.number,
    sections: [
      section('Bill of materials', 'setup#bill-of-materials', [
        idField(revision.id),
        text('Revision number', revision.number),
        ...revisionRow(revision).fields.slice(1),
      ]),
    ],
    tabs: [
      table(
        'Operations',
        'setup#bill-operations',
        () => billOperations(revision.id).map(operationRow),
        'Bill operations',
      ),
      table(
        'Components',
        'setup#bill-components',
        () => billComponents(revision.id).map(componentRow),
        'Bill components',
      ),
      { label: 'Structure', render: () => <Structure revision={revision} /> },
    ],
  }
}
export function recordPage(
  path: string,
  id: string,
  run = published,
  line?: string,
): RecordPage | undefined {
  const plan = run === published ? current : plans.get(run)
  if (!plan) return undefined
  function open<T>(list: Map<string, T>, show: (r: T) => RecordPage) {
    const row = list.get(id)
    return row ? show(row) : undefined
  }
  switch (path) {
    case 'runs':
      return open(runs, runPage)
    case 'planned-orders': {
      const owner = [...plans.values()].find((p) => p.orders.has(id))
      return owner ? proposalPage(owner.orders.get(id)!, owner) : undefined
    }
    case 'requirements': {
      const need = mrp.mrp_requirement.find((r) => r.id === id)
      return need ? requirementPage(need) : undefined
    }
    case 'firm-orders':
      return open(firm, (r) => proposalPage(r, plan))
    case 'sales-orders':
      return open(sales, (r) => orderPage(r, plan, line))
    case 'purchase-orders':
      return open(purchases, (r) => orderPage(r, plan, line))
    case 'transfers':
      return open(transfers, (r) => orderPage(r, plan, line))
    case 'work-orders':
      return open(work, (r) => orderPage(r, plan, line))
    case 'items':
      return open(items, itemPage)
    case 'bills-of-materials':
      return open(revisions, billPage)
    default:
      return undefined
  }
}
