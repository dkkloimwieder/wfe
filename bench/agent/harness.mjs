import assert from 'node:assert/strict'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import solid from '@solidjs/vite-plugin'
import { JSDOM, VirtualConsole } from 'jsdom'
import { build, normalizePath } from 'vite'
import { withArtifactRun } from '../../scripts/artifacts.mjs'
import { packages } from '../../tests/consumers/packages.mjs'
import { fixEnvironment } from './environment.mjs'

export const here = fileURLToPath(new URL('./', import.meta.url))
export const root = fileURLToPath(new URL('../../', import.meta.url))
export const config = JSON.parse(
  await readFile(join(here, 'config.json'), 'utf8'),
)

const diagnostics = /\[(?:wfe|[A-Z][A-Z_]+)\]/
const dom = '<!doctype html><div id="root"></div>'

export async function withScratch(run) {
  const parent = join(root, 'test-results')
  await mkdir(parent, { recursive: true })
  const scratch = await mkdtemp(join(parent, 'agent-bench-'))
  try {
    return await run(scratch)
  } finally {
    await rm(scratch, { recursive: true, force: true })
  }
}

export function buildOptions({ ssr = true } = {}) {
  return {
    root,
    configFile: false,
    logLevel: 'error',
    mode: 'development',
    resolve: {
      conditions: ['module', 'browser', 'development'],
      dedupe: ['solid-js', '@solidjs/web', '@solidjs/signals'],
    },
    plugins: [
      solid({
        dev: true,
        ssr,
        solid: { hydratable: true },
        performanceTracks: false,
      }),
    ],
  }
}

const sourceRoots = packages.map(
  ({ directory }) => normalizePath(join(directory, 'src')) + '/',
)

export function builtChunks(result) {
  const outputs = (Array.isArray(result) ? result : [result]).flatMap(
    ({ output }) => output,
  )
  const chunks = outputs.filter(({ type }) => type === 'chunk')
  for (const chunk of chunks) {
    for (const module of Object.keys(chunk.modules)) {
      assert.ok(
        !sourceRoots.some((directory) =>
          normalizePath(module).startsWith(directory),
        ),
        `Benchmark must import built packages: ${module}`,
      )
    }
  }
  return chunks
}

export async function clientCode(entry) {
  const result = await build({
    // The SSR plugin mode emits separate chunks for dynamic imports.
    ...buildOptions({ ssr: false }),
    build: {
      write: false,
      minify: false,
      lib: { entry, formats: ['iife'], name: 'AgentBench' },
      rolldownOptions: { output: { codeSplitting: false } },
    },
  })
  const chunks = builtChunks(result)
  assert.equal(chunks.length, 1)
  return chunks[0].code
}

export async function withPage(code, run, markup = dom) {
  const console = new VirtualConsole()
  const errors = []
  for (const type of ['warn', 'error', 'jsdomError']) {
    console.on(type, (...args) => errors.push(args.map(String).join(' ')))
  }
  for (const type of ['info', 'log', 'debug']) {
    console.on(type, (...args) => {
      if (args.some((value) => diagnostics.test(String(value))))
        errors.push(args.map(String).join(' '))
    })
  }
  const { window } = new JSDOM(markup, {
    runScripts: 'outside-only',
    pretendToBeVisual: true,
    url: 'http://benchmark.invalid/',
    virtualConsole: console,
  })
  try {
    fixEnvironment(window, config)
    window.addEventListener('error', (event) =>
      errors.push(event.error ?? event.message),
    )
    window.addEventListener('unhandledrejection', (event) =>
      errors.push(event.reason),
    )
    const root = window.document.getElementById('root')
    const settle = () =>
      new Promise((resolve) =>
        window.requestAnimationFrame(() =>
          window.requestAnimationFrame(resolve),
        ),
      )
    const result = await run({
      window,
      root,
      settle,
      load: () => window.eval(code + '\nAgentBench'),
    })
    await settle()
    assert.deepEqual(errors, [], 'The fixture emitted diagnostics')
    return result
  } finally {
    window.close()
  }
}

export async function recordScores(suite, score) {
  await withArtifactRun({ suite }, async (artifacts) => {
    const scores = await score()
    await writeFile(
      artifacts.reportPath,
      JSON.stringify(scores, null, 2) + '\n',
    )
    console.log(artifacts.reportPath)
  })
}
