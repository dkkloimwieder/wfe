import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, statSync } from 'node:fs'
import { isAbsolute, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'

const root = fileURLToPath(new URL('../', import.meta.url))
const codeFile = /\.(?:[cm]?[jt]s|[jt]sx)$/i
const relatedFile = /\.(?:[cm]?[jt]s|[jt]sx|css|json)$/i
const inputDecoration =
  '^gallery: input decoration preserves controls and native submission$'
const sketchyTabs =
  '^gallery: Sketchy selected tabs keep their hit targets and keyboard focus$'
const tableTitle =
  '^table title: long titles preserve controls and contained scrolling$'
const variantCases = [inputDecoration, sketchyTabs, tableTitle].join('|')

// Case titles sometimes name the fixture or the behavior instead of the export.
const galleryComponents = new Map(
  Object.entries({
    AttachmentList: 'attachment previews',
    BooleanFields: '^booleans:',
    Calendar: '^gallery: calendar ranges',
    Checkbox: '^booleans:',
    CollapsibleSection: '^gallery: sidebar edges and sections',
    ColorPicker: inputDecoration,
    Combobox: '^choices:',
    CommandPalette: '^gallery: .* commands, search and context ownership',
    DatePicker: '^gallery: calendar ranges|^gallery: dates stays contained',
    DateRangePicker: '^gallery: calendar ranges',
    DateTimePicker: '^gallery: .* datetime (?:stages|compact stages)',
    DisclosureIndicator: '^icons: neutral triangle|^gallery: divider triangle',
    Display: '^display:|^gallery: display stays contained',
    DropdownMenu: '^overlays: (?:opening from ArrowUp|menu |submenu )',
    FileInput: '^files:|\\bFileInput\\b',
    FormLayout: '^gallery: generated decimal fields|^gallery: everything form',
    LogViewport: '^gallery: log viewport (?!streams)',
    Meter: '^gallery: blocks-billing stays contained',
    NativeFields: '^fields:',
    OneTimeCodeInput: '^one-time-code:',
    RadioGroup: '^booleans:',
    ReferenceSelect:
      '^gallery: (?:reference search|reference-select stays contained)',
    Select: '^choices:|^fields: shared Select composition',
    StatusTile: '^gallery: blocks-dashboard stays contained',
    StepList: '^gallery: blocks-create-tenant stays contained',
    SummaryList: '^gallery: blocks-user-detail stays contained',
    Switch: '^booleans:',
    Tabs: `^tabs:|${sketchyTabs}`,
    TimeSelection:
      '^gallery: picker clock faces|^gallery: .*time picker near the window edge',
    ValueDisplay: '^gallery: blocks-user-account stays contained',
    choiceContent: '^choices:',
    dialogRoot: '^dialogs:',
    numericInput: '^number:|^gallery: DecimalInput',
    popupPresentation: '^overlay buttons:',
  }),
)

const galleryStyles = new Map(
  Object.entries({
    buttons: '^fields: (?:button|icon)|^overlay buttons:',
    calendar: '^gallery: calendar ranges',
    charts:
      '^gallery: chart-(?:bars|lines|parts|distribution|relation|radial|flow|maps|large-data|descriptions)(?: stays contained|.* interactions)',
    'choice-selection': '^choices:|^gallery: reference search',
    clock: '\\bTimeClock\\b',
    'color-picker': inputDecoration,
    'command-palette': galleryComponents.get('CommandPalette'),
    components:
      '^icons:|^choices: icon and text|^booleans: checked and mixed|^dialogs: Sheet |^overlays: Popover custom|^display: Toast opens|^gallery: sliders trusted',
    diagrams: '^gallery: diagram (?:workflow|erd) ',
    disclosure: '^icons: neutral triangle|^gallery: divider triangle',
    dnd: '^gallery: (?:drag-and-drop stays contained|generic keyboard targets)',
    fields: '^fields:|^field behavior:',
    'flow-and-summary':
      '^gallery: blocks-(?:create-tenant|user-detail) stays contained',
    'form-layout':
      '^gallery: generated decimal fields|^gallery: everything form',
    'status-tiles': '^gallery: blocks-dashboard stays contained',
    surfaces:
      '^overlays: Popover custom|^dialogs: Sheet |^display: Toast opens',
    table: '^gallery: table cell ranges|^table title:',
    'table-workspace': '^gallery: pagination and header actions|^table title:',
  }),
)

const variantStyles = new Set([
  'decoration',
  'glow',
  'layout',
  'plain',
  'presentation',
  'states',
  'styles',
  'system-text',
  'theme',
  'theme-sizing',
  'tokens',
])

const galleryRunner = {
  file: 'examples/components/run.mjs',
  patternKey: 'BENCH_CASE_PATTERN',
  urlKey: 'BENCH_URL',
  defaultUrl: 'http://127.0.0.1:7792',
  env: {
    BENCH_SOURCE_SERVER: '1',
    BENCH_SCENARIOS: '1',
    BENCH_WORKLOAD: '',
    BENCH_CONTINUE: '',
  },
}

function gitFiles(args) {
  return execFileSync('git', args, { cwd: root, encoding: 'utf8' })
    .split('\0')
    .filter(Boolean)
}

function inputFiles(paths) {
  const explicit = paths.length > 0
  const inputs = explicit
    ? paths.map((path) => relative(root, resolve(process.cwd(), path)))
    : [
        ...gitFiles(['diff', '--name-only', '-z', 'HEAD', '--']),
        ...gitFiles(['ls-files', '--others', '--exclude-standard', '-z']),
      ]

  return [...new Set(inputs)].sort().map((path) => {
    if (path === '..' || path.startsWith(`..${sep}`) || isAbsolute(path))
      throw new Error(`Path is outside the repository: ${path}`)
    const info = statSync(resolve(root, path), { throwIfNoEntry: false })
    if ((info && !info.isFile()) || (explicit && !info))
      throw new Error(`Expected an existing file: ${path || '.'}`)
    return { path, exists: Boolean(info) }
  })
}

function namePattern(name) {
  const words = name.split(/-|(?<=[a-z0-9])(?=[A-Z])/)
  const pattern = words
    .map(
      ([first, ...rest]) =>
        `[${first.toUpperCase()}${first.toLowerCase()}]${rest.join('')}`,
    )
    .join('[- ]?')
  return `\\b${pattern}${name.endsWith('s') ? '' : 's?'}\\b`
}

function galleryCasePattern(path) {
  const component =
    /^packages\/components\/src\/components\/([a-z][a-z0-9]*)\.tsx$/i.exec(
      path,
    )?.[1]
  if (component)
    return galleryComponents.get(component) ?? namePattern(component)

  const style =
    /^packages\/components\/src\/styles\/([a-z][a-z0-9]*(?:-[a-z0-9]+)*)\.css$/.exec(
      path,
    )?.[1]
  if (style)
    return variantStyles.has(style)
      ? variantCases
      : (galleryStyles.get(style) ?? namePattern(style))
}

function typeChecks(paths) {
  const directories = paths
    .map((path) => /^(?:packages|examples)\/[^/]+(?=\/)/.exec(path)?.[0])
    .filter(Boolean)
  return [...new Set(directories)]
    .map((directory) => `${directory}/tsconfig.json`)
    .filter((project) => existsSync(resolve(root, project)))
    .map((project) => ({
      command: 'pnpm',
      args: ['exec', 'tsc', '--project', project],
      reason: `Use the existing TypeScript project at ${project}.`,
    }))
}

function makePlan(files) {
  const steps = []
  const existing = files.filter(({ exists }) => exists).map(({ path }) => path)
  const lint = existing.filter((path) => codeFile.test(path))
  const related = files
    .map(({ path }) => path)
    .filter((path) => relatedFile.test(path))
  const fileArgs = (paths) =>
    paths.map((path) => (path.startsWith('-') ? `./${path}` : path))
  if (existing.length)
    steps.push({
      command: 'pnpm',
      args: [
        'exec',
        'prettier',
        '--check',
        '--ignore-unknown',
        ...fileArgs(existing),
      ],
      reason: 'Check formatting for the selected files that still exist.',
    })
  if (lint.length)
    steps.push({
      command: 'pnpm',
      args: [
        'exec',
        'oxlint',
        '--no-error-on-unmatched-pattern',
        ...fileArgs(lint),
      ],
      reason: 'Lint the selected JavaScript and TypeScript files.',
    })
  if (related.length)
    steps.push({
      command: 'pnpm',
      args: [
        'exec',
        'vitest',
        'related',
        '--run',
        '--passWithNoTests',
        '--pool=vmThreads',
        ...fileArgs(related),
      ],
      env: { NODE_ENV: 'test' },
      reason: 'Run unit tests that depend on the selected code, CSS or JSON.',
    })
  steps.push(...typeChecks(related))

  const inputs = files
    .map(({ path }) => ({ path, pattern: galleryCasePattern(path) }))
    .filter(({ pattern }) => pattern)
  if (inputs.length) {
    const runner = galleryRunner
    const pattern = [...new Set(inputs.map(({ pattern }) => pattern))].join('|')
    steps.push({
      command: 'node',
      args: [runner.file],
      env: { [runner.patternKey]: pattern },
      runner,
      reason: `Run gallery cases for ${inputs.map(({ path }) => path).join(', ')}.`,
    })
  }
  return steps
}

function displayArg(arg) {
  return /^[\w./:@=-]+$/.test(arg) ? arg : `'${arg.replaceAll("'", "'\\''")}'`
}

function previewUrl(runner) {
  return process.env[runner.urlKey] || runner.defaultUrl
}

async function browserEnv(runner) {
  const url = previewUrl(runner)
  const { findPreview } = await import('../examples/shared/browser/runner.mjs')
  const preview = await findPreview(url, 'Component gallery', {
    modulePath: '/gallery/Gallery.tsx',
    sourcePath: 'packages/components/src/index.ts',
  })
  console.log(
    preview
      ? `Using source preview ${preview}.`
      : `Starting a local server. ${url} did not serve a source preview for this checkout.`,
  )
  return {
    NODE_ENV: 'development',
    BENCH_DISTRIBUTION: '',
    BENCH_DEVELOPMENT: '',
    ...runner.env,
    [runner.urlKey]: preview ?? '',
  }
}

async function main() {
  const { values, positionals } = parseArgs({
    options: { 'dry-run': { type: 'boolean' } },
    allowPositionals: true,
  })
  const files = inputFiles(positionals)
  const source = positionals.length
    ? 'explicit paths'
    : 'Git changes against HEAD and untracked files'
  if (values['dry-run']) console.log('Dry run.')
  const noun = files.length === 1 ? 'file' : 'files'
  console.log(`Selected ${files.length} ${noun} from ${source}.`)
  for (const { path, exists } of files)
    console.log(`  ${displayArg(path)}${exists ? '' : ' (removed)'}`)

  const steps = makePlan(files)
  if (!steps.length) console.log('No checks to run.')
  for (const [
    index,
    { command, args, env, runner, reason },
  ] of steps.entries()) {
    const settings = Object.entries(env ?? {}).map(
      ([key, value]) => `${key}=${displayArg(value)}`,
    )
    console.log(
      `${index + 1}. ${[...settings, command, ...args.map(displayArg)].join(' ')}`,
    )
    console.log(`   ${reason}`)
    if (runner)
      console.log(
        `   Reuse ${previewUrl(runner)} if it serves this checkout in source mode. Otherwise start a local server.`,
      )
  }
  if (values['dry-run']) return 0

  for (const [index, { command, args, env, runner }] of steps.entries()) {
    console.log(`Running step ${index + 1} of ${steps.length}.`)
    const preview = runner ? await browserEnv(runner) : undefined
    const result = spawnSync(command, args, {
      cwd: root,
      env: { ...process.env, ...env, ...preview },
      stdio: 'inherit',
    })
    if (result.error) throw result.error
    if (result.signal)
      throw new Error(`${command} stopped with ${result.signal}`)
    if (result.status !== 0) {
      console.error(
        `Step ${index + 1} stopped with exit code ${result.status}.`,
      )
      return result.status ?? 1
    }
  }
  return 0
}

const start = performance.now()
try {
  process.exitCode = await main()
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
} finally {
  console.log(
    `Total time ${((performance.now() - start) / 1000).toFixed(2)} s.`,
  )
}
