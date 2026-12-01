import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@solidjs/testing-library'
import { afterEach, expect, test, vi } from 'vitest'
import { createMemo, createRoot, flush, untrack } from 'solid-js'
import { Gallery } from '../../examples/components/gallery/Gallery'
import { useGalleryAppearance } from '../../examples/components/gallery/galleryAppearance'

vi.mock('../../examples/components/gallery/Preview', () => ({
  GalleryExample: () => null,
}))

const initialUrl = window.location.href

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  window.history.replaceState(null, '', initialUrl)
})

test('width and appearance changes update the route fields independently', () => {
  vi.stubGlobal('matchMedia', () => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  }))
  window.history.replaceState(null, '', '?gallery=fields&preset=vanilla')
  const { appearance, selected, readId, dispose } = createRoot((dispose) => {
    const appearance = useGalleryAppearance()
    const readId = vi.fn(() => appearance.route().id)
    const selected = createMemo(readId)
    return { appearance, selected, readId, dispose }
  })
  try {
    expect(untrack(selected)).toBe('fields')
    readId.mockClear()
    appearance.setUrl(
      new URL('?gallery=fields&viewport=phone&preset=laser', location.href),
    )
    flush()
    expect(untrack(appearance.route)).toMatchObject({
      viewport: 'phone',
      preset: 'laser',
    })
    expect(untrack(selected)).toBe('fields')
    expect(readId).not.toHaveBeenCalled()

    appearance.setUrl(
      new URL('?gallery=numbers&viewport=phone&preset=laser', location.href),
    )
    flush()
    expect(untrack(selected)).toBe('numbers')
    expect(readId).toHaveBeenCalledTimes(1)
  } finally {
    dispose()
  }
})

test('navigation from the compact catalog flyout focuses the new heading', async () => {
  vi.stubGlobal('matchMedia', () => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  }))
  window.history.replaceState(null, '', '?gallery=numbers')
  render(() => <Gallery />)

  // JSDOM does not apply the dashboard's desktop container query.
  screen.getByRole('button', { name: 'Components' }).style.display = 'none'
  fireEvent.click(screen.getByRole('button', { name: 'Collapse sidebar' }))
  const forms = await screen.findByRole('button', { name: /^Forms$/ })
  forms.focus()
  fireEvent.click(forms)
  const fields = await screen.findByRole('link', { name: /^Fields$/ })
  await waitFor(() =>
    expect(screen.getByRole('dialog', { name: 'Forms' })).toContain(
      document.activeElement,
    ),
  )
  fields.focus()
  using restoreTrigger = vi.spyOn(forms, 'focus')
  fireEvent.click(fields)

  const heading = await screen.findByRole('heading', { name: 'Fields' })
  await waitFor(() => {
    expect(screen.queryByRole('dialog', { name: 'Forms' })).toBeNull()
    expect(document.activeElement).toBe(heading)
  })
  // The close recovery runs in the next task.
  await new Promise<void>((resolve) => setTimeout(resolve, 0))
  expect(document.activeElement).toBe(heading)
  expect(restoreTrigger).not.toHaveBeenCalled()
})
