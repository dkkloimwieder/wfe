import { createSignal } from 'solid-js'
import { Field, Label, Textarea } from '@wfe/components/fields'

export default function ProjectNotes() {
  const [notes, setNotes] = createSignal('')
  return (
    <>
      <Field>
        <Label>Project notes</Label>
        <Textarea value={notes()} onValueChange={setNotes} />
      </Field>
      <output aria-label="Character count">{notes().length}</output>
    </>
  )
}
