import { loadCatalog } from './data'
import { formatDate } from '../issue-workflow/formatDate'
import { quantityLabel } from '../workspace/values'
import type {
  ItemPlanningPolicy,
  MrpPlannedOrder,
  MrpActionMessage,
} from './types'

export const planningMethods = {
  none: 'None',
  mrp: 'MRP',
  rop: 'Reorder point',
} satisfies Record<ItemPlanningPolicy['planning_method'], string>
export const lotRules = {
  l4l: 'Lot for lot',
  foq: 'Fixed order quantity',
  poq: 'Period order quantity',
  min_max: 'Minimum and maximum',
} satisfies Record<ItemPlanningPolicy['lot_sizing_rule'], string>
export const triggers = {
  mrp_shortage: 'Shortage',
  safety_stock_refill: 'Safety stock refill',
  rop_trigger: 'Reorder point trigger',
} satisfies Record<MrpPlannedOrder['trigger_type'], string>
export const actions = {
  shortage: 'Shortage',
  late_component: 'Late component',
  past_due_release: 'Past due release',
  engineering_hold: 'Engineering hold',
  blocked_allocation: 'Blocked allocation',
  dependency_cycle: 'Dependency cycle',
  reschedule_in: 'Reschedule in',
  reschedule_out: 'Reschedule out',
  excess_within_horizon: 'Excess within horizon',
  cancel: 'Cancel',
  decrease_qty: 'Decrease quantity',
  review_displaced_receipt: 'Review displaced receipt',
  expiring_stock: 'Expiring stock',
} satisfies Record<MrpActionMessage['action_type'], string>

export function words(code: string) {
  return code.charAt(0).toUpperCase() + code.slice(1).replaceAll('_', ' ')
}
export const shortId = (id: string) => id.slice(-8).toUpperCase()
export const proposalType = (firm: boolean) =>
  firm ? 'Firm order' : 'Planned order'
const planningZone = (await loadCatalog()).system_setting[0]!.timezone
export const dateText = (value: string, showZone = true, zone = planningZone) =>
  formatDate(value, showZone, zone)
export function duration(seconds: number) {
  const hours = Math.floor(seconds / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)
  return [hours && hours + ' h', (minutes || !hours) && minutes + ' min']
    .filter(Boolean)
    .join(' ')
}
export function decimalText(value: string) {
  return value.includes('.')
    ? value.replace(/0+$/, '').replace(/\.$/, '')
    : value
}
export const quantityText = (quantity: string, unit: string) =>
  quantityLabel({ quantity: decimalText(quantity), unit })
export function reasonText(
  reason: string,
  items: ReadonlyMap<string, { number: string }>,
  fallback: (id: string) => string = (id) => id,
) {
  return reason
    .replace(
      /\b[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}\b/gi,
      (id) => items.get(id)?.number ?? fallback(id),
    )
    .replace(/\b\d+\.\d+\b/g, decimalText)
}
export const weekdays = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
]
export function workingDays(mask: number) {
  return weekdays.filter((_, i) => mask & (1 << i)).join(', ')
}
