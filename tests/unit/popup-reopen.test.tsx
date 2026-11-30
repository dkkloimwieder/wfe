import { cleanup, fireEvent, render, screen } from '@solidjs/testing-library'
import { createSignal, flush, Show } from 'solid-js'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import {
  Combobox,
  ContextMenu,
  DatePicker,
  Dialog,
  DropdownMenu,
  Popover,
  Select,
  SelectField,
  Sheet,
  Tooltip,
} from '@wfe/components'
import { TableWorkspace } from '@wfe/components/table'
import type { JSX } from '@solidjs/web'

beforeEach(() => {
  vi.stubGlobal('matchMedia', () => ({
    matches: true,
    addEventListener() {},
    removeEventListener() {},
  }))
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

async function frame() {
  await Promise.resolve()
  vi.advanceTimersToNextFrame()
  flush()
}

const layers = [
  ['Sheet', Sheet],
  ['Dialog', Dialog],
] as const

async function openLayer(
  Layer: (typeof layers)[number][1],
  children: () => JSX.Element,
) {
  render(() => (
    <Layer>
      <Layer.Trigger>Open ticket</Layer.Trigger>
      <Layer.Portal>
        <Layer.Content>
          <Layer.Title>Ticket detail</Layer.Title>
          <Layer.CloseButton aria-label="Close ticket detail" />
          {children()}
        </Layer.Content>
      </Layer.Portal>
    </Layer>
  ))
  fireEvent.click(screen.getByRole('button', { name: 'Open ticket' }))
  flush()
  await frame()
  await frame()
  expect(document.activeElement).toBe(
    screen.getByRole('button', { name: 'Close ticket detail' }),
  )
}

test.each(layers)(
  '%s keeps a reopened Select focused after the table changes',
  async (_name, Layer) => {
    vi.useFakeTimers()
    const [level, setLevel] = createSignal('All levels')
    await openLayer(Layer, () => (
      <TableWorkspace
        defaultControlsCollapsed
        controls={
          <SelectField
            label="Log level"
            value={level()}
            onValueChange={setLevel}
            choices={[
              { label: 'All levels', value: 'All levels' },
              { label: 'Error', value: 'Error' },
            ]}
          />
        }
      >
        <Show when={level() === 'All levels'}>
          <p>Additional log entries</p>
        </Show>
      </TableWorkspace>
    ))
    const controls = screen.getByRole('button', { name: 'Table controls' })
    fireEvent.click(controls)
    flush()
    expect(controls.getAttribute('aria-expanded')).toBe('true')
    const trigger = screen.getByRole('button', { name: /^Log level/ })
    trigger.focus()
    const open = () => {
      fireEvent.pointerDown(trigger, { pointerType: 'mouse', button: 0 })
      flush()
    }
    open()
    const error = screen.getByRole('option', { name: 'Error' })
    error.focus()
    fireEvent.pointerUp(error, { pointerType: 'mouse', button: 0 })
    flush()
    expect(level()).toBe('Error')
    await Promise.resolve()
    expect(document.activeElement).toBe(trigger)
    vi.advanceTimersByTime(0)
    flush()
    expect(screen.queryByRole('listbox')).toBeNull()
    expect(document.activeElement).toBe(trigger)
    open()
    const reopened = screen.getByRole('listbox')
    const selected = screen.getByRole('option', { name: 'Error' })
    expect(document.activeElement).toBe(selected)
    await frame()
    await frame()
    expect(screen.getByRole('listbox')).toBe(reopened)
    expect(document.activeElement).toBe(selected)
  },
)

test.each(layers)(
  '%s keeps a Combobox open when it reopens after selection',
  async (_name, Layer) => {
    vi.useFakeTimers()
    const selected = vi.fn()
    await openLayer(Layer, () => (
      <Combobox<string>
        options={['Alpha', 'Beta']}
        onValueChange={selected}
        itemComponent={(item) => (
          <Combobox.Item item={item.item}>{item.item.rawValue}</Combobox.Item>
        )}
      >
        <Combobox.Control>
          <Combobox.Input aria-label="Find record" />
        </Combobox.Control>
        <Combobox.Portal>
          <Combobox.Content>
            <Combobox.Listbox />
          </Combobox.Content>
        </Combobox.Portal>
      </Combobox>
    ))
    const input = screen.getByRole('combobox', { name: 'Find record' })
    input.focus()
    const open = () => {
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      flush()
    }
    open()
    const option = screen.getByRole('option', { name: 'Beta' })
    fireEvent.pointerUp(option, { pointerType: 'mouse', button: 0 })
    flush()
    expect(selected.mock.calls).toEqual([['Beta']])
    expect(input.getAttribute('aria-expanded')).toBe('false')
    open()
    expect(input.getAttribute('aria-expanded')).toBe('true')
    await frame()
    await frame()
    expect(screen.getByRole('option', { name: 'Beta' })).toBeDefined()
    expect(input.getAttribute('aria-expanded')).toBe('true')
    expect(document.activeElement).toBe(input)

    const close = screen.getByRole('button', { name: 'Close ticket detail' })
    fireEvent.pointerDown(close, { pointerType: 'mouse', button: 0 })
    flush()
    expect(input.getAttribute('aria-expanded')).toBe('false')
    open()
    await frame()
    await frame()
    expect(input.getAttribute('aria-expanded')).toBe('true')
    expect(document.activeElement).toBe(input)
  },
)

for (const kind of ['Select', 'Combobox'] as const) {
  const Choice = kind === 'Select' ? Select : Combobox
  test.each(layers)(
    `%s ignores close autofocus from an earlier modal ${kind} opening`,
    async (_name, Layer) => {
      vi.useFakeTimers()
      const onClose = vi.fn()
      await openLayer(Layer, () => (
        <Choice<string>
          modal
          options={['Alpha', 'Beta']}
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
          <Choice.Portal>
            <Choice.Content onCloseAutoFocus={onClose}>
              <Choice.Listbox />
            </Choice.Content>
          </Choice.Portal>
        </Choice>
      ))
      const trigger = screen.getByLabelText('Choose')
      const open = () => {
        fireEvent.keyDown(trigger, { key: 'ArrowDown' })
        flush()
      }
      trigger.focus()
      open()
      await frame()
      await frame()
      fireEvent.pointerUp(screen.getByRole('option', { name: 'Beta' }), {
        pointerType: 'mouse',
        button: 0,
      })
      flush()
      expect(trigger.getAttribute('aria-expanded')).toBe('false')
      // Let the closed content unmount, then reopen before its focus task.
      vi.advanceTimersByTime(0)
      flush()
      open()
      await frame()
      await frame()
      expect(trigger.getAttribute('aria-expanded')).toBe('true')
      expect(onClose).not.toHaveBeenCalled()
    },
  )
}

test.each(layers)(
  '%s keeps a reopened DropdownMenu focused after Escape',
  async (_name, Layer) => {
    vi.useFakeTimers()
    const onClose = vi.fn()
    await openLayer(Layer, () => (
      <DropdownMenu>
        <DropdownMenu.Trigger>Actions</DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content onCloseAutoFocus={onClose}>
            <DropdownMenu.Item>Inspect</DropdownMenu.Item>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu>
    ))
    const trigger = screen.getByRole('button', { name: 'Actions' })
    const open = () => {
      fireEvent.pointerDown(trigger, { pointerType: 'mouse', button: 0 })
      flush()
    }
    trigger.focus()
    open()
    await frame()
    await frame()
    const item = screen.getByRole('menuitem', { name: 'Inspect' })
    expect(document.activeElement).toBe(item)
    fireEvent.keyDown(item, { key: 'Escape' })
    fireEvent.keyUp(item, { key: 'Escape' })
    flush()
    expect(screen.queryByRole('menu')).toBeNull()
    open()
    await frame()
    await frame()
    expect(document.activeElement).toBe(
      screen.getByRole('menuitem', { name: 'Inspect' }),
    )
    expect(onClose).not.toHaveBeenCalled()
  },
)

test.each(layers)(
  '%s keeps a retained DropdownMenu open after an earlier selection',
  async (_name, Layer) => {
    vi.useFakeTimers()
    await openLayer(Layer, () => (
      <DropdownMenu forceMount>
        <DropdownMenu.Trigger>Actions</DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content>
            <DropdownMenu.Item>Inspect</DropdownMenu.Item>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu>
    ))
    const trigger = screen.getByRole('button', { name: 'Actions' })
    trigger.focus()
    fireEvent.pointerDown(trigger, { pointerType: 'mouse', button: 0 })
    flush()
    await frame()
    await frame()
    const item = screen.getByRole('menuitem', { name: 'Inspect' })
    fireEvent.pointerUp(item, { pointerType: 'mouse', button: 0 })
    fireEvent.keyDown(item, { key: 'Escape' })
    fireEvent.keyUp(item, { key: 'Escape' })
    flush()
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
    fireEvent.pointerDown(trigger, { pointerType: 'mouse', button: 0 })
    flush()
    await frame()
    await frame()
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    expect(screen.getByRole('menuitem', { name: 'Inspect' })).toBe(item)
    expect(document.activeElement).toBe(item)
  },
)

test.each(layers)(
  '%s keeps focus in a Popover reopened during its close task',
  async (_name, Layer) => {
    vi.useFakeTimers()
    const onClose = vi.fn()
    await openLayer(Layer, () => (
      <Popover modal>
        <Popover.Trigger>Open tools</Popover.Trigger>
        <Popover.Portal>
          <Popover.Content onCloseAutoFocus={onClose}>
            <Popover.Title>Tools</Popover.Title>
            <Popover.CloseButton aria-label="Close tools">
              Close tools
            </Popover.CloseButton>
          </Popover.Content>
        </Popover.Portal>
      </Popover>
    ))
    const trigger = screen.getByRole('button', { name: 'Open tools' })
    trigger.focus()
    fireEvent.click(trigger)
    flush()
    await frame()
    await frame()
    const close = screen.getByRole('button', { name: 'Close tools' })
    expect(document.activeElement).toBe(close)
    fireEvent.click(close)
    flush()
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
    fireEvent.click(trigger)
    flush()
    await frame()
    await frame()
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: 'Close tools' }),
    )
    expect(onClose).not.toHaveBeenCalled()
  },
)

test('a modal waits for focus to leave a closing retained descendant', async () => {
  vi.useFakeTimers()
  const [open, setOpen] = createSignal(false)
  await openLayer(Dialog, () => (
    <Popover forceMount open={open()} onOpenChange={setOpen}>
      <Popover.Trigger>Tools</Popover.Trigger>
      <Popover.Portal>
        <Popover.Content aria-label="Tools">
          <button type="button">Copy record</button>
        </Popover.Content>
      </Popover.Portal>
    </Popover>
  ))
  const trigger = screen.getByRole('button', { name: 'Tools' })
  fireEvent.click(trigger)
  flush()
  await frame()
  await frame()
  const action = screen.getByRole('button', { name: 'Copy record' })
  action.focus()
  setOpen(false)
  flush()
  expect(document.activeElement).toBe(action)
  expect(action.closest('[aria-hidden="true"]')).toBeNull()
  trigger.focus()
  flush()
  expect(screen.queryByRole('button', { name: 'Copy record' })).toBeNull()
})

test.each(layers)(
  '%s keeps focus on the calendar after a DatePicker reopens',
  async (_name, Layer) => {
    vi.useFakeTimers()
    const [value, setValue] = createSignal<string | undefined>('2026-03-09')
    await openLayer(Layer, () => (
      <DatePicker label="Date" value={value()} onValueChange={setValue} />
    ))
    const trigger = screen.getByRole('button', { name: 'Open Date calendar' })
    fireEvent.click(trigger)
    flush()
    await frame()
    await frame()
    const day = screen.getByRole('button', { name: /March 10, 2026/ })
    day.focus()
    fireEvent.click(day)
    flush()
    expect(value()).toBe('2026-03-10')
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
    fireEvent.click(trigger)
    flush()
    await frame()
    await frame()
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    expect(document.activeElement?.getAttribute('data-date')).toBe('2026-03-10')
  },
)

const retainedPopups = [
  {
    name: 'Select',
    role: 'option',
    label: 'Alpha',
    render: (open: () => boolean) => (
      <Select<string>
        forceMount
        open={open()}
        options={['Alpha']}
        itemComponent={(item) => (
          <Select.Item item={item.item}>{item.item.rawValue}</Select.Item>
        )}
      >
        <Select.Trigger aria-label="Choose" />
        <Select.Portal>
          <Select.Content>
            <Select.Listbox />
          </Select.Content>
        </Select.Portal>
      </Select>
    ),
  },
  {
    name: 'Combobox',
    role: 'option',
    label: 'Alpha',
    render: (open: () => boolean) => (
      <Combobox<string>
        forceMount
        open={open()}
        options={['Alpha']}
        itemComponent={(item) => (
          <Combobox.Item item={item.item}>{item.item.rawValue}</Combobox.Item>
        )}
      >
        <Combobox.Control>
          <Combobox.Input aria-label="Find" />
        </Combobox.Control>
        <Combobox.Portal>
          <Combobox.Content>
            <Combobox.Listbox />
          </Combobox.Content>
        </Combobox.Portal>
      </Combobox>
    ),
  },
  {
    name: 'Popover',
    role: 'heading',
    label: 'Tools',
    render: (open: () => boolean) => (
      <Popover forceMount open={open()}>
        <Popover.Trigger>Open tools</Popover.Trigger>
        <Popover.Portal>
          <Popover.Content>
            <Popover.Title>Tools</Popover.Title>
          </Popover.Content>
        </Popover.Portal>
      </Popover>
    ),
  },
  {
    name: 'Tooltip',
    role: 'tooltip',
    label: 'More information',
    render: (open: () => boolean) => (
      <Tooltip forceMount open={open()}>
        <Tooltip.Trigger>Help</Tooltip.Trigger>
        <Tooltip.Portal>
          <Tooltip.Content>More information</Tooltip.Content>
        </Tooltip.Portal>
      </Tooltip>
    ),
  },
  {
    name: 'ContextMenu',
    role: 'menuitem',
    label: 'Inspect',
    render: (open: () => boolean) => (
      <ContextMenu forceMount open={open()}>
        <ContextMenu.Trigger>Record</ContextMenu.Trigger>
        <ContextMenu.Portal>
          <ContextMenu.Content>
            <ContextMenu.Item>Inspect</ContextMenu.Item>
          </ContextMenu.Content>
        </ContextMenu.Portal>
      </ContextMenu>
    ),
  },
]

for (const popup of retainedPopups) {
  test.each(layers)(
    `%s exposes its retained ${popup.name} when it opens`,
    async (_name, Layer) => {
      vi.useFakeTimers()
      const [open, setOpen] = createSignal(false)
      await openLayer(Layer, () => popup.render(open))
      const filter = { name: popup.label }
      expect(screen.queryByRole(popup.role, filter)).toBeNull()
      setOpen(true)
      flush()
      await frame()
      await frame()
      const content = screen.getByRole(popup.role, filter)
      expect(screen.queryByRole('button', { name: 'Open ticket' })).toBeNull()

      setOpen(false)
      flush()
      await frame()
      await frame()
      expect(content.isConnected).toBe(true)
      expect(screen.queryByRole(popup.role, filter)).toBeNull()
      setOpen(true)
      flush()
      await frame()
      await frame()
      expect(screen.getByRole(popup.role, filter)).toBe(content)
    },
  )
}
