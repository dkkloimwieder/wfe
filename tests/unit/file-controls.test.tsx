import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
import { afterEach, expect, test, vi, describe } from 'vitest'
import {
  AttachmentList,
  type Attachment,
} from '@wfe/components/attachment-list'
import assert from 'node:assert/strict'
import { FileInput } from '@wfe/components/file-input'
import { ImageCrop, type CropRectangle } from '@wfe/components/image-crop'

describe('attachment list', () => {
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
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
    fireEvent.click(
      screen.getByRole('button', { name: 'Upload one.txt again' }),
    )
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
})

describe('file input', () => {
  const text = (name = 'note.txt', content = 'abc', type = 'text/plain') =>
    new File([content], name, { type })
  function pick(input: HTMLInputElement, files: File[]) {
    Object.defineProperty(input, 'files', { configurable: true, value: files })
    fireEvent.change(input, { cancelable: true })
    flush()
  }
  test('controlled picker requests append objects without mutating or deduplicating canonical files', () => {
    const first = text(),
      second = text()
    const original = Object.freeze([first])
    const change = vi.fn<(files: File[]) => void>()
    const h = render(() => (
      <FileInput
        label="Attachments"
        files={original}
        multiple
        onFilesChange={change}
      />
    ))
    const input = h.container.querySelector('input')!
    pick(input, [second])
    assert(change.mock.calls[0])
    expect(change.mock.calls[0][0]).toEqual([first, second])
    expect(change.mock.calls[0]?.[0][1]).toBe(second)
    expect(original.length).toBe(1)
    expect(h.container.querySelectorAll('li').length).toBe(1)
    expect(input.value).toBe('')
    pick(input, [second])
    expect(change).toHaveBeenCalledTimes(2)
  })
})

describe('image crop', () => {
  function loadImage() {
    const image = screen.getByRole<HTMLImageElement>('img', { name: 'Sample' })
    Object.defineProperties(image, {
      naturalWidth: { value: 160 },
      naturalHeight: { value: 100 },
    })
    fireEvent.load(image)
    flush()
    return image
  }

  test('moves and resizes the accepted rectangle in image pixels', async () => {
    const [value, setValue] = createSignal<CropRectangle>({
      x: 20,
      y: 10,
      width: 50,
      height: 50,
    })
    let accept = false
    const request = vi.fn((next: CropRectangle) => {
      if (!accept) return false
      setValue(next)
      return true
    })
    render(() => (
      <ImageCrop
        src="/image.png"
        alt="Sample"
        value={value()}
        aspectRatio={1}
        onChange={request}
      />
    ))
    loadImage()
    const area = screen.getByRole('group', { name: 'Crop area' })
    const announcement = document.querySelector(
      '[data-slot="image-crop-announcement"]',
    )
    expect(announcement?.getAttribute('aria-live')).toBe('polite')
    expect(announcement?.textContent).toBe('')
    fireEvent.keyDown(area, { key: 'ArrowRight' })
    flush()
    expect(announcement?.textContent).toBe('')
    expect(request).toHaveBeenCalledExactlyOnceWith({
      x: 21,
      y: 10,
      width: 50,
      height: 50,
    })
    accept = true
    fireEvent.keyDown(area, { key: 'ArrowRight' })
    flush()
    fireEvent.keyDown(area, { key: 'ArrowDown', shiftKey: true })
    await waitFor(() =>
      expect(value()).toEqual({ x: 21, y: 10, width: 51, height: 51 }),
    )
    const resize = screen.getByRole('button', { name: 'Resize crop' })
    resize.focus()
    fireEvent.keyDown(resize, { key: 'ArrowLeft' })
    await waitFor(() =>
      expect(value()).toEqual({ x: 21, y: 10, width: 50, height: 50 }),
    )
    expect(document.activeElement).toBe(resize)
    expect(announcement?.textContent).toBe('50 × 50 pixels at 21, 10')
    accept = false
    fireEvent.keyDown(resize, { key: 'ArrowRight' })
    flush()
    expect(announcement?.textContent).toBe('50 × 50 pixels at 21, 10')
  })
})
