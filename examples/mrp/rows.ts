import { bomLineColumn, sourcing } from '../shared/planning/catalogRows'
import { actions, reasonText, triggers, words } from '../shared/planning/format'
import {
  choice,
  code,
  date,
  days,
  flag,
  numeric,
  quantity,
  reference,
  row,
  status,
  text,
} from '../shared/planning/fields'
import {
  baseUnit,
  catalog,
  itemColumn,
  items,
  name,
  ops,
  poolColumn,
  siteColumn,
} from '../shared/planning/references'
import type {
  MrpActionMessage,
  MrpFirmPlannedOrderLine,
  MrpRequirement,
  MrpRun,
} from '../shared/planning/types'
import {
  converted,
  firm,
  isFirm,
  mrp,
  plans,
  proposalTarget,
  published,
  requirementTarget,
  runs,
  runTarget,
  type Plan,
  type Proposal,
  type Peg,
} from './plan'

export function runRow(r: MrpRun) {
  return row(
    r.id,
    [
      date('Snapshot', r.snapshot_at, runTarget(r)),
      status(words(r.status)),
      flag('Simulation', r.simulation),
      days('Display horizon', r.display_horizon_days),
      date('Calculation horizon', r.calc_horizon_date),
      text('Forecast scenario', r.forecast_scenario),
    ],
    [
      date('Started', r.started_at),
      date('Completed', r.completed_at),
      numeric('Admission sequence', r.admission_seq),
      numeric('Base firming sequence', r.base_firming_seq),
      text('Engine version', r.engine_version),
      reference('Subsidiary', name(catalog.subsidiary, r.subsidiary_id)),
      text('Snapshot URI', r.snapshot_uri),
      text('Error', r.error_message),
    ],
  )
}
export const runRows = [...runs.values()]
  .sort((a, b) => Number(b.id === published) - Number(a.id === published))
  .map(runRow)
const runColumn = (id: string, label = 'Run') =>
  reference(label, runTarget(runs.get(id)!), '23rem')
const identity = (r: { item_id: string; site_location_id: string }) => [
  itemColumn(r.item_id),
  siteColumn(r.site_location_id),
]

export function proposalRow(r: Proposal) {
  const fixed = isFirm(r)
  const origin = fixed
    ? plans.get(r.origin_run_id)!.orders.get(r.origin_planned_order_id)!
    : r
  const linked = mrp.mrp_firm_planned_order.find(
    (f) =>
      f.origin_planned_order_id === r.id &&
      f.origin_run_id === origin.mrp_run_id,
  )
  const source = catalog.item_source.find((s) => s.id === r.item_source_id)!
  return row(
    r.id,
    [
      reference('ID', proposalTarget(r)),
      ...(fixed ? [status(words(r.status))] : []),
      code('Type', r.order_type),
      ...identity(r),
      quantity('Quantity', r.quantity, baseUnit(r.item_id)),
      ...(fixed
        ? []
        : [
            choice('Trigger', triggers[r.trigger_type]),
            date('Required release', r.required_release_date),
          ]),
      date('Release', r.release_date),
      date('Receipt', r.receipt_date),
      date('Available', r.available_date),
      ...(fixed
        ? [
            reference('Converted order', converted(r)),
            runColumn(r.origin_run_id, 'Origin run'),
          ]
        : [
            date('Projected available', r.projected_available_date),
            flag('Past due', r.past_due),
          ]),
    ],
    [
      poolColumn(r.demand_pool_id),
      ...sourcing(r),
      code('Source type', source.source_type),
      numeric('Source priority', source.priority),
      flag('Intercompany', r.intercompany),
      ...(fixed
        ? [
            reference('Origin planned order', proposalTarget(origin)),
            date('Required release', origin.required_release_date),
            date('Projected available', origin.projected_available_date),
          ]
        : [
            numeric('Split index', r.split_index),
            runColumn(r.mrp_run_id),
            reference(
              'Firm order',
              linked ? proposalTarget(linked) : undefined,
            ),
          ]),
    ],
  )
}
export const firmRows = [...firm.values()].map(proposalRow)
export const proposalDates = [
  'Required release',
  'Release',
  'Receipt',
  'Available',
  'Projected available',
]
export function frozenRow(line: MrpFirmPlannedOrderLine) {
  return row(
    line.id,
    [
      numeric('Line', line.line_number),
      code('Type', line.line_type),
      ...identity(line),
      quantity('Quantity', line.quantity, baseUnit(line.item_id)),
      date('Needed on', line.need_date),
    ],
    [
      poolColumn(line.demand_pool_id),
      bomLineColumn(line.bom_operation_line_id),
    ],
  )
}
export function needRow(r: MrpRequirement) {
  const p = plans.get(r.mrp_run_id)!
  const u = baseUnit(r.item_id)
  const to = p.demands.get(r.id)!.to
  const parent = p.needs.get(r.parent_requirement_id ?? '')
  return row(
    r.id,
    [
      ...identity(r),
      date('Need date', r.need_date, requirementTarget(r)),
      reference('Demand', to.path === 'requirements' ? to.label : to),
      quantity('Required', r.required_qty, u),
      quantity('Covered on time', r.covered_on_time_qty, u),
      quantity('Covered late', r.covered_late_qty, u),
      quantity('Uncovered', r.uncovered_qty, u),
      date('Projected coverage', r.projected_coverage_date),
      flag('At risk', r.at_risk),
    ],
    [
      poolColumn(r.demand_pool_id),
      runColumn(r.mrp_run_id),
      bomLineColumn(r.bom_operation_line_id),
      reference(
        'Parent requirement',
        parent ? requirementTarget(parent) : undefined,
      ),
      reference('Enables supply', p.sources.get(r.enables_supply_id ?? '')?.to),
      reference(
        'Sales release',
        r.demand_sales_order_line_release_id
          ? {
              ...to,
              label: ops.sales_order_line_release.find(
                (l) => l.id === r.demand_sales_order_line_release_id,
              )!.number,
            }
          : undefined,
      ),
      reference(
        'Work component',
        r.demand_work_order_operation_line_id
          ? {
              ...to,
              label: ops.work_order_operation_line.find(
                (l) => l.id === r.demand_work_order_operation_line_id,
              )!.number,
            }
          : undefined,
      ),
      numeric(
        'Frozen line',
        mrp.mrp_firm_planned_order_line.find(
          (l) => l.id === r.demand_firm_planned_order_line_id,
        )?.line_number ?? null,
      ),
    ],
  )
}
export function messageRow(m: MrpActionMessage) {
  const p = plans.get(m.mrp_run_id)!
  const u = baseUnit(m.item_id)
  const need = p.needs.get(m.requirement_id ?? '')
  const supply = p.sources.get(m.supply_id ?? '')
  return row(
    m.id,
    [
      choice('Message', actions[m.action_type]),
      ...identity(m),
      reference(
        'Order or demand',
        supply?.to ?? p.demands.get(m.requirement_id ?? '')?.to,
      ),
      date('Scheduled date', m.scheduled_date),
      date('Suggested date', m.suggested_date),
      quantity('Scheduled quantity', m.scheduled_qty, u),
      quantity('Suggested quantity', m.suggested_qty, u),
      text('Reason', reasonText(m.reason, items), '42rem'),
    ],
    [
      runColumn(m.mrp_run_id),
      poolColumn(m.demand_pool_id),
      reference(
        'Requirement',
        need ? requirementTarget(need) : undefined,
        '18rem',
      ),
    ],
  )
}
export function pegRow(link: Peg, mode: 'supply' | 'demand' | 'both') {
  const { peg, need, source, demand } = link
  const supply = plans.get(peg.mrp_run_id)!.supplies.get(peg.supply_id)!
  const release = ops.purchase_order_line_release.find(
    (l) => l.id === supply.purchase_order_line_release_id,
  )
  return row(
    peg.id,
    [
      ...(mode !== 'demand' ? [reference('Supply', source.to)] : []),
      ...(mode !== 'supply' ? [reference('Demand', demand.to)] : []),
      ...(mode === 'both' ? [itemColumn(need.item_id)] : []),
      ...(mode !== 'supply'
        ? [date('Needed on', need.need_date, requirementTarget(need))]
        : []),
      quantity('Pegged quantity', peg.pegged_qty, baseUnit(need.item_id)),
      ...(mode !== 'demand'
        ? [date('Available', peg.effective_avail_date)]
        : []),
      code('Type', peg.pegging_type),
      flag('Late', peg.late),
      ...(mode !== 'demand' ? [flag('Uncertain', peg.supply_uncertain)] : []),
    ],
    [
      reference(
        'Allocation line',
        ops.allocation_line.find((l) => l.id === peg.allocation_line_id)
          ?.number,
      ),
      reference(
        'Purchase release',
        release ? { ...source.to, label: release.number } : undefined,
      ),
      ...(mode === 'demand'
        ? [
            flag('Uncertain', peg.supply_uncertain),
            date('Available', peg.effective_avail_date),
          ]
        : []),
    ],
  )
}
export const plannedRows = (p: Plan) => [...p.orders.values()].map(proposalRow)
export const requirements = (p: Plan) => [...p.needs.values()].map(needRow)
