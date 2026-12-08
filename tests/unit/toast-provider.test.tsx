import { fireEvent, render } from '@solidjs/testing-library'
import { flush } from 'solid-js'
import { afterEach, expect, test, vi } from 'vitest'
import { ToastProvider, useToaster } from '@wfe/components/toast'
import type { Toaster } from '@wfe/components/toast'

afterEach(() => vi.useRealTimers())

function renderToaster(maxVisible: number) {
  let toaster!: Toaster
  function App() {
    toaster = useToaster()
    return <button type="button">Outside</button>
  }
  const view = render(() => (
    <ToastProvider maxVisible={maxVisible} messages={{ close: 'Cerrar' }}>
      <App />
    </ToastProvider>
  ))
  return { view, toaster }
}

test('toasts stack in order and keep their controls through updates', () => {
  const { view, toaster } = renderToaster(2)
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
  expect(
    action.closest('[data-slot="toast-root"]')?.getAttribute('data-tone'),
  ).toBe('warning')
  expect(document.activeElement).toBe(action)

  fireEvent.keyDown(action, { key: 'Escape' })
  flush()
  expect(headings()).toEqual(['Draft saved', 'Copy saved'])
  expect(document.activeElement).toBe(outside)
  toaster.dismiss(second)
  flush()
  const close = view.getByRole('button', { name: 'Dismiss notification' })
  expect(close.textContent).toBe('Cerrar')
  fireEvent.click(close)
  flush()
  expect(headings()).toEqual([])
})

test('visible toasts count down only while neither hovered nor focused', () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] })
  const { view, toaster } = renderToaster(1)
  const first = toaster.show({ title: 'First', duration: 1000 })
  toaster.show({ title: 'Next', duration: 300 })
  flush()

  const close = view.getByRole('button', { name: 'Dismiss notification' })
  const toast = close.closest('[data-slot="toast-root"]')!
  vi.advanceTimersByTime(400)
  fireEvent.pointerEnter(toast, { pointerType: 'mouse' })
  close.focus()
  fireEvent.pointerLeave(toast, { pointerType: 'mouse' })
  vi.advanceTimersByTime(1200)
  flush()
  expect(view.getByRole('heading').textContent).toBe('First')

  view.getByRole('button', { name: 'Outside' }).focus()
  toaster.update(first, { title: 'Updated' })
  flush()
  vi.advanceTimersByTime(599)
  flush()
  expect(view.getByRole('heading').textContent).toBe('Updated')
  vi.advanceTimersByTime(1)
  flush()
  expect(view.getByRole('heading').textContent).toBe('Next')

  vi.advanceTimersByTime(299)
  flush()
  expect(view.getByRole('heading').textContent).toBe('Next')
  vi.advanceTimersByTime(1)
  flush()
  expect(view.queryByRole('heading')).toBeNull()
})
