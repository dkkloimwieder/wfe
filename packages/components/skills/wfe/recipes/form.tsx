import { createSignal, Show } from 'solid-js'
import { Button, Field, FieldError, Input, Label } from '@wfe/components/fields'
import { InlineAlert } from '@wfe/components/display'
import { FormActions, FormGrid } from '@wfe/components'
import { createForm } from '@wfe/form'

const initial = { title: '' }

export function FormRecipe() {
  const [values, setValues] = createSignal<Readonly<typeof initial>>(initial)
  const [saved, setSaved] = createSignal('')
  const [notice, setNotice] = createSignal('')
  const form = createForm({
    values,
    defaults: () => initial,
    onValuesChange(next) {
      const rejected = next.title.trim().toLowerCase() === 'reserved'
      setNotice(rejected ? 'That title is reserved.' : '')
      if (!rejected) setValues(next)
    },
    validate: (draft) => ({
      fields: { title: draft.title.trim() ? undefined : 'Enter a title.' },
    }),
    async onSubmit(draft, { signal }) {
      // This delay stands in for the application service.
      await new Promise((resolve) => setTimeout(resolve, 700))
      if (signal.aborted) return { ok: false, errors: {} }
      if (draft.title === 'Offline')
        return {
          ok: false,
          errors: { form: 'Save failed. Edit the title and retry.' },
        }
      setSaved(draft.title)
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
      <Field required invalid={Boolean(form.errors.fields?.title)}>
        <Label>Project title</Label>
        <Input
          value={form.values.title}
          onValueChange={(value) => form.setValue('title', value)}
          readonly={form.pending}
        />
        <Show when={form.errors.fields?.title}>
          <FieldError>{form.errors.fields?.title}</FieldError>
        </Show>
      </Field>
      <Show when={notice()}>
        <InlineAlert tone="warning" announce="polite">
          {notice()}
        </InlineAlert>
      </Show>
      <Show when={form.errors.form}>
        <InlineAlert tone="error" announce="assertive">
          {form.errors.form}
        </InlineAlert>
      </Show>
      <output aria-label="Saved title">{saved()}</output>
      <FormActions>
        <Button type="submit" tone="primary" disabled={form.pending}>
          {form.pending ? 'Saving…' : 'Save project'}
        </Button>
      </FormActions>
    </FormGrid>
  )
}
