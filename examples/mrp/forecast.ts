import { createMemo, createSignal, latest, onCleanup } from 'solid-js'
import { createUndoStack } from '@wfe/components'
import type { TableRangeEditRequest } from '@wfe/components/table'
import { catalog, items, ops, sites, unit } from '../shared/planning/references'
import { createAction, request } from '../shared/planning/api'

export type Line = { item: string; uom: string; cells: Map<string, string> }
type Sheet = { scenario: string; rows: Map<string, Line>; days: string[] }
const pool = catalog.demand_pool.find((p) => p.is_default)
const records = ops.demand_forecast.filter((r) => r.demand_pool_id === pool?.id)
let unsaved: (() => boolean) | undefined
export function canLeaveForecast() {
  return !unsaved?.() || window.confirm('Discard unsaved forecast changes?')
}
export const scenarios = [
  ...new Set(['baseline', ...records.map((r) => r.scenario)]),
]
export const query = (site: string, scenario: string) =>
  new URLSearchParams({ site, scenario }).toString()
function read(site: string, scenario: string): Sheet {
  const rows = new Map<string, Line>()
  const dates = new Set<string>()
  const id = catalog.location.find((l) => l.number === site)?.id
  for (const r of records) {
    if (r.site_location_id !== id || r.scenario !== scenario) continue
    const item = items.get(r.item_id)!.number
    const row = rows.get(item) ?? {
      item,
      uom: unit(r.uom_id),
      cells: new Map<string, string>(),
    }
    row.cells.set(r.bucket_date, r.quantity)
    rows.set(item, row)
    dates.add(r.bucket_date)
  }
  return { scenario, rows, days: [...dates].sort() }
}
function changes(sheet: Sheet, initial: Sheet, site: string) {
  const result = []
  for (const row of sheet.rows.values()) {
    const original =
      sheet.scenario === initial.scenario
        ? initial.rows.get(row.item)
        : undefined
    for (const bucket_date of sheet.days) {
      const quantity = row.cells.get(bucket_date)
      if (quantity === undefined) continue
      if (original?.cells.get(bucket_date) === quantity) continue
      result.push({
        item: row.item,
        site_location: site,
        demand_pool: pool?.number,
        bucket_date,
        quantity,
        uom: row.uom,
        scenario: sheet.scenario,
      })
    }
  }
  return result
}
export function createForecast() {
  const url = new URL(location.href)
  const site =
    sites.find((s) => s.value === url.searchParams.get('site'))?.value ??
    sites[0]?.value ??
    ''
  const scenario =
    scenarios.find((s) => s === url.searchParams.get('scenario')) ?? 'baseline'
  const initial = read(site, scenario)
  const [sheet, setSheet] = createSignal(initial)
  const save = createAction()
  const edits = createMemo(() => changes(sheet(), initial, site))
  const dirty = () => edits().length > 0
  const undo = createUndoStack<Sheet>({
    apply(next) {
      if (save.busy()) return false
      save.clear()
      setSheet(next)
      return true
    },
  })
  function update(next: Sheet) {
    if (save.busy()) return
    save.clear()
    undo.record(latest(sheet), next)
    setSheet(next)
  }
  function edit(batch: TableRangeEditRequest) {
    const current = latest(sheet)
    const rows = new Map(current.rows)
    for (const { row, column, value } of batch.changes) {
      const line = rows.get(row)
      if (!line) continue
      const cells = new Map(line.cells)
      cells.set(column, value.trim() || '0')
      rows.set(row, { ...line, cells })
    }
    update({ ...current, rows })
  }
  function addItem(id: string) {
    const item = items.get(id)!
    const current = latest(sheet)
    const rows = new Map(current.rows)
    rows.set(item.number, {
      item: item.number,
      uom: unit(item.stock_uom_id),
      cells: new Map(),
    })
    update({ ...current, rows })
  }
  function addWeek(day: string) {
    const current = latest(sheet)
    update({ ...current, days: [...current.days, day].sort() })
  }
  function copy(name: string) {
    update({ ...latest(sheet), scenario: name })
  }
  let saved = false
  unsaved = () => !saved && dirty()
  onCleanup(() => {
    unsaved = undefined
  })
  function leave(event: BeforeUnloadEvent) {
    if (unsaved?.()) {
      event.preventDefault()
      event.returnValue = true
    }
  }
  window.addEventListener('beforeunload', leave)
  onCleanup(() => window.removeEventListener('beforeunload', leave))
  const notice = url.searchParams.has('saved')
  if (notice) {
    url.searchParams.delete('saved')
    history.replaceState(history.state, '', url)
  }
  function reload() {
    saved = true
    location.replace('/forecasts?' + query(site, sheet().scenario) + '&saved')
  }
  function submit() {
    void save.perform(
      () => request('import', { demand_forecast: edits() }),
      reload,
    )
  }
  const rejected = createMemo(() => {
    const cells = new Map<string, string>()
    for (const error of save.error()?.rows ?? []) {
      const cell = error.row === undefined ? undefined : edits()[error.row]
      if (cell) cells.set(cell.item + '/' + cell.bucket_date, error.message)
    }
    return cells
  })
  return {
    site,
    sheet,
    edit,
    undo,
    dirty,
    addItem,
    addWeek,
    copy,
    submit,
    save,
    rejected,
    notice,
    reload,
    available: Boolean(pool && site),
  }
}
export type Forecast = ReturnType<typeof createForecast>
