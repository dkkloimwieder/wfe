import { createSignal, Show } from 'solid-js'
import { FormActions, FormGrid } from '@wfe/components'
import { Button, Field, FieldError, Input, Label } from '@wfe/components/fields'
import { createForm } from '@wfe/form'

const initial = { name: '' }

export default function RequiredName() {
  const [values, setValues] = createSignal<Readonly<typeof initial>>(initial)
  const [saved, setSaved] = createSignal('')
  const form = createForm({
    values,
    defaults: () => initial,
    onValuesChange: setValues,
    validate: ({ name }) => ({
      fields: name.trim() ? {} : { name: 'Enter a project name.' },
    }),
    onSubmit({ name }) {
      setSaved(name)
      return { ok: true }
    },
  })
  return (
    <FormGrid
      as="form"
      novalidate
      onSubmit={(event) => {
        event.preventDefault()
        void form.submit()
      }}
    >
      <Field required invalid={Boolean(form.errors.fields?.name)}>
        <Label>Project name</Label>
        <Input
          value={form.values.name}
          onValueChange={(next) => form.setValue('name', next)}
        />
        <Show when={form.errors.fields?.name}>
          <FieldError>{form.errors.fields?.name}</FieldError>
        </Show>
      </Field>
      <output aria-label="Saved project">{saved()}</output>
      <FormActions>
        <Button type="submit">Save project</Button>
      </FormActions>
    </FormGrid>
  )
}
