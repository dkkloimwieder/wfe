import { createSignal, For, Show, untrack } from 'solid-js'
import { createAgentRegistry } from '@wfe/agent'
import { Button, InlineAlert } from '@wfe/components'
import { DashboardGrid, DashboardPanel } from '@wfe/components/layout'
import { ScreenView } from '@wfe/generator/screen'
import type { ScreenBindingCatalog, ScreenError } from '@wfe/generator/screen'
import { AgentConsole } from '../shared/agent/AgentConsole'

export type CreateCatalog = (
  report: (message: string) => void,
) => ScreenBindingCatalog

const screens = import.meta.glob<unknown>('./screens/*.json', {
  eager: true,
  import: 'default',
})
const catalogs = import.meta.glob<CreateCatalog>('./bindings/*.ts', {
  eager: true,
  import: 'default',
})

function localFile<T>(
  files: Record<string, T>,
  directory: string,
  name: string,
  extension: string,
) {
  if (name.length > 64 || !/^[A-Za-z0-9][A-Za-z0-9_-]*$/.test(name)) return
  const path = `./${directory}/${name}.${extension}`
  return Object.hasOwn(files, path) ? { value: files[path]! } : undefined
}

export function Preview(props: {
  screen: string
  bindings: string
  console: boolean
  onToggleConsole: () => void
}) {
  const entry = () => {
    const screen = localFile(screens, 'screens', props.screen, 'json')
    const catalog = localFile(catalogs, 'bindings', props.bindings, 'ts')
    return (
      screen &&
      catalog && { document: screen.value, createCatalog: catalog.value }
    )
  }
  return (
    <Show
      keyed
      when={entry()}
      fallback={
        <InlineAlert tone="error" announce="assertive">
          Screen file or binding catalog is unavailable.
        </InlineAlert>
      }
    >
      {(selected) => (
        <PreviewScreen
          {...selected}
          console={props.console}
          onToggleConsole={props.onToggleConsole}
        />
      )}
    </Show>
  )
}

function ValidationReport(props: { errors: readonly ScreenError[] }) {
  return (
    <InlineAlert tone="error" announce="assertive">
      <div>This screen could not be displayed.</div>
      <ul>
        <For each={props.errors}>
          {(error) => (
            <li>
              <code>{error.path || '(root)'}</code> [{error.code}]{' '}
              {error.message}
            </li>
          )}
        </For>
      </ul>
    </InlineAlert>
  )
}

function PreviewScreen(props: {
  document: unknown
  createCatalog: CreateCatalog
  console: boolean
  onToggleConsole: () => void
}) {
  const [message, setMessage] = createSignal('')
  const registry = createAgentRegistry({ journalLimit: 12 })
  const catalog = untrack(() => props.createCatalog(setMessage))
  return (
    <DashboardGrid
      columns={{ narrow: 1, medium: 1, wide: props.console ? 2 : 1 }}
      gap="layout"
    >
      <DashboardPanel
        headerEnd={
          <Button
            aria-expanded={props.console ? 'true' : 'false'}
            onClick={props.onToggleConsole}
          >
            {props.console ? 'Hide agent console' : 'Show agent console'}
          </Button>
        }
      >
        <ScreenView
          document={props.document}
          catalog={catalog}
          fallback={ValidationReport}
          agent={props.console ? { registry } : undefined}
        />
        <output aria-label="Project status">{message()}</output>
      </DashboardPanel>
      <Show when={props.console}>
        <AgentConsole registry={registry} />
      </Show>
    </DashboardGrid>
  )
}
