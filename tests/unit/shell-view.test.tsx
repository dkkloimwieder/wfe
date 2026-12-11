import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { cleanup, fireEvent, render, within } from '@solidjs/testing-library'
import { createSignal, Errored, flush, onCleanup } from 'solid-js'
import { Input } from '@wfe/components'
import { ShellView } from '@wfe/shell'

import type { ShellBindings, ShellDescription } from '@wfe/shell'

beforeEach(() =>
  vi.stubGlobal(
    'matchMedia',
    vi.fn(() => ({
      matches: false,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  ),
)
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})
const initial: ShellDescription = {
  id: 'workspace',
  title: 'Workspace',
  audiences: [
    { id: 'operations', label: 'Operations' },
    { id: 'research', label: 'Research' },
  ],
  routes: [
    { id: 'home', label: 'Home', view: 'summary' },
    {
      id: 'queue',
      label: 'Queue',
      view: 'records',
      audience: 'operations',
      parent: 'home',
    },
    {
      id: 'reports',
      label: 'Reports',
      view: 'summary',
      audience: 'research',
      parent: 'home',
    },
  ],
}
const settle = async () => {
  flush()
  await Promise.resolve()
  flush()
}
function mount(
  initialRoute = 'home',
  initialHeader: 'default' | 'custom' | 'none' = 'default',
) {
  const [header, setHeader] = createSignal(initialHeader)
  const [description, setDescription] = createSignal(initial)
  const [audience, setAudience] = createSignal('operations')
  const [route, setRoute] = createSignal(initialRoute)
  const [prefix, setPrefix] = createSignal('#')
  let accept = false,
    mounts = 0,
    disposals = 0,
    headerMounts = 0,
    headerDisposals = 0
  const CustomHeader = () => {
    headerMounts++
    onCleanup(() => headerDisposals++)
    return <Input aria-label="Header draft" />
  }
  const Page = () => {
    mounts++
    onCleanup(() => disposals++)
    return <Input aria-label="Page draft" />
  }
  const navigate = vi.fn((id: string) => {
    if (accept) setRoute(id)
  })
  const audienceChange = vi.fn()
  const [bindings, setBindings] = createSignal<ShellBindings>({
    audience,
    route,
    href: (id) => prefix() + id,
    views: { summary: Page, records: Page },
    onNavigate: navigate,
    onAudienceChange: audienceChange,
  })
  const h = render(() => (
    <Errored fallback={(error) => <p role="alert">{String(error())}</p>}>
      <ShellView
        description={description()}
        bindings={bindings()}
        style={{ height: '600px' }}
        header={
          header() === 'none' ? null : header() === 'custom' ? (
            <CustomHeader />
          ) : undefined
        }
      />
    </Errored>
  ))
  flush()
  return {
    ...h,
    description,
    setDescription,
    setHeader,
    setAudience,
    setRoute,
    setPrefix,
    bindings,
    setBindings,
    navigate,
    audienceChange,
    accept: () => {
      accept = true
    },
    counts: () => ({ mounts, disposals }),
    headerCounts: () => ({ mounts: headerMounts, disposals: headerDisposals }),
    menu: () =>
      within(h.getByRole('navigation', { name: 'Primary navigation' })),
  }
}

test('accepted navigation replaces the old page owner and focuses the new heading', async () => {
  const h = mount()
  await settle()
  h.accept()
  fireEvent.click(h.getByRole('button', { name: 'Navigation' }))
  await settle()
  fireEvent.click(h.menu().getByRole('link', { name: 'Queue' }))
  await settle()
  expect(h.getByRole('heading', { name: 'Queue' })).toBe(document.activeElement)
  expect(h.counts()).toEqual({ mounts: 2, disposals: 1 })
  expect(
    h.container
      .querySelector('.ui-dashboard')
      ?.hasAttribute('data-navigation-open'),
  ).toBe(false)
  h.setRoute('home')
  await settle()
  expect(h.getByRole('heading', { name: 'Home' })).toBe(document.activeElement)
  expect(h.navigate).toHaveBeenCalledTimes(1)
})
