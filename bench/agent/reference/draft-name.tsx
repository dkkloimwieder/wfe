import { createSignal } from 'solid-js'
import { Button, Field, Input, Label } from '@wfe/components/fields'

export default function DraftName() {
  const [draft, setDraft] = createSignal('')
  const [saved, setSaved] = createSignal('')
  return (
    <>
      <Field>
        <Label>Project name</Label>
        <Input value={draft()} onValueChange={setDraft} />
      </Field>
      <Button onClick={() => setSaved(draft())}>Save draft</Button>
      <output aria-label="Saved name">{saved()}</output>
    </>
  )
}
