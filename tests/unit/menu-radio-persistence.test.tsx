import { cleanup, fireEvent, render, waitFor } from '@solidjs/testing-library'
import { createSignal, flush, Show } from 'solid-js'
import { afterEach, expect, test, vi } from 'vitest'
import { DropdownMenu } from '@wfe/components'
import {
  DropdownMenuContent,
  DropdownMenuItemIndicator,
  DropdownMenuItemLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuRoot,
  DropdownMenuTrigger,
} from '@wfe/components/dropdown-menu'

afterEach(cleanup)

function Radios(props: {
  label: string
  id?: string
  value?: string
  onChange?: (value: string) => void
}) {
  return (
    <DropdownMenuRadioGroup
      id={props.id}
      aria-label={props.label}
      defaultValue="compact"
      value={props.value}
      onChange={props.onChange}
    >
      <DropdownMenuRadioItem value="compact">Compact</DropdownMenuRadioItem>
      <DropdownMenuRadioItem value="comfortable">
        <DropdownMenuItemLabel>Comfortable</DropdownMenuItemLabel>
        <DropdownMenuItemIndicator />
      </DropdownMenuRadioItem>
    </DropdownMenuRadioGroup>
  )
}

function toggle(trigger: HTMLElement) {
  fireEvent.pointerDown(trigger, { pointerType: 'mouse', button: 0 })
  flush()
}

function choose(item: HTMLElement) {
  fireEvent.pointerUp(item, { pointerType: 'mouse', button: 0 })
  flush()
}

test('an uncontrolled Menu radio survives real content unmount with no new callback', async () => {
  const changes = vi.fn()
  const h = render(() => (
    <DropdownMenuRoot modal={false}>
      <DropdownMenuTrigger>Density</DropdownMenuTrigger>
      <DropdownMenuContent>
        <Radios label="Row density" onChange={changes} />
      </DropdownMenuContent>
    </DropdownMenuRoot>
  ))
  const trigger = h.getByRole('button')
  toggle(trigger)
  const comfortable = h.getByRole('menuitemradio', { name: 'Comfortable' })
  expect(comfortable.getAttribute('aria-checked')).toBe('false')
  choose(comfortable)
  expect(comfortable.getAttribute('aria-checked')).toBe('true')
  expect(
    comfortable.querySelector('[data-slot="dropdown-menu-item-indicator"]'),
  ).toBeTruthy()
  toggle(trigger)
  await waitFor(() => expect(h.queryByRole('menu')).toBeNull())
  toggle(trigger)
  const reopened = h.getByRole('menuitemradio', { name: 'Comfortable' })
  expect(reopened).not.toBe(comfortable)
  await waitFor(() =>
    expect(reopened.getAttribute('aria-checked')).toBe('true'),
  )
  expect(changes.mock.calls).toEqual([['comfortable']])
})

test('conditional Menu radio groups with overlapping options keep independent values', async () => {
  const [table, setTable] = createSignal(true)
  const h = render(() => (
    <DropdownMenu modal={false}>
      <DropdownMenu.Trigger>Density</DropdownMenu.Trigger>
      <DropdownMenu.Content>
        <Show when={table()} fallback={<Radios label="Card density" />}>
          <Radios label="Table density" />
        </Show>
      </DropdownMenu.Content>
    </DropdownMenu>
  ))
  const trigger = h.getByRole('button')
  toggle(trigger)
  choose(h.getByRole('menuitemradio', { name: 'Comfortable' }))
  toggle(trigger)
  await waitFor(() => expect(h.queryByRole('menu')).toBeNull())
  setTable(false)
  toggle(trigger)
  expect(h.getByRole('group', { name: 'Card density' })).toBeTruthy()
  expect(
    h
      .getByRole('menuitemradio', { name: 'Compact' })
      .getAttribute('aria-checked'),
  ).toBe('true')
  choose(h.getByRole('menuitemradio', { name: 'Comfortable' }))
  toggle(trigger)
  await waitFor(() => expect(h.queryByRole('menu')).toBeNull())
  setTable(true)
  toggle(trigger)
  expect(h.getByRole('group', { name: 'Table density' })).toBeTruthy()
  await waitFor(() =>
    expect(
      h
        .getByRole('menuitemradio', { name: 'Comfortable' })
        .getAttribute('aria-checked'),
    ).toBe('true'),
  )
})

test('caller IDs distinguish conditional groups with the same label and choices', async () => {
  const [table, setTable] = createSignal(true)
  const h = render(() => (
    <DropdownMenu modal={false}>
      <DropdownMenu.Trigger>Options</DropdownMenu.Trigger>
      <DropdownMenu.Content>
        <Show
          when={table()}
          fallback={<Radios id="card-density" label="Density" />}
        >
          <Radios id="table-density" label="Density" />
        </Show>
      </DropdownMenu.Content>
    </DropdownMenu>
  ))
  const trigger = h.getByRole('button')
  toggle(trigger)
  choose(h.getByRole('menuitemradio', { name: 'Comfortable' }))
  toggle(trigger)
  await waitFor(() => expect(h.queryByRole('menu')).toBeNull())
  setTable(false)
  toggle(trigger)
  expect(h.getByRole('group').id).toBe('card-density')
  expect(
    h
      .getByRole('menuitemradio', { name: 'Compact' })
      .getAttribute('aria-checked'),
  ).toBe('true')
  toggle(trigger)
  await waitFor(() => expect(h.queryByRole('menu')).toBeNull())
  setTable(true)
  toggle(trigger)
  expect(h.getByRole('group').id).toBe('table-density')
  await waitFor(() =>
    expect(
      h
        .getByRole('menuitemradio', { name: 'Comfortable' })
        .getAttribute('aria-checked'),
    ).toBe('true'),
  )
})

test('an anonymous radio group replaced while open starts at its own default', async () => {
  const [table, setTable] = createSignal(true)
  const h = render(() => (
    <DropdownMenu modal={false}>
      <DropdownMenu.Trigger>Options</DropdownMenu.Trigger>
      <DropdownMenu.Content>
        <Show when={table()} fallback={<Radios label="Density" />}>
          <Radios label="Density" />
        </Show>
      </DropdownMenu.Content>
    </DropdownMenu>
  ))
  toggle(h.getByRole('button'))
  const first = h.getByRole('menuitemradio', { name: 'Comfortable' })
  choose(first)
  expect(first.getAttribute('aria-checked')).toBe('true')

  setTable(false)
  flush()
  const replacement = h.getByRole('menuitemradio', { name: 'Comfortable' })
  expect(replacement).not.toBe(first)
  await new Promise<void>((resolve) => queueMicrotask(resolve))
  flush()
  expect(replacement.getAttribute('aria-checked')).toBe('false')
})

test('controlled Menu radio rejection survives closing and reopening', async () => {
  const changes = vi.fn()
  const h = render(() => (
    <DropdownMenu modal={false}>
      <DropdownMenu.Trigger>Density</DropdownMenu.Trigger>
      <DropdownMenu.Content>
        <Radios label="Row density" value="compact" onChange={changes} />
      </DropdownMenu.Content>
    </DropdownMenu>
  ))
  const trigger = h.getByRole('button')
  toggle(trigger)
  choose(h.getByRole('menuitemradio', { name: 'Comfortable' }))
  expect(
    h
      .getByRole('menuitemradio', { name: 'Compact' })
      .getAttribute('aria-checked'),
  ).toBe('true')
  toggle(trigger)
  await waitFor(() => expect(h.queryByRole('menu')).toBeNull())
  toggle(trigger)
  expect(
    h
      .getByRole('menuitemradio', { name: 'Compact' })
      .getAttribute('aria-checked'),
  ).toBe('true')
  expect(changes.mock.calls).toEqual([['comfortable']])
})
