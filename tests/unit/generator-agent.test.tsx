import { afterEach, expect, test, vi } from 'vitest'
import { cleanup, fireEvent, render } from '@solidjs/testing-library'
import { createSignal, flush, Show } from 'solid-js'
import { createAgentRegistry } from '@wfe/agent'
import type { AgentOutcome } from '@wfe/agent'
import { createForm } from '@wfe/form'
import type { FormReply } from '@wfe/form'
import { FormView } from '@wfe/generator'
import type { FormDescription } from '@wfe/generator'
import { AgentFormView } from '@wfe/generator/agent'

afterEach(() => {
  cleanup()
  flush()
  vi.restoreAllMocks()
})

type Values = {
  title: string
  active: boolean
  quantity: number
  password: string
  token: string
}
const initial: Values = {
  title: 'Initial',
  active: false,
  quantity: 2,
  password: 'test-password',
  token: 'test-token',
}
const description = {
  id: 'editor',
  title: 'Edit project',
  fields: [
    { field: 'title', label: 'Title', control: 'text', required: true },
    { field: 'active', label: 'Active', control: 'checkbox' },
    {
      field: 'quantity',
      label: 'Quantity',
      control: 'number',
      min: 0,
      max: 10,
    },
    { field: 'password', label: 'Password', control: 'password' },
    { field: 'token', label: 'Token', control: 'text', secret: true },
  ],
  submit: { id: 'save', label: 'Save' },
  actions: [{ id: 'preview', label: 'Preview' }],
} as const satisfies FormDescription<Values>
const target = (field: keyof Values) => `form/editor/field/${field}`
const save = 'form/editor/action/save'
const preview = 'form/editor/action/preview'

function mount(
  options: {
    limit?: number
    enabled?: boolean
    observeDrafts?: boolean
    accept?: (values: Readonly<Values>) => Values
    onSubmit?: () => FormReply<Values> | Promise<FormReply<Values>>
  } = {},
) {
  const registry = createAgentRegistry({ journalLimit: options.limit })
  const [values, setValues] = createSignal(initial)
  const [hidden, setHidden] = createSignal(false)
  const [disabled, setDisabled] = createSignal(false)
  const [locked, setLocked] = createSignal(false)
  const [visible, setVisible] = createSignal(true)
  const [reversed, setReversed] = createSignal(false)
  const [mountId, setMountId] = createSignal(1)
  const calls: string[] = []
  let form!: ReturnType<typeof createForm<Values>>
  const mounted = render(() => {
    form = createForm<Values>({
      values,
      defaults: () => initial,
      onValuesChange(next) {
        calls.push(`change:${next.title}:${next.active}`)
        if (next.title !== 'Reject') setValues(options.accept?.(next) ?? next)
      },
      validate(next) {
        calls.push(`validate:${next.title}:${next.active}`)
        return next.title ? {} : { fields: { title: 'Enter a title.' } }
      },
      onSubmit(next) {
        calls.push(`submit:${next.title}:${next.active}`)
        return options.onSubmit?.() ?? { ok: true }
      },
    })
    if (options.observeDrafts === false) delete form.setValueObserved
    const bindings = {
      form,
      readOnly: locked,
      actions: {
        preview: {
          run: () => calls.push('preview'),
          hidden,
          disabled,
        },
      },
    }
    const current = () => ({
      ...description,
      fields: reversed()
        ? [...description.fields].reverse()
        : description.fields,
    })
    return (
      <Show when={visible()}>
        <Show when={mountId()} keyed>
          {(_id) =>
            options.enabled === false ? (
              <FormView description={current()} bindings={bindings} />
            ) : (
              <AgentFormView
                description={current()}
                bindings={bindings}
                registry={registry}
              />
            )
          }
        </Show>
      </Show>
    )
  })
  flush()
  return {
    registry,
    calls,
    form,
    mounted,
    values,
    setHidden,
    setDisabled,
    setLocked,
    setVisible,
    setReversed,
    setMountId,
    type(name: string, value: string) {
      fireEvent.input(mounted.getByLabelText(name), { target: { value } })
      flush()
    },
    async humanSubmit() {
      fireEvent.submit(mounted.getByRole('form', { name: 'Edit project' }))
      for (let index = 0; index < 5; index++) await Promise.resolve()
      flush()
    },
  }
}

async function settle(outcome: AgentOutcome) {
  const result = outcome.status === 'pending' ? await outcome.settled : outcome
  flush()
  return result
}

test('the generated form scopes stable IDs, names and secrets to its mounted owner', () => {
  const h = mount({ limit: 5 })
  const snapshot = JSON.stringify(h.registry.snapshot())
  expect(h.registry.query({ kind: 'form', name: 'Edit project' })).toHaveLength(
    1,
  )
  expect(h.registry.query({ id: target('title') })[0]).toMatchObject({
    name: 'Title',
    value: 'Initial',
    required: true,
    actions: [{ name: 'set', args: { type: 'string' } }],
  })
  expect(h.mounted.getByLabelText<HTMLInputElement>('Password').type).toBe(
    'password',
  )
  for (const field of ['password', 'token'] as const) {
    const secret = h.registry.query({ id: target(field) })[0]
    expect(secret).toMatchObject({ secret: true, actions: [] })
    expect(secret).not.toHaveProperty('value')
    expect(h.registry.act(target(field), 'set', 'value')).toMatchObject({
      code: 'unknown-action',
    })
  }
  expect(snapshot).not.toContain('test-password')
  expect(snapshot).not.toContain('test-token')
  h.setReversed(true)
  flush()
  expect(JSON.stringify(h.registry.snapshot())).toBe(snapshot)
  h.setVisible(false)
  flush()
  expect(h.registry.snapshot().targets).toEqual([])
  expect(h.registry.act(save, 'submit')).toMatchObject({
    code: 'unknown-target',
  })
  const optOut = mount({ enabled: false })
  expect(optOut.registry.snapshot().targets).toEqual([])
})

test('human and agent edits both use the application change, validation and submit callbacks', async () => {
  const human = mount()
  human.type('Title', '')
  await human.humanSubmit()
  expect(human.mounted.getByText('Enter a title.')).toBeTruthy()
  human.type('Title', 'Approved')
  await human.humanSubmit()
  expect(human.form.phase).toBe('success')
  human.mounted.unmount()

  const agent = mount()
  expect(await settle(agent.registry.act(target('title'), 'set', ''))).toEqual({
    status: 'accepted',
    value: '',
  })
  const bad = agent.registry.act(save, 'submit')
  expect(bad.status).toBe('pending')
  expect(await settle(bad)).toMatchObject({
    status: 'refused',
    code: 'invalid',
  })
  expect(agent.mounted.getByText('Enter a title.')).toBeTruthy()
  expect(agent.registry.query({ id: target('title') })[0]).toMatchObject({
    invalid: true,
    error: 'Enter a title.',
    value: '',
  })
  expect(
    await settle(agent.registry.act(target('title'), 'set', 'Approved')),
  ).toEqual({ status: 'accepted', value: 'Approved' })
  expect(await settle(agent.registry.act(save, 'submit'))).toEqual({
    status: 'accepted',
    value: null,
  })
  expect(agent.calls).toEqual(human.calls)
  expect(agent.form.phase).toBe('success')
  expect(agent.registry.journal()).toEqual([])
})

test('a custom form controller without draft observation still renders and rejects agent edits', () => {
  const h = mount({ observeDrafts: false })
  expect(h.registry.query({ id: target('title') })[0]?.actions).toEqual([])
  expect(h.registry.act(target('title'), 'set', 'Denied')).toMatchObject({
    code: 'unknown-action',
  })
  expect(h.calls).toEqual([])
  h.type('Title', 'Accepted by the form')
  expect(h.values().title).toBe('Accepted by the form')
})

test('the application can refuse a draft change and a named action uses its live button permission', async () => {
  const h = mount()
  expect(
    await settle(h.registry.act(target('title'), 'set', 'Initial')),
  ).toEqual({ status: 'unchanged', value: 'Initial' })
  expect(
    await settle(h.registry.act(target('title'), 'set', 'Reject')),
  ).toMatchObject({ status: 'refused', code: 'rejected-update' })
  expect(h.values().title).toBe('Initial')
  h.setDisabled(true)
  flush()
  expect(h.registry.act(preview, 'run')).toMatchObject({ code: 'disabled' })
  h.setDisabled(false)
  h.setHidden(true)
  flush()
  expect(h.mounted.queryByRole('button', { name: 'Preview' })).toBeNull()
  expect(h.registry.act(preview, 'run')).toMatchObject({ code: 'hidden' })
  h.setHidden(false)
  flush()
  fireEvent.click(h.mounted.getByRole('button', { name: 'Preview' }))
  expect(h.registry.act(preview, 'run')).toEqual({
    status: 'accepted',
    value: null,
  })
  expect(h.calls.filter((call) => call === 'preview')).toEqual([
    'preview',
    'preview',
  ])
  h.setLocked(true)
  flush()
  expect(h.registry.act(target('title'), 'set', 'Denied')).toMatchObject({
    code: 'readonly',
  })
})

test('a step reports the accepted value when the application normalizes the request', async () => {
  const h = mount({
    limit: 2,
    accept: (values) => ({ ...values, title: values.title.trim() }),
  })
  const outcome = await settle(
    h.registry.act(target('title'), 'set', ' Padded '),
  )
  expect(outcome).toEqual({ status: 'accepted', value: 'Padded' })
  expect(h.registry.journal()[0]?.value).toBe('Padded')
})

test('submission outcomes preserve rejection, cancellation, and error codes', async () => {
  const rejected = mount({
    onSubmit: () => ({
      ok: false,
      errors: { form: 'Application refused the save.' },
    }),
  })
  expect(await settle(rejected.registry.act(save, 'submit'))).toMatchObject({
    status: 'refused',
    code: 'rejected',
  })
  expect(rejected.form.errors.form).toBe('Application refused the save.')
  rejected.mounted.unmount()

  const cancelled = mount()
  const pending = cancelled.registry.act(save, 'submit')
  cancelled.form.cancel()
  expect(await settle(pending)).toMatchObject({
    status: 'refused',
    code: 'cancelled',
  })
  expect(cancelled.calls).toEqual(['validate:Initial:false'])
  cancelled.mounted.unmount()

  const failure = mount({
    onSubmit: () => {
      throw new Error('Private failure details')
    },
  })
  const result = await settle(failure.registry.act(save, 'submit'))
  expect(result).toMatchObject({ status: 'refused', code: 'error' })
  expect(JSON.stringify(result)).not.toContain('Private failure details')
})

test('the submit action refuses a locally invalid input just as the native form does', async () => {
  const h = mount()
  h.type('Quantity', 'not a number')
  expect(h.registry.query({ id: target('quantity') })[0]?.value).toBe(2)
  expect(h.registry.act(save, 'submit')).toMatchObject({
    code: 'invalid-input',
  })
  expect(h.calls).toEqual([])
  await h.humanSubmit()
  expect(document.activeElement).toBe(h.mounted.getByLabelText('Quantity'))
  expect(h.calls).toEqual([])
})

test('a batch skips a dependent submission and all remaining steps after a refusal', async () => {
  const h = mount()
  const outcomes = await h.registry.actBatch([
    { id: 'edit', targetId: target('title'), action: 'set', args: 'Reject' },
    { id: 'independent', targetId: preview, action: 'run' },
    { id: 'submit', targetId: save, action: 'submit' },
    { id: 'late', targetId: preview, action: 'run' },
  ])
  expect(outcomes[0]).toMatchObject({
    id: 'edit',
    outcome: { status: 'refused', code: 'rejected-update' },
  })
  expect(outcomes.slice(1)).toEqual([
    { id: 'independent', outcome: { status: 'accepted', value: null } },
    { id: 'submit', outcome: { status: 'skipped', blockedBy: 'edit' } },
    { id: 'late', outcome: { status: 'skipped', blockedBy: 'edit' } },
  ])
  expect(h.calls).toEqual(['change:Reject:false', 'preview'])
})

test('a batch applies accepted edits before submitting the complete draft', async () => {
  const h = mount()
  const outcomes = await h.registry.actBatch([
    {
      id: 'title',
      targetId: target('title'),
      action: 'set',
      args: 'Batch title',
    },
    { id: 'active', targetId: target('active'), action: 'set', args: true },
    { id: 'submit', targetId: save, action: 'submit' },
  ])
  expect(outcomes.map(({ outcome }) => outcome)).toEqual([
    { status: 'accepted', value: 'Batch title' },
    { status: 'accepted', value: true },
    { status: 'accepted', value: null },
  ])
  expect(h.calls).toEqual([
    'change:Batch title:false',
    'change:Batch title:true',
    'validate:Batch title:true',
    'submit:Batch title:true',
  ])
})

test('a pending edit blocks an implicit submit dependency', async () => {
  const h = mount()
  const dispose = h.registry.register({
    id: 'held-field',
    kind: 'field',
    parentId: 'form/editor',
    formId: 'form/editor',
    read: () => ({ name: 'Held field' }),
    actions: () => ({
      set: {
        args: { type: 'string' },
        run: () => ({ status: 'pending', settled: new Promise(() => {}) }),
      },
    }),
  })
  const outcomes = await h.registry.actBatch([
    { id: 'edit', targetId: 'held-field', action: 'set', args: 'Held' },
    { id: 'submit', targetId: save, action: 'submit' },
  ])
  expect(outcomes[0]?.outcome.status).toBe('pending')
  expect(outcomes[1]?.outcome).toEqual({ status: 'skipped', blockedBy: 'edit' })
  expect(h.calls).toEqual([])
  dispose()
})

test('explicit dependencies stop a batch before a pending result, including unrelated targets', async () => {
  let resolve!: (reply: FormReply<Values>) => void
  const reply = new Promise<FormReply<Values>>((done) => {
    resolve = done
  })
  const h = mount({ onSubmit: () => reply })
  const outcomes = await h.registry.actBatch([
    { id: 'submit', targetId: save, action: 'submit' },
    { id: 'preview', targetId: preview, action: 'run', dependsOn: ['submit'] },
    { id: 'late', targetId: preview, action: 'run' },
  ])
  expect(outcomes[0]?.outcome.status).toBe('pending')
  expect(outcomes.slice(1)).toEqual([
    { id: 'preview', outcome: { status: 'skipped', blockedBy: 'submit' } },
    { id: 'late', outcome: { status: 'skipped', blockedBy: 'submit' } },
  ])
  const submission = outcomes[0]!.outcome
  if (submission.status !== 'pending')
    throw new Error('Expected a pending submission')
  resolve({ ok: true })
  expect(await settle(submission)).toEqual({ status: 'accepted', value: null })
  expect(h.calls).toEqual(['validate:Initial:false', 'submit:Initial:false'])
  expect(
    await h.registry.actBatch([
      {
        id: 'invalid',
        targetId: preview,
        action: 'run',
        dependsOn: ['missing'],
      },
    ]),
  ).toMatchObject([
    {
      id: 'invalid',
      outcome: { code: 'invalid-dependency' },
    },
  ])
})

test('queued edits keep their source and recheck stale revisions before reaching the form', async () => {
  const h = mount({ limit: 5 })
  const revision = h.registry.snapshot().revision
  const first = h.registry.act(target('title'), 'set', 'First', { revision })
  const queued = h.registry.act(target('title'), 'set', 'Second')
  expect(queued.status).toBe('pending')
  expect(await settle(first)).toEqual({ status: 'accepted', value: 'First' })
  expect(await settle(queued)).toEqual({ status: 'accepted', value: 'Second' })
  const latest = h.registry.snapshot().revision
  const third = h.registry.act(target('title'), 'set', 'Third', {
    revision: latest,
  })
  const stale = h.registry.act(target('title'), 'set', 'Stale', {
    revision: latest,
  })
  expect(await settle(third)).toEqual({ status: 'accepted', value: 'Third' })
  expect(await settle(stale)).toMatchObject({ status: 'stale', code: 'stale' })
  expect(h.calls).toEqual([
    'change:First:false',
    'change:Second:false',
    'change:Third:false',
  ])
  expect(
    h.registry.journal().map(({ source, value }) => ({ source, value })),
  ).toEqual([
    { source: 'agent', value: 'First' },
    { source: 'agent', value: 'Second' },
    { source: 'agent', value: 'Third' },
  ])
})

test('the bounded journal records accepted changes and only undoes an unchanged agent draft', async () => {
  const h = mount({ limit: 3 })
  h.type('Title', 'Human first')
  await settle(
    h.registry.act(target('title'), 'set', 'Agent', {
      agent: 'QA',
      reason: 'Try a short title',
    }),
  )
  expect(h.registry.journal()).toEqual([
    {
      sequence: 1,
      targetId: target('title'),
      previous: 'Initial',
      value: 'Human first',
      source: 'human',
    },
    {
      sequence: 2,
      targetId: target('title'),
      previous: 'Human first',
      value: 'Agent',
      source: 'agent',
      agent: 'QA',
      reason: 'Try a short title',
    },
  ])
  expect(await settle(h.registry.undo())).toEqual({
    status: 'accepted',
    value: 'Human first',
  })
  expect(h.calls.at(-1)).toBe('change:Human first:false')
  expect(h.registry.undo()).toMatchObject({ code: 'nothing-to-undo' })
  await settle(h.registry.act(target('title'), 'set', 'Updated by agent'))
  h.type('Title', 'Updated by human')
  await Promise.resolve()
  expect(h.registry.undo()).toMatchObject({ status: 'stale', code: 'stale' })
  expect(h.values().title).toBe('Updated by human')
  expect(h.registry.journal().map((entry) => entry.sequence)).toEqual([3, 4, 5])
  h.type('Token', 'new-secret')
  expect(JSON.stringify(h.registry.journal())).not.toContain('secret')
  expect(h.registry.journal().map((entry) => entry.sequence)).toEqual([3, 4, 5])
})

test('an agent draft cannot be undone while saving or after a successful human save', async () => {
  let resolve!: (result: FormReply<Values>) => void
  const submission = new Promise<FormReply<Values>>((done) => {
    resolve = done
  })
  const h = mount({ limit: 3, onSubmit: () => submission })
  await settle(h.registry.act(target('title'), 'set', 'Agent'))
  await h.humanSubmit()
  expect(h.registry.undo()).toMatchObject({ code: 'pending-draft' })
  resolve({ ok: true })
  await submission
  for (let index = 0; index < 5; index++) await Promise.resolve()
  flush()
  expect(h.form.phase).toBe('success')
  expect(h.registry.undo()).toMatchObject({ code: 'nothing-to-undo' })
  expect(h.registry.journal()).toHaveLength(1)
})

test('an unmounted target cannot be undone or finish an in-flight action after replacement', async () => {
  const h = mount({ limit: 3, onSubmit: () => new Promise(() => {}) })
  await settle(h.registry.act(target('title'), 'set', 'Agent'))
  const pending = h.registry.act(save, 'submit')
  h.setMountId(2)
  flush()
  expect(h.registry.undo()).toMatchObject({ status: 'stale', code: 'stale' })
  expect(await settle(pending)).toMatchObject({
    status: 'refused',
    code: 'disposed',
  })
  h.mounted.unmount()
  expect(h.registry.snapshot().targets).toEqual([])
})

test('repeated fields use stable row keys and keep other accepted cells during an edit', async () => {
  type Rows = { rows: { key: string; title: string; token: string }[] }
  const initial: Rows = {
    rows: [
      { key: 'a/1', title: 'First', token: 'first-secret' },
      { key: 'b', title: 'Second', token: 'second-secret' },
    ],
  }
  const [values, setValues] = createSignal(initial)
  const registry = createAgentRegistry({ journalLimit: 4 })
  const description = {
    id: 'repeat',
    fields: [
      {
        field: 'rows',
        control: 'repeat',
        label: 'Rows',
        fields: [
          { field: 'title', label: 'Row title', control: 'text' },
          { field: 'token', label: 'Row token', control: 'text', secret: true },
        ],
      },
    ],
  } as const satisfies FormDescription<Rows>
  const mounted = render(() => {
    const form = createForm<Rows>({
      values,
      defaults: () => initial,
      onValuesChange: setValues,
      validate: () => ({}),
      onSubmit: () => ({ ok: true }),
    })
    return (
      <AgentFormView
        description={description}
        registry={registry}
        bindings={{
          form,
          repeated: {
            rows: {
              rowKey: (row) => row.key,
              createRow: () => ({ key: 'new', title: '', token: '' }),
            },
          },
        }}
      />
    )
  })
  flush()
  const first = 'form/repeat/field/rows/row/a~11/field/title'
  const second = 'form/repeat/field/rows/row/b/field/title'
  expect(registry.query({ name: 'Rows' })[0]?.value).toBe(2)
  expect(JSON.stringify(registry.snapshot())).not.toContain('-secret')
  expect(registry.query({ name: 'Row title' }).map((node) => node.id)).toEqual([
    first,
    second,
  ])
  const editFirst = registry.act(first, 'set', 'New first')
  const editSecond = registry.act(second, 'set', 'New second')
  expect(await settle(editFirst)).toEqual({
    status: 'accepted',
    value: 'New first',
  })
  expect(await settle(editSecond)).toEqual({
    status: 'accepted',
    value: 'New second',
  })
  expect(values().rows.map((row) => row.title)).toEqual([
    'New first',
    'New second',
  ])
  expect(registry.journal().map(({ targetId }) => targetId)).toEqual([
    first,
    second,
  ])
  await settle(registry.undo())
  expect(values().rows.map((row) => row.title)).toEqual(['New first', 'Second'])
  setValues({ rows: [values().rows[1]!] })
  flush()
  expect(registry.query({ id: first })).toEqual([])
  mounted.unmount()
  expect(registry.snapshot().targets).toEqual([])
})
