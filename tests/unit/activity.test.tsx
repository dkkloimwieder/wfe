import {
  fireEvent,
  render,
  cleanup,
  screen,
  waitFor,
} from '@solidjs/testing-library'
import { flush } from 'solid-js'
import { expect, test, vi, afterEach, describe } from 'vitest'
import {
  ToastProvider,
  useToaster,
  type ToastMessages,
  type Toaster,
} from '@wfe/components/toast'
import { LogViewport } from '@wfe/components/log-viewport'

describe('toast provider', () => {
  function renderToaster(
    maxVisible: number,
    messages?: Partial<ToastMessages>,
  ) {
    let toaster!: Toaster
    function App() {
      toaster = useToaster()
      return <button type="button">Outside</button>
    }
    const view = render(() => (
      <ToastProvider maxVisible={maxVisible} messages={messages}>
        <App />
      </ToastProvider>
    ))
    return { view, toaster }
  }

  test('toasts stack in order and keep their controls through updates', () => {
    const { view, toaster } = renderToaster(2, { close: 'Cerrar' })
    const live = view.getByRole('status')
    expect(live.textContent).toBe('')
    const outside = view.getByRole('button', { name: 'Outside' })
    outside.focus()

    const onClick = vi.fn()
    const first = toaster.show({
      title: 'Upload failed',
      tone: 'danger',
      persistent: true,
      action: { label: 'Retry', onClick },
    })
    const second = toaster.show({ title: 'Draft saved', persistent: true })
    const third = toaster.show({ title: 'Original title', persistent: true })
    const removed = toaster.show({
      title: 'Removed from queue',
      persistent: true,
    })
    toaster.update(third, { title: 'Copy saved' })
    toaster.dismiss(removed)
    flush()

    const headings = () =>
      view.queryAllByRole('heading').map((node) => node.textContent)
    expect(headings()).toEqual(['Upload failed', 'Draft saved'])
    expect(live.textContent).toContain('Upload failed')
    expect(live.textContent).not.toContain('Copy saved')

    const action = view.getByRole('button', { name: 'Retry' })
    action.focus()
    fireEvent.click(action)
    expect(onClick).toHaveBeenCalledTimes(1)
    toaster.update(first, { description: 'Connection lost', tone: 'warning' })
    flush()
    expect(view.getByRole('status')).toBe(live)
    expect(live.textContent).toContain('Upload failed Connection lost')
    expect(document.activeElement).toBe(action)

    fireEvent.keyDown(action, { key: 'Escape' })
    flush()
    expect(headings()).toEqual(['Draft saved', 'Copy saved'])
    expect(document.activeElement).toBe(outside)
    toaster.dismiss(second)
    flush()
    const close = view.getByRole('button', { name: 'Cerrar' })
    expect(close.getAttribute('aria-label')).toBe('Cerrar')
    fireEvent.click(close)
    flush()
    expect(headings()).toEqual([])
  })
})

describe('log viewport', () => {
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
})
