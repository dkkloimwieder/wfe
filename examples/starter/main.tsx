import { createSignal, lazy, Loading, Show } from 'solid-js'
import { render } from '@solidjs/web'
import { Button, ButtonLink, InlineAlert } from '@wfe/components'
import { DashboardShell } from '@wfe/components/layout'
import { DefaultAppearance } from '../shared/appearance/DefaultAppearance'
import {
  defaults,
  galleryThemeOptions,
  layersForPreset,
} from '../shared/appearance/galleryConfig'
import { schemeMode, schemes } from '../shared/appearance/appearance'
import { DemoSchemePicker } from '../shared/settings/DemoSchemePicker'
import { DemoThemePicker } from '../shared/settings/DemoThemePicker'
import { useDemoAppearance } from '../shared/settings/demoAppearance'
import { Page } from './Page'
import { Preview } from './Preview'
import '@wfe/components/styles.css'
import '../shared/appearance/gallery-layout.css'
import '../shared/appearance/style.css'

const url = new URL(window.location.href)
const screen = url.searchParams.get('screen')
const recipe = url.searchParams.get('recipe')
const bindings = url.searchParams.get('bindings') ?? 'project'
const starterSchemes = schemes.filter(
  (choice) => schemeMode(choice) !== 'monochrome',
)

const FormRecipe = lazy(() =>
  import('../../packages/components/skills/wfe/recipes/form').then(
    ({ FormRecipe }) => ({ default: FormRecipe }),
  ),
)
const TableDetailRecipe = lazy(() =>
  import('../../packages/components/skills/wfe/recipes/table-detail').then(
    ({ TableDetailRecipe }) => ({ default: TableDetailRecipe }),
  ),
)

function App() {
  const appearance = useDemoAppearance()
  const [consoleOpen, setConsoleOpen] = createSignal(
    url.searchParams.get('agent') === '1',
  )
  const [appearanceOpen, setAppearanceOpen] = createSignal(false)
  const scheme = () => appearance.savedScheme() ?? 'system'
  const mode = () => appearance.resolveMode(scheme())
  const options = () => {
    const preset = appearance.preset()
    return galleryThemeOptions({
      ...defaults,
      preset,
      layers: layersForPreset(preset),
    })
  }
  function toggleConsole() {
    const next = !consoleOpen()
    const current = new URL(window.location.href)
    if (next) current.searchParams.set('agent', '1')
    else current.searchParams.delete('agent')
    window.history.replaceState(null, '', current)
    setConsoleOpen(next)
  }

  return (
    <DefaultAppearance
      class="gallery-shell"
      preset={appearance.preset()}
      mode={mode()}
      options={options()}
    >
      {recipe === 'table-detail' ? (
        <Loading>
          <TableDetailRecipe />
        </Loading>
      ) : (
        <DashboardShell
          title={screen === null ? 'Solid starter' : 'JSON preview'}
          headerActions={
            <>
              {screen === null ? (
                <ButtonLink
                  tone="primary"
                  href="?screen=project&bindings=project"
                >
                  JSON preview
                </ButtonLink>
              ) : (
                <ButtonLink tone="primary" href={url.pathname}>
                  Starter page
                </ButtonLink>
              )}
              <Button
                aria-expanded={appearanceOpen() ? 'true' : 'false'}
                aria-controls="starter-appearance"
                onClick={() => setAppearanceOpen((open) => !open)}
              >
                Appearance
              </Button>
            </>
          }
        >
          <section
            id="starter-appearance"
            class="gallery-appearance"
            aria-label="Appearance settings"
            hidden={!appearanceOpen()}
          >
            <Show when={appearanceOpen()}>
              <DemoThemePicker
                value={appearance.preset()}
                onChange={(value) => void appearance.savePreset(value)}
              />
              <div class="appearance-review">
                <div class="appearance-pickers">
                  <DemoSchemePicker
                    choices={starterSchemes}
                    value={starterSchemes.find(
                      (choice) => schemeMode(choice) === mode(),
                    )!}
                    system={scheme() === 'system'}
                    onSystem={() => void appearance.saveScheme('system')}
                    onChange={(value) => {
                      const choice = schemeMode(value)
                      if (choice === 'light' || choice === 'dark')
                        void appearance.saveScheme(choice)
                    }}
                  />
                </div>
              </div>
              <Show when={appearance.failure()}>
                <InlineAlert tone="error" announce="polite">
                  {appearance.failure()}
                </InlineAlert>
              </Show>
            </Show>
          </section>
          {screen === null ? (
            recipe === 'form' ? (
              <Loading>
                <FormRecipe />
              </Loading>
            ) : (
              <Page />
            )
          ) : (
            <Preview
              screen={screen}
              bindings={bindings}
              console={consoleOpen()}
              onToggleConsole={toggleConsole}
            />
          )}
        </DashboardShell>
      )}
    </DefaultAppearance>
  )
}

render(() => <App />, document.getElementById('root')!)
