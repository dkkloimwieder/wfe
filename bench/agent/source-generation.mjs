import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readFile, rm, writeFile } from 'node:fs/promises'
import { join, relative, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { build } from 'vite'
import { runTsc } from '../../scripts/lib/tsc.mjs'
import {
  buildOptions,
  builtChunks,
  clientCode,
  config,
  here,
  recordScores,
  root,
  withPage,
  withScratch,
} from './harness.mjs'
import { behavior } from './source-behavior.mjs'
import { sourceImportErrors } from './source-imports.mjs'

function importPath(from, file) {
  const path = relative(from, file).split('\\').join('/')
  return JSON.stringify(path.startsWith('.') ? path : './' + path)
}

function entrySource(scratch, id, imports) {
  return `${imports}
import Candidate from ${importPath(scratch, join(scratch, `${id}.tsx`))}
import { ProjectFixtureFrame } from ${importPath(scratch, join(here, 'frame.tsx'))}
const app = () => <ProjectFixtureFrame><Candidate /></ProjectFixtureFrame>
`
}

async function ssr(scratch, id) {
  const entry = join(scratch, 'server.tsx')
  const output = join(scratch, 'server')
  await writeFile(
    entry,
    entrySource(
      scratch,
      id,
      "import { renderToString, generateHydrationScript } from '@solidjs/web'",
    ) +
      `
export function render() {
  return { markup: renderToString(app), bootstrap: generateHydrationScript() }
}
`,
  )
  const options = buildOptions()
  const result = await build({
    ...options,
    ssr: { noExternal: true },
    build: {
      ssr: entry,
      outDir: output,
      emptyOutDir: true,
      rollupOptions: { output: { entryFileNames: 'fixture.mjs' } },
    },
  })
  builtChunks(result)
  const boot = join(scratch, 'render-server.mjs')
  await writeFile(
    boot,
    `
import { fixEnvironment } from ${importPath(scratch, join(here, 'environment.mjs'))}
fixEnvironment(globalThis, JSON.parse(process.argv[2]))
const { render } = await import('./server/fixture.mjs')
process.stdout.write(JSON.stringify(render()))
`,
  )
  const server = spawnSync(process.execPath, [boot, JSON.stringify(config)], {
    cwd: root,
    encoding: 'utf8',
    timeout: config.limits.replyMs,
  })
  if (server.error) throw server.error
  assert.equal(server.status, 0, server.stderr)
  assert.equal(server.stderr.trim(), '', 'Server rendering emitted diagnostics')
  return JSON.parse(server.stdout)
}

const controlSelector =
  'input, button, select, textarea, output, table, [role="alert"], [role="tab"]'

async function checkHydration(code, scratch, id, checkBehavior) {
  const { markup, bootstrap } = await ssr(scratch, id)
  await withPage(
    code,
    async (page) => {
      const { root, window, load, settle } = page
      assert.ok(root.firstElementChild, 'The server must render the fixture')
      const before = Array.from(root.querySelectorAll(controlSelector))
      const template = window.document.createElement('template')
      template.innerHTML = bootstrap
      for (const script of template.content.querySelectorAll('script')) {
        window.eval(script.textContent)
      }
      const dispose = load().hydrateCandidate(root)
      try {
        await settle()
        const after = Array.from(root.querySelectorAll(controlSelector))
        assert.equal(
          after.length,
          before.length,
          'Hydration must retain the control count',
        )
        for (const [index, control] of before.entries()) {
          assert.strictEqual(
            after[index],
            control,
            'Hydration must keep the server control',
          )
        }
        if (checkBehavior) await behavior[id](page)
      } finally {
        dispose()
      }
    },
    `<!doctype html><div id="root">${markup}</div>`,
  )
}

async function scoreAnswer(directory, scratch, id) {
  const score = {
    publicImports: false,
    typecheck: null,
    behavior: null,
    hydration: null,
  }
  const diagnostics = {}
  const file = join(directory, `${id}.tsx`)
  let source
  try {
    source = await readFile(file, 'utf8')
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
    return { ...score, diagnostics: { answer: `Missing ${id}.tsx` } }
  }

  try {
    const errors = sourceImportErrors(file, source)
    if (errors.length) diagnostics.publicImports = errors.join('\n')
    else score.publicImports = true
  } catch (error) {
    diagnostics.publicImports = error.message
  }
  const candidate = join(scratch, `${id}.tsx`)
  await writeFile(candidate, source)
  const entry = join(scratch, 'client.tsx')
  await writeFile(
    entry,
    entrySource(scratch, id, "import { hydrate, render } from '@solidjs/web'") +
      `
export const mountCandidate = (host: HTMLElement) => render(app, host)
export const hydrateCandidate = (host: HTMLElement) => hydrate(app, host)
`,
  )
  const project = join(scratch, 'tsconfig.json')
  await writeFile(
    project,
    JSON.stringify({
      extends: join(root, 'tsconfig.json'),
      compilerOptions: { types: ['vite/client'] },
      files: [entry],
      include: [],
    }),
  )
  const checked = runTsc(['--project', project, '--pretty', 'false'], {
    cwd: root,
  })
  score.typecheck = checked.status === 0
  if (!score.typecheck)
    diagnostics.typecheck = (checked.stdout + checked.stderr)
      .trim()
      .replaceAll(scratch, '<answer>')
      .replaceAll(relative(root, scratch), '<answer>')
  if (!score.publicImports || !score.typecheck) {
    return { ...score, diagnostics }
  }

  let code
  try {
    code = await clientCode(entry)
  } catch (error) {
    diagnostics.build = error.message
      .replaceAll(scratch, '<answer>')
      .replaceAll(relative(root, scratch), '<answer>')
    return { ...score, behavior: false, hydration: false, diagnostics }
  }

  try {
    await withPage(code, async (page) => {
      const dispose = page.load().mountCandidate(page.root)
      try {
        await page.settle()
        await behavior[id](page)
      } finally {
        dispose()
      }
    })
    score.behavior = true
  } catch (error) {
    score.behavior = false
    diagnostics.behavior = error.message
  }

  try {
    await checkHydration(code, scratch, id, score.behavior)
    score.hydration = true
  } catch (error) {
    score.hydration = false
    diagnostics.hydration = error.message
      .replaceAll(scratch, '<answer>')
      .replaceAll(relative(root, scratch), '<answer>')
  }

  await rm(candidate, { force: true })
  return { ...score, diagnostics }
}

export async function scoreSourceGeneration(
  directory,
  ids = Object.keys(config.sourcePrompts),
) {
  assert.deepEqual(
    Object.keys(config.sourcePrompts).sort(),
    Object.keys(behavior).sort(),
  )
  assert.ok(ids.length, 'Choose at least one prompt.')
  return withScratch(async (scratch) => {
    const scores = {}
    for (const id of ids) {
      assert.ok(
        Object.hasOwn(config.sourcePrompts, id),
        `Unknown prompt: ${id}`,
      )
      scores[id] = await scoreAnswer(resolve(directory), scratch, id)
    }
    return scores
  })
}

if (
  process.argv[1] &&
  pathToFileURL(process.argv[1]).href === import.meta.url
) {
  const [directory, ...ids] = process.argv.slice(2)
  if (!directory) throw new Error('Pass a folder of candidate TSX files.')
  await recordScores('agent-source-generation', () =>
    scoreSourceGeneration(directory, ids.length ? ids : undefined),
  )
}
