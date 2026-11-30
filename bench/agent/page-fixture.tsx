import { untrack } from 'solid-js'
import { render } from '@solidjs/web'
import { AgentApp } from '../../examples/generator/AgentApp'
import type { createAgentApplication } from '../../examples/generator/AgentApp'
import { ProjectFixtureFrame } from './frame'

type Application = ReturnType<typeof createAgentApplication>
type Draft = Application['form']['values']

export function mount(seed: Draft, root: HTMLElement) {
  let app: Application | undefined
  const dispose = render(
    () => (
      <ProjectFixtureFrame>
        <AgentApp
          seed={seed}
          ready={(value) => {
            app = value
          }}
        />
      </ProjectFixtureFrame>
    ),
    root,
  )
  if (!app) {
    dispose()
    throw new Error('The project fixture did not mount.')
  }
  const { form, registry, preview, saved, saveCount } = app
  return {
    dispose,
    registry,
    accepted: () =>
      untrack(() => ({
        draft: form.values,
        phase: form.phase,
        error: form.errors.fields?.name,
        saved: saved(),
        saveCount: saveCount(),
        preview: preview(),
      })),
  }
}
