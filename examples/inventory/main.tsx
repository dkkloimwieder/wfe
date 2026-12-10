import { render } from '@solidjs/web'
import { OBSERVE } from 'solid-js'
import type { DiagnosticEvent } from 'solid-js'
import { Shell } from './Shell'
import '@wfe/components/styles.css'
import '../shared/appearance/blocks.css'
import '../shared/appearance/gallery-layout.css'
import '../shared/appearance/style.css'
import './style.css'

declare global {
  interface Window {
    reportInventoryDiagnostic?: (event: DiagnosticEvent) => Promise<void>
    inventoryDiagnosticsActive?: boolean
  }
}

const report = window.reportInventoryDiagnostic
if (report && OBSERVE) {
  OBSERVE.diagnostics.subscribe((event) => void report(event))
  window.inventoryDiagnosticsActive = true
}

render(() => <Shell />, document.getElementById('root')!)
