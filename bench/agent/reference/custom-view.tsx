import { createSignal } from 'solid-js'
import { Button } from '@wfe/components/fields'
import { ScreenView } from '@wfe/generator/screen'
import type {
  ScreenBindingCatalog,
  ScreenDocument,
} from '@wfe/generator/screen'

function StatusView() {
  const [status, setStatus] = createSignal('')
  return (
    <>
      <Button onClick={() => setStatus('Ready')}>Show status</Button>
      <output aria-label="View status">{status()}</output>
    </>
  )
}

const document = {
  version: 1,
  id: 'project',
  form: {
    source: 'project',
    fields: [{ name: 'name', type: 'text', label: 'Project name' }],
    actions: [],
  },
  view: 'status',
} as const satisfies ScreenDocument

const catalog = {
  fieldTypes: ['text'],
  sources: { project: { fields: { name: { type: 'text', value: 'North' } } } },
  views: { status: StatusView },
} satisfies ScreenBindingCatalog

export default function CustomView() {
  return <ScreenView document={document} catalog={catalog} />
}
