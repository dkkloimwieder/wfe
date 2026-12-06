import { render } from '@solidjs/web'
import { OBSERVE } from 'solid-js'
import type { DiagnosticEvent } from 'solid-js'
import { App } from './App'
import '@wfe/components/styles.css'
import '../shared/appearance/gallery-layout.css'
import '../shared/appearance/style.css'
import './style.css'

declare global {
  interface Window {
    reportTrackerDiagnostic?: (event: DiagnosticEvent) => Promise<void>
    trackerDiagnosticsActive?: boolean
  }
}

const report = window.reportTrackerDiagnostic
if (report && OBSERVE) {
  OBSERVE.diagnostics.subscribe((event) => void report(event))
  window.trackerDiagnosticsActive = true
}

render(() => <App />, document.getElementById('root')!)
