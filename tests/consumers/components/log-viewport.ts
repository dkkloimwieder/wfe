// Generated from built declarations by tests/consumers/generate.mjs.
// Resolve only public package exports through the workspace node_modules links.
import type {
  LogViewport,
  LogViewportProps,
} from '@wfe/components/log-viewport'
import type { AllTyped, Assert } from '../assertions.js'

export type ExportedTypes = Assert<
  AllTyped<{
    LogViewport: typeof LogViewport
    LogViewportProps: LogViewportProps<unknown>
  }>
>
