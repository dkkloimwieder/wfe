import { OBSERVE, type DiagnosticEvent } from 'solid-js'
import { render, type JSX } from '@solidjs/web'
import { EmptyState, Spinner } from '@wfe/components/display'
import { Button } from '@wfe/components/fields'

declare global {
  interface Window {
    reportPlanningDiagnostic?: (event: DiagnosticEvent) => Promise<void>
    planningDiagnosticsActive?: boolean
  }
}

const report = window.reportPlanningDiagnostic
if (report && OBSERVE) {
  OBSERVE.diagnostics.subscribe((event) => void report(event))
  window.planningDiagnosticsActive = true
}

export async function start(load: () => Promise<{ App: () => JSX.Element }>) {
  const root = document.getElementById('root')!
  const dispose = render(
    () => (
      <EmptyState>
        <Spinner /> <span role="status">Loading planning data…</span>
      </EmptyState>
    ),
    root,
  )
  try {
    const { App } = await load()
    dispose()
    render(() => <App />, root)
  } catch (error) {
    dispose()
    render(
      () => (
        <EmptyState>
          <div role="alert">
            {error instanceof Error
              ? error.message
              : 'Could not load planning data.'}
          </div>
          <Button onClick={() => location.reload()}>Retry</Button>
        </EmptyState>
      ),
      root,
    )
  }
}
