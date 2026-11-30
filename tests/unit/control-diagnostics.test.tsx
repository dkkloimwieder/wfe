import { cleanup, render, waitFor } from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
import { afterEach, expect, test, vi } from 'vitest'
import { expectUnitWarnings } from './diagnostics'
import {
  Checkbox,
  ContextMenu,
  Dialog,
  Field,
  Input,
  Label,
  Sheet,
  Textarea,
} from '@wfe/components'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

test('names missing labels, required parts, and mixed state once per instance', async () => {
  const warning = vi.spyOn(console, 'warn')
  const [value, setValue] = createSignal('Now')

  render(() => (
    <>
      <Input />
      <Textarea aria-label="Notes" value={value()} defaultValue="Before" />
      <Checkbox>
        <Checkbox.Control />
        <Checkbox.Label>Subscribe</Checkbox.Label>
      </Checkbox>
      <Dialog open>
        <Dialog.Content>Body without a title</Dialog.Content>
      </Dialog>
    </>
  ))

  await waitFor(() =>
    expect(warning.mock.calls.flat()).toEqual(
      expect.arrayContaining([
        expect.stringMatching(/Input:.*no accessible name.*Add a label/),
        expect.stringMatching(/Textarea:.*value and defaultValue.*Pass value/),
        expect.stringMatching(
          /Checkbox:.*required part is missing.*Checkbox.Input/,
        ),
        expect.stringMatching(/Dialog:.*no accessible name.*Dialog.Title/),
      ]),
    ),
  )
  setValue('Later')
  flush()
  expect(warning).toHaveBeenCalledTimes(4)
  expectUnitWarnings(
    warning.mock.calls.map((args) => args.map(String).join(' ')),
  )
})

test('accepts native and ARIA labels and keeps shared part aliases family-specific', async () => {
  const warning = vi.spyOn(console, 'warn')
  const view = render(() => (
    <>
      <Field>
        <Label>Name</Label>
        <Input />
      </Field>
      <label for="plain-notes">Notes</label>
      <Textarea id="plain-notes" />
      <Sheet open>
        <Sheet.Content>
          <Sheet.Title>Preferences</Sheet.Title>
        </Sheet.Content>
      </Sheet>
    </>
  ))

  expect(Sheet.Title).toBe(Dialog.Title)
  expect(view.getByText('Preferences').getAttribute('data-slot')).toBe(
    'sheet-title',
  )
  expect(
    view.getByRole('dialog', { name: 'Preferences' }).getAttribute('data-slot'),
  ).toBe('sheet-content')
  await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
  expect(warning).not.toHaveBeenCalled()
})

test('marks shared ContextMenu parts with their own family slots', () => {
  const view = render(() => (
    <ContextMenu open>
      <ContextMenu.Trigger>Actions</ContextMenu.Trigger>
      <ContextMenu.Content>
        <ContextMenu.Item>Inspect</ContextMenu.Item>
      </ContextMenu.Content>
    </ContextMenu>
  ))
  expect(view.getByText('Actions').getAttribute('data-slot')).toBe(
    'context-menu-trigger',
  )
  expect(view.getByText('Inspect').getAttribute('data-slot')).toBe(
    'context-menu-item',
  )
})
