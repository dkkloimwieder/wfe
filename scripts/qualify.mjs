import { withArtifactRun } from './artifacts.mjs'
import { examples } from './coverage-inventory.mjs'
import { spawn, execFileSync } from 'node:child_process'
import { createWriteStream } from 'node:fs'
import { appendFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { finished } from 'node:stream/promises'

const root = fileURLToPath(new URL('../', import.meta.url))

export function selectsQualification(paths) {
  return paths.some((path) =>
    /^(packages\/|patches\/|examples\/|tests\/|scripts\/|docs\/|\.github\/workflows\/|README\.md$|CONTRIBUTING\.md$|package\.json$|pnpm-lock\.yaml$|pnpm-workspace\.yaml$|tsconfig\.json$|vitest\.config\.ts$|\.oxlintrc(?:\.types)?\.json$)/.test(
      path,
    ),
  )
}

// The coverage inventory includes stages that run only for a milestone.
export function qualificationStages(output, { wamn = false } = {}) {
  const stage = (name, args, env = {}) => ({ name, args, env })
  const stages = [
    stage('checks', ['run', 'check']),
    stage('source-tests', [
      'exec',
      'node',
      '--test',
      '--test-concurrency=1',
      'tests/source/source.test.mjs',
    ]),
    stage('analytics-server', [
      'exec',
      'node',
      '--test',
      '--test-concurrency=1',
      'examples/analytics/demo-server.test.mjs',
      'examples/analytics/paging.test.mjs',
    ]),
    stage('theme-browser', ['exec', 'node', 'examples/theme/run.mjs']),
    {
      ...stage('theme-explorer-browser', [
        'exec',
        'node',
        'examples/theme-explorer/run.mjs',
      ]),
      milestone: true,
    },
    stage('chart-imports', ['exec', 'node', 'scripts/check-chart-imports.mjs']),
    stage('engine-imports', [
      'exec',
      'node',
      'scripts/check-engine-imports.mjs',
    ]),
    stage('vendor-audit', [
      'exec',
      'node',
      'scripts/audit-vendor.mjs',
      '--bundles',
      '--output',
      resolve(output, 'vendor-audit'),
    ]),
  ]
  for (const mode of ['source', 'distribution', 'development']) {
    const env = {
      NODE_ENV: mode === 'development' ? 'development' : 'production',
      BENCH_DISTRIBUTION: mode === 'distribution' ? '1' : '',
      BENCH_DEVELOPMENT: mode === 'development' ? '1' : '',
    }
    for (const { id: fixture } of examples.filter(
      ({ status, modes, build }) =>
        status === 'required' && build && modes.includes(mode),
    )) {
      stages.push(
        stage(
          `${fixture}-${mode}-build`,
          [
            'exec',
            'vite',
            'build',
            '--config',
            `examples/${fixture}/vite.config.ts`,
          ],
          env,
        ),
      )
      stages.push(
        stage(
          `${fixture}-${mode}-browser`,
          ['exec', 'node', `examples/${fixture}/run.mjs`],
          { ...env, BENCH_OUTPUT: resolve(output, `${fixture}-${mode}.json`) },
        ),
      )
    }
    stages.push(
      stage(
        `diagrams-hydration-${mode}`,
        ['exec', 'node', 'examples/diagrams/run.mjs', '--hydration'],
        {
          ...env,
          BENCH_OUTPUT: resolve(output, `diagrams-hydration-${mode}.json`),
        },
      ),
    )
    stages.push(
      stage(
        `charts-hydration-${mode}`,
        ['exec', 'node', 'examples/charts/run.mjs', '--hydration'],
        {
          ...env,
          BENCH_OUTPUT: resolve(output, `charts-hydration-${mode}.json`),
        },
      ),
    )
    stages.push(
      stage(
        `shell-hydration-${mode}`,
        ['exec', 'node', 'examples/shell/run.mjs', '--hydration'],
        {
          ...env,
          BENCH_OUTPUT: resolve(output, `shell-hydration-${mode}.json`),
        },
      ),
    )
    stages.push(
      stage(
        `grid-hydration-${mode}`,
        ['exec', 'node', 'examples/grid/run.mjs', '--hydration'],
        {
          ...env,
          BENCH_OUTPUT: resolve(output, `grid-hydration-${mode}.json`),
        },
      ),
    )
    stages.push(
      stage(
        `status-tiles-hydration-${mode}`,
        ['exec', 'node', 'examples/status-tiles/run.mjs', '--hydration'],
        {
          ...env,
          BENCH_OUTPUT: resolve(output, `status-tiles-hydration-${mode}.json`),
        },
      ),
    )
    if (mode === 'source')
      stages.push(
        stage(
          'charts-fallback-browser',
          ['exec', 'node', 'examples/charts/run.mjs'],
          {
            ...env,
            BENCH_CHART_FALLBACK: '1',
            BENCH_OUTPUT: resolve(output, 'charts-fallback.json'),
          },
        ),
      )
    stages.push(
      stage(
        `date-hydration-${mode}`,
        ['exec', 'node', 'examples/date-picker/run-hydration.mjs'],
        {
          ...env,
          BENCH_OUTPUT: resolve(output, `date-hydration-${mode}.json`),
        },
      ),
    )
    stages.push(
      stage(
        `generator-hydration-${mode}`,
        ['exec', 'node', 'examples/generator/run-hydration.mjs'],
        {
          ...env,
          BENCH_OUTPUT: resolve(output, `generator-hydration-${mode}.json`),
        },
      ),
    )
    stages.push(
      stage(
        `platform-hydration-${mode}`,
        ['exec', 'node', 'examples/platform/run.mjs', '--hydration'],
        {
          ...env,
          BENCH_OUTPUT: resolve(output, `platform-hydration-${mode}.json`),
        },
      ),
    )
    stages.push(
      stage(
        `form-hydration-${mode}`,
        ['exec', 'node', 'examples/form-contract/run-hydration.mjs'],
        {
          ...env,
          BENCH_OUTPUT: resolve(output, `form-hydration-${mode}.json`),
        },
      ),
    )
    stages.push(
      stage(
        `hydration-${mode}`,
        ['exec', 'node', 'examples/hydration/run.mjs'],
        { ...env, BENCH_OUTPUT: resolve(output, `hydration-${mode}.json`) },
      ),
    )
  }
  stages.push(
    stage(
      'components-popup-disposal-heap',
      ['exec', 'node', 'examples/components/run.mjs'],
      {
        NODE_ENV: 'development',
        BENCH_DEVELOPMENT: '1',
        BENCH_CASE_PATTERN:
          '^popup disposal removes open portals and aborts pending row saves$',
        BENCH_WORKLOAD: '1',
        BENCH_TIMEOUT: '15000',
        BENCH_HEAPS: resolve(output, 'components-popup-disposal-heaps'),
        BENCH_OUTPUT: resolve(output, 'components-popup-disposal-heap.json'),
      },
    ),
  )
  stages.push(
    stage(
      'components-live-browser',
      ['exec', 'node', 'examples/components/run-live.mjs'],
      {
        NODE_ENV: 'development',
        BENCH_OUTPUT: resolve(output, 'components-live.json'),
      },
    ),
  )
  stages.push(
    stage('previews-browser', ['exec', 'node', 'examples/run-previews.mjs'], {
      NODE_ENV: 'development',
      BENCH_DEVELOPMENT: '1',
      BENCH_OUTPUT: resolve(output, 'previews.json'),
    }),
  )
  if (wamn) {
    stages.push(
      stage('wamn-inputs', ['exec', 'node', 'examples/wamn/check-inputs.mjs']),
      stage('wamn-types', [
        'exec',
        'tsc',
        '--project',
        'examples/wamn/tsconfig.json',
      ]),
      stage('wamn-lint', [
        'exec',
        'eslint',
        ...[
          'App.tsx',
          'createWamnTable.ts',
          'transport.ts',
          'main.tsx',
          'vite.config.ts',
        ].map((file) => `examples/wamn/${file}`),
      ]),
    )
    stages.push(
      stage('wamn-generator-types', [
        'exec',
        'tsc',
        '--project',
        'examples/wamn-generator/tsconfig.json',
      ]),
    )
    for (const mode of ['source', 'distribution', 'development']) {
      const env = {
        NODE_ENV: mode === 'development' ? 'development' : 'production',
        BENCH_DISTRIBUTION: mode === 'distribution' ? '1' : '',
        BENCH_DEVELOPMENT: mode === 'development' ? '1' : '',
      }
      stages.push(
        stage(
          `wamn-${mode}-build`,
          ['exec', 'vite', 'build', '--config', 'examples/wamn/vite.config.ts'],
          env,
        ),
        stage(
          `wamn-${mode}-browser`,
          ['exec', 'node', 'examples/wamn/run.mjs'],
          { ...env, BENCH_OUTPUT: resolve(output, `wamn-${mode}.json`) },
        ),
      )
      stages.push(
        stage(
          `wamn-generator-${mode}-build`,
          [
            'exec',
            'vite',
            'build',
            '--config',
            'examples/wamn-generator/vite.config.ts',
          ],
          env,
        ),
        stage(
          `wamn-generator-${mode}-browser`,
          ['exec', 'node', 'examples/wamn-generator/run.mjs'],
          {
            ...env,
            BENCH_OUTPUT: resolve(output, `wamn-generator-${mode}.json`),
          },
        ),
        stage(
          `wamn-generator-${mode}-hydration`,
          ['exec', 'node', 'examples/wamn-generator/run.mjs', '--hydration'],
          {
            ...env,
            BENCH_OUTPUT: resolve(
              output,
              `wamn-generator-hydration-${mode}.json`,
            ),
          },
        ),
      )
    }
  }
  return stages
}

export function qualificationEnvironment(environment = process.env) {
  // Never inherit scenario selectors, external review URLs, or profiling flags.
  const env = Object.fromEntries(
    Object.entries(environment).filter(([key]) => !key.startsWith('BENCH_')),
  )
  if (environment.BENCH_EXECUTABLE_PATH)
    env.BENCH_EXECUTABLE_PATH = environment.BENCH_EXECUTABLE_PATH
  Object.assign(env, {
    NODE_ENV: 'production',
    BENCH_WORKLOADS: '0',
    BENCH_WORKLOAD: '0',
    BENCH_SCENARIOS: '1',
  })
  return env
}

async function main() {
  const args = process.argv.slice(2)
  if (args.includes('--affected')) {
    const base = process.env.NX_BASE
    if (!base) throw new Error('--affected requires NX_BASE')
    const paths = execFileSync(
      'git',
      ['diff', '--name-only', '-z', `${base}...HEAD`],
      { cwd: root, encoding: 'utf8' },
    ).split('\0')
    const selected = selectsQualification(paths)
    if (args.includes('--select')) {
      if (process.env.GITHUB_OUTPUT)
        await appendFile(process.env.GITHUB_OUTPUT, `selected=${selected}\n`)
      console.log(`Qualification selected: ${selected}`)
      return
    }
    if (!selected) return
  }
  const output = resolve(
    root,
    process.env.QUALIFICATION_OUTPUT ?? 'test-results/runs',
  )
  const wamn = args.includes('--wamn')
  const milestone = args.includes('--milestone')
  const plan = (directory) =>
    qualificationStages(directory, { wamn }).filter(
      (stage) => !stage.milestone || milestone,
    )
  if (args.includes('--plan')) {
    console.log(JSON.stringify(plan(resolve(output, '<unique-run>')), null, 2))
    return
  }
  return withArtifactRun(
    {
      suite: 'qualification',
      mode: 'matrix',
      base: output,
      requestedOutput: undefined,
      limits: [
        'Serial qualification; every stage retains its existing mode and coverage contract.',
      ],
    },
    async (artifacts) => {
      const output = artifacts.directory
      const stages = plan(output)
      const report = { stages: [] }
      const env = qualificationEnvironment()
      for (const stage of stages) {
        console.log(`Qualification: ${stage.name}`)
        const log = createWriteStream(resolve(output, `${stage.name}.log`), {
          flags: 'wx',
        })
        const logFailures = []
        const logged = finished(log).catch((error) => {
          logFailures.push({ message: error.message, stack: error.stack })
        })
        const result = await new Promise((done) => {
          const child = spawn('pnpm', stage.args, {
            cwd: root,
            env: {
              ...env,
              ...stage.env,
              BENCH_ARTIFACT_PARENT: artifacts.directory,
              BENCH_ARTIFACT_STAGE: stage.name,
            },
            stdio: ['ignore', 'pipe', 'pipe'],
          })
          child.stdout.on('data', (bytes) => {
            process.stdout.write(bytes)
            if (!log.destroyed) log.write(bytes)
          })
          child.stderr.on('data', (bytes) => {
            process.stderr.write(bytes)
            if (!log.destroyed) log.write(bytes)
          })
          child.on('error', (error) => {
            if (!log.destroyed) log.write(`${error.stack}\n`)
            done({ status: 1, error: error.message })
          })
          child.on('close', (status, signal) => done({ status, signal }))
        })
        log.end()
        await logged
        if (logFailures.length) {
          result.logFailures = logFailures
          result.processStatus = result.status
          result.status = result.status || 1
        }
        report.stages.push({ ...stage, ...result })
        if (result.status !== 0) report.firstFailure ??= stage.name
        await artifacts.writeReport(report)
        await writeFile(
          resolve(output, 'summary.json'),
          JSON.stringify(report, null, 2) + '\n',
        )
        if (result.status !== 0) {
          process.exitCode = 1
          break
        }
      }
    },
  )
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  await main()
}
