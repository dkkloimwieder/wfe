import { expect, test, vi, afterEach, describe } from 'vitest'
import { collection, type Change } from '@wfe/sync'
import { applyChanges } from '@wfe/sync/internal'
import { deferred, feedOf, order, tick, type Order } from './sync-fixtures'
import { precache } from '@wfe/sync/worker'

describe('sync collection', () => {
  const ids = (c: { toArray: Order[] }) => c.toArray.map((row) => row.id).sort()
  const change = (
    id: string,
    row_version: number,
    quantity?: number,
  ): Change<Order> =>
    quantity === undefined
      ? { id, row_version, deleted: true }
      : {
          id,
          row_version,
          deleted: false,
          data: order(id, row_version, quantity),
        }

  test('fill calls list once and marks the collection ready', async () => {
    const page = deferred<Order[]>()
    const feed = feedOf([])
    vi.mocked(feed.list).mockImplementationOnce(async () => ({
      rows: await page.promise,
      cursor: 'end',
    }))
    const c = collection(feed, 'all', { key: 'orders:all' })
    expect(feed.list).toHaveBeenCalledTimes(1)
    expect(feed.list).toHaveBeenCalledWith('all', expect.any(AbortSignal))
    expect(c.status).toBe('loading')
    expect(c.size).toBe(0)
    expect(c.utils.complete()).toBe(true)
    page.resolve([order('a', 1), order('b', 1)])
    await tick()
    expect(c.status).toBe('ready')
    expect(c.utils.complete()).toBe(true)
    expect(ids(c)).toEqual(['a', 'b'])
    expect(c.get('a')?.quantity).toBe(1)
    expect(c.utils.error()).toBeUndefined()
    expect(feed.list).toHaveBeenCalledTimes(1)
    expect(feed.changes).not.toHaveBeenCalled()
  })

  test('applyChanges deletes, inserts, and updates by the row_version rule', async () => {
    const c = collection(
      feedOf([[order('a', 1), order('b', 1), order('c', 2)]]),
      'all',
      { key: 'orders:all' },
    )
    await tick()
    const batches: string[][] = []
    const subscription = c.subscribeChanges(
      (changes) => {
        batches.push(changes.map((entry) => `${entry.type}:${entry.key}`))
      },
      { includeInitialState: false },
    )
    applyChanges(c, [
      change('a', 1),
      change('d', 1, 4),
      change('b', 2, 7),
      change('c', 2, 9),
      change('c', 1, 9),
      change('zz', 1),
    ])
    expect(ids(c)).toEqual(['b', 'c', 'd'])
    expect(c.get('b')).toMatchObject({ row_version: 2, quantity: 7 })
    expect(c.get('c')).toMatchObject({ row_version: 2, quantity: 9 })
    expect(c.get('d')).toMatchObject({ row_version: 1, quantity: 4 })
    expect(batches).toEqual([['delete:a', 'insert:d', 'update:b', 'update:c']])
    applyChanges(c, [change('d', 2, 5), change('d', 3, 6), change('b', 3)])
    expect(c.get('d')).toMatchObject({ row_version: 3, quantity: 6 })
    expect(c.has('b')).toBe(false)
    expect(batches).toHaveLength(2)
    subscription.unsubscribe()
  })
})

describe('sync worker', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  const scopeUrl = 'https://app.example/shop/'

  /** A worker scope stand-in: listeners, caches, clients and fetch. */
  function workerScope() {
    const listeners = new Map<string, (event: unknown) => void>()
    const stores = new Map<string, Map<string, string>>()
    const caches = {
      open: vi.fn(async (name: string) => {
        const store = stores.get(name) ?? new Map<string, string>()
        stores.set(name, store)
        return {
          addAll: async (urls: string[]) => {
            for (const url of urls) store.set(url, `cached ${url}`)
          },
          match: async (url: string) => store.get(url),
        }
      }),
      keys: async () => [...stores.keys()],
      delete: vi.fn(async (name: string) => stores.delete(name)),
    }
    const network = vi.fn(
      async (request: { url: string }): Promise<string | Response> =>
        `network ${request.url}`,
    )
    const claim = vi.fn(async () => {})
    const skipWaiting = vi.fn(async () => {})
    vi.stubGlobal('registration', { scope: scopeUrl })
    vi.stubGlobal('clients', { claim })
    vi.stubGlobal('caches', caches)
    vi.stubGlobal('skipWaiting', skipWaiting)
    vi.stubGlobal('fetch', network)
    vi.stubGlobal('addEventListener', (type: string, listener: () => void) =>
      listeners.set(type, listener),
    )
    /** Dispatch an extendable event and wait for its work. */
    async function extend(type: 'install' | 'activate') {
      const work: Promise<unknown>[] = []
      listeners.get(type)!({ waitUntil: (p: Promise<unknown>) => work.push(p) })
      await Promise.all(work)
    }
    /** Dispatch a fetch; undefined means the worker left it to the network. */
    async function request(url: string, method = 'GET', mode = 'cors') {
      let answer: Promise<unknown> | undefined
      listeners.get('fetch')!({
        request: { url, method, mode },
        respondWith: (p: Promise<unknown>) => (answer = p),
      })
      return answer && (await answer)
    }
    const message = (data: unknown) => listeners.get('message')!({ data })
    return {
      stores,
      caches,
      network,
      claim,
      skipWaiting,
      extend,
      request,
      message,
    }
  }

  const manifest = [
    './',
    'index.html',
    'assets/index-abc.js',
    'assets/index-def.css',
  ]

  test('an offline deep navigation returns the cached fallback', async () => {
    const scope = workerScope()
    precache(manifest)
    await scope.extend('install')
    scope.network.mockRejectedValueOnce(new TypeError('offline'))
    expect(
      await scope.request(
        `${scopeUrl}pallets/42?tab=details`,
        'GET',
        'navigate',
      ),
    ).toBe(`cached ${scopeUrl}index.html`)
  })
})
