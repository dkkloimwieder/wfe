import { createSignal } from 'solid-js'
import { Field, Label, NativeSelect } from '@wfe/components/fields'

export default function BillingPlan() {
  const [plan, setPlan] = createSignal<'team' | 'individual'>('team')
  return (
    <>
      <Field>
        <Label>Billing plan</Label>
        <NativeSelect
          value={plan()}
          onValueChange={(next) => {
            if (next === 'team' || next === 'individual') setPlan(next)
          }}
        >
          <option value="team">Team</option>
          <option value="individual">Individual</option>
        </NativeSelect>
      </Field>
      <output aria-label="Selected plan">
        {plan() === 'team' ? 'Team' : 'Individual'}
      </output>
    </>
  )
}
