import { createSignal } from 'solid-js'
import { SwitchField } from '@wfe/components'

export default function ActiveProject() {
  const [active, setActive] = createSignal(false)
  return (
    <>
      <SwitchField
        label="Active"
        checked={active()}
        onCheckedChange={setActive}
      />
      <output aria-label="Project status">
        {active() ? 'Active' : 'Inactive'}
      </output>
    </>
  )
}
