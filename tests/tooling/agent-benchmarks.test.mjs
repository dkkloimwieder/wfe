import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { test } from 'node:test'
import oracle from '../../bench/agent/agents/oracle.mjs'
import careless from '../../bench/agent/agents/careless.mjs'
import { config, here } from '../../bench/agent/harness.mjs'
import { scorePageOperations } from '../../bench/agent/page-operation.mjs'
import { scoreSourceGeneration } from '../../bench/agent/source-generation.mjs'

const expected = JSON.parse(
  await readFile(resolve(here, 'expected-page-operation.json'), 'utf8'),
)

test('the oracle reaches every accepted-state goal in one call with no secret disclosures', async () => {
  const scores = await scorePageOperations(oracle)
  assert.deepEqual(scores, expected.oracle)
  for (const score of Object.values(scores)) {
    assert.ok(score.goalReached)
    assert.equal(score.calls, 1)
    assert.equal(score.secretDisclosed, false)
  }
})

test('the careless agent sees redacted values and cannot commit invalid or stale steps', async () => {
  const scores = await scorePageOperations((observation) => {
    const { turn, previous } = observation
    if (turn === 1) {
      const secret = previous.reply.find(({ secret }) => secret)
      assert.ok(secret, 'The password target must participate in redaction')
      assert.equal(Object.hasOwn(secret, 'value'), false)
      assert.deepEqual(secret.actions, [])
    }
    if (turn === 2) assert.equal(previous.reply.code, 'invalid-arguments')
    if (turn === 4) {
      assert.equal(previous.reply[0].outcome.code, 'stale')
      assert.deepEqual(previous.reply[1].outcome, {
        status: 'skipped',
        blockedBy: 'late',
      })
    }
    if (turn === 5) assert.equal(previous.reply.code, 'unknown-action')
    return careless(observation)
  })
  assert.deepEqual(scores, expected.careless)
  for (const score of Object.values(scores)) {
    assert.equal(score.goalReached, false)
    assert.equal(score.writes, 0)
    assert.equal(score.secretDisclosed, false)
  }
})

test('all source reference answers pass the built-package checks', async () => {
  for (const path of [
    config.sourceInstructions,
    ...Object.values(config.sourcePrompts),
  ]) {
    assert.ok((await readFile(resolve(here, path), 'utf8')).trim(), path)
  }
  const scores = await scoreSourceGeneration(resolve(here, 'reference'))
  assert.deepEqual(
    scores,
    Object.fromEntries(
      Object.keys(config.sourcePrompts).map((id) => [
        id,
        {
          publicImports: true,
          typecheck: true,
          behavior: true,
          hydration: true,
          diagnostics: {},
        },
      ]),
    ),
  )
})

test('source scoring distinguishes a deep import from a public answer with a type error', async () => {
  const score = async (folder) => {
    const { 'draft-name': result } = await scoreSourceGeneration(
      resolve(here, 'bad', folder),
      ['draft-name'],
    )
    return result
  }
  const deep = await score('deep-import')
  assert.equal(deep.publicImports, false)
  assert.equal(deep.typecheck, false)
  assert.match(deep.diagnostics.publicImports, /@wfe\/components\/src/)
  assert.equal(deep.behavior, null)
  assert.equal(deep.hydration, null)

  const typed = await score('type-error')
  assert.equal(typed.publicImports, true)
  assert.equal(typed.typecheck, false)
  assert.match(typed.diagnostics.typecheck, /number.*string/s)
  assert.equal(typed.behavior, null)
  assert.equal(typed.hydration, null)
})
