import { afterEach, expect, test, vi, describe } from 'vitest'
import { cleanup, render, fireEvent } from '@solidjs/testing-library'
import { Breadcrumbs } from '@wfe/components/breadcrumbs'
import { createSignal, flush, OBSERVE } from 'solid-js'
import { attribution } from 'solid-js/attribution'
import { Tabs } from '@wfe/components/tabs'
import { Tree, type TreeNode } from '@wfe/components/tree'
import { Accordion } from '@wfe/components/accordion'
import { Collapsible } from '@wfe/components/collapsible'
import { CollapsibleSection, Icon } from '@wfe/components'
import { SidebarGroup } from '@wfe/components/layout'

test('semantic navigation keeps native links and a noninteractive current page', () => {
  const clicks = vi.fn((event: MouseEvent) => event.preventDefault())
  const h = render(() => (
    <Breadcrumbs aria-label="Record path">
      <Breadcrumbs.List>
        <Breadcrumbs.Item>
          <Breadcrumbs.Link href="#records" onClick={clicks}>
            Records
          </Breadcrumbs.Link>
        </Breadcrumbs.Item>
        <Breadcrumbs.Item>
          <Breadcrumbs.Separator />
          <Breadcrumbs.Current>Sample record</Breadcrumbs.Current>
        </Breadcrumbs.Item>
      </Breadcrumbs.List>
    </Breadcrumbs>
  ))
  const nav = h.getByRole('navigation', { name: 'Record path' })
  const link = h.getByRole('link', { name: 'Records' })
  expect(link.getAttribute('href')).toBe('#records')
  expect(nav.querySelectorAll('ol > li')).toHaveLength(2)
  expect(nav.querySelector('[aria-current="page"]')?.tagName).toBe('SPAN')
  expect(
    nav.querySelector('.ui-breadcrumbs-separator')?.getAttribute('aria-hidden'),
  ).toBe('true')
  link.click()
  expect(clicks).toHaveBeenCalledTimes(1)
  h.unmount()
  link.click()
  expect(clicks).toHaveBeenCalledTimes(1)
})

test('controlled selection updates the trigger in one run and preserves manual focus', () => {
  const [value, setValue] = createSignal('a')
  const [visible, setVisible] = createSignal(true)
  const diagnostics: string[] = []
  const unsubscribe = OBSERVE!.diagnostics.subscribe((event) => {
    diagnostics.push(event.code)
  })
  // Track relay diagnostics and runs. The browser sweep covers cost checks.
  const release = attribution.enable({ log: false, checks: false })
  const triggerRuns = new Map<Element, number>()
  const stopCounting = OBSERVE!.records.subscribe('rerun', (event, node) => {
    const element: unknown = node && Reflect.get(node, '_devElement')
    if (
      event.nodeKind === 'effect' &&
      element instanceof Element &&
      element.matches('[role="tab"]')
    )
      triggerRuns.set(element, (triggerRuns.get(element) ?? 0) + 1)
  })
  try {
    const view = render(() => (
      <>
        <button>Outside</button>
        <Tabs
          value={value()}
          onValueChange={setValue}
          panelMount="active"
          activationMode="manual"
        >
          <Tabs.List aria-label="Sections">
            <Tabs.Trigger value="disabled" disabled>
              Disabled
            </Tabs.Trigger>
            <Tabs.Trigger value="a">First</Tabs.Trigger>
            {visible() && <Tabs.Trigger value="b">Second</Tabs.Trigger>}
          </Tabs.List>
          <Tabs.Content value="a">First panel</Tabs.Content>
          <Tabs.Content value="b">Second panel</Tabs.Content>
        </Tabs>
      </>
    ))
    const first = view.getByRole('tab', { name: 'First' })
    let second = view.getByRole('tab', { name: 'Second' })
    const outside = view.getByRole('button', { name: 'Outside' })
    outside.focus()
    const runs = []
    for (let index = 0; index < 8; index++) {
      triggerRuns.clear()
      const next = index % 2 === 0 ? second : first
      setValue(next === second ? 'b' : 'a')
      flush()
      expect(next.getAttribute('aria-selected')).toBe('true')
      expect(next.tabIndex).toBe(0)
      expect(next.hasAttribute('data-highlighted')).toBe(true)
      runs.push([triggerRuns.get(first), triggerRuns.get(second)])
    }
    expect(runs).toEqual(Array.from({ length: 8 }, () => [1, 1]))

    for (let index = 0; index < 8; index++) {
      first.focus()
      flush()
      fireEvent.keyDown(first, { key: 'ArrowRight' })
      flush()
      expect(document.activeElement).toBe(second)
      expect(second.tabIndex).toBe(0)
      expect(first.getAttribute('aria-selected')).toBe('true')
      fireEvent.click(second)
      flush()
      expect(second.getAttribute('aria-selected')).toBe('true')
      setValue('a')
      flush()
      expect(document.activeElement).toBe(second)
      expect(second.tabIndex).toBe(0)
      outside.focus()
      flush()
      expect(second.tabIndex).toBe(0)
      setVisible(false)
      flush()
      expect(view.queryByRole('tab', { name: 'Second' })).toBeNull()
      expect(first.tabIndex).toBe(0)
      setVisible(true)
      flush()
      second = view.getByRole('tab', { name: 'Second' })
    }
    expect(diagnostics).toEqual([])
  } finally {
    stopCounting()
    release()
    unsubscribe()
  }
})

describe('tree prototype', () => {
  const nodes: readonly TreeNode[] = [
    {
      id: 'root',
      label: 'Root',
      children: [
        { id: 'a', label: 'Alpha' },
        { id: 'b', label: 'Beta', disabled: true },
      ],
    },
    { id: 'z', label: 'Zulu' },
  ]
  afterEach(() => {
    cleanup()
    vi.useRealTimers()
  })
  function fixture(toggleGlyph?: 'plus-minus' | 'chevron') {
    const [value, setValue] = createSignal<readonly string[]>(['a'])
    const [expanded, setExpanded] = createSignal<readonly string[]>(['root'])
    const [records, setRecords] = createSignal(nodes)
    const [multiple, setMultiple] = createSignal(false)
    const [dir, setDir] = createSignal<'ltr' | 'rtl'>('ltr')
    const select = vi.fn<(ids: readonly string[]) => void>()
    const expand = vi.fn<(ids: readonly string[]) => void>()
    const view = render(() => (
      <Tree
        label="Files"
        nodes={records()}
        selected={value()}
        expanded={expanded()}
        multiple={multiple()}
        dir={dir()}
        toggleGlyph={toggleGlyph}
        onSelectionChange={select}
        onExpandedChange={expand}
      />
    ))
    flush()
    return {
      ...view,
      setValue,
      setExpanded,
      setRecords,
      setMultiple,
      setDir,
      select,
      expand,
      item: (name: string) => view.getByRole('treeitem', { name }),
    }
  }
  test('expansion requests are controlled and collapsed children leave the tree', () => {
    const f = fixture()
    const root = f.item('Root')
    fireEvent.keyDown(root, { key: 'ArrowLeft' })
    flush()
    expect(f.expand).toHaveBeenCalledWith([])
    expect(root.getAttribute('aria-expanded')).toBe('true')
    f.setExpanded([])
    flush()
    expect(f.queryByRole('treeitem', { name: 'Alpha' })).toBeNull()
    expect(root.getAttribute('aria-expanded')).toBe('false')
    expect(f.item('Zulu').hasAttribute('aria-expanded')).toBe(false)
  })
})

test('single-open requests accept or reject without prop echoes and preserve drafts', () => {
  const [value, setValue] = createSignal<readonly string[]>(['contact'])
  let accept = false
  const change = vi.fn((next: string[]) => {
    if (accept) setValue(next)
  })
  const h = render(() => (
    <Accordion value={value()} onValueChange={change}>
      <Accordion.Item id="contact" value="contact" summary="Contact">
        <input />
      </Accordion.Item>
      <Accordion.Item
        id="preferences"
        value="preferences"
        summary="Preferences"
      >
        Content
      </Accordion.Item>
    </Accordion>
  ))
  const contact = h.container.querySelector<HTMLDetailsElement>('#contact')!
  const preferences =
    h.container.querySelector<HTMLDetailsElement>('#preferences')!
  const input = h.container.querySelector('input')!
  input.value = 'Unsaved name'
  preferences.querySelector('summary')!.click()
  flush()
  expect(contact.open).toBe(true)
  expect(preferences.open).toBe(false)
  expect(change.mock.calls).toEqual([[['preferences']]])
  accept = true
  input.focus()
  preferences.querySelector('summary')!.click()
  flush()
  expect(contact.open).toBe(false)
  expect(preferences.open).toBe(true)
  expect(document.activeElement).toBe(contact.querySelector('summary'))
  setValue(['contact'])
  flush()
  expect(h.container.querySelector('input')).toBe(input)
  expect(input.value).toBe('Unsaved name')
  expect(change).toHaveBeenCalledTimes(2)
  contact.querySelector('summary')!.click()
  flush()
  expect(contact.open).toBe(false)
  expect(change.mock.lastCall).toEqual([[]])
})

test('controlled requests can be accepted or rejected without toggle echoes', () => {
  const [open, setOpen] = createSignal(true)
  let accept = false
  const requests = vi.fn((next: boolean) => {
    if (accept) setOpen(next)
  })
  const h = render(() => (
    <Collapsible summary="Details" open={open()} onOpenChange={requests}>
      <input />
    </Collapsible>
  ))
  const node = h.container.querySelector('details')!
  const summary = h.container.querySelector('summary')!
  summary.click()
  flush()
  expect(node.open).toBe(true)
  expect(requests.mock.calls).toEqual([[false]])
  accept = true
  summary.click()
  flush()
  expect(node.open).toBe(false)
  node.dispatchEvent(new Event('toggle'))
  expect(requests.mock.calls).toEqual([[false], [false]])
  setOpen(true)
  flush()
  node.dispatchEvent(new Event('toggle'))
  expect(node.open).toBe(true)
  expect(requests).toHaveBeenCalledTimes(2)
})

test('CollapsibleSection shows its title and count and reports opening', () => {
  const opened = vi.fn()
  const h = render(() => (
    <CollapsibleSection title="Filters" count="2 active" onOpenChange={opened}>
      <input aria-label="Name" />
    </CollapsibleSection>
  ))
  const details = h.container.querySelector('details')!
  const summary = details.querySelector('summary')!
  expect(summary.textContent).toContain('Filters')
  expect(summary.textContent).toContain('2 active')
  expect(details.open).toBe(false)
  details.open = true
  fireEvent(details, new Event('toggle'))
  flush()
  expect(opened).toHaveBeenCalledExactlyOnceWith(true)
})

test('text-only headings omit the icon slot and retain controlled disclosure state', () => {
  const [icon, setIcon] = createSignal(false)
  const [open, setOpen] = createSignal(false)
  const mounted = render(() => (
    <SidebarGroup
      label="Reports"
      icon={icon() ? <Icon name="form" /> : undefined}
      compact={false}
      open={open()}
      onOpenChange={setOpen}
      onExpand={() => {}}
    >
      {() => <a href="#report">Report</a>}
    </SidebarGroup>
  ))
  const summary = mounted.container.querySelector('summary')!
  const details = mounted.container.querySelector('details')!
  expect(mounted.container.querySelector('.ui-section-icon')).toBeNull()
  summary.focus()
  fireEvent.click(summary)
  flush()
  expect(details.open).toBe(true)
  setIcon(true)
  flush()
  expect(mounted.container.querySelector('.ui-section-icon')).not.toBeNull()
  expect(mounted.container.querySelector('summary')).toBe(summary)
  expect(document.activeElement).toBe(summary)
  setIcon(false)
  flush()
  expect(mounted.container.querySelector('.ui-section-icon')).toBeNull()
  expect(details.open).toBe(true)
})
