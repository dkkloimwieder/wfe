import { cleanup, fireEvent, render, waitFor } from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
import { afterEach, expect, test } from 'vitest'
import { Combobox, Select } from '@wfe/components'

afterEach(cleanup)

for (const kind of ['Select', 'Combobox'] as const) {
  const Choice = kind === 'Select' ? Select : Combobox
  test(`${kind} keeps End highlight under a stationary pointer and resets hover on reopen`, async () => {
    const [open, setOpen] = createSignal(true)
    const h = render(() => (
      <Choice<string>
        open={open()}
        forceMount
        options={['Alpha', 'Beta', 'Gamma']}
        itemComponent={(item) => (
          <Choice.Item item={item.item}>{item.item.rawValue}</Choice.Item>
        )}
      >
        {kind === 'Select' ? (
          <Select.Trigger aria-label="Choose" />
        ) : (
          <Combobox.Control>
            <Combobox.Input aria-label="Choose" />
          </Combobox.Control>
        )}
        <Choice.Content>
          <Choice.Listbox />
        </Choice.Content>
      </Choice>
    ))
    const alpha = h.getByRole('option', { name: 'Alpha' })
    const beta = h.getByRole('option', { name: 'Beta' })
    const gamma = h.getByRole('option', { name: 'Gamma' })
    const input = kind === 'Combobox' ? h.getByRole('combobox') : undefined
    input?.focus()
    const hover = (target: HTMLElement, clientX: number) => {
      fireEvent(
        target,
        new PointerEvent('pointermove', {
          pointerType: 'mouse',
          bubbles: true,
          clientX,
          clientY: 20,
        }),
      )
      flush()
    }
    await waitFor(() => {
      hover(alpha, 30)
      expect(alpha.hasAttribute('data-highlighted')).toBe(true)
    })
    fireEvent.keyDown(input ?? alpha, { key: 'End' })
    flush()
    expect(gamma.hasAttribute('data-highlighted')).toBe(true)
    hover(beta, 30)
    expect(gamma.hasAttribute('data-highlighted')).toBe(true)
    hover(beta, 31)
    expect(beta.hasAttribute('data-highlighted')).toBe(true)
    setOpen(false)
    flush()
    setOpen(true)
    flush()
    hover(alpha, 31)
    expect(alpha.hasAttribute('data-highlighted')).toBe(true)
  })
}

test('Select keeps pointer-up selection when the following click reaches retained content', () => {
  const [open, setOpen] = createSignal(true)
  const [value, setValue] = createSignal<string | null>('Alpha')
  const changes: Array<string | null> = []
  const h = render(() => (
    <Select<string>
      forceMount
      open={open()}
      onOpenChange={setOpen}
      value={value()}
      onChange={(next) => {
        changes.push(next)
        setValue(next)
      }}
      options={['Alpha', 'Beta']}
      itemComponent={(item) => (
        <Select.Item item={item.item}>{item.item.rawValue}</Select.Item>
      )}
    >
      <Select.Trigger aria-label="Choose" />
      <Select.Content>
        <Select.Listbox />
      </Select.Content>
    </Select>
  ))
  const option = h.getByRole('option', { name: 'Alpha' })
  fireEvent.pointerDown(option, { pointerType: 'mouse', button: 0 })
  fireEvent.pointerUp(option, { pointerType: 'mouse', button: 0 })
  flush()
  expect(
    h.getByRole('button', { name: 'Choose' }).getAttribute('aria-expanded'),
  ).toBe('false')
  fireEvent.click(option, { detail: 1 })
  flush()
  expect(changes).toEqual([null])
})
