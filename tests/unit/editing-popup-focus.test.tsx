import { cleanup, fireEvent, render, waitFor } from '@solidjs/testing-library'
import { flush } from 'solid-js'
import { afterEach, expect, test } from 'vitest'
import { PopupPriorityEditor } from '../../examples/components/PopupPriorityEditor'
import { createModel } from '../../examples/table-editing/model'
import { Table } from '../../examples/table-editing/Table'

afterEach(cleanup)

test('closing the popup keeps the row open and ordinary editor blur still collapses it', async () => {
  let model!: ReturnType<typeof createModel>
  const h = render(() => {
    model = createModel(1)
    return <Table model={model} priorityEditor={PopupPriorityEditor} />
  })
  fireEvent.click(h.getByRole('button', { name: 'Edit priority R0001' }))
  const trigger = await h.findByRole('button', { name: /Priority R0001/ })
  await waitFor(() => expect(document.activeElement).toBe(trigger))
  fireEvent.pointerDown(trigger, { pointerType: 'mouse', button: 0 })
  fireEvent.pointerUp(trigger, { pointerType: 'mouse', button: 0 })
  const option = await h.findByRole('option', { name: 'High' })
  option.focus()
  expect(document.activeElement).toBe(option)
  // Chromium blurs the focused option as it removes the listbox.
  option.blur()
  fireEvent.pointerUp(option, { pointerType: 'mouse', button: 0 })
  flush()
  await new Promise<void>((resolve) => setTimeout(resolve, 0))
  flush()
  expect(model.editing.drafts.R0001).toMatchObject({
    expanded: true,
    priority: 'high',
  })
  const name = h.getByRole('textbox', { name: 'Name R0001' })
  name.focus()
  name.blur()
  await new Promise<void>((resolve) => setTimeout(resolve, 0))
  flush()
  expect(model.editing.drafts.R0001?.expanded).toBe(false)
})
