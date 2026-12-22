import { HelpLink } from '../shared/workspace/Help'
import { createMemo, useContext } from 'solid-js'
import {
  type GanttDependency,
  type GanttInterval,
  type GanttRow,
} from '@wfe/components/gantt'
import { WorkspaceTimeline } from '../shared/workspace/timeline'
import {
  dateText,
  quantityText,
  shortId,
  words,
} from '../shared/planning/format'
import { href } from '../shared/planning/fields'
import { Detail, Navigation } from '../shared/planning/Presentation'
import { baseUnit, items } from '../shared/planning/references'
import {
  isFirm,
  proposalTarget,
  published,
  type Plan,
  type Proposal,
} from './plan'
import { proposalRow } from './rows'
import './timeline.css'

function midnight(day: string, next = false) {
  const date = new Date(day + 'T00:00:00Z')
  if (next) date.setUTCDate(date.getUTCDate() + 1)
  return date
}
function timeline(plan: Plan) {
  const groups = new Map<string, GanttRow>()
  const rows: GanttRow[] = []
  const intervals: GanttInterval[] = []
  const owners = new Map<string, Proposal>()
  const dependencies = new Map<string, GanttDependency>()
  const orders = [...plan.proposals.values()].sort(
    (a, b) =>
      items
        .get(a.item_id)!
        .number.localeCompare(items.get(b.item_id)!.number) ||
      a.release_date.localeCompare(b.release_date),
  )
  for (const o of orders) {
    const item = items.get(o.item_id)!
    groups.set(item.id, { id: item.id, label: item.number + ' · ' + item.name })
    const type = isFirm(o) ? 'Firm ' + o.order_type : words(o.order_type)
    const label = type + ' · ' + shortId(o.id)
    rows.push({ id: o.id, parentId: item.id, label })
    function add(id: string, label: string, start: Date, end: Date) {
      intervals.push({ id, rowId: o.id, label, start, end, dateOnly: true })
      owners.set(id, o)
    }
    const received = midnight(o.receipt_date, true)
    add(o.id, label, midnight(o.release_date), received)
    if (o.available_date > o.receipt_date)
      add(
        o.id + '/receiving',
        'Receiving',
        received,
        midnight(o.available_date, true),
      )
    if (
      !isFirm(o) &&
      o.projected_available_date &&
      o.projected_available_date > o.available_date
    ) {
      const late = midnight(o.projected_available_date)
      add(
        o.id + '/late',
        'Late · ' + dateText(o.projected_available_date),
        late,
        late,
      )
    }
  }
  for (const { source, demand } of plan.links) {
    if (!owners.has(source.id) || !owners.has(demand.id)) continue
    const from = owners.has(source.id + '/receiving')
      ? source.id + '/receiving'
      : source.id
    const id = from + '/' + demand.id
    dependencies.set(id, { id, from, to: demand.id })
  }
  return {
    rows: [...groups.values(), ...rows],
    groups: [...groups.keys()],
    intervals,
    owners,
    dependencies: [...dependencies.values()],
    range: {
      start: new Date(Math.min(...intervals.map((i) => +i.start))),
      end: new Date(
        Math.max(
          ...intervals.map((i) =>
            i.start === i.end
              ? +midnight(i.end.toISOString().slice(0, 10), true)
              : +i.end,
          ),
        ),
      ),
    },
  }
}
export function Timeline(props: { plan: Plan }) {
  const model = createMemo(() => timeline(props.plan))
  const navigate = useContext(Navigation)
  function to(order: Proposal) {
    return {
      ...proposalTarget(order),
      run: props.plan.runId === published ? undefined : props.plan.runId,
    }
  }
  function detail(order: Proposal) {
    return proposalRow(order)
      .fields.filter((field) => !field.hidden)
      .map((field) =>
        field.label === 'ID' ? { ...field, to: to(order) } : field,
      )
  }
  return (
    <WorkspaceTimeline
      label="Timeline"
      compactBars
      resultsHeaderAction={<HelpLink title="Timeline" to="planning#timeline" />}
      rowHeading="Item and order"
      model={model()}
      timeZone="UTC"
      formatTime={(date) => dateText(date.toISOString().slice(0, 10))}
      renderInterval={(interval, order) =>
        interval.id === interval.rowId
          ? quantityText(order.quantity, baseUnit(order.item_id))
          : interval.label
      }
      tooltip={(order) => <Detail fields={detail(order)} links />}
      onActivate={(order) => navigate(href(to(order)))}
    />
  )
}
