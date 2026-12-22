// Generated from built declarations by tests/consumers/generate.mjs.
// Resolve only public package exports through the workspace node_modules links.
import type { canvasRenderer } from '@wfe/components/chart/canvas'
import type { AllTyped, Assert } from '../../assertions.js'

export type ExportedTypes = Assert<
  AllTyped<{
    canvasRenderer: typeof canvasRenderer
  }>
>
