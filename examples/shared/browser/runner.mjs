import { currentArtifacts } from '../../../scripts/artifacts.mjs'
import { AsyncLocalStorage } from 'node:async_hooks'
import {
  mkdir,
  mkdtemp,
  readFile,
  realpath,
  rm,
  stat,
  writeFile,
} from 'node:fs/promises'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { dirname, extname, join, resolve, sep } from 'node:path'
import { inspect } from 'node:util'
import {
  chromium as defaultChromium,
  errors as playwrightErrors,
  firefox,
  webkit,
} from '@playwright/test'

export function errorDetails(error, seen = new Set()) {
  if (!(error instanceof Error))
    return {
      type: typeof error,
      thrown:
        typeof error === 'string'
          ? error
          : inspect(error, { depth: 5, customInspect: false }),
    }
  if (seen.has(error)) return { message: '[circular error]' }
  seen.add(error)
  return {
    name: error.name,
    message: error.message,
    stack: error.stack,
    ...(error.cause === undefined
      ? {}
      : { cause: errorDetails(error.cause, new Set(seen)) }),
    ...(error instanceof AggregateError
      ? {
          errors: [...error.errors].map((item) =>
            errorDetails(item, new Set(seen)),
          ),
        }
      : {}),
  }
}
export const errorText = (error) =>
  error instanceof Error
    ? (error.stack ?? String(error))
    : typeof error === 'string'
      ? error
      : inspect(error, { depth: 5, customInspect: false })

const browserCase = new AsyncLocalStorage()
const navigationRetryReports = new WeakMap()
const networkChanged = 'net::ERR_NETWORK_CHANGED'
const networkChangedConsoleError = `Failed to load resource: ${networkChanged}`
const caseDiagnosticKeys = [
  'consoleEvents',
  'warnings',
  'errors',
  'diagnostics',
  'serverErrors',
  'diagnosticFailures',
]

class NetworkChangedLoadError extends Error {
  constructor(url, options) {
    super(`${networkChanged} loading ${url}`, options)
    this.url = url
  }
}

function isNetworkChangedLoad(error) {
  return (
    error instanceof NetworkChangedLoadError ||
    (error instanceof Error &&
      /^(?:page\.goto|page\.reload): net::ERR_NETWORK_CHANGED at /.test(
        error.message,
      ))
  )
}

export function inBrowserCase(name, work) {
  return browserCase.run({ name }, work)
}

export async function retryNetworkChangedCase(name, report, work) {
  async function attempt(retry) {
    const counts = caseDiagnosticKeys.map((key) => report[key]?.length ?? 0)
    try {
      await browserCase.run({ name, retryCase: true }, () => work(retry))
    } catch (error) {
      if (!isNetworkChangedLoad(error)) throw error
      const events = Object.fromEntries(
        caseDiagnosticKeys.map((key, index) => [
          key,
          report[key]?.slice(counts[index]) ?? [],
        ]),
      )
      if (!canRetryNetworkChangedLoad(events, error)) throw error
      return { error, events }
    }
  }

  const first = await attempt(false)
  if (!first) return
  // Keep detailed diagnostics from both attempts for the report.
  const { error, events } = first
  const { warnings, errors, diagnostics } = events
  for (const key of ['warnings', 'errors', 'diagnostics']) {
    if (report[key]) report[key].length -= events[key].length
  }
  report.networkChangeCaseRetries ??= []
  report.networkChangeCaseRetries.push({
    case: name,
    reason: error.message,
    error: errorDetails(error),
    warnings,
    errors,
    diagnostics,
  })
  console.log(`RETRY 1/1 ${name}: ${error.message}`)
  const second = await attempt(true)
  if (second)
    throw new Error(
      `Network changed again after retrying ${name} once: ${second.error.message}`,
      { cause: second.error },
    )
}

function canRetryNetworkChangedLoad(events, error) {
  const importError =
    error instanceof NetworkChangedLoadError &&
    `Failed to fetch dynamically imported module: ${error.url}`
  const failedImport = events.errors.includes(importError)
  const rejected = events.consoleEvents.filter(
    ({ classification }) => classification === 'reject',
  )
  // Solid reports the failed import again when the rejection halts reactivity.
  return (
    !events.serverErrors.length &&
    !events.diagnosticFailures.length &&
    events.errors.every((message) => message === importError) &&
    events.diagnostics.every(
      ({ code }) => failedImport && code === 'REACTIVITY_HALTED',
    ) &&
    events.warnings.length === rejected.length &&
    rejected.every(
      ({ networkChangedLoad, text }, index) =>
        events.warnings[index] === text &&
        (networkChangedLoad ||
          (failedImport && text.startsWith('[REACTIVITY_HALTED] '))),
    )
  )
}

/** Load a page, or reload it when no URL is supplied. */
export async function loadPage(
  page,
  url,
  { report, caseName, ready, ...options } = {},
) {
  const target = url ?? page.url()
  const activeCase = browserCase.getStore()
  const name = caseName ?? activeCase?.name ?? 'Initial page load'
  for (let attempt = 0; ; attempt++) {
    const requests = new WeakSet()
    let failedRequest
    const onRequest = (request) => requests.add(request)
    const onFailure = (request) => {
      const failure = request.failure()?.errorText
      if (requests.has(request) && failure === networkChanged)
        failedRequest ??= new NetworkChangedLoadError(request.url())
    }
    page.on('request', onRequest)
    page.on('requestfailed', onFailure)
    try {
      const response =
        url === undefined
          ? await page.reload(options)
          : await page.goto(url, options)
      if (failedRequest) throw failedRequest
      await ready?.()
      if (failedRequest) throw failedRequest
      return response
    } catch (error) {
      const failure =
        failedRequest && error instanceof playwrightErrors.TimeoutError
          ? new NetworkChangedLoadError(failedRequest.url, { cause: error })
          : error
      if (
        activeCase?.retryCase ||
        attempt === 2 ||
        !isNetworkChangedLoad(failure)
      )
        throw failure
      const artifacts = currentArtifacts()
      if (!report && !artifacts) throw failure
      let retries = report?.networkChangeRetries
      if (report) retries ??= report.networkChangeRetries = []
      else {
        retries = navigationRetryReports.get(artifacts)
        if (!retries) navigationRetryReports.set(artifacts, (retries = []))
      }
      retries.push({
        case: name,
        retry: attempt + 1,
        url: target,
        error: String(failure),
      })
      if (report) report.networkChangeRetryCount = retries.length
      console.log(`RETRY ${attempt + 1}/2 ${name}: ${failure}`)
    } finally {
      page.off('requestfailed', onFailure)
      page.off('request', onRequest)
    }
  }
}

const mime = {
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.html': 'text/html',
  '.svg': 'image/svg+xml',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.png': 'image/png',
}
const contained = (root, file) =>
  file !== root && file.startsWith(root.endsWith(sep) ? root : root + sep)

export async function findPreview(
  url,
  title,
  {
    modulePath = '/main.tsx',
    sourcePath = 'packages/components/src/styles/styles.css',
  } = {},
) {
  if (!url) return
  try {
    const options = { signal: AbortSignal.timeout(1500), redirect: 'error' }
    const response = await fetch(url, options)
    const html = await response.text()
    if (
      !response.ok ||
      !html.includes(`<title>${title}</title>`) ||
      !html.includes('src="/@vite/client"')
    )
      return

    // Vite rewrites the shared source import to an absolute file path.
    const file = await realpath(
      new URL(`../../../${sourcePath}`, import.meta.url),
    )
    const path = file.replaceAll(sep, '/').replace(/^\//, '')
    const importPath = JSON.stringify(`/@fs/${path}`).slice(0, -1)
    const module = await fetch(new URL(modulePath, url), options)
    const code = await module.text()
    if (
      module.ok &&
      (code.includes(`${importPath}"`) || code.includes(`${importPath}?`))
    )
      return url
  } catch {
    // The runner can use its own server when the preview is unavailable.
  }
}

export async function openSourcePreview({ configFile, url, title }) {
  const existing = await findPreview(url, title)
  if (existing) return { url: existing }

  const { createServer } = await import('vite')
  const cacheDir = await mkdtemp(join(tmpdir(), 'wfe-preview-'))
  let server, preview
  const close = () =>
    withCleanup(
      () => server?.close(),
      [
        {
          name: 'Vite cache',
          close: () => rm(cacheDir, { recursive: true, force: true }),
        },
      ],
    )
  return withCleanup(async () => {
    server = await createServer({
      configFile,
      cacheDir,
      server: { host: '127.0.0.1', port: 0 },
    })
    await server.listen()
    preview = { url: server.resolvedUrls.local[0], close }
    return preview
  }, [
    {
      name: 'source preview startup',
      close: () => !preview && close(),
    },
  ])
}

/** Serve only real files below one asset root; the suite owns SSR/query interpretation. */
export async function startStaticServer({
  assets,
  cacheBuiltAssets = false,
  renderIndex,
  onServerError = () => {},
  createHttpServer = createServer,
}) {
  const lexicalRoot = resolve(assets)
  const actualRoot = await realpath(lexicalRoot)
  const builtAssets = new Map()
  const server = createHttpServer(async (request, response) => {
    let phase = 'request'
    response.on('error', (error) =>
      onServerError({
        phase: 'body',
        url: request.url,
        error: errorDetails(error),
      }),
    )
    try {
      const url = new URL(request.url, 'http://localhost')
      let pathname
      try {
        pathname = decodeURIComponent(url.pathname)
      } catch {
        response.writeHead(400).end()
        return
      }
      if (pathname.includes('\0') || pathname.includes('\\')) {
        response.writeHead(400).end()
        return
      }
      if (pathname === '/favicon.ico') {
        response.writeHead(204).end()
        return
      }
      const file = resolve(
        lexicalRoot,
        '.' + (pathname === '/' ? '/index.html' : pathname),
      )
      if (!contained(lexicalRoot, file)) {
        response.writeHead(403).end()
        return
      }
      response.setHeader(
        'Content-Type',
        mime[extname(file)] ?? 'application/octet-stream',
      )
      if (pathname === '/' && renderIndex) {
        phase = 'render'
        const html = await renderIndex(url)
        if (html !== undefined) {
          response.end(html)
          return
        }
      }
      phase = 'asset'
      const immutable =
        cacheBuiltAssets && /^\/assets\/[^/]+-[\w-]{8}\.[\w]+$/.test(pathname)
      const cached = immutable && builtAssets.get(file)
      if (cached) {
        response.setHeader(
          'Cache-Control',
          'public, max-age=31536000, immutable',
        )
        response.end(cached)
        return
      }
      const actual = await realpath(file)
      if (!contained(actualRoot, actual)) {
        response.writeHead(403).end()
        return
      }
      if (!(await stat(actual)).isFile()) {
        response.writeHead(404).end()
        return
      }
      const body = await readFile(actual)
      if (immutable) {
        builtAssets.set(file, body)
        response.setHeader(
          'Cache-Control',
          'public, max-age=31536000, immutable',
        )
      }
      phase = 'body'
      response.end(body)
    } catch (error) {
      if (phase === 'asset' && ['ENOENT', 'ENOTDIR'].includes(error?.code)) {
        response.writeHead(404).end()
        return
      }
      onServerError({ phase, url: request.url, error: errorDetails(error) })
      if (!response.headersSent) response.writeHead(500)
      response.end()
    }
  })
  await new Promise((done, reject) => {
    server.once('error', reject)
    server.listen(0, '127.0.0.1', () => {
      server.off('error', reject)
      done()
    })
  })
  server.on('error', (error) =>
    onServerError({ phase: 'server', error: errorDetails(error) }),
  )
  return {
    url: `http://127.0.0.1:${server.address().port}`,
    close: () =>
      new Promise((done, reject) => {
        server.close((error) => (error ? reject(error) : done()))
      }),
  }
}

/** Inherit the host's transport preload and browser installation; override only when requested. */
export async function launchBrowser({
  chromium = defaultChromium,
  executablePath,
  launchOptions = {},
} = {}) {
  const engine = process.env.BENCH_BROWSER ?? 'chromium'
  const engines = { chromium, firefox, webkit }
  if (!Object.hasOwn(engines, engine)) {
    throw new Error(
      `Unknown BENCH_BROWSER value "${engine}". Use chromium, firefox, or webkit.`,
    )
  }
  const browserType = engines[engine]
  const executable =
    executablePath ??
    (engine === 'chromium' ? process.env.BENCH_EXECUTABLE_PATH : undefined)
  let browser
  try {
    browser = await browserType.launch({
      headless: true,
      ...launchOptions,
      ...(executable ? { executablePath: executable } : {}),
    })
  } catch (cause) {
    if (!String(cause).includes("Executable doesn't exist")) throw cause
    throw new Error(
      `Playwright could not find ${engine}. Run pnpm exec playwright install ${engine}.`,
      { cause },
    )
  }
  const artifacts = currentArtifacts()
  if (artifacts) {
    artifacts.manifest.runtime.browser = browser.version()
    artifacts.manifest.runtime.browserEngine = engine
    artifacts.manifest.runtime.executable =
      executable ??
      launchOptions.executablePath ??
      browserType.executablePath?.() ??
      null
  }
  return browser
}

export const generatorDiagnosticPolicy = {
  console: ({ type }) =>
    ['warning', 'error'].includes(type) ? 'reject' : 'observe',
  reactive: ({ code }) => (code === 'HOT_SCOPE_TIME' ? 'advisory' : 'reject'),
}
export function attachDiagnostics(
  page,
  report,
  policy = generatorDiagnosticPolicy,
) {
  report.consoleEvents ??= []
  report.errors ??= []
  report.warnings ??= []
  const onError = (error) => {
    report.errors.push(
      error instanceof Error ? error.message : errorText(error),
    )
    report.pageErrors ??= []
    report.pageErrors.push(errorDetails(error))
  }
  const onConsole = (message) => {
    const event = {
      type: message.type(),
      text: message.text(),
      url: page.url(),
    }
    const classification = policy.console(event)
    const networkChangedLoad =
      event.type === 'error' &&
      event.text === networkChangedConsoleError &&
      message.args().length === 0
    report.consoleEvents.push({
      ...event,
      classification,
      ...(networkChangedLoad ? { networkChangedLoad } : {}),
    })
    if (classification === 'reject') report.warnings.push(event.text)
  }
  page.on('pageerror', onError)
  page.on('console', onConsole)
  return () => {
    page.off('pageerror', onError)
    page.off('console', onConsole)
  }
}
export const strictDiagnosticPolicy = {
  console: ({ type, text }) =>
    ['warning', 'error'].includes(type) || /\[[A-Z][A-Z0-9_]+\]/.test(text)
      ? 'reject'
      : 'observe',
  reactive: () => 'reject',
}

export async function attachStrictDiagnostics(page, report) {
  await page.exposeBinding('recordWindowError', (_, message) => {
    report.errors.push(message)
  })
  await page.addInitScript(() => {
    window.addEventListener(
      'error',
      (event) => {
        if (event instanceof ErrorEvent)
          void window.recordWindowError(event.message)
      },
      true,
    )
  })
  return attachDiagnostics(page, report, strictDiagnosticPolicy)
}

export async function readReactiveDiagnostics(
  page,
  report,
  { scope, policy = generatorDiagnosticPolicy, read } = {},
) {
  const events = await page.evaluate(read)
  report.reactiveDiagnostics ??= []
  const rejected = []
  for (const event of events) {
    const classification = policy.reactive(event)
    report.reactiveDiagnostics.push({ scope, event, classification })
    if (classification === 'reject') rejected.push(event)
  }
  return rejected
}

/** A filter selects complete application groups; cases inside each group keep their prerequisites. */
export function selectGroups(
  groups,
  pattern = process.env.BENCH_APPLICATION_PATTERN,
) {
  const names = Object.keys(groups)
  const expression = pattern ? new RegExp(pattern) : undefined
  const selected = names.filter((name) => !expression || expression.test(name))
  if (expression && !selected.length)
    throw new Error(`No application groups match ${pattern}`)
  return {
    selected,
    skipped: names.filter((name) => !selected.includes(name)),
    pattern: pattern ?? null,
  }
}
export function createRecorder(report, log = console.log) {
  let active = false
  return async (name, fn) => {
    if (active) throw new Error(`Concurrent browser case: ${name}`)
    active = true
    try {
      log(`Start: ${name}`)
      await inBrowserCase(name, fn)
      report.cases.push(name)
      log(`Pass: ${name}`)
    } finally {
      active = false
    }
  }
}

export async function captureDiagnostic(report, name, capture) {
  try {
    return await capture()
  } catch (error) {
    report.diagnosticFailures ??= []
    report.diagnosticFailures.push({ name, error: errorDetails(error) })
    report.diagnosticFailure ??= errorText(error)
    return undefined
  }
}

/** Every cleanup is attempted, and the original rejection remains the first aggregate cause. */
export async function withCleanup(run, cleanup) {
  const failures = []
  let value
  try {
    value = await run()
  } catch (error) {
    failures.push(error)
  }
  for (const { name, close } of cleanup) {
    try {
      await close()
    } catch (error) {
      failures.push(new Error(`Cleanup failed: ${name}`, { cause: error }))
    }
  }
  if (failures.length === 1) throw failures[0]
  if (failures.length)
    throw new AggregateError(failures, 'Browser operation and cleanup failed', {
      cause: failures[0],
    })
  return value
}

export async function finalizeReport({
  report,
  cleanup,
  output,
  write,

  log = console.log,
}) {
  const artifacts = currentArtifacts()
  if (artifacts) {
    const retries = navigationRetryReports.get(artifacts)
    if (retries) {
      report.networkChangeRetries = retries
      report.networkChangeRetryCount = retries.length
    }
    artifacts.report = report
    report.artifacts = {
      directory: artifacts.directory,
      manifest: artifacts.manifestPath,
      report: artifacts.reportPath,
    }
  }
  write ??= artifacts
    ? async () => artifacts.writeReport(report)
    : async (file, text) => {
        await mkdir(dirname(file), { recursive: true })
        await writeFile(file, text)
      }
  report.cleanupComplete = false
  if (report.failure !== undefined) {
    try {
      await write(output, JSON.stringify(report, null, 2) + '\n')
    } catch (error) {
      report.outputFailure = errorDetails(error)
    }
  }
  for (const { name, close } of cleanup) {
    try {
      await close()
    } catch (error) {
      report.cleanupFailures ??= []
      report.cleanupFailures.push({ name, error: errorDetails(error) })
      report.cleanupFailure ??= errorText(error)
    }
  }
  report.cleanupComplete = true
  try {
    await write(output, JSON.stringify(report, null, 2) + '\n')
  } catch (error) {
    report.outputFailure ??= errorDetails(error)
  }
  try {
    log(JSON.stringify(report, null, 2))
  } catch (error) {
    report.logFailure = errorDetails(error)
    try {
      await write(output, JSON.stringify(report, null, 2) + '\n')
    } catch (outputError) {
      report.outputFailure ??= errorDetails(outputError)
    }
  }
  if (artifacts) {
    try {
      await artifacts.writeCanonical(report)
    } catch (error) {
      report.artifactFailure = errorDetails(error)
      try {
        log(JSON.stringify(report, null, 2))
      } catch (error) {
        report.logFailure ??= errorDetails(error)
      }
    }
  }
  return Boolean(
    report.artifactFailure ||
    report.failure !== undefined ||
    report.cleanupFailures?.length ||
    report.diagnosticFailures?.length ||
    report.outputFailure ||
    report.logFailure ||
    report.serverErrors?.length ||
    report.errors?.length ||
    report.warnings?.length ||
    report.diagnostics?.length,
  )
}
