import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'

import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../../', import.meta.url))
const script = 'scripts/check-changed.mjs'
const toast = 'packages/components/src/components/Toast.tsx'
const css = 'packages/components/src/styles/'

function check(args, env = {}) {
  const result = spawnSync(process.execPath, [script, ...args], {
    cwd: root,
    encoding: 'utf8',
    env: { ...process.env, ...env },
  })
  assert.ifError(result.error)
  return result
}

function dryRun(...paths) {
  const result = check(['--dry-run', ...paths])
  assert.equal(result.status, 0, result.stderr)
  return result.stdout.split('\n').filter((line) => /^\d+\./.test(line))
}

test('component and style changes select scoped cases and share their package type check', () => {
  const steps = dryRun(
    toast,
    `${css}components.css`,
    `${css}decoration.css`,
    toast,
  )
  assert.equal(steps.length, 5)
  assert.match(steps[0], /prettier --check/)
  assert.equal(
    steps[1],
    `2. pnpm exec oxlint --no-error-on-unmatched-pattern ${toast}`,
  )
  assert.match(
    steps[2],
    /vitest related --run .*components\.css .*decoration\.css/,
  )
  assert.equal(
    steps[3],
    '4. pnpm exec tsc --project packages/components/tsconfig.json',
  )
  assert.match(
    steps[4],
    /BENCH_CASE_PATTERN=.*\[Tt\]oast.*\^icons:.*components\/run\.mjs/,
  )
  assert.match(steps[4], /\^gallery: input decoration preserves controls/)
  assert.match(
    steps[4],
    /\^gallery: Sketchy selected tabs keep their hit targets/,
  )
  assert.match(steps[4], /\^table title: long titles preserve controls/)
})
