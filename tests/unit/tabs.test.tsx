import { afterEach, expect, test, vi } from 'vitest'
import { cleanup, fireEvent, render } from '@solidjs/testing-library'
import { createSignal, flush, onCleanup, Errored, OBSERVE } from 'solid-js'
import { attribution } from 'solid-js/attribution'
import { Tabs } from '@wfe/components/tabs'
import { TabsKeyboardDelegate } from '../../packages/components/src/vendor/kobalte/core/src/tabs/tabs-keyboard-delegate'
afterEach(cleanup)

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
test('content padding opts out on the same retained panel without forwarding the prop', () => {
  const [padding, setPadding] = createSignal<'default' | 'none'>('default')
  const h = render(() => (
    <Tabs defaultValue="a">
      <Tabs.List aria-label="Sections">
        <Tabs.Trigger value="a">First</Tabs.Trigger>
      </Tabs.List>
      <Tabs.Content value="a" padding={padding()}>
        A panel
      </Tabs.Content>
    </Tabs>
  ))
  const panel = h.getByRole('tabpanel', { name: 'First' })
  expect(panel.hasAttribute('data-padding')).toBe(false)
  setPadding('none')
  flush()
  expect(h.getByRole('tabpanel', { name: 'First' })).toBe(panel)
  expect(panel.getAttribute('data-padding')).toBe('none')
  expect(panel.hasAttribute('padding')).toBe(false)
})

test('controlled selection preserves panel identity and moves focused children before hiding', () => {
  const [value, setValue] = createSignal('a')
  const request = vi.fn()
  const h = render(() => (
    <Tabs value={value()} onValueChange={request}>
      <Tabs.List aria-label="Sections">
        <Tabs.Trigger value="a">First</Tabs.Trigger>
        <Tabs.Trigger value="b">Second</Tabs.Trigger>
      </Tabs.List>
      <Tabs.Content value="a">
        <input />
      </Tabs.Content>
      <Tabs.Content value="b">Second content</Tabs.Content>
    </Tabs>
  ))
  flush()
  const input = h.container.querySelector('input')!
  input.value = 'Unsaved'
  input.focus()
  setValue('b')
  flush()
  expect(document.activeElement).toBe(h.getByRole('tab', { name: 'Second' }))
  expect(input.closest('[role="tabpanel"]')!.hasAttribute('hidden')).toBe(true)
  expect(input.closest('[role="tabpanel"]')!.hasAttribute('inert')).toBe(true)
  setValue('a')
  flush()
  expect(h.container.querySelector('input')).toBe(input)
  expect(input.value).toBe('Unsaved')
  expect(request).not.toHaveBeenCalled()
})
test('active panel lifetime disposes children and owned tab listeners', () => {
  const disposal = vi.fn()
  function Draft() {
    onCleanup(disposal)
    return <input />
  }
  const [value, setValue] = createSignal('a')
  const request = vi.fn()
  const h = render(() => (
    <Tabs value={value()} panelMount="active" onValueChange={request}>
      <Tabs.List aria-label="Sections">
        <Tabs.Trigger value="a">First</Tabs.Trigger>
        <Tabs.Trigger value="b">Second</Tabs.Trigger>
      </Tabs.List>
      <Tabs.Content value="a">
        <Draft />
      </Tabs.Content>
      <Tabs.Content value="b">Second</Tabs.Content>
    </Tabs>
  ))
  flush()
  const tab = h.getByRole('tab', { name: 'First' })
  h.container.querySelector('input')!.focus()
  setValue('b')
  flush()
  expect(document.activeElement).toBe(h.getByRole('tab', { name: 'Second' }))
  expect(h.container.querySelector('input')).toBeNull()
  expect(disposal).toHaveBeenCalledTimes(1)
  h.unmount()
  tab.click()
  flush()
  expect(request).not.toHaveBeenCalled()
})
test('all-disabled traversal terminates instead of looping', () => {
  const collection = {
    getFirstKey: () => 'a',
    getLastKey: () => 'b',
    getKeyAfter: (key: string) => (key === 'a' ? 'b' : undefined),
    getKeyBefore: (key: string) => (key === 'b' ? 'a' : undefined),
    getItem: (key: string) => ({ key, disabled: true }),
  }
  const delegate = new TabsKeyboardDelegate(
    () => collection as never,
    () => 'ltr',
    () => 'horizontal',
  )
  expect(delegate.getFirstKey()).toBeUndefined()
  expect(delegate.getLastKey()).toBeUndefined()
  expect(delegate.getNextKey('a')).toBeUndefined()
  expect(delegate.getPreviousKey('b')).toBeUndefined()
})

for (const invalid of [undefined, '']) {
  test(
    'reactive control mode and empty selection are rejected: ' +
      String(invalid),
    () => {
      const [value, setValue] = createSignal<string | undefined>('a')
      const h = render(() => (
        <Errored fallback={(error) => <p role="alert">{String(error())}</p>}>
          <Tabs value={value() as string}>
            <Tabs.List aria-label="Sections">
              <Tabs.Trigger value="a">First</Tabs.Trigger>
            </Tabs.List>
            <Tabs.Content value="a">First content</Tabs.Content>
          </Tabs>
        </Errored>
      ))
      flush()
      setValue(invalid)
      flush()
      expect(h.getByRole('alert').textContent).toContain(
        invalid === undefined ? 'control mode' : 'nonempty value',
      )
    },
  )
}

test('uncontrolled selection falls back after the selected trigger leaves', () => {
  const [visible, setVisible] = createSignal(true)
  const changes = vi.fn()
  const h = render(() => (
    <Tabs defaultValue="a" onValueChange={changes}>
      <Tabs.List aria-label="Dynamic sections">
        <Tabs.Trigger value="muted" disabled>
          Unavailable
        </Tabs.Trigger>
        <Tabs.Trigger value="a">First</Tabs.Trigger>
        {visible() && <Tabs.Trigger value="b">Second</Tabs.Trigger>}
      </Tabs.List>
      <Tabs.Content value="a">First content</Tabs.Content>
      <Tabs.Content value="b">Second content</Tabs.Content>
    </Tabs>
  ))
  flush()
  expect(changes).not.toHaveBeenCalled()
  h.getByRole('tab', { name: 'Second' }).click()
  flush()
  expect(
    h.getByRole('tab', { name: 'Second' }).getAttribute('aria-selected'),
  ).toBe('true')
  setVisible(false)
  flush()
  expect(
    h.getByRole('tab', { name: 'First' }).getAttribute('aria-selected'),
  ).toBe('true')
  expect(changes.mock.calls).toEqual([['b'], ['a']])
})
