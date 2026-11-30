import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
import { afterEach, expect, test, vi } from 'vitest'
import { LogViewport } from '@wfe/components/log-viewport'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

function viewportGeometry(viewport: HTMLElement) {
  Object.defineProperties(viewport, {
    scrollHeight: { configurable: true, get: () => 400 },
    clientHeight: { configurable: true, get: () => 100 },
    scrollTop: {
      configurable: true,
      get: () => top,
      set: (next: number) => {
        top = Math.min(300, next)
      },
    },
    scrollTo: {
      configurable: true,
      value: ({ top }: ScrollToOptions) => {
        if (top !== undefined) viewport.scrollTop = top
      },
    },
  })
  let top = 0
}

test('Home requests older entries once and rejected follow leaves focus on the jump control', async () => {
  const reachStart = vi.fn()
  const request = vi.fn(() => false)
  const entries = Array.from({ length: 40 }, (_, index) => index)
  render(() => (
    <LogViewport
      label="Messages"
      entries={entries}
      getKey={(entry) => entry}
      estimateSize={20}
      follow={false}
      onFollowChange={request}
      onReachStart={reachStart}
      announce
    >
      {(entry) => entry}
    </LogViewport>
  ))
  const viewport = screen.getByRole('log', { name: 'Messages' })
  viewportGeometry(viewport)
  fireEvent.keyDown(viewport, { key: 'Home' })
  fireEvent.keyDown(viewport, { key: 'Home' })
  await waitFor(() => expect(reachStart).toHaveBeenCalledTimes(1))
  const jump = await screen.findByRole('button', { name: 'Jump to latest' })
  jump.focus()
  fireEvent.click(jump)
  expect(request).toHaveBeenCalledExactlyOnceWith(true)
  expect(document.activeElement).toBe(jump)
  expect(viewport.scrollTop).toBe(0)
})

test('updates count only for entries appended beyond the accepted tail', async () => {
  const [entries, setEntries] = createSignal(
    Array.from({ length: 40 }, (_, index) => index + 10),
  )
  render(() => (
    <LogViewport
      label="Output"
      entries={entries()}
      getKey={(entry) => entry}
      estimateSize={20}
      defaultFollow={false}
      jumpCountLabel={(count) => `Show ${count} new lines`}
    >
      {(entry) => entry}
    </LogViewport>
  ))
  const viewport = screen.getByRole('region', { name: 'Output' })
  viewportGeometry(viewport)
  expect(viewport.getAttribute('aria-live')).toBe('off')
  setEntries((current) => [9, ...current])
  flush()
  await screen.findByRole('button', { name: 'Jump to latest' })
  setEntries((current) => [...current, 50, 51])
  const jump = await screen.findByRole('button', { name: 'Show 2 new lines' })
  jump.focus()
  fireEvent.click(jump)
  await waitFor(() => expect(document.activeElement).toBe(viewport))
  await waitFor(() => expect(viewport.scrollTop).toBe(300))
})

test('counts entries that arrive while an empty viewport is paused', async () => {
  const [entries, setEntries] = createSignal<number[]>([])
  render(() => (
    <LogViewport
      entries={entries()}
      getKey={(entry) => entry}
      estimateSize={20}
      defaultFollow={false}
    >
      {(entry) => entry}
    </LogViewport>
  ))
  await waitFor(() =>
    expect(screen.queryByRole('button', { name: /Jump to latest/ })).toBeNull(),
  )
  setEntries([1, 2, 3])
  await screen.findByRole('button', { name: 'Jump to latest (3)' })
  setEntries([])
  await waitFor(() =>
    expect(screen.queryByRole('button', { name: /Jump to latest/ })).toBeNull(),
  )
})

test('disposal disconnects shared element observers', async () => {
  const disconnect = vi.fn()
  const observe = vi.fn()
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe = observe
      unobserve() {}
      disconnect = disconnect
    },
  )
  const { unmount } = render(() => (
    <LogViewport entries={[1, 2]} getKey={(entry) => entry} estimateSize={24}>
      {(entry) => entry}
    </LogViewport>
  ))
  await waitFor(() => expect(observe).toHaveBeenCalled())
  unmount()
  expect(disconnect).toHaveBeenCalled()
})

test('returns to the accepted live edge when the application rejects scrolling away', async () => {
  const request = vi.fn(() => false)
  render(() => (
    <LogViewport
      label="Output"
      entries={Array.from({ length: 40 }, (_, index) => index)}
      getKey={(entry) => entry}
      estimateSize={20}
      follow
      onFollowChange={request}
    >
      {(entry) => entry}
    </LogViewport>
  ))
  const viewport = screen.getByRole('region', { name: 'Output' })
  viewportGeometry(viewport)
  await waitFor(() => expect(viewport.scrollTop).toBe(300))
  viewport.scrollTop = 200
  fireEvent.scroll(viewport)
  expect(request).toHaveBeenCalledExactlyOnceWith(false)
  await waitFor(() => expect(viewport.scrollTop).toBe(300))
  expect(screen.queryByRole('button', { name: 'Jump to latest' })).toBeNull()
})

test('restores focus when a controlled jump is accepted after the request', async () => {
  const [following, setFollowing] = createSignal(false)
  const request = vi.fn()
  render(() => (
    <LogViewport
      label="Output"
      entries={Array.from({ length: 40 }, (_, index) => index)}
      getKey={(entry) => entry}
      estimateSize={20}
      follow={following()}
      onFollowChange={request}
    >
      {(entry) => entry}
    </LogViewport>
  ))
  const viewport = screen.getByRole('region', { name: 'Output' })
  viewportGeometry(viewport)
  const jump = await screen.findByRole('button', { name: 'Jump to latest' })
  jump.focus()
  fireEvent.click(jump)
  expect(request).toHaveBeenCalledExactlyOnceWith(true)
  await Promise.resolve()
  expect(document.activeElement).toBe(jump)
  const focusedWhenHidden: (Element | null)[] = []
  const setAttribute = jump.setAttribute.bind(jump)
  vi.spyOn(jump, 'setAttribute').mockImplementation((name, value) => {
    if (name === 'aria-hidden' && value === 'true')
      focusedWhenHidden.push(document.activeElement)
    setAttribute(name, value)
  })
  setFollowing(true)
  await waitFor(() => expect(document.activeElement).toBe(viewport))
  expect(focusedWhenHidden).toEqual([viewport])
  await waitFor(() => expect(viewport.scrollTop).toBe(300))
})

test('moves focus before hiding the jump button inside a shadow root', async () => {
  const [following, setFollowing] = createSignal(false)
  const host = document.body.appendChild(document.createElement('div'))
  const shadow = host.attachShadow({ mode: 'open' })
  const container = shadow.appendChild(document.createElement('div'))
  const { unmount } = render(
    () => (
      <LogViewport
        label="Output"
        entries={[1, 2]}
        getKey={(entry) => entry}
        estimateSize={20}
        follow={following()}
      >
        {(entry) => entry}
      </LogViewport>
    ),
    { container },
  )
  try {
    const viewport = within(container).getByRole('region', { name: 'Output' })
    viewportGeometry(viewport)
    const jump = await within(container).findByRole('button', {
      name: 'Jump to latest',
    })
    jump.focus()
    expect(document.activeElement).toBe(host)
    expect(shadow.activeElement).toBe(jump)
    const focusedWhenHidden: (Element | null)[] = []
    const setAttribute = jump.setAttribute.bind(jump)
    vi.spyOn(jump, 'setAttribute').mockImplementation((name, value) => {
      if (name === 'aria-hidden' && value === 'true')
        focusedWhenHidden.push(shadow.activeElement)
      setAttribute(name, value)
    })
    setFollowing(true)
    flush()
    expect(focusedWhenHidden).toEqual([viewport])
    expect(shadow.activeElement).toBe(viewport)
  } finally {
    unmount()
    host.remove()
  }
})
