import { createSignal, OBSERVE } from 'solid-js'
import {
  createComponent,
  generateHydrationScript,
  hydrate,
  isServer,
  renderToString,
} from '@solidjs/web'
import { Button, Input, Textarea } from '@wfe/components'

function App() {
  const [notes, setNotes] = createSignal('Current')
  return [
    createComponent(Input, { id: 'node-input', 'aria-label': 'Name' }),
    createComponent(Textarea, {
      'aria-label': 'Notes',
      get value() {
        return notes()
      },
    }),
    createComponent(Button, {
      children: 'Update notes',
      onClick: () => setNotes('Updated'),
    }),
  ]
}

const view = () => createComponent(App, {})

if (isServer) {
  const markup = renderToString(view, { noScripts: true })
  if (/<script\b/.test(markup)) throw new Error('Expected script-free markup')
  process.stdout.write(
    `${generateHydrationScript()}<div id="app">${markup}</div>`,
  )
} else {
  const diagnostics = OBSERVE.diagnostics.capture()
  hydrate(view, globalThis.document.getElementById('app'))
  globalThis.readNodeHydrationDiagnostics = () => diagnostics.stop()
}
