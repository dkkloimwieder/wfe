import { afterEach, expect, test, vi } from 'vitest'
import { createSignal, flush } from 'solid-js'
import { createAgentRegistry } from '@wfe/agent'

afterEach(() => vi.restoreAllMocks())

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
