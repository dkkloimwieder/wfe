import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { test } from 'node:test'
import { errors as playwrightErrors } from '@playwright/test'
import {
  attachDiagnostics,
  loadPage,
  retryNetworkChangedCase,
} from '../../examples/shared/browser/runner.mjs'

const networkError = 'Failed to load resource: net::ERR_NETWORK_CHANGED'
const preview = 'http://127.0.0.1:7792/'
const moduleUrl = `${preview}gallery/Gallery.tsx`
const importError = `Failed to fetch dynamically imported module: ${moduleUrl}`
const reactivityHalted =
  '[REACTIVITY_HALTED] An uncaught error halted reactivity.'

function diagnosticPage(report) {
  const page = new EventEmitter()
  page.url = () => preview
  page.goto = async () => {}
  attachDiagnostics(page, report)
  return {
    page,
    failRequest: () => {
      const request = {
        failure: () => ({ errorText: 'net::ERR_NETWORK_CHANGED' }),
        url: () => moduleUrl,
      }
      page.emit('request', request)
      page.emit('requestfailed', request)
    },
    consoleError: (text, args = []) =>
      page.emit('console', {
        type: () => 'error',
        text: () => text,
        args: () => args,
      }),
    pageError: (message) => page.emit('pageerror', new TypeError(message)),
  }
}

for (const [label, record] of [
  ['a resource error', (page) => page.consoleError(networkError)],
  ['a failed dynamic import', (page) => page.pageError(importError)],
  [
    'a failed dynamic import that halts Solid reactivity',
    (page) => {
      page.consoleError(networkError)
      page.consoleError(reactivityHalted)
      page.pageError(importError)
      page.pageError(importError)
    },
  ],
]) {
  test(`preserves an assertion failure alongside ${label}`, async () => {
    const report = {}
    const attempts = []
    const assertion = new assert.AssertionError({ message: 'Wrong value' })
    await assert.rejects(
      retryNetworkChangedCase(label, report, async (retry) => {
        attempts.push(retry)
        if (retry) return
        record(diagnosticPage(report))
        throw assertion
      }),
      (error) => error === assertion,
    )
    assert.deepEqual(attempts, [false])
    assert.equal(report.networkChangeCaseRetries, undefined)
    assert.ok(report.consoleEvents.length || report.pageErrors?.length)
  })
}

test('retries a readiness timeout after its page records a network change', async () => {
  const report = {}
  const { page, failRequest } = diagnosticPage(report)
  const timedOut = new playwrightErrors.TimeoutError('Readiness timed out')
  const attempts = []
  await retryNetworkChangedCase('readiness', report, (retry) =>
    loadPage(page, preview, {
      ready: () => {
        attempts.push(retry)
        if (retry) return
        failRequest()
        throw timedOut
      },
    }),
  )

  assert.deepEqual(attempts, [false, true])
  assert.equal(report.networkChangeCaseRetries.length, 1)
  assert.equal(
    report.networkChangeCaseRetries[0].reason,
    `net::ERR_NETWORK_CHANGED loading ${moduleUrl}`,
  )
  assert.equal(
    report.networkChangeCaseRetries[0].error.cause.message,
    timedOut.message,
  )
  assert.equal(page.listenerCount('requestfailed'), 0)
})

test('keeps a readiness assertion when a request also fails', async () => {
  const report = {}
  const { page, failRequest } = diagnosticPage(report)
  const assertion = new assert.AssertionError({ message: 'Wrong fixture' })
  await assert.rejects(
    retryNetworkChangedCase('readiness assertion', report, () =>
      loadPage(page, preview, {
        ready: () => {
          failRequest()
          throw assertion
        },
      }),
    ),
    (error) => error === assertion,
  )
  assert.equal(report.networkChangeCaseRetries, undefined)
})

test('does not retry a failure with only stale or unrelated diagnostics', async () => {
  const report = {}
  const page = diagnosticPage(report)
  page.consoleError(networkError)
  page.pageError(importError)
  const originalError = new Error('Unexpected locator state')

  await assert.rejects(
    retryNetworkChangedCase('unrelated failure', report, async (retry) => {
      assert.equal(retry, false)
      page.consoleError(networkError, ['logged by application code'])
      page.pageError('Unexpected application error')
      throw originalError
    }),
    (error) => error === originalError,
  )
  assert.equal(report.networkChangeCaseRetries, undefined)
})

test('preserves an unrelated diagnostic on the same attempt', async () => {
  const report = {}
  const page = diagnosticPage(report)
  const originalError = new Error(
    `page.goto: net::ERR_NETWORK_CHANGED at ${preview}`,
  )
  await assert.rejects(
    retryNetworkChangedCase('unrelated failure', report, async (retry) => {
      assert.equal(retry, false)
      page.consoleError(networkError)
      page.pageError('Unexpected application error')
      throw originalError
    }),
    (error) => error === originalError,
  )
  assert.deepEqual(report.errors, ['Unexpected application error'])
  assert.equal(report.networkChangeCaseRetries, undefined)
})

test('reports a second network failure with the case name and original cause', async () => {
  const report = {}
  const loadError = new Error(
    'page.goto: net::ERR_NETWORK_CHANGED at http://127.0.0.1:7792/',
  )
  const timedOut = new playwrightErrors.TimeoutError('Readiness timed out')

  await assert.rejects(
    retryNetworkChangedCase('tree', report, async (retry) => {
      if (!retry) throw loadError
      const { page, failRequest, pageError } = diagnosticPage(report)
      await loadPage(page, preview, {
        ready: () => {
          failRequest()
          pageError(importError)
          throw timedOut
        },
      })
    }),
    (error) => {
      assert.equal(
        error.message,
        `Network changed again after retrying tree once: net::ERR_NETWORK_CHANGED loading ${moduleUrl}`,
      )
      assert.equal(error.cause.cause, timedOut)
      return true
    },
  )
  assert.deepEqual(report.errors, [importError])
  assert.equal(report.networkChangeCaseRetries.length, 1)
})
