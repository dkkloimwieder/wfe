import { fireEvent, render, waitFor } from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
import { expect, test, vi } from 'vitest'
import { createAgentRegistry } from '@wfe/agent'
import { createForm } from '@wfe/form'
import { AgentFormView } from '@wfe/generator/agent'

test('AgentFormView uses the same form submission as a user edit', async () => {
  const registry = createAgentRegistry()
  const initial = { title: 'Initial' }
  const [values, setValues] = createSignal(initial)
  const submit = vi.fn(() => ({ ok: true as const }))
  const h = render(() => {
    const form = createForm({
      values,
      defaults: () => initial,
      onValuesChange: setValues,
      validate: () => ({}),
      onSubmit: submit,
    })
    return (
      <AgentFormView
        description={{
          id: 'editor',
          title: 'Edit project',
          fields: [{ field: 'title', label: 'Title', control: 'text' }],
          submit: { id: 'save', label: 'Save' },
        }}
        bindings={{ form }}
        registry={registry}
      />
    )
  })
  flush()

  const title = h.getByRole<HTMLInputElement>('textbox', { name: 'Title' })
  const edit = registry.act('form/editor/field/title', 'set', 'Agent edit')
  expect(edit.status === 'pending' ? await edit.settled : edit).toMatchObject({
    status: 'accepted',
  })
  flush()
  expect(title.value).toBe('Agent edit')
  const action = registry.act('form/editor/action/save', 'submit')
  expect(
    action.status === 'pending' ? await action.settled : action,
  ).toMatchObject({
    status: 'accepted',
  })

  fireEvent.input(title, { target: { value: 'User edit' } })
  flush()
  fireEvent.submit(h.getByRole('form', { name: 'Edit project' }))
  await waitFor(() => expect(submit).toHaveBeenCalledTimes(2))
  expect(submit).toHaveBeenNthCalledWith(
    1,
    { title: 'Agent edit' },
    expect.anything(),
  )
  expect(submit).toHaveBeenNthCalledWith(
    2,
    { title: 'User edit' },
    expect.anything(),
  )
})
