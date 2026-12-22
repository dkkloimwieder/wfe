import type { TraceDirection } from '../shared/workspace/TraceToolbar'
import {
  date,
  quantity,
  reference,
  type ColumnValue,
  type Target,
} from '../shared/planning/fields'
import { shortId, dateText, quantityText } from '../shared/planning/format'
import {
  baseUnit,
  itemColumn,
  locations,
  inventory,
  lots,
  byId,
  purchaseLines,
  salesLines,
  siteColumn,
  transferLines,
  work,
} from '../shared/planning/references'
import { forecasts, lineRow, workRow } from '../shared/planning/orderRows'
import { stockRow } from '../shared/planning/catalogRows'
import {
  type Plan,
  type Peg,
  type DocumentRef,
  proposalTarget,
  isFirm,
  runs,
} from './plan'
import { proposalRow } from './rows'

const forecastIndex = byId(forecasts)
export type Card = {
  title: string
  to: Target
  summary: ColumnValue[]
  fields: ColumnValue[]
}
function documentCard(plan: Plan, ref: DocumentRef): Card {
  const { id, to } = ref
  function card(
    type: string,
    fields: ColumnValue[],
    quantityLabel: string,
    dateLabel: string,
    number = to.label,
  ): Card {
    const title = type + ' · ' + number
    const contextual = fields.map((field) =>
      field.to?.path === to.path
        ? { ...field, to: { ...field.to, run: to.run } }
        : field,
    )
    const summary = ['Item', quantityLabel, dateLabel].flatMap((label) =>
      fields.filter((f) => f.label === label && f.value !== undefined),
    )
    return {
      title,
      to,
      summary,
      fields: contextual.filter((f) => f.value !== undefined),
    }
  }
  const order = plan.proposals.get(id)
  if (order)
    return card(
      isFirm(order) ? 'Firm order' : 'Planned order',
      proposalRow(order).fields,
      'Quantity',
      'Available',
      proposalTarget(order).label,
    )
  const job = work.get(id)
  if (job)
    return card(
      'Work order',
      workRow(job).fields,
      'Ordered',
      'Required completion',
    )
  const sale = salesLines.get(id)
  if (sale)
    return card(
      'Sales order',
      lineRow(sale).fields,
      'Ordered',
      'Promised',
      sale.number,
    )
  const purchase = purchaseLines.get(id)
  if (purchase)
    return card(
      'Purchase order',
      lineRow(purchase).fields,
      'Ordered',
      'Promised',
      purchase.number,
    )
  const transfer = transferLines.get(id)
  if (transfer)
    return card(
      'Transfer',
      lineRow(transfer).fields,
      'Ordered',
      'Delivery',
      transfer.number,
    )
  const forecast = forecastIndex.get(id)
  if (forecast)
    return card(
      'Forecast',
      forecast.fields,
      'Quantity',
      'Bucket date',
      String(forecast.fields.find((f) => f.label === 'Scenario')!.value),
    )
  const need = plan.needs.get(id)
  if (need)
    return card(
      'Safety stock',
      [
        itemColumn(need.item_id),
        siteColumn(need.site_location_id),
        quantity('Required', need.required_qty, baseUnit(need.item_id)),
        date('Need date', need.need_date),
      ],
      'Required',
      'Need date',
      dateText(need.need_date),
    )
  const stock = inventory.get(id)
  const supply = plan.supplies.get(id)
  const lot = lots.get(stock?.lot_id ?? supply?.lot_id ?? '')
  const item = stock?.item_id ?? supply!.item_id!
  const fields = stock
    ? stockRow(stock).fields
    : [siteColumn(supply!.site_location_id)]
  if (!stock) {
    const assigned = plan.bySource.get(id) ?? []
    fields.push(quantity('Pegged quantity', sumPegs(assigned), baseUnit(item)))
  }
  const snapshot = date('Snapshot', runs.get(plan.runId)!.snapshot_at)
  return card(
    'Inventory',
    [
      itemColumn(item),
      ...fields,
      snapshot,
      date('Expires', lot?.expiration_at ?? null),
    ],
    stock ? 'Quantity' : 'Pegged quantity',
    lot?.expiration_at ? 'Expires' : 'Snapshot',
    stock
      ? shortId(stock.id)
      : lot
        ? shortId(lot.id)
        : locations.get(supply!.site_location_id!)!.number,
  )
}

// Engine quantities have up to six fractional digits. Sum before formatting.
export function sumPegs(links: Peg[]) {
  const total = links.reduce((total, { peg }) => {
    const [whole, fraction = ''] = peg.pegged_qty.split('.')
    return total + BigInt(whole + fraction.padEnd(6, '0'))
  }, 0n)
  const digits = String(total).padStart(7, '0')
  return digits.slice(0, -6) + '.' + digits.slice(-6)
}
export function trace(
  plan: Plan,
  root: DocumentRef,
  direction: TraceDirection,
) {
  const docs = new Map([[root.id, root]])
  const reached = new Set<Peg>()
  // Each direction starts again at the root. A supply does not bring in its
  // other demands, and a demand does not bring in its other supplies.
  function follow(from: 'source' | 'demand', to: 'source' | 'demand') {
    const visited = new Set([root.id])
    for (const id of visited) {
      for (const link of (from === 'source'
        ? plan.bySource
        : plan.byDemand
      ).get(id) ?? []) {
        reached.add(link)
        visited.add(link[to].id)
        docs.set(link[to].id, link[to])
      }
    }
  }
  if (direction !== 'Forward') follow('demand', 'source')
  if (direction !== 'Backward') follow('source', 'demand')
  const nodes = [...docs.values()].map((ref) => {
    const data = documentCard(plan, ref)
    const missing = (plan.byDocument.get(ref.id) ?? []).filter(
      (r) => Number(r.uncovered_qty) > 0,
    )
    for (const r of missing) {
      const field = quantity('Uncovered', r.uncovered_qty, baseUnit(r.item_id))
      data.summary.push(field)
      data.fields.push(
        field,
        reference('Uncovered item', itemColumn(r.item_id).to),
        date('Needed on', r.need_date),
      )
    }
    return { id: ref.id, label: data.title, data, fitContent: true }
  })
  const pairs = new Map<string, Peg[]>()
  for (const link of reached) {
    const key = link.source.id + '/' + link.demand.id
    const group = pairs.get(key) ?? []
    group.push(link)
    pairs.set(key, group)
  }
  const edges = [...pairs].map(([id, group]) => {
    const first = group[0]!
    const amount = quantityText(sumPegs(group), baseUnit(first.need.item_id))
    const label = [
      amount,
      group.some((l) => l.peg.late) && 'Late',
      group.some((l) => l.peg.pegging_type === 'hard') && 'Hard',
    ]
      .filter(Boolean)
      .join(' · ')
    return {
      id,
      label,
      source: { node: first.source.id },
      target: { node: first.demand.id },
      data: group,
    }
  })
  return { nodes, edges, links: [...reached] }
}
