import './forecasts.css'
import { createMemo, Show } from 'solid-js'
import { Button } from '@wfe/components/fields'
import { Badge, EmptyState } from '@wfe/components/display'
import { nativeEvents } from '@wfe/components/events'
import {
  createTable,
  createTableSelection,
  createRangeEdits,
  Table,
  TableWorkspace,
} from '@wfe/components/table'
import { HelpLink } from '../shared/workspace/Help'
import { Errors } from '../shared/planning/Actions'
import { dateText } from '../shared/planning/format'
import { ForecastActions } from './ForecastActions'
import { createForecast, type Line } from './forecast'

export function Forecasts() {
  const grid = createForecast()
  const { sheet, undo } = grid
  const ids = createMemo(() => [...sheet().rows.keys()].sort())
  const table = createTable({
    source: { ids, get: (id) => sheet().rows.get(id) },
    get columns() {
      return [
        { id: 'item', header: 'Item', accessorKey: 'item' as const },
        { id: 'uom', header: 'Unit', accessorKey: 'uom' as const },
        ...sheet().days.map((day) => ({
          id: day,
          header: dateText(day),
          accessorFn: (row: Line) => row.cells.get(day) ?? '',
        })),
      ]
    },
  })
  const selection = createTableSelection({
    rows: ids,
    columns: () => sheet().days,
    getText: ({ row, column }) =>
      sheet().rows.get(row)?.cells.get(column) ?? '',
  })
  const edits = createRangeEdits({
    selection,
    canEdit: ({ column }) => !grid.save.busy() && sheet().days.includes(column),
    onChange: grid.edit,
  })
  return (
    <div
      style={{ height: '100%', 'min-height': 0 }}
      ref={nativeEvents({ keydown: (event) => undo.onKeyDown(event) })}
    >
      <TableWorkspace
        class="table-component forecast-grid"
        label="Forecasts"
        fill
        resultsHeader="Forecasts"
        resultsHeaderAction={
          <HelpLink title="Forecasts" to="demand#forecasts" />
        }
        toolbarLayout="nowrap"
        controlsEnabled={false}
        controls={null}
        controlsHeader={
          <Show when={grid.available}>
            <ForecastActions grid={grid} />
          </Show>
        }
        footerActions={
          <div class="ui-action-bar table-selection-actions">
            <Button
              disabled={!undo.canUndo() || grid.save.busy()}
              onClick={() => undo.undo()}
            >
              Undo
            </Button>
            <Button
              disabled={!undo.canRedo() || grid.save.busy()}
              onClick={() => undo.redo()}
            >
              Redo
            </Button>
          </div>
        }
      >
        <Show when={grid.notice && !grid.dirty()}>
          <p role="status" class="table-results-empty">
            Run MRP to plan the new forecast.
          </p>
        </Show>
        <Errors error={grid.save.error()} />
        <Show
          when={grid.available}
          fallback={
            <EmptyState>
              Load a catalog with a site and a default demand pool first.
            </EmptyState>
          }
        >
          <div
            class="table-scroll"
            role="region"
            aria-label="Forecast quantities"
          >
            <Table
              table={table}
              rangeEdits={edits}
              columnAlignment={Object.fromEntries(
                sheet().days.map((day) => [day, 'right' as const]),
              )}
              accessibleLabel="Forecasts"
              minWidth={18 + sheet().days.length * 9 + 'rem'}
              header={(col) => (
                <span class="column-title">
                  {String(col.columnDef?.header)}
                </span>
              )}
              renderCell={(cell) => {
                const error = () =>
                  grid.rejected().get(cell.row.id + '/' + cell.column.id)
                const text = () => String(cell.getValue() ?? '')
                return (
                  <Show when={error()} fallback={text()}>
                    {(reason) => (
                      <span aria-invalid="true" title={reason()}>
                        <Badge tone="error">{text()}</Badge>
                      </span>
                    )}
                  </Show>
                )
              }}
            />
            <Show when={!ids().length || !sheet().days.length}>
              <EmptyState>
                Add an item and a week to enter quantities.
              </EmptyState>
            </Show>
          </div>
        </Show>
      </TableWorkspace>
    </div>
  )
}
