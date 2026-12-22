import { createSignal, For, Show } from 'solid-js'
import { z } from 'zod'
import { Sheet } from '@wfe/components/sheet'
import { Button, Field, Input, Label } from '@wfe/components/fields'
import { DatePicker } from '@wfe/components/calendar'
import { EmptyState } from '@wfe/components/display'
import { FormGrid, FormActions } from '@wfe/components/form-layout'
import { SelectField } from '@wfe/components/select'
import { createAction, request, send } from '../shared/planning/api'
import { CountList, Integer, Errors, submit } from '../shared/planning/Actions'
import { PlanningPane } from '../shared/planning/Presentation'
import { sites } from '../shared/planning/references'
import { dateText } from '../shared/planning/format'
import { live } from '../shared/planning/data'

export function EmptyItems() {
  const action = createAction()
  function load() {
    void action.perform(
      async () => {
        const response = await request('demo/catalog')
        return request('import', await response.json())
      },
      () => location.reload(),
    )
  }
  return (
    <PlanningPane title="Items" help="setup#items">
      <EmptyState>
        <div>No items found.</div>
        <Errors error={action.error()} />
        <Button disabled={action.busy()} onClick={load}>
          {action.busy() ? 'Loading catalog…' : 'Load demo catalog'}
        </Button>
      </EmptyState>
    </PlanningPane>
  )
}
const fields = [
  ['sales_days', 'Sales days', 180],
  ['orders', 'Orders', 50],
  ['lines_per_order', 'Lines per order', 1],
  ['items', 'Items', 5],
  ['min_levels', 'Minimum levels', 1],
  ['min_qty', 'Minimum quantity', 1],
  ['max_qty', 'Maximum quantity', 10],
  ['forecast_weeks', 'Forecast weeks', 12],
  ['forecast_percent', 'Forecast percent', 100],
  ['seed', 'Seed', 1],
] as const
const demand = z.looseObject({
  sales_order: z.array(z.looseObject({ status: z.string() })),
  sales_order_line: z.array(z.unknown()),
  demand_forecast: z.array(z.unknown()).optional(),
})
export function GenerateDemand() {
  const [open, setOpen] = createSignal(false)
  const [site, setSite] = createSignal(sites[0]?.value ?? '')
  const [start, setStart] = createSignal<string | undefined>(
    dateText(new Date().toISOString()).slice(0, 10).replaceAll('/', '-'),
  )
  const [scenario, setScenario] = createSignal('baseline')
  const [prefix, setPrefix] = createSignal('DEMO')
  const [values, setValues] = createSignal<Record<string, number | undefined>>(
    Object.fromEntries(fields.map(([key, , initial]) => [key, initial])),
  )
  const [preview, setPreview] = createSignal<z.infer<typeof demand>>()
  const action = createAction()
  function generate() {
    void action.perform(
      () =>
        send(
          'demo/demand',
          {
            site: site(),
            start_date: start(),
            scenario: scenario(),
            prefix: prefix(),
            ...values(),
          },
          demand,
        ),
      (data) => setPreview(data),
    )
  }
  function load() {
    void action.perform(
      () => request('import', preview()),
      () => location.reload(),
    )
  }
  return (
    <Show when={live}>
      <Sheet
        open={open()}
        onOpenChange={(next) => {
          if (!action.busy()) {
            setOpen(next)
            action.clear()
            setPreview(undefined)
          }
        }}
      >
        <Sheet.Trigger>Generate demand</Sheet.Trigger>
        <Sheet.Portal>
          <Sheet.Overlay />
          <Sheet.Content size="wide">
            <Sheet.Title>Generate demand</Sheet.Title>
            <Sheet.Description>
              Review the orders and forecasts before you load them.
            </Sheet.Description>
            <Show
              when={sites.length}
              fallback={
                <FormGrid>
                  Load the demo catalog from Items first.
                  <Sheet.CloseButton>Close</Sheet.CloseButton>
                </FormGrid>
              }
            >
              <Show
                when={preview()}
                fallback={
                  <form ref={submit(generate)}>
                    <FormGrid>
                      <FormGrid columns={2}>
                        <Field>
                          <Label>Site</Label>
                          <SelectField
                            label="Site"
                            value={site()}
                            choices={sites}
                            onValueChange={setSite}
                          />
                        </Field>
                        <Field>
                          <Label>Start date</Label>
                          <DatePicker
                            label="Start date"
                            required
                            dateFormat="yyyy/MM/dd"
                            value={start()}
                            onValueChange={setStart}
                          />
                        </Field>
                        <For each={fields}>
                          {([key, label]) => (
                            <Integer
                              label={label}
                              value={values()[key]}
                              min={
                                key.startsWith('forecast') || key === 'seed'
                                  ? 0
                                  : 1
                              }
                              change={(v) =>
                                setValues((prev) => ({ ...prev, [key]: v }))
                              }
                            />
                          )}
                        </For>
                        <Field>
                          <Label>Scenario</Label>
                          <Input
                            required
                            value={scenario()}
                            onValueChange={setScenario}
                          />
                        </Field>
                        <Field>
                          <Label>Prefix</Label>
                          <Input
                            required
                            value={prefix()}
                            onValueChange={setPrefix}
                          />
                        </Field>
                      </FormGrid>
                      <Errors error={action.error()} />
                      <FormActions
                        primary={{
                          type: 'submit',
                          children: 'Preview',
                          disabled: action.busy(),
                        }}
                      >
                        <Sheet.CloseButton
                          aria-label="Cancel"
                          disabled={action.busy()}
                        >
                          Cancel
                        </Sheet.CloseButton>
                      </FormActions>
                    </FormGrid>
                  </form>
                }
              >
                {(doc) => {
                  const closed = () =>
                    doc().sales_order.filter((o) => o.status === 'closed')
                      .length
                  return (
                    <FormGrid>
                      <CountList
                        status="Preview"
                        counts={{
                          'New or updated orders':
                            doc().sales_order.length - closed(),
                          Lines: doc().sales_order_line.length,
                          'Closed orders': closed(),
                          'Forecast rows': doc().demand_forecast?.length ?? 0,
                        }}
                      />
                      <Errors error={action.error()} />
                      <FormActions
                        primary={{
                          children: 'Load',
                          disabled: action.busy(),
                          onClick: load,
                        }}
                      >
                        <Button
                          disabled={action.busy()}
                          onClick={() => {
                            action.clear()
                            setPreview(undefined)
                          }}
                        >
                          Back
                        </Button>
                      </FormActions>
                    </FormGrid>
                  )
                }}
              </Show>
            </Show>
          </Sheet.Content>
        </Sheet.Portal>
      </Sheet>
    </Show>
  )
}
