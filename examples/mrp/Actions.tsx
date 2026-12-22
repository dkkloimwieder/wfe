import { createSignal, Show } from 'solid-js'
import { DetailList, type DetailLine } from '../shared/workspace/DetailList'
import { z } from 'zod'
import { AlertDialog } from '@wfe/components/alert-dialog'
import { Button, Field, Label } from '@wfe/components/fields'
import { FormActions, FormGrid } from '@wfe/components/form-layout'
import { SelectField } from '@wfe/components/select'
import {
  ActionDialog,
  Check,
  Errors,
  RunForm,
} from '../shared/planning/Actions'
import { createAction, send } from '../shared/planning/api'
import { live } from '../shared/planning/data'
import { dateText, quantityText } from '../shared/planning/format'
import { baseUnit, items, ops } from '../shared/planning/references'
import { choices } from '../shared/workspace/values'
import {
  firmByProposal,
  frozen,
  isFirm,
  published,
  type Proposal,
} from './plan'

export function RunMrp() {
  return (
    <ActionDialog label="Run MRP">
      {(action) => {
        const [scenario, setScenario] = createSignal('baseline')
        const [simulation, setSimulation] = createSignal(false)
        return (
          <RunForm
            label="Run MRP"
            path="mrp/run"
            snapshot={new Date(
              Math.floor(Date.now() / 60000) * 60000,
            ).toISOString()}
            days={400}
            action={action}
            options={() => ({
              forecast_scenario: scenario(),
              simulation: simulation(),
            })}
          >
            <Field>
              <Label>Forecast scenario</Label>
              <SelectField
                label="Forecast scenario"
                choices={choices([
                  ...new Set([
                    'baseline',
                    ...ops.demand_forecast.map((f) => f.scenario),
                  ]),
                ])}
                value={scenario()}
                onValueChange={setScenario}
              />
            </Field>
            <Check
              label="Simulation"
              value={simulation()}
              change={setSimulation}
            />
          </RunForm>
        )
      }}
    </ActionDialog>
  )
}
const conversion = z.object({
  order_type: z.enum(['purchase', 'work', 'transfer']),
  order_id: z.string(),
  availability_change: z
    .object({ frozen_date: z.string(), operational_date: z.string() })
    .nullable(),
  fallback_assignments: z.array(
    z.object({
      firm_planned_order_line_id: z.string(),
      line_number: z.number(),
      operation_number: z.number(),
    }),
  ),
})
const documents = {
  work: ['Work order', 'work-orders'],
  purchase: ['Purchase order', 'purchase-orders'],
  transfer: ['Transfer', 'transfers'],
} as const
export function proposalAction(order: Proposal) {
  if (!live) return
  const fixed = isFirm(order)
  if (
    fixed
      ? order.status !== 'firmed'
      : order.mrp_run_id !== published || firmByProposal.has(order.id)
  )
    return
  const label = fixed ? 'Convert' : 'Firm'
  return () => {
    const [open, setOpen] = createSignal(false)
    const [result, setResult] = createSignal<z.infer<typeof conversion>>()
    const action = createAction()
    function details(): DetailLine[] {
      const converted = result()
      const lines: DetailLine[] = []
      if (converted)
        lines.push(
          { field: 'Status', text: 'Converted' },
          { field: 'Order type', text: documents[converted.order_type][0] },
        )
      lines.push(
        { field: 'Item', text: items.get(order.item_id)?.number },
        {
          field: 'Quantity',
          text: quantityText(order.quantity, baseUnit(order.item_id)),
        },
        { field: 'Release', text: dateText(order.release_date) },
        { field: 'Receipt', text: dateText(order.receipt_date) },
        { field: 'Available', text: dateText(order.available_date) },
      )
      if (converted) {
        const change = converted.availability_change
        lines.push({
          field: 'Availability',
          text: change
            ? 'Changed from ' +
              dateText(change.frozen_date) +
              ' to ' +
              dateText(change.operational_date)
            : 'Unchanged',
        })
        for (const a of converted.fallback_assignments) {
          const line = frozen.get(a.firm_planned_order_line_id)
          const item = line && items.get(line.item_id)?.number
          lines.push({
            field: 'Default assignment',
            text:
              (item ? item + ' on line ' : 'Line ') +
              a.line_number +
              ' went to operation ' +
              a.operation_number +
              '.',
          })
        }
      }
      return lines
    }
    function confirm() {
      if (fixed)
        void action.perform(
          () =>
            send(
              'mrp/firm-planned-order/' + order.id + '/convert',
              {},
              conversion,
            ),
          (r) => {
            setResult(r)
          },
        )
      else
        void action.perform(
          () =>
            send(
              'mrp/planned-order/' + order.id + '/firm',
              {},
              z.object({ id: z.string() }),
            ),
          (r) => location.assign('/firm-orders/' + r.id),
        )
    }
    return (
      <AlertDialog
        open={open()}
        onOpenChange={(next) => {
          if (action.busy()) return
          if (!next && result()) location.reload()
          else {
            action.clear()
            setOpen(next)
          }
        }}
      >
        <AlertDialog.Trigger>{label}</AlertDialog.Trigger>
        <AlertDialog.Portal>
          <AlertDialog.Overlay />
          <AlertDialog.Content>
            <AlertDialog.Title>{label} order</AlertDialog.Title>
            <FormGrid>
              <DetailList lines={details()} />
              <Errors error={action.error()} />
              <Show when={!fixed && action.error()?.status === 409}>
                <Button onClick={() => location.reload()}>Reload page</Button>
              </Show>
              <Show
                when={result()}
                fallback={
                  <FormActions
                    primary={{
                      children: label,
                      disabled: action.busy(),
                      onClick: confirm,
                    }}
                  >
                    <AlertDialog.Cancel disabled={action.busy()}>
                      Cancel
                    </AlertDialog.Cancel>
                  </FormActions>
                }
              >
                {(r) => (
                  <FormActions
                    primary={{
                      children: 'Open order',
                      onClick: () =>
                        location.assign(
                          '/' +
                            documents[r().order_type][1] +
                            '/' +
                            r().order_id,
                        ),
                    }}
                  >
                    <AlertDialog.Cancel>Close</AlertDialog.Cancel>
                  </FormActions>
                )}
              </Show>
            </FormGrid>
          </AlertDialog.Content>
        </AlertDialog.Portal>
      </AlertDialog>
    )
  }
}
