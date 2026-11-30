import { cleanup } from '@solidjs/testing-library'
import { flush } from 'solid-js'
import { afterAll, afterEach } from 'vitest'
import { assertUnitDiagnostics, stopUnitDiagnostics } from './diagnostics'

// jsdom does not implement viewport scrolling. Keep the offsets in sync so
// tests can exercise scroll locking and restoration without console filters.
let x = 0
let y = 0

Object.defineProperties(window, {
  scrollX: { configurable: true, get: () => x },
  pageXOffset: { configurable: true, get: () => x },
  scrollY: { configurable: true, get: () => y },
  pageYOffset: { configurable: true, get: () => y },
  scrollTo: {
    configurable: true,
    writable: true,
    value(first: number | ScrollToOptions = {}, second?: number) {
      if (typeof first === 'number') {
        x = first
        y = second ?? y
      } else {
        x = first.left ?? x
        y = first.top ?? y
      }
    },
  },
})
afterEach(() => {
  try {
    cleanup()
    flush()
  } finally {
    assertUnitDiagnostics()
  }
})

afterAll(() => {
  try {
    assertUnitDiagnostics()
  } finally {
    stopUnitDiagnostics()
  }
})
