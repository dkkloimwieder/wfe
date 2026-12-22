import { materialResults } from '../shared/planning/results'
import { target, type Target } from '../shared/planning/fields'
import { dateText, shortId, words } from '../shared/planning/format'
import {
  groupBy,
  byId,
  demandLine,
  ops,
  orderTarget,
  purchases,
  stockTarget,
  supplyLine,
  transfers,
  work,
} from '../shared/planning/references'
import type {
  MrpFirmPlannedOrder,
  MrpPlannedOrder,
  MrpRequirement,
  MrpRun,
  MrpSupply,
} from '../shared/planning/types'

export const mrp = await materialResults()
export const runs = byId(mrp.mrp_run)
export const published = mrp.mrp_planning_control[0]?.authoritative_run_id ?? ''
export const firm = byId(mrp.mrp_firm_planned_order)
export const frozen = byId(mrp.mrp_firm_planned_order_line)
export const firmByProposal = new Map(
  mrp.mrp_firm_planned_order.map((f) => [f.origin_planned_order_id, f]),
)
export type Proposal = MrpPlannedOrder | MrpFirmPlannedOrder
export const isFirm = (order: Proposal): order is MrpFirmPlannedOrder =>
  'origin_run_id' in order
export const proposalTarget = (order: Proposal) => ({
  ...target(
    isFirm(order) ? 'firm-orders' : 'planned-orders',
    order.id,
    shortId(order.id),
  ),
  run:
    !isFirm(order) && order.mrp_run_id !== published
      ? order.mrp_run_id
      : undefined,
})
export const runTarget = (run: MrpRun) =>
  target('runs', run.id, dateText(run.snapshot_at) + ' · ' + words(run.status))
export const requirementTarget = (r: MrpRequirement) => ({
  ...target('requirements', r.id, 'Requirement · ' + dateText(r.need_date)),
  run: r.mrp_run_id === published ? undefined : r.mrp_run_id,
})
export function converted(order: MrpFirmPlannedOrder) {
  if (order.converted_work_order_id)
    return orderTarget('work-orders', work.get(order.converted_work_order_id)!)
  if (order.converted_purchase_order_id)
    return orderTarget(
      'purchase-orders',
      purchases.get(order.converted_purchase_order_id)!,
    )
  if (order.converted_transfer_order_id)
    return orderTarget(
      'transfers',
      transfers.get(order.converted_transfer_order_id)!,
    )
  return undefined
}
export function lineIds(to: Target) {
  switch (to.path) {
    case 'sales-orders':
      return ops.sales_order_line
        .filter((l) => l.sales_order_id === to.id)
        .map((l) => l.id)
    case 'purchase-orders':
      return ops.purchase_order_line
        .filter((l) => l.purchase_order_id === to.id)
        .map((l) => l.id)
    case 'transfers':
      return ops.transfer_order_line
        .filter((l) => l.transfer_order_id === to.id)
        .map((l) => l.id)
    default:
      return [to.id]
  }
}

export type DocumentRef = { id: string; to: Target }
export function planFor(runId: string) {
  const orders = byId(
    mrp.mrp_planned_order.filter((o) => o.mrp_run_id === runId),
  )
  const supplies = byId(mrp.mrp_supply.filter((s) => s.mrp_run_id === runId))
  const needs = byId(mrp.mrp_requirement.filter((r) => r.mrp_run_id === runId))
  const messages = mrp.mrp_action_message.filter((m) => m.mrp_run_id === runId)
  const pegs = mrp.mrp_pegging.filter((p) => p.mrp_run_id === runId)
  const proposals = new Map<string, Proposal>(orders)
  for (const s of supplies.values()) {
    if (s.firm_planned_order_id)
      proposals.set(s.firm_planned_order_id, firm.get(s.firm_planned_order_id)!)
  }
  const inRun = (ref: DocumentRef): DocumentRef =>
    runId === published ? ref : { id: ref.id, to: { ...ref.to, run: runId } }
  function proposal(id: string): DocumentRef {
    return inRun({ id, to: proposalTarget(proposals.get(id)!) })
  }
  function supply(s: MrpSupply): DocumentRef {
    const order = s.planned_order_id ?? s.firm_planned_order_id
    if (order) return proposal(order)
    const line = supplyLine(s)
    if (line) return inRun(line)
    // Pooled stock is identified by item, site and pool, sometimes also by lot.
    return {
      id: s.id,
      to: stockTarget(s.item_id!, s.site_location_id!, s.lot_id),
    }
  }
  function demand(r: MrpRequirement): DocumentRef {
    const order =
      r.demand_planned_order_id ??
      frozen.get(r.demand_firm_planned_order_line_id ?? '')
        ?.firm_planned_order_id
    if (order) return proposal(order)
    const line = demandLine(r)
    if (line) return inRun(line)
    return {
      id: r.demand_forecast_id ?? r.id,
      to: {
        ...requirementTarget(r),
        label: r.demand_forecast_id ? 'Forecast' : 'Safety stock',
      },
    }
  }
  const sources = new Map([...supplies].map(([id, s]) => [id, supply(s)]))
  const demands = new Map([...needs].map(([id, r]) => [id, demand(r)]))
  const links = pegs.map((peg) => ({
    peg,
    source: sources.get(peg.supply_id)!,
    demand: demands.get(peg.requirement_id)!,
    need: needs.get(peg.requirement_id)!,
  }))
  return {
    bySource: groupBy(links, (l) => l.source.id),
    byDemand: groupBy(links, (l) => l.demand.id),
    byDocument: groupBy([...needs.values()], (r) => demands.get(r.id)!.id),
    runId,
    orders,
    supplies,
    needs,
    messages,
    proposals,
    sources,
    demands,
    links,
  }
}
export type Plan = ReturnType<typeof planFor>
export type Peg = Plan['links'][number]
export const plans = new Map([...runs.keys()].map((id) => [id, planFor(id)]))
export const current = plans.get(published) ?? planFor(published)
