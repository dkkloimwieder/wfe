import { createSignal, untrack } from 'solid-js'
import { Button } from '@wfe/components'
import {
  DashboardGrid,
  DashboardPanel,
  DashboardShell,
} from '@wfe/components/layout'
import { createAgentRegistry } from '@wfe/agent'
import { createForm } from '@wfe/form'
import type { FormDescription } from '@wfe/generator'
import { AgentFormView } from '@wfe/generator/agent'
import { AgentConsole } from '../shared/agent/AgentConsole'

type Project = { name: string; active: boolean; password: string }
const initial: Project = { name: '', active: false, password: '' }
const description = {
  id: 'project',
  layout: { columns: 2 },
  fields: [
    {
      field: 'name',
      label: 'Project name',
      control: 'text',
      required: true,
      span: 'full',
    },
    { field: 'active', label: 'Active', control: 'switch' },
    { field: 'password', label: 'Project password', control: 'password' },
  ],
  submit: { id: 'save', label: 'Save project' },
  actions: [{ id: 'preview', label: 'Preview project' }],
} as const satisfies FormDescription<Project>

export function createAgentApplication(seed: Project = initial) {
  const registry = createAgentRegistry({ journalLimit: 12 })
  const [draft, setDraft] = createSignal<Project>(seed)
  const [saved, setSaved] = createSignal<Pick<Project, 'name' | 'active'>>()
  const [preview, setPreview] = createSignal('')
  const [saveCount, setSaveCount] = createSignal(0)
  const form = createForm({
    values: draft,
    defaults: () => seed,
    onValuesChange: setDraft,
    validate: (values) =>
      values.name.trim() ? {} : { fields: { name: 'Enter a project name.' } },
    onSubmit(values) {
      setSaved({ name: values.name, active: values.active })
      setSaveCount((count) => count + 1)
      return { ok: true }
    },
  })
  return {
    kind: 'agent' as const,
    form,
    registry,
    saved,
    saveCount,
    preview,
    showPreview: () => setPreview(draft().name),
    snapshot: () => ({ saved: saved(), registry: registry.snapshot() }),
  }
}

export function AgentApp(props: {
  seed?: Project
  ready?: (app: ReturnType<typeof createAgentApplication>) => void
}) {
  const app = createAgentApplication(untrack(() => props.seed))
  untrack(() => props.ready?.(app))
  return (
    <DashboardShell
      title="Project setup"
      headerActions={
        <Button onClick={() => app.form.reset()}>Reset draft</Button>
      }
    >
      <DashboardGrid columns={{ narrow: 1, medium: 1, wide: 2 }} gap="layout">
        <DashboardPanel role="region" title="Project">
          <AgentFormView
            description={description}
            registry={app.registry}
            bindings={{
              form: app.form,
              actions: { preview: { run: app.showPreview } },
            }}
          />
          <p>
            Preview{' '}
            <output aria-label="Project preview">{app.preview()}</output>
          </p>
          <p>
            Saved project{' '}
            <output aria-label="Saved project">
              {app.saved()
                ? `${app.saved()!.name} · ${app.saved()!.active ? 'Active' : 'Inactive'}`
                : 'None'}
            </output>
          </p>
        </DashboardPanel>
        <AgentConsole
          registry={app.registry}
          targetId="form/project/field/name"
        />
      </DashboardGrid>
    </DashboardShell>
  )
}
