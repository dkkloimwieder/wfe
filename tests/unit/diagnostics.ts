import { OBSERVE } from 'solid-js'
import type { DiagnosticEvent } from 'solid-js'
import { expect } from 'vitest'

const diagnostics: Pick<
  DiagnosticEvent,
  'code' | 'severity' | 'message' | 'ownerPath' | 'loc'
>[] = []
const warnings: string[] = []
const errors: string[] = []

if (!OBSERVE) throw new Error('Unit tests require Solid diagnostics')
const unsubscribe = OBSERVE.diagnostics.subscribe(
  ({ code, severity, message, ownerPath, loc }) => {
    diagnostics.push({ code, severity, message, ownerPath, loc })
  },
)

const warn = console.warn
const error = console.error
console.warn = (...args: unknown[]) => {
  warnings.push(args.map(String).join(' '))
  warn.apply(console, args)
}
console.error = (...args: unknown[]) => {
  errors.push(args.map(String).join(' '))
  error.apply(console, args)
}

export function assertUnitDiagnostics() {
  expect({
    diagnostics: diagnostics.splice(0),
    warnings: warnings.splice(0),
    errors: errors.splice(0),
  }).toEqual({ diagnostics: [], warnings: [], errors: [] })
}

export function stopUnitDiagnostics() {
  unsubscribe()
  console.warn = warn
  console.error = error
}
