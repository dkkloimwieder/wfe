import { createSignal } from 'solid-js'
import { Dialog, Input, Textarea } from '@wfe/components'

export function App() {
  const [value, setValue] = createSignal('Current')
  return (
    <main>
      <Input id="unnamed" />
      <Input id="also-unnamed" />
      <Textarea aria-label="Notes" value={value()} defaultValue="Initial" />
      <button onClick={() => setValue('Updated')}>Update notes</button>
      <Dialog open modal={false}>
        <Dialog.Content>Dialog without a title</Dialog.Content>
      </Dialog>
    </main>
  )
}
