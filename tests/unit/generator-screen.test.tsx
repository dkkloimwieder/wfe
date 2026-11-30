import { afterEach, expect, test, vi } from 'vitest'
import { cleanup, fireEvent, render, waitFor } from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
import { Input } from '@wfe/components'
import { createAgentRegistry } from '@wfe/agent'
import { createForm } from '@wfe/form'
import type { FormContext } from '@wfe/form'
import { FormView } from '@wfe/generator'
import {
  resolveScreenBindings,
  ScreenView,
  validateScreenShape,
} from '@wfe/generator/screen'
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

function errorsOf(result: ScreenResult<unknown>) {
  if (result.ok) throw new Error('Expected validation errors')
  const errors = JSON.parse(
    JSON.stringify(result.errors),
  ) as typeof result.errors
  expect(errors).toEqual(result.errors)
  for (const error of errors) {
    expect(error.message.length).toBeGreaterThan(0)
    expect(error.expected).toBeDefined()
  }
  return errors.map(({ path, code }) => [path, code])
}

test('passes both gates and renders every scalar control with application-supplied data', () => {
  const fields = [
    ...document.form.fields,
    { name: 'notes', label: 'Notes', type: 'textarea' },
    { name: 'password', label: 'Password', type: 'password' },
    {
      name: 'quantity',
      label: 'Quantity',
      type: 'number',
      empty: 'null',
      min: 0,
      max: 20,
    },
    { name: 'public', label: 'Public', type: 'checkbox' },
    { name: 'active', label: 'Active', type: 'switch' },
    {
      name: 'tier',
      label: 'Tier',
      type: 'select',
      choices: [{ label: 'Low', value: 'low' }],
    },
    { name: 'day', label: 'Start date', type: 'date', min: '2024-02-29' },
    { name: 'time', label: 'Start time', type: 'time', max: '23:00' },
    {
      name: 'stamp',
      label: 'Start instant',
      type: 'datetime',
      max: '2026-01-01T00:00:00Z',
    },
    { name: 'token', label: 'Custom token', type: 'custom', renderer: 'Token' },
  ] as const satisfies ScreenDocument['form']['fields']
  const doc = {
    ...document,
    view: 'Summary',
    form: { ...document.form, fields },
  }
  const application = {
    ...catalog,
    sources: {
      project: {
        fields: {
          ...catalog.sources.project.fields,
          notes: { type: 'textarea', value: 'Notes here' },
          password: { type: 'password', value: '' },
          quantity: { type: 'number', value: null },
          public: { type: 'checkbox', value: false },
          active: { type: 'switch', value: true },
          tier: { type: 'select', value: 'low' },
          day: { type: 'date', value: '2024-03-01' },
          time: { type: 'time', value: '12:10:00' },
          stamp: { type: 'datetime', value: '2025-01-01T00:00:00Z' },
          token: { type: 'custom', value: 'Local' },
        },
      },
    },
    fields: {
      Token: (props) => (
        <Input
          id={props.id}
          value={String(props.value)}
          onValueChange={props.onValueChange}
        />
      ),
    },
    views: { Summary: () => <p>Local summary</p> },
  } satisfies ScreenBindingCatalog
  const checked = valueOf(validateScreenShape(doc))
  expect(
    valueOf(resolveScreenBindings(checked, application)).fields,
  ).toHaveLength(fields.length)
  const page = render(() => <ScreenView document={doc} catalog={application} />)
  expect(page.getAllByRole('form')).toHaveLength(1)
  expect(page.getByText('Local summary')).toBeTruthy()
  expect(page.getByLabelText('Custom token')).toHaveProperty('value', 'Local')
  for (const field of fields)
    expect(
      page.container.querySelector(`[data-generator-field="${field.name}"]`),
    ).toBeTruthy()
})

test('reports shape errors together with stable JSON Pointers', () => {
  const bad = {
    version: 2,
    id: 'prototype',
    'un/known~key': true,
    form: {
      source: false,
      fields: [
        {
          name: 'same',
          label: '   ',
          type: 'text',
          required: 'yes',
          style: {},
        },
        { name: 'same', type: 'custom' },
        {
          name: 'another',
          label: 'Another',
          type: 'select',
          choices: [
            { value: 'a', label: 'A' },
            { value: 'a', label: 'Again' },
          ],
        },
        { name: 'date', label: 'Date', type: 'date', min: '2025-02-29' },
        { name: 'number', label: 'Number', type: 'number', min: 9, max: 0 },
        { name: 'type', label: 'Type', type: 'whatever' },
      ],
      actions: [
        { name: 'same', label: 'One', binding: 'one' },
        { name: 'same', label: 'Two', binding: 'two' },
      ],
    },
  }
  expect(errorsOf(validateScreenShape(bad))).toEqual(
    expect.arrayContaining([
      ['/version', 'version'],
      ['/id', 'value'],
      ['/un~1known~0key', 'unknown_key'],
      ['/form/source', 'type'],
      ['/form/fields/0/label', 'value'],
      ['/form/fields/0/required', 'type'],
      ['/form/fields/0/style', 'unknown_key'],
      ['/form/fields/1/label', 'required'],
      ['/form/fields/1/renderer', 'required'],
      ['/form/fields/1/name', 'duplicate_name'],
      ['/form/fields/2/choices/1/value', 'duplicate_name'],
      ['/form/fields/3/min', 'value'],
      ['/form/fields/4/max', 'value'],
      ['/form/fields/5/type', 'value'],
      ['/form/actions/1/name', 'duplicate_name'],
    ]),
  )
  expect(errorsOf(validateScreenShape(null))).toEqual([['', 'type']])
})

test('bounds document sizes and rejects pollution even inside an unknown branch', () => {
  const nested: unknown = JSON.parse(
    '{"__proto__": true, "constructor": null, "prototype": []}',
  )
  const field = (index: number) => ({
    name: `f${index}`,
    label: 'X',
    type: 'text',
  })
  const input = {
    ...document,
    nested,
    deep: { a: [{ b: [{ c: [{ d: [{ e: {} }] }] }] }] },
    headers: Object.fromEntries(
      Array.from({ length: 33 }, (_, index) => [index, 0]),
    ),
    form: {
      ...document.form,
      title: 'x'.repeat(513),
      fields: Array.from({ length: 65 }, (_, index) => field(index)),
      actions: Array.from({ length: 17 }, (_, index) => ({
        name: `a${index}`,
        label: 'Action',
        binding: 'saveProject',
      })),
    },
  }
  expect(errorsOf(validateScreenShape(input))).toEqual(
    expect.arrayContaining([
      ['/nested/__proto__', 'pollution_key'],
      ['/nested/constructor', 'pollution_key'],
      ['/nested/prototype', 'pollution_key'],
      ['/deep/a/0/b/0/c/0/d/0', 'limit'],
      ['/headers', 'limit'],
      ['/form/title', 'limit'],
      ['/form/fields', 'limit'],
      ['/form/actions', 'limit'],
    ]),
  )
  const large = Array.from({ length: 32 }, () =>
    Array.from({ length: 32 }, () => new Array<number>(32).fill(0)),
  )
  const result = validateScreenShape({ ...document, large })
  if (result.ok) throw new Error('Expected a node limit')
  expect(result.errors).toContainEqual(
    expect.objectContaining({ code: 'limit', expected: 10_000 }),
  )
  const getter = vi.fn(() => 1)
  const checked = valueOf(validateScreenShape(document))
  expect(Object.isFrozen(checked.form.fields[0])).toBe(true)
  expect(
    errorsOf(
      validateScreenShape({
        ...document,
        get version() {
          return getter()
        },
      }),
    ),
  ).toContainEqual(['/version', 'type'])
  expect(getter).not.toHaveBeenCalled()
})

test('reports all missing and incompatible own bindings with bounded suggestions', () => {
  const format = valueOf(
    validateScreenShape({
      ...document,
      view: 'unknown',
      form: {
        ...document.form,
        fields: [
          { name: 'name', label: 'Name', type: 'number' },
          {
            name: 'custom',
            label: 'Custom',
            type: 'custom',
            renderer: 'hidden',
          },
        ],
        actions: [
          ...document.form.actions,
          { name: 'confirm', label: 'Confirm', binding: 'saveProject' },
          { name: 'missing', label: 'Missing', binding: 'hidden' },
        ],
      },
    }),
  )
  const inherited = { hidden: () => undefined }
  const fields: NonNullable<ScreenBindingCatalog['fields']> = {}
  const actions = { ...catalog.actions }
  Object.setPrototypeOf(fields, inherited)
  Object.setPrototypeOf(actions, inherited)
  const result = resolveScreenBindings(format, {
    ...catalog,
    fieldTypes: [],
    views: Object.fromEntries(
      Array.from({ length: 20 }, (_, index) => [
        `view${index}`,
        () => undefined,
      ]),
    ),
    fields,
    actions,
  })
  expect(errorsOf(result)).toEqual(
    expect.arrayContaining([
      ['/view', 'missing_binding'],
      ['/form/fields/0/type', 'missing_binding'],
      ['/form/fields/0/type', 'incompatible_binding'],
      ['/form/fields/1/name', 'missing_binding'],
      ['/form/fields/1/renderer', 'missing_binding'],
      ['/form/actions/1/binding', 'duplicate_submit'],
      ['/form/actions/2/binding', 'missing_binding'],
    ]),
  )
  if (result.ok) throw new Error('Expected binding errors')
  expect(
    result.errors.find(({ path }) => path === '/view')?.expected,
  ).toHaveLength(16)
  expect(
    errorsOf(resolveScreenBindings(format, { ...catalog, sources: {} })),
  ).toContainEqual(['/form/source', 'missing_binding'])
})

test('catalog accessors cannot run during binding validation', () => {
  const action = vi.fn(() => ({ ok: true as const }))
  const getter = vi.fn(() => () => true)
  const result = resolveScreenBindings(valueOf(validateScreenShape(document)), {
    ...catalog,
    actions: {
      saveProject: {
        kind: 'submit',
        run: action,
        get disabled() {
          return getter()
        },
      },
    },
  })
  expect(errorsOf(result)).toEqual([
    ['/form/actions/0/binding', 'missing_binding'],
  ])
  expect(getter).not.toHaveBeenCalled()
  expect(action).not.toHaveBeenCalled()
})

test('invalid input mounts no custom field or view and runs no action in either pass', () => {
  const renderer = vi.fn(() => <p>Custom field</p>)
  const view = vi.fn(() => <p>Named view</p>)
  const action = vi.fn(() => ({ ok: true as const }))
  const registry = createAgentRegistry()
  const application = {
    ...catalog,
    sources: { project: { fields: { name: { type: 'custom', value: '' } } } },
    fields: { Renderer: renderer },
    views: { View: view },
    actions: { saveProject: { kind: 'submit', run: action } },
  } satisfies ScreenBindingCatalog
  const custom = {
    ...document,
    view: 'View',
    form: {
      ...document.form,
      fields: [
        { name: 'name', label: 'Name', type: 'custom', renderer: 'Renderer' },
      ],
    },
  } as const satisfies ScreenDocument
  const [input, setInput] = createSignal<unknown>({ ...custom, version: 0 })
  const failed = render(() => (
    <ScreenView
      document={input()}
      catalog={application}
      agent={{ registry }}
      fallback={({ errors }) => <output>{errors[0]?.path}</output>}
    />
  ))
  expect(failed.getByText('/version')).toBeTruthy()
  setInput({
    ...custom,
    form: {
      ...custom.form,
      actions: [
        ...custom.form.actions,
        {
          name: 'missing',
          label: 'Missing',
          binding: 'absent',
        },
      ],
    },
  })
  flush()
  expect(failed.getByText('/form/actions/1/binding')).toBeTruthy()
  expect(failed.queryByRole('form')).toBeNull()
  expect(registry.snapshot().targets).toEqual([])
  expect(renderer).not.toHaveBeenCalled()
  expect(view).not.toHaveBeenCalled()
  expect(action).not.toHaveBeenCalled()
})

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
