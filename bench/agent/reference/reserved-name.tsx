import { createSignal } from 'solid-js'
import { Field, Input, Label } from '@wfe/components/fields'

export default function ReservedName() {
  const [name, setName] = createSignal('North')
  return (
    <>
      <Field>
        <Label>Project name</Label>
        <Input
          value={name()}
          onValueChange={(next) => {
            if (next !== 'Reserved') setName(next)
          }}
        />
      </Field>
      <output aria-label="Accepted name">{name()}</output>
    </>
  )
}
