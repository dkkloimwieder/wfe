import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
import { afterEach, expect, test, vi } from 'vitest'
import {
  AttachmentList,
  type Attachment,
} from '@wfe/components/attachment-list'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

test('owns image URLs until the file changes, the row is removed, or the list is disposed', async () => {
  const photo = new File(['photo'], 'sample.png', { type: 'image/png' })
  const changedPhoto = new File(['new'], 'changed.jpg', { type: 'image/jpeg' })
  const otherPhoto = new File(['second'], 'other.webp', { type: 'image/webp' })
  const pdf = new File(['notes'], 'notes.pdf', { type: 'application/pdf' })
  const create = vi.fn(
    (blob: Blob | MediaSource) => `blob:${(blob as File).name}`,
  )
  const revoke = vi.fn()
  vi.stubGlobal(
    'URL',
    class extends URL {
      static createObjectURL = create
      static revokeObjectURL = revoke
    },
  )
  const [items, setItems] = createSignal<readonly Attachment[]>([
    { id: 'first', file: photo, state: 'idle' },
    { id: 'second', file: otherPhoto, state: 'done' },
    { id: 'document', file: pdf, state: 'error', message: 'No connection' },
  ])
  const { unmount } = render(() => <AttachmentList items={items()} />)
  await waitFor(() =>
    expect(create.mock.calls).toEqual([[photo], [otherPhoto]]),
  )
  setItems((previous) =>
    previous.map((item) =>
      item.id === 'first'
        ? { ...item, state: 'uploading', progress: 40 }
        : item,
    ),
  )
  flush()
  expect(
    screen
      .getByRole('progressbar', { name: 'sample.png' })
      .getAttribute('value'),
  ).toBe('40')
  expect(create.mock.calls).toEqual([[photo], [otherPhoto]])
  expect(revoke).not.toHaveBeenCalled()

  setItems((previous) =>
    previous.map((item) =>
      item.id === 'first' ? { ...item, file: changedPhoto } : item,
    ),
  )
  await waitFor(() =>
    expect(create.mock.calls).toEqual([[photo], [otherPhoto], [changedPhoto]]),
  )
  expect(revoke.mock.calls).toEqual([['blob:sample.png']])
  setItems((previous) => previous.filter(({ id }) => id !== 'first'))
  await waitFor(() =>
    expect(revoke.mock.calls).toEqual([
      ['blob:sample.png'],
      ['blob:changed.jpg'],
    ]),
  )
  expect(create.mock.calls.some(([blob]) => blob === pdf)).toBe(false)
  unmount()
  expect(revoke.mock.calls).toEqual([
    ['blob:sample.png'],
    ['blob:changed.jpg'],
    ['blob:other.webp'],
  ])
})

test('preserves a rejected removal and hands focus to a remaining attachment after acceptance', async () => {
  const file = new File(['a'], 'one.txt', { type: 'text/plain' })
  const other = new File(['b'], 'two.txt', { type: 'text/plain' })
  const [items, setItems] = createSignal<readonly Attachment[]>([
    { id: 1, file, state: 'error', message: 'Timed out' },
    { id: 2, file: other, state: 'idle' },
  ])
  let accept = false
  const retry = vi.fn()
  render(() => (
    <AttachmentList
      items={items()}
      onRemove={(item) => {
        if (!accept) return false
        setItems((previous) => previous.filter(({ id }) => id !== item.id))
        return true
      }}
      onRetry={retry}
      renderRetry={(item, action) => (
        <button
          type="button"
          disabled={action.disabled}
          onClick={action.request}
        >
          Upload {item.file.name} again
        </button>
      )}
    />
  ))
  fireEvent.click(screen.getByRole('button', { name: 'Upload one.txt again' }))
  expect(retry).toHaveBeenCalledExactlyOnceWith(items()[0])
  const remove = screen.getByRole('button', { name: 'Remove one.txt' })
  remove.focus()
  fireEvent.click(remove)
  expect(items()).toHaveLength(2)
  expect(document.activeElement).toBe(remove)
  accept = true
  fireEvent.click(remove)
  await waitFor(() =>
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: 'Remove two.txt' }),
    ),
  )
  expect(items()).toHaveLength(1)
})
