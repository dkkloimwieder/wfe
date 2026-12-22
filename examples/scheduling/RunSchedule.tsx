import { createSignal, onSettled, Show } from 'solid-js'
import { Button, Field, Label } from '@wfe/components/fields'
import { SelectField } from '@wfe/components/select'
import { Dialog } from '@wfe/components/dialog'
import { FormActions, FormGrid } from '@wfe/components/form-layout'
import {
  ActionDialog,
  Check,
  Errors,
  RunForm,
} from '../shared/planning/Actions'
import { loadMrp } from '../shared/planning/data'
import type { MrpRun } from '../shared/planning/types'

export function RunSchedule() {
  return (
    <ActionDialog label="Run schedule">
      {(action) => {
        const [published, setPublished] = createSignal<MrpRun | null>()
        const [capacity, setCapacity] = createSignal('finite')
        const [material, setMaterial] = createSignal(true)
        const [policy, setPolicy] = createSignal('due_date')
        const [failFast, setFailFast] = createSignal(false)
        const [simulation, setSimulation] = createSignal(false)
        const infinite = () => capacity() === 'infinite'
        function load() {
          void action.perform(
            () => loadMrp(),
            (data) => {
              const id = data.mrp_planning_control[0]?.authoritative_run_id
              setPublished(data.mrp_run.find((run) => run.id === id) ?? null)
            },
          )
        }
        onSettled(load)
        return (
          <Show
            when={published()}
            fallback={
              <FormGrid>
                <Errors error={action.error()} />
                <Show
                  when={!action.error()}
                  fallback={<Button onClick={load}>Retry</Button>}
                >
                  <div role="status">
                    {published() === null
                      ? 'No published MRP run. Run MRP first.'
                      : 'Loading MRP settings…'}
                  </div>
                </Show>
                <FormActions
                  primary={{ children: 'Run schedule', disabled: true }}
                >
                  <Dialog.CloseButton aria-label="Cancel">
                    Cancel
                  </Dialog.CloseButton>
                </FormActions>
              </FormGrid>
            }
          >
            {(run) => (
              <RunForm
                label="Run schedule"
                path="scheduling/run"
                snapshot={run().snapshot_at}
                days={run().display_horizon_days}
                action={action}
                options={() => ({
                  capacity_mode: capacity(),
                  material_mode: material() ? 'on' : 'off',
                  priority_policy: policy(),
                  fail_fast: failFast(),
                  simulation: infinite() || simulation(),
                })}
              >
                <Field>
                  <Label>Capacity</Label>
                  <SelectField
                    label="Capacity"
                    choices={[
                      { value: 'finite', label: 'Finite' },
                      { value: 'infinite', label: 'Infinite' },
                    ]}
                    value={capacity()}
                    onValueChange={setCapacity}
                  />
                </Field>
                <Field>
                  <Label>Priority policy</Label>
                  <SelectField
                    label="Priority policy"
                    choices={[
                      { value: 'due_date', label: 'Due date' },
                      {
                        value: 'priority_due_date',
                        label: 'Priority then due date',
                      },
                      { value: 'critical_ratio', label: 'Critical ratio' },
                    ]}
                    value={policy()}
                    onValueChange={setPolicy}
                  />
                </Field>
                <Check
                  label="Material checks"
                  value={material()}
                  change={setMaterial}
                />
                <Check
                  label="Fail fast"
                  value={failFast()}
                  change={setFailFast}
                />
                <Check
                  label="Simulation"
                  value={infinite() || simulation()}
                  disabled={infinite()}
                  change={setSimulation}
                />
              </RunForm>
            )}
          </Show>
        )
      }}
    </ActionDialog>
  )
}
