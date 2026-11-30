import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@solidjs/testing-library'
import { afterEach, expect, test, vi } from 'vitest'
import { Gallery } from '../../examples/components/gallery/Gallery'

vi.mock('../../examples/components/gallery/Preview', () => ({
  GalleryExample: () => null,
}))

const initialUrl = window.location.href

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  window.history.replaceState(null, '', initialUrl)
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
