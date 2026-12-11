import { afterEach, expect, test, vi } from 'vitest'
import { cleanup, fireEvent, render, waitFor } from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'

import { createAgentRegistry } from '@wfe/agent'
import { createForm } from '@wfe/form'
import type { FormContext } from '@wfe/form'
import { FormView } from '@wfe/generator'
import { ScreenView, validateScreenShape } from '@wfe/generator/screen'
import type {
  ScreenBindingCatalog,
  ScreenDocument,
  ScreenResult,
  ScreenValues,
} from '@wfe/generator/screen'

afterEach(cleanup)

const document = {
  version: 1,
  id: 'project',
  form: {
    title: 'Project setup',
    source: 'project',
    fields: [
      { name: 'name', label: 'Project name', type: 'text', required: true },
    ],
    actions: [{ name: 'save', label: 'Save project', binding: 'saveProject' }],
  },
} as const satisfies ScreenDocument

const catalog = {
  fieldTypes: [
    'text',
    'textarea',
    'password',
    'number',
    'checkbox',
    'switch',
    'select',
    'date',
    'time',
    'datetime',
  ],
  sources: { project: { fields: { name: { type: 'text', value: '' } } } },
  actions: { saveProject: { kind: 'submit', run: () => ({ ok: true }) } },
} as const satisfies ScreenBindingCatalog

function valueOf<T>(result: ScreenResult<T>): T {
  if (!result.ok) throw new Error(JSON.stringify(result.errors))
  return result.value
}

test('round trips the TS description and submits through the normal form and agent paths', async () => {
  const submit = vi.fn(
    (_values: Readonly<ScreenValues>, _context: FormContext) => ({
      ok: true as const,
    }),
  )
  const registry = createAgentRegistry()
  const application = {
    ...catalog,
    actions: { saveProject: { kind: 'submit', run: submit } },
  } satisfies ScreenBindingCatalog
  const decoded: unknown = JSON.parse(JSON.stringify(document))
  expect(valueOf(validateScreenShape(decoded))).toEqual(document)
  const expected = render(() => {
    const [values, setValues] = createSignal({ name: '' })
    const form = createForm({
      values,
      defaults: () => ({ name: '' }),
      onValuesChange: setValues,
      validate: () => ({}),
      onSubmit: submit,
    })
    return (
      <FormView
        description={
          {
            id: 'project',
            title: 'Project setup',
            fields: [
              {
                field: 'name',
                label: 'Project name',
                required: true,
                control: 'text',
              },
            ],
            submit: { id: 'save', label: 'Save project' },
          } as const
        }
        bindings={{ form }}
      />
    )
  })
  const page = render(() => (
    <ScreenView document={decoded} catalog={application} agent={{ registry }} />
  ))
  const ui = (target: typeof page) => ({
    form: target.getByRole('form').textContent,
    field: target.getByRole('textbox').getAttribute('required'),
    button: target.getByRole('button').getAttribute('type'),
  })
  expect(ui(page)).toEqual(ui(expected))
  const target = 'form/project/action/save'
  const invalid = registry.act(target, 'submit')
  expect(invalid.status).toBe('pending')
  await expect(
    invalid.status === 'pending' && invalid.settled,
  ).resolves.toMatchObject({ status: 'refused', code: 'invalid' })
  expect(submit).not.toHaveBeenCalled()
  const edit = registry.act('form/project/field/name', 'set', 'North')
  flush()
  if (edit.status === 'pending') await edit.settled
  expect(page.getByRole('textbox')).toHaveProperty('value', 'North')
  fireEvent.click(page.getByRole('button'))
  await waitFor(() => expect(submit).toHaveBeenCalledOnce())
  const call = submit.mock.calls[0]
  expect(call?.[0]).toEqual({ name: 'North' })
  expect(call?.[1].attempt).toBeGreaterThan(0)
  expect(call?.[1].signal).toBeInstanceOf(AbortSignal)
  page.unmount()
  expect(registry.snapshot().targets).toEqual([])
})
