import { createSignal } from 'solid-js'
import { createAgentRegistry } from '@wfe/agent'
import { ScreenView } from '@wfe/generator/screen'
import type {
  ScreenBindingCatalog,
  ScreenDocument,
} from '@wfe/generator/screen'
import { DashboardPanel, DashboardShell } from '@wfe/components/layout'

const document = {
  version: 1,
  id: 'project',
  form: {
    source: 'project',
    fields: [{ name: 'title', label: 'Name', type: 'text', required: true }],
    actions: [{ name: 'save', label: 'Save project', binding: 'saveProject' }],
  },
} as const satisfies ScreenDocument

export function ScreenApp() {
  const [saved, setSaved] = createSignal('')
  const catalog = {
    fieldTypes: ['text'],
    sources: {
      project: {
        fields: { title: { type: 'text', value: 'From the catalog' } },
      },
    },
    actions: {
      saveProject: {
        kind: 'submit',
        run(values) {
          setSaved(String(values.title))
          return { ok: true }
        },
      },
    },
  } satisfies ScreenBindingCatalog
  const registry = createAgentRegistry()
  return (
    <DashboardShell title="JSON screen">
      <DashboardPanel title="Project">
        <ScreenView
          document={document}
          catalog={catalog}
          agent={{ registry }}
        />
        <output aria-label="Saved project">{saved()}</output>
      </DashboardPanel>
    </DashboardShell>
  )
}
