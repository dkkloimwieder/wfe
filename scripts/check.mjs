import { spawn } from 'node:child_process'

function run(command, args, env = {}, timeout = 0, label = args.join(' ')) {
  console.log(`Check: ${label}`)
  console.time(label)
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      stdio: 'inherit',
      env: { ...process.env, ...env },
      timeout,
    })
    child.once('error', reject)
    child.once('exit', (code, signal) => {
      console.timeEnd(label)
      if (signal) console.error(`${label} stopped with ${signal}`)
      resolve(code ?? 1)
    })
  })
}

const pnpm = (script, env) => run('pnpm', [script], env)

async function parallel(steps) {
  const results = await Promise.allSettled(steps)
  for (const result of results) {
    if (result.status === 'rejected') throw result.reason
    if (result.value !== 0) return result.value
  }
  return 0
}

async function checkBuiltPackages() {
  let status = await parallel(
    ['types', 'types:unit', 'types:examples', 'test:ssr'].map((name) =>
      pnpm(name),
    ),
  )
  if (status) return status

  for (const name of [
    'test:consumers',
    'test:unit',
    'test:contracts',
    'test',
  ]) {
    status = await pnpm(name, name === 'test:unit' ? { NODE_ENV: 'test' } : {})
    if (status) return status
  }
  return 0
}

async function checkBrowsers() {
  const browserEnv = {
    NODE_ENV: 'production',
    BENCH_APPLICATION_PATTERN: '',
    BENCH_BROWSER: 'chromium',
    BENCH_CASE_PATTERN: '',
    BENCH_DEVELOPMENT: '',
    BENCH_DISTRIBUTION: '',
    BENCH_OUTPUT: undefined,
    BENCH_SOURCE_SERVER: '',
    BENCH_URL: '',
    BENCH_CONTINUE: '',
    BENCH_SCENARIOS: '1',
    BENCH_SHARD: '',
    BENCH_WORKLOAD: '',
    THEME_CASE_PATTERN: '',
    THEME_URL: '',
  }
  const buildExample = (example) =>
    run(
      'pnpm',
      [
        'exec',
        'vite',
        'build',
        '--config',
        `examples/${example}/vite.config.ts`,
      ],
      browserEnv,
    )
  const runExample = (example, shard) =>
    run(
      process.execPath,
      [`examples/${example}/run.mjs`, '--gate'],
      {
        ...browserEnv,
        BENCH_SHARD: shard ?? '',
        NODE_ENV: [
          'inventory',
          'issue-tracker',
          'platform-console',
          'mrp',
          'scheduling',
        ].includes(example)
          ? 'development'
          : 'production',
      },
      600_000,
      shard ? `gallery ${shard}` : `${example} browser`,
    )

  async function runGallery() {
    const status = await buildExample('components')
    if (status) return status

    const shardCount = 3
    console.time('gallery shards')
    try {
      return await parallel(
        Array.from({ length: shardCount }, (_, index) =>
          runExample('components', `${index + 1}/${shardCount}`),
        ),
      )
    } finally {
      console.timeEnd('gallery shards')
    }
  }

  async function runDashboard() {
    const status = await buildExample('dashboard')
    return status || runExample('dashboard')
  }

  // Keep each runner's first failure and finish the other independent suites.
  return parallel([
    runGallery(),
    runExample('inventory'),
    runExample('mrp'),
    runExample('scheduling'),
    runExample('issue-tracker'),
    runExample('platform-console'),
    runDashboard(),
  ])
}

async function main() {
  let status = await parallel(
    ['format:check', 'lint', 'test:integrity'].map((name) => pnpm(name)),
  )
  if (status) return status

  // Finish writing package output before Vite and the remaining checks read it.
  status = await pnpm('build')
  if (status) return status

  if (!process.argv.includes('--browser')) return checkBuiltPackages()
  return parallel([checkBuiltPackages(), checkBrowsers()])
}

process.exitCode = await main()
