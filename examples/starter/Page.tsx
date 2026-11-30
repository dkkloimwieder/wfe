import { createSignal } from 'solid-js'
import { Button, Field, FormGrid, Input, Label } from '@wfe/components'
import { DashboardPanel } from '@wfe/components/layout'

export function Page() {
  const [title, setTitle] = createSignal('')
  const [draft, setDraft] = createSignal('')
  return (
    <DashboardPanel title="Project draft">
      <FormGrid
        as="form"
        onSubmit={(event) => {
          event.preventDefault()
          setDraft(title())
        }}
        footer={
          <Button type="submit" tone="primary">
            Save draft
          </Button>
        }
      >
        <Field required>
          <Label>Project title</Label>
          <Input value={title()} onValueChange={setTitle} />
        </Field>
      </FormGrid>
      <output aria-label="Draft title">{draft()}</output>
    </DashboardPanel>
  )
}
