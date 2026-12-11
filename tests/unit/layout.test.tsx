import { cleanup, fireEvent, render, within } from '@solidjs/testing-library'
import { createSignal, flush, onCleanup } from 'solid-js'
import { afterEach, beforeEach, expect, test, vi, describe } from 'vitest'
import {
  DashboardPanel,
  DashboardShell,
  EntryPanel,
  SidebarContextSwitcher,
} from '@wfe/components/layout'
import { Resizable } from '@wfe/components/resizable'
import { Input } from '@wfe/components'
import { LayoutView, type LayoutDescription } from '@wfe/generator'

describe('dashboard layout', () => {
  beforeEach(() => {
    vi.stubGlobal('matchMedia', () => ({
      matches: false,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }))
  })
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  test('Escape closes the drawer immediately after choosing a sidebar context', async () => {
    vi.stubGlobal('ResizeObserver', undefined)
    vi.stubGlobal('matchMedia', () => ({
      matches: true,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }))
    const tenants = [
      { id: 'first', kind: 'Tenant', name: 'Northwind' },
      { id: 'second', kind: 'Tenant', name: 'Contoso' },
    ]
    const [tenant, setTenant] = createSignal(tenants[0]!)
    const h = render(() => (
      <DashboardShell
        title="Security"
        navigation={() => (
          <SidebarContextSwitcher
            value={tenant()}
            options={tenants}
            onValueChange={setTenant}
          />
        )}
      >
        <button>Reset changes</button>
      </DashboardShell>
    ))
    const toggle = h.getByRole('button', { name: /^Navigation$/ })
    fireEvent.click(toggle)
    flush()
    fireEvent.click(
      h.getByRole('button', { name: /Change context: Tenant Northwind/ }),
    )
    const option = await h.findByRole('button', { name: 'Tenant Contoso' })
    option.focus()
    fireEvent.click(option)
    flush()
    expect(tenant().name).toBe('Contoso')
    fireEvent.keyDown(document.activeElement ?? document.body, {
      key: 'Escape',
    })
    flush()
    expect(toggle.getAttribute('aria-expanded')).toBe('false')
    expect(document.activeElement).toBe(toggle)
  })

  test('panel metadata labels the panel and the footer is optional', () => {
    const [visible, setVisible] = createSignal(true)
    const h = render(() => (
      <DashboardPanel
        role="group"
        title="History"
        titleAs="h3"
        description="Three recent deliveries."
        headerEnd={<span>Connected</span>}
        footer={visible() && <button>Clear</button>}
      >
        <input aria-label="Draft" />
      </DashboardPanel>
    ))
    const panel = h.getByRole('group', { name: 'History' })
    const heading = within(panel).getByRole('heading', { level: 3 })
    const description = within(panel).getByText('Three recent deliveries.')
    const end = within(panel).getByText('Connected')
    const draft = within(panel).getByRole('textbox')
    const action = within(panel).getByRole('button', { name: 'Clear' })
    expect(panel.getAttribute('aria-labelledby')).toBe(heading.id)
    expect(panel.getAttribute('aria-describedby')).toBe(description.id)
    expect(end.closest('.ui-dashboard-panel-header')).toBe(
      heading.closest('.ui-dashboard-panel-header'),
    )
    expect(panel.lastElementChild?.contains(action)).toBe(true)
    draft.focus()
    setVisible(false)
    flush()
    expect(panel.querySelector('.ui-dashboard-panel-footer')).toBeNull()
    expect(panel.lastElementChild).toBe(draft)
    expect(document.activeElement).toBe(draft)
  })

  test('EntryPanel uses a semantic heading as its group name', () => {
    const [title, setTitle] = createSignal('Billing')
    const h = render(() => (
      <>
        <EntryPanel size="content" role="group" title={title()} titleAs="h3">
          <button>Continue</button>
        </EntryPanel>
        <EntryPanel title="Review">Record details</EntryPanel>
      </>
    ))
    const group = h.getByRole('group', { name: 'Billing' })
    expect(
      group.contains(h.getByRole('heading', { name: 'Billing', level: 3 })),
    ).toBe(true)
    expect(group.contains(h.getByRole('button', { name: 'Continue' }))).toBe(
      true,
    )
    expect(h.getByRole('heading', { name: 'Review', level: 2 })).toBeDefined()
    setTitle('Invoicing')
    flush()
    expect(h.getByRole('group', { name: 'Invoicing' })).toBe(group)
    expect(group.hasAttribute('title')).toBe(false)
  })
})

describe('resizable', () => {
  beforeEach(() =>
    vi.stubGlobal('matchMedia', () => ({
      matches: false,
      addEventListener() {},
      removeEventListener() {},
    })),
  )
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  test('local resizing preserves pane identity and drafts through orientation changes', () => {
    const [orientation, setOrientation] = createSignal<
      'horizontal' | 'vertical'
    >('horizontal')
    const change = vi.fn()
    const h = render(() => (
      <Resizable
        primaryLabel="Filters"
        primary={<input />}
        orientation={orientation()}
        defaultSize={30}
        onSizeChange={change}
      >
        <p>Results</p>
      </Resizable>
    ))
    const handle = h.getByRole('separator')
    const input = h.container.querySelector('input')!
    input.value = 'Retained'
    fireEvent.keyDown(handle, { key: 'ArrowRight' })
    flush()
    expect(handle.getAttribute('aria-valuenow')).toBe('31')
    expect(change.mock.calls).toEqual([[31]])
    setOrientation('vertical')
    flush()
    fireEvent.keyDown(handle, { key: 'ArrowDown', shiftKey: true })
    flush()
    expect(handle.getAttribute('aria-valuenow')).toBe('41')
    fireEvent.keyDown(handle, { key: 'Home' })
    flush()
    expect(handle.getAttribute('aria-valuenow')).toBe('10')
    fireEvent.keyDown(handle, { key: 'End' })
    flush()
    expect(handle.getAttribute('aria-valuenow')).toBe('90')
    expect(h.container.querySelector('input')).toBe(input)
    expect(input.value).toBe('Retained')
  })
})

describe('generator', () => {
  beforeEach(() => {
    vi.stubGlobal('matchMedia', () => ({
      matches: false,
      addEventListener() {},
      removeEventListener() {},
    }))
  })
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  test('layout descriptions preserve panels and child owners across relabel and reorder', () => {
    const [description, setDescription] = createSignal<
      LayoutDescription<'first' | 'second'>
    >({
      id: 'workspace',
      columns: 2,
      panels: [
        { id: 'one', view: 'first', title: 'One' },
        { id: 'two', view: 'second', title: 'Two' },
      ],
    })
    let disposed = 0
    const First = () => {
      onCleanup(() => {
        disposed++
      })
      return <Input aria-label="Draft" value="Draft" />
    }
    const bindings = { views: { first: First, second: () => 'Second' } }
    const mounted = render(() => (
      <LayoutView description={description()} bindings={bindings} />
    ))

    const input = mounted.getByRole('textbox', { name: 'Draft' })
    const first = mounted.getByRole('heading', { name: 'One' })
    setDescription((old) => ({
      ...old,
      title: 'Renamed',
      columns: 1,
      panels: [...old.panels]
        .reverse()
        .map((panel) => ({ ...panel, title: 'New ' + panel.title })),
    }))
    flush()

    expect(mounted.getByRole('textbox', { name: 'Draft' })).toBe(input)
    expect(mounted.getByRole('heading', { name: 'New One' })).toBe(first)
    expect(disposed).toBe(0)
    mounted.unmount()
    expect(disposed).toBe(1)
  })
})
