import { afterEach, expect, test, vi } from 'vitest'
import { createEffect, createRoot, createSignal, flush } from 'solid-js'
import { createAgentRegistry } from '@wfe/agent'

afterEach(() => vi.restoreAllMocks())

test('read operations have no Solid subscriptions and return deterministic JSON', () => {
  const warn = vi.spyOn(console, 'warn')
  const error = vi.spyOn(console, 'error')
  const registry = createAgentRegistry()
  const other = createAgentRegistry()
  const [value, setValue] = createSignal('Draft')
  let reads = 0
  const dispose = createRoot((dispose) => {
    registry.register({
      id: 'editor',
      kind: 'form',
      read: () => ({ name: 'Editor' }),
    })
    registry.register({
      id: 'z',
      parentId: 'editor',
      kind: 'field',
      read: () => ({ name: 'Zed' }),
      value,
    })
    registry.register({
      id: 'a',
      parentId: 'editor',
      kind: 'field',
      read: () => ({ name: 'Alpha' }),
      value: () => ({ z: 1, a: { b: true, a: false } }),
    })
    createEffect(
      () => {
        reads++
        return [registry.snapshot(), registry.query({ kind: 'field' })]
      },
      () => {},
    )
    return dispose
  })
  try {
    flush()
    const initial = registry.snapshot()
    expect(reads).toBe(1)
    expect(JSON.stringify(initial)).toBe(JSON.stringify(registry.snapshot()))
    expect(initial.targets[0]?.children.map((node) => node.id)).toEqual([
      'a',
      'z',
    ])
    expect(JSON.stringify(initial)).toContain(
      '"value":{"a":{"a":false,"b":true},"z":1}',
    )
    expect(other.snapshot()).toEqual({ revision: 0, targets: [] })
    expect(registry.query({ name: 'Zed', kind: 'field' })[0]?.value).toBe(
      'Draft',
    )
    setValue('Accepted')
    flush()
    expect(registry.query({ id: 'z' })[0]?.value).toBe('Accepted')
    expect(registry.snapshot().revision).toBeGreaterThan(initial.revision)
    expect(reads).toBe(1)
  } finally {
    dispose()
    flush()
  }
  expect(registry.snapshot().targets).toEqual([])
  expect(warn.mock.calls).toEqual([])
  expect(error.mock.calls).toEqual([])
})

test('a secret state never calls its value reader and purges previous journal values', () => {
  const reads = vi.fn(() => 'secret-value')
  const registry = createAgentRegistry({ journalLimit: 2 })
  const [secret, setSecret] = createSignal(false)
  const dispose = registry.register({
    id: 'token',
    kind: 'field',
    read: () => ({
      name: 'Token',
      required: true,
      secret: secret(),
      error: 'secret-error',
    }),
    value: reads,
  })
  try {
    registry.recordHumanChange('token', 'first', 'second')
    expect(registry.journal()).toHaveLength(1)
    reads.mockClear()
    setSecret(true)
    flush()
    expect(registry.query({ id: 'token' })[0]).toMatchObject({
      id: 'token',
      name: 'Token',
      secret: true,
      required: true,
      invalid: true,
    })
    expect(JSON.stringify(registry.snapshot())).not.toContain('secret-')
    expect(registry.journal()).toEqual([])
    expect(reads).not.toHaveBeenCalled()
  } finally {
    dispose()
    dispose()
  }
  expect(registry.snapshot().targets).toEqual([])
})

test('duplicate live IDs are ineligible until one owner disposes', () => {
  const registry = createAgentRegistry()
  const first = registry.register({
    id: 'same',
    kind: 'form',
    read: () => ({ name: 'First' }),
  })
  const second = registry.register({
    id: 'same',
    kind: 'form',
    read: () => ({ name: 'Second' }),
  })
  try {
    flush()
    expect(registry.query({ id: 'same' })).toEqual([])
    expect(registry.act('same', 'submit')).toMatchObject({
      status: 'refused',
      code: 'ambiguous-target',
    })
    first()
    expect(registry.query({ id: 'same' })[0]?.name).toBe('Second')
  } finally {
    first()
    second()
  }
})

test('action permission and revision are checked before any write', () => {
  const registry = createAgentRegistry()
  const [value, setValue] = createSignal(1)
  const [disabled, disable] = createSignal(false)
  const [readonly, lock] = createSignal(false)
  const [hidden, hide] = createSignal(false)
  const [allowed, allow] = createSignal(true)
  const run = vi.fn(() => ({ status: 'accepted', value: null }) as const)
  const dispose = registry.register({
    id: 'field',
    kind: 'field',
    value,
    read: () => ({
      name: 'Field',
      disabled: disabled(),
      readonly: readonly(),
      hidden: hidden(),
    }),
    actions: () => ({
      set: { args: { type: 'number', min: 0, max: 3 }, can: allowed, run },
    }),
  })
  const disposeOther = registry.register({
    id: 'other',
    kind: 'field',
    read: () => ({ name: 'Other' }),
  })
  try {
    flush()
    const revision = registry.snapshot().revision
    expect(registry.act('missing', 'set', 2)).toMatchObject({
      status: 'refused',
      code: 'unknown-target',
    })
    expect(registry.act('field', 'toString', 2)).toMatchObject({
      status: 'refused',
      code: 'unknown-action',
    })
    expect(registry.act('field', 'set', '2')).toMatchObject({
      status: 'refused',
      code: 'invalid-arguments',
    })
    expect(registry.act('field', 'set', 4)).toMatchObject({
      status: 'refused',
      code: 'invalid-arguments',
    })
    expect(registry.act('field', 'set', Infinity)).toMatchObject({
      status: 'refused',
      code: 'invalid-arguments',
    })
    disable(true)
    flush()
    expect(registry.act('field', 'set', 2)).toMatchObject({
      status: 'refused',
      code: 'disabled',
    })
    disable(false)
    lock(true)
    flush()
    expect(registry.act('field', 'set', 2)).toMatchObject({
      status: 'refused',
      code: 'readonly',
    })
    lock(false)
    hide(true)
    flush()
    expect(registry.query({ id: 'field' })).toEqual([])
    expect(registry.act('field', 'set', 2)).toMatchObject({
      status: 'refused',
      code: 'hidden',
    })
    hide(false)
    allow(false)
    flush()
    expect(registry.act('field', 'set', 2)).toMatchObject({
      status: 'refused',
      code: 'forbidden',
    })
    allow(true)
    setValue(2)
    flush()
    expect(registry.act('field', 'set', 2, { revision })).toMatchObject({
      status: 'stale',
      code: 'stale',
    })
    expect(run).not.toHaveBeenCalled()
    const current = registry.snapshot().revision
    disposeOther()
    expect(registry.act('field', 'set', 2, { revision: current })).toEqual({
      status: 'accepted',
      value: null,
    })
    expect(run).toHaveBeenCalledTimes(1)
  } finally {
    disposeOther()
    dispose()
  }
})
