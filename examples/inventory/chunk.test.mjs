import assert from 'node:assert/strict'
import test from 'node:test'
import { createChunk } from './chunk.ts'
import { operatorPages, parseRoute } from './routes.ts'

test('starts lazily, shares a pending request and caches the resolved module', async () => {
  let calls = 0
  const module = { name: 'records' }
  const read = createChunk(
    async () => {
      calls++
      return module
    },
    async () => assert.fail('An open should reuse the cached module.'),
  )
  assert.equal(calls, 0)
  const loading = read(0)
  assert.equal(read(0), loading)
  assert.deepEqual(await loading, { loaded: true, module })
  assert.deepEqual(read(0), { loaded: true, module })
  assert.equal(calls, 1)
})

test('retries a failed chunk and caches the recovered module', async () => {
  const module = { name: 'operator' }
  const read = createChunk(
    async () => {
      throw new Error('Request failed')
    },
    async () => module,
  )
  assert.deepEqual(await read(0), { loaded: false })
  assert.deepEqual(await read(1), { loaded: true, module })
  assert.deepEqual(read(0), { loaded: true, module })
})

test('resolves record and operator URLs from the eager route data', () => {
  assert.deepEqual(parseRoute('/inventory/inv-1001/'), {
    type: 'record',
    id: 'INV-1001',
  })
  assert.deepEqual(parseRoute('/transaction/tx-1001'), {
    type: 'transaction',
    id: 'TX-1001',
  })
  for (const page of operatorPages)
    assert.deepEqual(parseRoute(page.href), { type: page.id })
  assert.deepEqual(parseRoute('/operator/unknown'), { type: 'missing' })
})
