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
  cropImage,
  ImageCrop,
  type CropRectangle,
} from '@wfe/components/image-crop'

afterEach(cleanup)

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
  expect(area.style.left).toBe('12.5%')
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

test('bounds a local crop, blocks readonly requests, and rejects an out-of-bounds export', async () => {
  const [locked, setLocked] = createSignal(false)
  const request = vi.fn()
  const rect = { x: 80, y: 70, width: 80, height: 30 }
  render(() => (
    <ImageCrop
      src="/image.png"
      alt="Sample"
      defaultValue={rect}
      readonly={locked()}
      onChange={request}
    />
  ))
  const image = loadImage()
  const area = screen.getByRole('group', { name: 'Crop area' })
  fireEvent.keyDown(area, { key: 'ArrowRight' })
  fireEvent.keyDown(area, { key: 'ArrowDown', shiftKey: true })
  expect(request).not.toHaveBeenCalled()
  fireEvent.keyDown(area, { key: 'ArrowLeft' })
  expect(request).toHaveBeenCalledExactlyOnceWith({ ...rect, x: 79 })
  setLocked(true)
  flush()
  fireEvent.keyDown(area, { key: 'ArrowLeft' })
  expect(request).toHaveBeenCalledTimes(1)
  await expect(
    cropImage(image, { ...rect, width: rect.width + 1 }),
  ).rejects.toThrow(RangeError)
})

test('disposal releases pointer capture during a crop move', () => {
  const { unmount } = render(() => (
    <ImageCrop
      src="/image.png"
      alt="Sample"
      defaultValue={{ x: 20, y: 10, width: 50, height: 50 }}
    />
  ))
  const image = loadImage()
  vi.spyOn(image, 'getBoundingClientRect').mockReturnValue(
    new DOMRect(0, 0, 160, 100),
  )
  const area = screen.getByRole('group', { name: 'Crop area' })
  const capture = vi.fn()
  const release = vi.fn()
  Object.defineProperties(area, {
    setPointerCapture: { value: capture },
    hasPointerCapture: { value: () => true },
    releasePointerCapture: { value: release },
  })
  fireEvent.pointerDown(area, { pointerId: 5, button: 0, isPrimary: true })
  expect(capture).toHaveBeenCalledExactlyOnceWith(5)
  unmount()
  expect(release).toHaveBeenCalledExactlyOnceWith(5)
})
